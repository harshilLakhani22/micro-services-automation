/**
 * HISTORICAL RESUME IMPORTER
 * 
 * How to use:
 * 1. Export WhatsApp chat: WhatsApp > Chat > Export Chat > With Media
 * 2. You get a ZIP file with all messages + attachments
 * 3. Run: ts-node src/importer/index.ts /path/to/exported-chat.zip
 * 
 * OR place PDF/DOCX files in a folder and run:
 *    ts-node src/importer/index.ts --folder /path/to/resumes-folder
 */

import fs from 'fs'
import path from 'path'
import JSZip from 'jszip'
import { logger } from '@hr/utils'
import { resumeQueue } from '../parser'
import { preFilter, sniffContent } from '../baileys/resumeDetector'

const SUPPORTED_EXTENSIONS = ['.pdf', '.doc', '.docx']

async function importFromZip(zipPath: string) {
  logger.info({ zipPath }, 'Starting ZIP import...')

  const zipBuffer = fs.readFileSync(zipPath)
  const zip = await JSZip.loadAsync(zipBuffer)

  const files = Object.keys(zip.files).filter(name => {
    const ext = path.extname(name).toLowerCase()
    return SUPPORTED_EXTENSIONS.includes(ext)
  })

  logger.info({ count: files.length }, `Found ${files.length} files in ZIP`)

  let processed = 0
  let skipped = 0

  for (const fileName of files) {
    const buffer = await zip.files[fileName].async('nodebuffer')
    const mimeType = getMimeType(fileName)
    const baseName = path.basename(fileName)

    // Pre-filter
    if (preFilter(baseName) === 'SKIP') {
      logger.info({ baseName }, 'Pre-filter: skipped')
      skipped++
      continue
    }

    // Content sniff
    const sniff = await sniffContent(buffer, mimeType)
    if (sniff === 'NOT_RESUME') {
      logger.info({ baseName }, 'Not a resume — skipped')
      skipped++
      continue
    }

    // Add to processing queue
    await resumeQueue.add({
      buffer,
      fileName: baseName,
      mimeType,
      senderNumber: 'imported',
      chatId: 'whatsapp_export',
      chatType: 'PERSONAL',
      receivedAt: new Date(),
      source: 'WHATSAPP',
    })

    processed++
    logger.info({ baseName, processed }, 'Queued for processing')
  }

  logger.info({ processed, skipped }, '✅ ZIP import complete!')
}

async function importFromFolder(folderPath: string) {
  logger.info({ folderPath }, 'Starting folder import...')

  const files = fs.readdirSync(folderPath).filter(name => {
    const ext = path.extname(name).toLowerCase()
    return SUPPORTED_EXTENSIONS.includes(ext)
  })

  logger.info({ count: files.length }, `Found ${files.length} files in folder`)

  let processed = 0
  let skipped = 0

  for (const fileName of files) {
    const filePath = path.join(folderPath, fileName)
    const buffer = fs.readFileSync(filePath)
    const mimeType = getMimeType(fileName)

    if (preFilter(fileName) === 'SKIP') {
      skipped++
      continue
    }

    const sniff = await sniffContent(buffer, mimeType)
    if (sniff === 'NOT_RESUME') {
      skipped++
      continue
    }

    await resumeQueue.add({
      buffer,
      fileName,
      mimeType,
      senderNumber: 'imported',
      chatId: 'folder_import',
      chatType: 'PERSONAL',
      receivedAt: new Date(),
      source: 'WHATSAPP',
    })

    processed++
  }

  logger.info({ processed, skipped }, '✅ Folder import complete!')
}

function getMimeType(fileName: string): string {
  const ext = path.extname(fileName).toLowerCase()
  if (ext === '.pdf') return 'application/pdf'
  if (ext === '.docx') return 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
  if (ext === '.doc') return 'application/msword'
  return 'application/octet-stream'
}

// ─── Run from CLI ────────────────────────────────────────────────────────────
const args = process.argv.slice(2)

if (args[0] === '--folder' && args[1]) {
  importFromFolder(args[1]).catch(console.error)
} else if (args[0] && args[0].endsWith('.zip')) {
  importFromZip(args[0]).catch(console.error)
} else {
  console.log(`
Usage:
  Import from WhatsApp ZIP export:
    ts-node src/importer/index.ts /path/to/chat-export.zip

  Import from folder of PDFs:
    ts-node src/importer/index.ts --folder /path/to/resumes/
  `)
}
