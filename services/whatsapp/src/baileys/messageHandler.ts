import { WASocket, downloadMediaMessage, getContentType } from '@whiskeysockets/baileys'
import { logger } from '@hr/utils'
import { prisma } from '@hr/database'
import { preFilter, sniffContent } from './resumeDetector'
import { resumeQueue } from '../parser'

export function setupMessageHandler(sock: WASocket): void {
  sock.ev.on('messages.upsert', async ({ messages }) => {
    for (const message of messages) {
      // Skip own messages and broadcast statuses
      if (message.key.fromMe) continue
      if (message.key.remoteJid === 'status@broadcast') continue

      const msgType = getContentType(message.message || {})
      const chatId = message.key.remoteJid!
      const isGroup = chatId.endsWith('@g.us')
      const senderNumber = cleanNumber(
        isGroup ? (message.key.participant || chatId) : chatId
      )

      try {
        if (msgType === 'documentMessage') {
          await handleDocument(sock, message, senderNumber, isGroup, chatId)
        }
        // Images skipped unless caption has explicit resume keywords
        // (content sniff not reliable for images without OCR pre-check)
        else if (msgType === 'imageMessage') {
          await handleImage(sock, message, senderNumber, isGroup, chatId)
        }
      } catch (err) {
        logger.error({ err, senderNumber }, 'Error processing message')
      }
    }
  })
}

// ─── Document handler ────────────────────────────────────────────────────────

const MAX_FILE_SIZE_BYTES = 15 * 1024 * 1024 // 15 MB

async function handleDocument(
  sock: WASocket,
  message: any,
  senderNumber: string,
  isGroup: boolean,
  chatId: string
) {
  const doc = message.message.documentMessage
  const fileName = doc.fileName || 'document.pdf'
  const caption = doc.caption || ''
  const mimeType = doc.mimetype || 'application/pdf'
  const fileSize = Number(doc.fileLength || 0)

  // Step 1: Pre-filter — skip obvious non-resumes without downloading
  const preResult = preFilter(fileName, caption)
  if (preResult === 'SKIP') {
    logger.info({ fileName, senderNumber }, 'Pre-filter: skipped (non-resume keyword in name)')
    return
  }

  // Step 1.5: Skip files larger than 15 MB
  if (fileSize > MAX_FILE_SIZE_BYTES) {
    logger.info({ fileName, senderNumber, fileSizeMB: (fileSize / 1024 / 1024).toFixed(1) },
      'Skipped: file exceeds 15 MB limit')
    return
  }

  // Step 2: Download to memory ONLY (no S3 yet)
  const buffer = await downloadMediaMessage(
    message, 'buffer', {},
    { logger: logger as any, reuploadRequest: sock.updateMediaMessage }
  ) as Buffer

  // Step 3: Content sniff — the real decision
  const sniffResult = await sniffContent(buffer, mimeType)

  if (sniffResult === 'NOT_RESUME') {
    // Log rejected file so HR can review if needed
    await logRejectedFile({
      fileName,
      senderNumber,
      chatId,
      reason: 'Content sniff: insufficient resume signals',
      receivedAt: new Date(Number(message.messageTimestamp) * 1000),
    })
    logger.info({ fileName, senderNumber }, 'Not a resume — logged to rejected_files')
    return
  }

  // Step 4: Confirmed resume → add to processing queue (S3 upload happens inside queue)
  logger.info({ fileName, senderNumber }, 'Resume confirmed — queuing for processing')
  await resumeQueue.add({
    buffer,
    fileName,
    mimeType,
    senderNumber,
    chatId,
    chatType: isGroup ? 'GROUP' : 'PERSONAL',
    receivedAt: new Date(Number(message.messageTimestamp) * 1000),
    source: 'WHATSAPP',
  })
}

// ─── Image handler ───────────────────────────────────────────────────────────
// For images, we rely on caption since OCR is expensive to run as a pre-check

async function handleImage(
  sock: WASocket,
  message: any,
  senderNumber: string,
  isGroup: boolean,
  chatId: string
) {
  const img = message.message.imageMessage
  const caption = (img.caption || '').toLowerCase()

  const RESUME_CAPTION_SIGNALS = ['resume', 'cv', 'biodata', 'applying', 'application']
  const isResumeCaption = RESUME_CAPTION_SIGNALS.some(s => caption.includes(s))

  if (!isResumeCaption) return // skip images without resume caption

  const buffer = await downloadMediaMessage(
    message, 'buffer', {},
    { logger: logger as any, reuploadRequest: sock.updateMediaMessage }
  ) as Buffer

  await resumeQueue.add({
    buffer,
    fileName: `resume_image_${Date.now()}.jpg`,
    mimeType: img.mimetype || 'image/jpeg',
    senderNumber,
    chatId,
    chatType: isGroup ? 'GROUP' : 'PERSONAL',
    receivedAt: new Date(Number(message.messageTimestamp) * 1000),
    source: 'WHATSAPP',
  })
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function logRejectedFile(data: {
  fileName: string
  senderNumber: string
  chatId: string
  reason: string
  receivedAt: Date
}) {
  try {
    await prisma.rejectedFile.create({ data })
  } catch (err) {
    logger.warn({ err }, 'Could not log rejected file (table may not exist yet)')
  }
}

function cleanNumber(waId: string): string {
  return '+' + waId
    .replace('@s.whatsapp.net', '')
    .replace('@g.us', '')
    .split(':')[0]
}
