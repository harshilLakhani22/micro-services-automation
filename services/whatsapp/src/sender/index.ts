import { WASocket } from '@whiskeysockets/baileys'
import * as fs from 'fs'
import { logger } from '@hr/utils'

let activeSock: WASocket | null = null

export function setActiveSocket(sock: WASocket) {
  activeSock = sock
}

export function getActiveSocket(): WASocket | null {
  return activeSock
}

export interface SendJobPostOptions {
  targetJid: string
  imagePath: string
  caption: string
}

export async function sendJobPost(options: SendJobPostOptions): Promise<boolean> {
  const sock = activeSock
  if (!sock) {
    logger.error('WhatsApp socket not connected')
    throw new Error('WhatsApp is not connected')
  }

  const { targetJid, imagePath, caption } = options

  if (!fs.existsSync(imagePath)) {
    throw new Error(`Image not found: ${imagePath}`)
  }

  const imageBuffer = fs.readFileSync(imagePath)

  await sock.sendMessage(targetJid, {
    image: imageBuffer,
    caption,
    mimetype: 'image/png',
  })

  logger.info({ targetJid }, 'Job post sent to WhatsApp ✅')
  return true
}
