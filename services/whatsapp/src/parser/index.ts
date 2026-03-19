import { createQueue, logger } from '@hr/utils'
import { prisma } from '@hr/database'
import { ResumeJob } from '@hr/types'
import { parsePDF } from './pdfParser'
import { parseImage } from './ocrParser'
import { parseDOCX } from './docxParser'
import { extractWithLLM } from './llmExtractor'
import { getMimeCategory } from '../baileys/resumeDetector'
import { uploadToCloudinary } from '../storage/cloudinaryStore'

export const resumeQueue = createQueue<ResumeJob>('resume-processing')

resumeQueue.process(1, async (job) => {
  const { buffer, fileName, mimeType, senderNumber, chatId, chatType, source } = job.data
  const bufferObj = Buffer.from(buffer)

  logger.info({ fileName, senderNumber }, 'Processing resume')

  // 1. Upload to Cloudinary
  let rawFileUrl: string | undefined
  try {
    rawFileUrl = await uploadToCloudinary(bufferObj, fileName)
    logger.info({ rawFileUrl }, 'File uploaded to Cloudinary ✅')
  } catch (err) {
    logger.warn({ err }, 'Cloudinary upload failed, continuing without file URL')
  }

  // 2. Extract text
  let rawText = ''
  const category = getMimeCategory(mimeType)
  try {
    if (category === 'pdf') rawText = await parsePDF(bufferObj)
    else if (category === 'image') rawText = await parseImage(bufferObj)
    else if (category === 'docx') rawText = await parseDOCX(bufferObj)
  } catch (err) {
    logger.warn({ err, fileName }, 'Text extraction failed')
  }

  if (rawText.length < 50) {
    logger.warn({ fileName }, 'Insufficient text, saving file reference only')
    await prisma.candidate.create({
      data: {
        source,
        rawFileUrl,
        fullName: 'Unknown (parse failed)',
        waPhone: senderNumber,
        waChatType: chatType,
        waChatId: chatId,
        skills: [],
        languages: [],
      },
    })
    return
  }

  // 3. LLM extraction
  let parsed
  try {
    parsed = await extractWithLLM(rawText)
  } catch (err) {
    logger.error({ err }, 'LLM extraction failed')
    return
  }

  // 4. Duplicate check — ONLY by email (not waPhone!)
  // Reason: one sender can forward multiple different candidates' resumes
  if (parsed.email) {
    const existing = await prisma.candidate.findFirst({
      where: { email: parsed.email },
    })
    if (existing) {
      logger.info(
        { id: existing.id, fullName: existing.fullName, email: parsed.email },
        'Duplicate candidate by email — skipping'
      )
      return
    }
  }

  // 5. Save to DB
  await prisma.candidate.create({
    data: {
      source,
      rawFileUrl,
      fullName: parsed.fullName || 'Unknown',
      email: parsed.email,
      phone: parsed.phone,
      location: parsed.location,
      experienceYears: parsed.experienceYears,
      currentRole: parsed.currentRole,
      skills: parsed.skills || [],
      workExperience: parsed.workExperience as any,
      education: parsed.education as any,
      languages: parsed.languages || [],
      summary: parsed.summary,
      aiSummary: (parsed as any).aiSummary || null,
      waPhone: senderNumber,
      waChatType: chatType,
      waChatId: chatId,
    },
  })

  logger.info({ fullName: parsed.fullName, email: parsed.email }, 'Candidate saved! ✅')
})
