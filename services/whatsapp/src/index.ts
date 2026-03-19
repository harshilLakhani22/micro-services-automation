import express from 'express'
import { startWhatsAppClient, startBackupSchedule } from './baileys/client'
import { sendJobPost } from './sender'
import { logger } from '@hr/utils'
import { getHealthStats } from './baileys/healthMonitor'

// Import queue to initialize it
import './parser'

const app = express()
app.use(express.json())

// Internal API for other services to send WhatsApp messages
app.post('/internal/send-job-post', async (req, res) => {
  const { targetJid, imagePath, caption } = req.body

  if (!targetJid || !imagePath || !caption) {
    return res.status(400).json({ error: 'Missing targetJid, imagePath, or caption' })
  }

  try {
    await sendJobPost({ targetJid, imagePath, caption })
    res.json({ success: true })
  } catch (err: any) {
    res.status(500).json({ error: err.message })
  }
})

// Enriched health endpoint with WhatsApp connection state
app.get('/health', (_req, res) => {
  const stats = getHealthStats()
  const isHealthy = stats.state === 'connected'

  res.status(isHealthy ? 200 : 503).json({
    status: isHealthy ? 'ok' : 'degraded',
    whatsapp: {
      state: stats.state,
      connectedAt: stats.connectedAt,
      uptimeSeconds: stats.uptimeSeconds,
      reconnectionCount: stats.reconnectionCount,
      lastDisconnectedAt: stats.lastDisconnectedAt,
    },
    process: {
      uptimeSeconds: stats.processUptimeSeconds,
    },
  })
})

async function main() {
  logger.info('Starting WhatsApp Resume Service...')

  // Start the WhatsApp client (auto-restores session from backup if needed)
  await startWhatsAppClient()

  // Start automated session backups (every 30 minutes)
  startBackupSchedule()

  const port = parseInt(process.env.WA_INTERNAL_PORT || '3002', 10)
  app.listen(port, () => {
    logger.info(`WhatsApp internal API on port ${port}`)
  })
}

// ─── Uncaught Exception Safety Net ───────────────────────────────────────────
// These ensure the session is saved even if an unexpected error crashes the process.
// PM2 will auto-restart the process after exit.

process.on('uncaughtException', (err) => {
  logger.error({ err }, '💥 Uncaught exception — process will exit')
  process.exit(1) // graceful shutdown handler in client.ts will save session
})

process.on('unhandledRejection', (reason) => {
  logger.error({ reason }, '💥 Unhandled promise rejection — process will exit')
  process.exit(1)
})

main().catch((err) => {
  logger.error(err, 'Fatal error')
  process.exit(1)
})
