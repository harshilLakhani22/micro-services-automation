import { Router, Request, Response } from 'express'
import { prisma } from '@hr/database'

const router = Router()

// GET /api/candidates
router.get('/', async (req: Request, res: Response) => {
  const { status, source, jobRequirementId } = req.query
  const candidates = await prisma.candidate.findMany({
    where: {
      ...(status ? { status: status as any } : {}),
      ...(source ? { source: source as any } : {}),
      ...(jobRequirementId ? { jobRequirementId: String(jobRequirementId) } : {}),
    },
    orderBy: { createdAt: 'desc' },
  })
  res.json(candidates)
})

// GET /api/candidates/:id
router.get('/:id', async (req: Request, res: Response) => {
  const candidate = await prisma.candidate.findUnique({ where: { id: req.params.id } })
  if (!candidate) return res.status(404).json({ error: 'Not found' })
  res.json(candidate)
})

// PATCH /api/candidates/:id/status
router.patch('/:id/status', async (req: Request, res: Response) => {
  const { status } = req.body
  const updated = await prisma.candidate.update({
    where: { id: req.params.id },
    data: { status },
  })
  res.json(updated)
})

export default router
