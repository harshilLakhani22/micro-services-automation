import { WASocket, getContentType } from '@whiskeysockets/baileys'
import { logger } from '@hr/utils'
import { preFilter } from './resumeDetector'

export function setupHistoryLoader(sock: WASocket): void {
  sock.ev.on('messaging-history.set', async ({ messages, isLatest }) => {
    logger.info({ count: messages.length, isLatest }, 'History sync received')

    let resumeCount = 0
    for (const message of messages) {
      if (message.key.fromMe) continue
      if (message.key.remoteJid === 'status@broadcast') continue

      const msgType = getContentType(message.message || {})

      if (msgType === 'documentMessage') {
        const doc = message.message!.documentMessage!
        const fileName = doc.fileName || 'document.pdf'
        const caption = doc.caption || ''

        // Use pre-filter to avoid obvious non-resumes
        if (preFilter(fileName, caption) === 'SKIP') continue

        resumeCount++
        logger.info({
          fileName,
          sender: message.key.remoteJid,
          timestamp: message.messageTimestamp,
        }, 'Historical resume candidate found (content sniff needed for confirmation)')
      }
    }

    logger.info({ resumeCount }, 'History sync complete')
  })
}
