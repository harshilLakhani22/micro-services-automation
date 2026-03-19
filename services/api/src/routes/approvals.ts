import { Router, Request, Response } from 'express'
import { prisma } from '@hr/database'

const router = Router()

router.get('/pending', async (_req: Request, res: Response) => {
  const pending = await prisma.jobRequirement.findMany({
    where: { status: 'PENDING' },
    orderBy: { createdAt: 'desc' },
  })
  res.json(pending)
})

export default router
