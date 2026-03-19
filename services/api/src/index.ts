import express from 'express'
import cors from 'cors'
import { config } from '@hr/config'
import { logger } from '@hr/utils'
import { prisma } from '@hr/database'
import candidatesRouter from './routes/candidates'
import jobsRouter from './routes/jobs'
import approvalsRouter from './routes/approvals'

const app = express()

app.use(cors())
app.use(express.json())

app.use('/api/candidates', candidatesRouter)
app.use('/api/jobs', jobsRouter)
app.use('/api/approvals', approvalsRouter)

// Dashboard stats endpoint
app.get('/api/stats', async (_req, res) => {
  try {
    const [
      totalJobs, draftJobs, generatedJobs, approvedJobs, postedJobs,
      totalCandidates, whatsappCandidates, emailCandidates, linkedinCandidates, manualCandidates,
      recentCandidates, recentJobs,
    ] = await Promise.all([
      prisma.jobRequirement.count(),
      prisma.jobRequirement.count({ where: { status: 'DRAFT' } }),
      prisma.jobRequirement.count({ where: { status: 'GENERATED' } }),
      prisma.jobRequirement.count({ where: { status: 'APPROVED' } }),
      prisma.jobRequirement.count({ where: { status: 'POSTED' } }),
      prisma.candidate.count(),
      prisma.candidate.count({ where: { source: 'WHATSAPP' } }),
      prisma.candidate.count({ where: { source: 'EMAIL' } }),
      prisma.candidate.count({ where: { source: 'LINKEDIN' } }),
      prisma.candidate.count({ where: { source: 'MANUAL' } }),
      prisma.candidate.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
      prisma.jobRequirement.findMany({ orderBy: { createdAt: 'desc' }, take: 5 }),
    ])

    res.json({
      jobs: { total: totalJobs, draft: draftJobs, generated: generatedJobs, approved: approvedJobs, posted: postedJobs },
      candidates: { total: totalCandidates, whatsapp: whatsappCandidates, email: emailCandidates, linkedin: linkedinCandidates, manual: manualCandidates },
      recentCandidates,
      recentJobs,
    })
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

app.get('/health', (_req, res) => res.json({ status: 'ok' }))

app.listen(config.port, () => {
  logger.info(`API server running on port ${config.port}`)
})

