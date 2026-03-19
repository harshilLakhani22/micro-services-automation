import { Router, Request, Response } from 'express'
import { prisma } from '@hr/database'
import { generateJobPost, generateAllTemplates, AVAILABLE_TEMPLATES, JobInput } from '@hr/job-posting'

const router = Router()

// List available templates
router.get('/templates', (_req: Request, res: Response) => {
  res.json(AVAILABLE_TEMPLATES.map((t: any) => ({ id: t.id, name: t.name })))
})

// List all jobs
router.get('/', async (_req: Request, res: Response) => {
  const jobs = await prisma.jobRequirement.findMany({
    orderBy: { createdAt: 'desc' },
    include: { _count: { select: { candidates: true, jobPostings: true } } },
  })
  res.json(jobs)
})

// Get single job
router.get('/:id', async (req: Request, res: Response) => {
  const job = await prisma.jobRequirement.findUnique({
    where: { id: req.params.id },
    include: { candidates: true, jobPostings: true },
  })
  if (!job) return res.status(404).json({ error: 'Job not found' })
  res.json(job)
})

// Create job
router.post('/', async (req: Request, res: Response) => {
  const job = await prisma.jobRequirement.create({
    data: { ...req.body, status: 'DRAFT' },
  })
  res.status(201).json(job)
})

function toJobInput(job: any): JobInput {
  return {
    title: job.title,
    skills: job.skills,
    experienceMin: job.experienceMin,
    experienceMax: job.experienceMax,
    location: job.location || '',
    salaryRange: job.salaryRange || undefined,
    jobType: job.jobType.toLowerCase().replace('_', '-') as JobInput['jobType'],
    description: job.description,
    companyName: job.companyName,
    contactPhone: job.contactPhone || undefined,
    contactEmail: job.contactEmail || undefined,
    logoPath: job.logoPath || undefined,
  }
}

// Generate with a specific template
router.post('/:id/generate', async (req: Request, res: Response) => {
  const job = await prisma.jobRequirement.findUnique({ where: { id: req.params.id } })
  if (!job) return res.status(404).json({ error: 'Job not found' })

  const { templateId } = req.body || {}

  try {
    const jobInput = toJobInput(job)
    const result = await generateJobPost(jobInput, templateId)

    const updated = await prisma.jobRequirement.update({
      where: { id: req.params.id },
      data: {
        generatedImage: result.imagePath,
        linkedinText: result.linkedinText,
        whatsappText: result.whatsappText,
        generatedAt: new Date(),
        status: 'GENERATED',
      },
    })

    res.json({
      job: updated,
      preview: {
        imagePath: result.imagePath,
        linkedinText: result.linkedinText,
        whatsappText: result.whatsappText,
      },
    })
  } catch (err: any) {
    res.status(500).json({ error: 'Generation failed', details: err.message })
  }
})

// Generate ALL template previews
router.post('/:id/generate-previews', async (req: Request, res: Response) => {
  const job = await prisma.jobRequirement.findUnique({ where: { id: req.params.id } })
  if (!job) return res.status(404).json({ error: 'Job not found' })

  try {
    const jobInput = toJobInput(job)
    const results = await generateAllTemplates(jobInput)
    res.json(results.map((r: any) => ({
      templateId: r.templateId,
      templateName: r.templateName,
      imagePath: r.imagePath,
    })))
  } catch (err: any) {
    res.status(500).json({ error: 'Preview generation failed', details: err.message })
  }
})

// Preview
router.get('/:id/preview', async (req: Request, res: Response) => {
  const job = await prisma.jobRequirement.findUnique({ where: { id: req.params.id } })
  if (!job) return res.status(404).json({ error: 'Job not found' })
  if (!job.generatedAt) return res.status(400).json({ error: 'Not generated yet' })
  res.json({
    id: job.id, title: job.title, status: job.status,
    imagePath: job.generatedImage, linkedinText: job.linkedinText,
    whatsappText: job.whatsappText, generatedAt: job.generatedAt,
  })
})

// Serve image by job ID
router.get('/:id/image', async (req: Request, res: Response) => {
  const job = await prisma.jobRequirement.findUnique({ where: { id: req.params.id } })
  if (!job || !job.generatedImage) return res.status(404).json({ error: 'No image' })
  res.sendFile(job.generatedImage)
})

// Serve template preview image by path
router.get('/:id/template-image', async (req: Request, res: Response) => {
  const imagePath = req.query.path as string
  if (!imagePath) return res.status(400).json({ error: 'path query required' })
  try { res.sendFile(imagePath) } catch { res.status(404).json({ error: 'Image not found' }) }
})

// Approve
router.patch('/:id/approve', async (req: Request, res: Response) => {
  const { approvedBy } = req.body
  const job = await prisma.jobRequirement.findUnique({ where: { id: req.params.id } })
  if (!job) return res.status(404).json({ error: 'Job not found' })
  if (!job.generatedAt) return res.status(400).json({ error: 'Generate first' })
  const updated = await prisma.jobRequirement.update({
    where: { id: req.params.id },
    data: { status: 'APPROVED', approvedBy },
  })
  res.json(updated)
})

// Reject
router.patch('/:id/reject', async (req: Request, res: Response) => {
  const updated = await prisma.jobRequirement.update({
    where: { id: req.params.id },
    data: { status: 'REJECTED' },
  })
  res.json(updated)
})

// Post to platforms
router.post('/:id/post', async (req: Request, res: Response) => {
  const { platforms, whatsappGroups } = req.body
  const job = await prisma.jobRequirement.findUnique({ where: { id: req.params.id } })
  if (!job) return res.status(404).json({ error: 'Job not found' })
  if (job.status !== 'APPROVED') return res.status(400).json({ error: 'Must be approved first' })

  const results: any[] = []
  const WA_URL = process.env.WA_INTERNAL_URL || 'http://localhost:3002'

  for (const platform of (platforms || ['WHATSAPP'])) {
    const posting = await prisma.jobPosting.create({
      data: { jobRequirementId: job.id, platform, status: 'PENDING' },
    })
    try {
      if (platform === 'WHATSAPP' && job.generatedImage && job.whatsappText) {
        for (const jid of (whatsappGroups || [])) {
          await fetch(`${WA_URL}/internal/send-job-post`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ targetJid: jid, imagePath: job.generatedImage, caption: job.whatsappText }),
          })
        }
      }
      await prisma.jobPosting.update({ where: { id: posting.id }, data: { status: 'POSTED', postedAt: new Date() } })
      results.push({ platform, postingId: posting.id, status: 'POSTED' })
    } catch (err: any) {
      await prisma.jobPosting.update({ where: { id: posting.id }, data: { status: 'FAILED' } })
      results.push({ platform, postingId: posting.id, status: 'FAILED', error: err.message })
    }
  }

  await prisma.jobRequirement.update({ where: { id: job.id }, data: { status: 'POSTED' } })
  res.json({ message: 'Posted successfully', results })
})

// AI Shortlist — score all candidates against this job
router.post('/:id/shortlist', async (req: Request, res: Response) => {
  try {
    const { shortlistCandidatesForJob } = await import('../shortlisting/matcher')
    const results = await shortlistCandidatesForJob(req.params.id)
    res.json({ matched: results.length, candidates: results })
  } catch (err: any) {
    res.status(500).json({ error: 'Shortlisting failed', details: err.message })
  }
})

// Get candidates linked to this job (sorted by AI score)
router.get('/:id/candidates', async (req: Request, res: Response) => {
  const candidates = await prisma.candidate.findMany({
    where: { jobRequirementId: req.params.id },
    orderBy: { aiScore: 'desc' },
  })
  res.json(candidates)
})

export default router
