import makeWASocket, {
  useMultiFileAuthState,
  DisconnectReason,
  fetchLatestBaileysVersion,
  WASocket,
} from '@whiskeysockets/baileys'
import { Boom } from '@hapi/boom'
// eslint-disable-next-line @typescript-eslint/no-var-requires
const qrcode = require('qrcode-terminal')
import { config } from '@hr/config'
import { logger } from '@hr/utils'
import { setupMessageHandler } from './messageHandler'
import { setActiveSocket } from '../sender'
import { setupHistoryLoader } from './historyLoader'
import {
  isSessionHealthy,
  restoreSessionFromBackup,
  createSessionBackup,
  startBackupSchedule,
  stopBackupSchedule,
} from './sessionBackup'
import {
  setConnectionState,
  stopHealthMonitor,
} from './healthMonitor'

// ─── Exponential Backoff ─────────────────────────────────────────────────────
const INITIAL_RETRY_MS = 2000
const MAX_RETRY_MS = 60000
let currentRetryMs = INITIAL_RETRY_MS

function getNextRetryDelay(): number {
  const delay = currentRetryMs
  currentRetryMs = Math.min(currentRetryMs * 2, MAX_RETRY_MS)
  return delay
}

function resetRetryDelay(): void {
  currentRetryMs = INITIAL_RETRY_MS
}

// ─── Active socket reference (for graceful shutdown) ─────────────────────────
let activeSock: WASocket | null = null
let savCredsRef: (() => Promise<void>) | null = null

export async function startWhatsAppClient(): Promise<void> {
  // On first start, check session health — restore from backup if corrupted
  if (!isSessionHealthy()) {
    logger.warn('Session is missing or corrupted — attempting backup restore...')
    const restored = restoreSessionFromBackup()
    if (!restored) {
      logger.info('No backup available — QR code will be shown for fresh authentication')
    }
  }

  setConnectionState('connecting')

  const { state, saveCreds } = await useMultiFileAuthState(config.whatsapp.sessionPath)
  savCredsRef = saveCreds
  const { version } = await fetchLatestBaileysVersion()

  const sock: WASocket = makeWASocket({
    version,
    auth: state,
    browser: ['HR System', 'Chrome', '120.0.0'],
    markOnlineOnConnect: false,
    syncFullHistory: true,
    printQRInTerminal: false,
  })

  activeSock = sock

  sock.ev.on('creds.update', saveCreds)

  sock.ev.on('connection.update', (update) => {
    const { connection, lastDisconnect, qr } = update

    if (qr) {
      console.log('\n\n============================')
      console.log('   SCAN THIS QR ON WHATSAPP  ')
      console.log('============================\n')
      qrcode.generate(qr, { small: true })
      console.log('\n============================\n')
    }

    if (connection === 'close') {
      setConnectionState('disconnected')

      const statusCode = (lastDisconnect?.error as Boom)?.output?.statusCode
      const shouldReconnect = statusCode !== DisconnectReason.loggedOut

      if (shouldReconnect) {
        const delay = getNextRetryDelay()
        logger.info({ delay, statusCode }, `Reconnecting in ${delay}ms...`)
        setTimeout(startWhatsAppClient, delay)
      } else {
        logger.error('Logged out by WhatsApp. Delete wa-session folder and restart to re-authenticate.')
      }
    }

    if (connection === 'open') {
      setConnectionState('connected')
      resetRetryDelay()
      console.log('\n✅ WhatsApp connected successfully!\n')
      setActiveSocket(sock)

      // Take a backup right after successful connection
      createSessionBackup()
    }
  })

  setupHistoryLoader(sock)
  setupMessageHandler(sock)
}

// ─── Graceful Shutdown ───────────────────────────────────────────────────────

let isShuttingDown = false

export async function gracefulShutdown(signal: string): Promise<void> {
  if (isShuttingDown) return
  isShuttingDown = true

  logger.info({ signal }, '🛑 Shutdown signal received — saving session...')

  try {
    // 1. Stop the backup schedule
    stopBackupSchedule()
    stopHealthMonitor()

    // 2. Save credentials one final time
    if (savCredsRef) {
      await savCredsRef()
      logger.info('Session credentials saved')
    }

    // 3. Create one final backup
    createSessionBackup()

    // 4. Close the WebSocket connection cleanly
    if (activeSock) {
      activeSock.end(undefined)
      logger.info('WebSocket connection closed')
    }

    logger.info('✅ Graceful shutdown complete — session preserved for next start')
  } catch (err) {
    logger.error({ err }, 'Error during graceful shutdown')
  }

  process.exit(0)
}

// Register shutdown handlers
for (const signal of ['SIGTERM', 'SIGINT', 'SIGQUIT'] as const) {
  process.on(signal, () => gracefulShutdown(signal))
}

// Export for use in index.ts
export { startBackupSchedule } from './sessionBackup'
