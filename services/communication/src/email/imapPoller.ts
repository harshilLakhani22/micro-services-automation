import { ImapFlow, FetchMessageObject } from 'imapflow'
import { simpleParser, ParsedMail } from 'mailparser'
import { config } from '@hr/config'
import { logger, createQueue } from '@hr/utils'
import { ResumeJob } from '@hr/types'
import * as crypto from 'crypto'
import * as fs from 'fs'
import * as path from 'path'

// ─── Constants ────────────────────────────────────────────────────
const RESUME_MIMES: Record<string, string> = {
    'application/pdf': 'pdf',
    'application/vnd.openxmlformats-officedocument.wordprocessingml.document': 'docx',
    'application/msword': 'doc',
    'image/jpeg': 'image',
    'image/png': 'image',
    'image/webp': 'image',
}

const SKIP_EXTENSIONS = ['.zip', '.rar', '.exe', '.dmg', '.mp4', '.mp3', '.avi', '.mov', '.csv', '.xls', '.xlsx']

// How many emails to fetch per poll cycle (prevents timeout on large inboxes)
const BATCH_SIZE = 5

// State file to track last processed UID across restarts
const STATE_FILE = path.join(__dirname, '../../.email-poller-state.json')

// ─── Queue ────────────────────────────────────────────────────────
const resumeQueue = createQueue<ResumeJob>('resume-processing')

// ─── State ────────────────────────────────────────────────────────
let isRunning = false
let pollTimer: ReturnType<typeof setInterval> | null = null
let consecutiveFailures = 0
const processedHashes = new Set<string>() // In-memory dedup for current session

// ─── State Persistence ────────────────────────────────────────────
interface PollerState {
    lastSeenUid: number
    processedHashes: string[]
}

function loadState(): PollerState {
    try {
        if (fs.existsSync(STATE_FILE)) {
            const data = JSON.parse(fs.readFileSync(STATE_FILE, 'utf-8'))
            if (data.processedHashes) {
                data.processedHashes.forEach((h: string) => processedHashes.add(h))
            }
            return data
        }
    } catch {
        logger.warn('Could not load poller state, starting fresh')
    }
    return { lastSeenUid: 0, processedHashes: [] }
}

function saveState(state: PollerState): void {
    try {
        const hashes = Array.from(processedHashes).slice(-500)
        fs.writeFileSync(STATE_FILE, JSON.stringify({ ...state, processedHashes: hashes }, null, 2))
    } catch {
        logger.warn('Could not save poller state')
    }
}

// ─── Public API ───────────────────────────────────────────────────
export async function startEmailPoller(): Promise<void> {
    const { imapHost, imapUser, imapPassword, pollIntervalMs } = config.emailScraper

    if (!imapUser || !imapPassword || imapHost === 'your_imap_host') {
        logger.warn('Email scraper not configured — set IMAP_HOST, IMAP_USER, IMAP_PASSWORD in .env')
        return
    }

    logger.info({ imapUser, imapHost, pollIntervalMs: pollIntervalMs / 1000 + 's' }, '📧 Starting email resume poller')

    loadState()

    // Non-blocking first poll — don't crash service on failure
    pollSafe()

    pollTimer = setInterval(pollSafe, pollIntervalMs)
    isRunning = true
}

export function stopEmailPoller(): void {
    if (pollTimer) {
        clearInterval(pollTimer)
        pollTimer = null
    }
    isRunning = false
    logger.info('Email poller stopped')
}

// ─── Safe Poll Wrapper (never crashes the service) ────────────────
async function pollSafe(): Promise<void> {
    try {
        await pollOnce()
        consecutiveFailures = 0
    } catch (err: any) {
        consecutiveFailures++
        logger.error(
            { err: err.message, consecutiveFailures },
            `Email poller failed (attempt ${consecutiveFailures})`
        )

        if (consecutiveFailures >= 5) {
            logger.error('⚠️ Email poller has failed 5 times in a row — check IMAP credentials and network')
        }
    }
}

// ─── Core Poll Logic ──────────────────────────────────────────────
async function pollOnce(): Promise<void> {
    const { imapHost, imapUser, imapPassword, imapPort } = config.emailScraper
    const state = loadState()

    const client = new ImapFlow({
        host: imapHost,
        port: imapPort,
        secure: true,
        tls: { rejectUnauthorized: false },
        auth: { user: imapUser, pass: imapPassword },
        logger: false,
        connectionTimeout: 30000,
        socketTimeout: 120000, // 2 min — more headroom for large attachments
        disableCompression: true,
    })

    try {
        logger.info('Connecting to IMAP...')
        await client.connect()
        logger.info('Connected to IMAP server')

        const lock = await client.getMailboxLock('INBOX')
        logger.info('INBOX lock acquired')

        try {
            // Step 1: Search for UNSEEN UIDs only (lightweight — no body download)
            const unseenUids = await client.search({ seen: false }, { uid: true })

            if (!unseenUids || unseenUids.length === 0) {
                logger.info('No new unread emails found')
                return
            }

            logger.info({ total: unseenUids.length }, 'Found unread emails')

            // Step 2: Filter to new UIDs and batch
            const newUids = unseenUids
                .filter(uid => uid > state.lastSeenUid)
                .sort((a, b) => a - b)
                .slice(0, BATCH_SIZE)

            if (newUids.length === 0) {
                logger.info('No new UIDs beyond last checkpoint')
                return
            }

            logger.info({ batch: newUids.length, uids: newUids }, 'Processing batch')

            // Step 3: Fetch envelopes + bodyStructure first (fast, no body)
            const envelopes = client.fetch(
                { uid: newUids.join(',') },
                { envelope: true, uid: true, bodyStructure: true }
            )

            const uidsWithAttachments: number[] = []
            const uidsWithoutAttachments: number[] = []

            for await (const msg of envelopes) {
                if (hasAttachmentParts(msg)) {
                    uidsWithAttachments.push(msg.uid)
                } else {
                    uidsWithoutAttachments.push(msg.uid)
                }
            }

            // Mark no-attachment emails as seen immediately
            for (const uid of uidsWithoutAttachments) {
                await client.messageFlagsAdd({ uid }, ['\\Seen'], { uid: true })
            }
            if (uidsWithoutAttachments.length > 0) {
                logger.info({ count: uidsWithoutAttachments.length }, 'Marked non-attachment emails as seen')
            }

            if (uidsWithAttachments.length === 0) {
                logger.info('No emails with attachments in this batch')
                state.lastSeenUid = Math.max(...newUids, state.lastSeenUid)
                saveState(state)
                return
            }

            // Step 4: Fetch full source ONE AT A TIME (prevents timeout)
            let processedCount = 0

            for (const uid of uidsWithAttachments) {
                logger.info({ uid }, 'Downloading email stream for parsing...')
                try {
                    const dummyMsg = { uid } as FetchMessageObject
                    await processMessage(client, dummyMsg)
                    processedCount++
                } catch (err: any) {
                    logger.error({ err: err.message, uid }, 'Failed to process email — skipping')
                    try {
                        await client.messageFlagsAdd({ uid }, ['\\Seen'], { uid: true })
                    } catch { }
                }
            }

            // Update checkpoint
            state.lastSeenUid = Math.max(...newUids, state.lastSeenUid)
            saveState(state)

            logger.info({ processed: processedCount, batch: newUids.length }, '📧 Poll cycle complete')

        } finally {
            logger.info('Releasing INBOX lock...')
            lock.release()
        }

        await client.logout()
        logger.info('Logged out safely')
    } catch (err: any) {
        logger.error({ err: err.message }, 'Email poller error')
        try { await client.logout() } catch { }
    }
}

// ─── Check if message has attachment parts from bodyStructure ──────
function hasAttachmentParts(msg: any): boolean {
    try {
        const structure = msg.bodyStructure
        if (!structure) return true // Can't tell → assume yes
        return checkParts(structure)
    } catch {
        return true
    }
}

function checkParts(part: any): boolean {
    if (!part) return false
    if (part.disposition === 'attachment') return true

    const type = `${part.type || ''}/${part.subtype || ''}`.toLowerCase()
    if (RESUME_MIMES[type]) return true

    if (part.childNodes && Array.isArray(part.childNodes)) {
        return part.childNodes.some((child: any) => checkParts(child))
    }
    return false
}

// ─── Process a single email ───────────────────────────────────────
async function processMessage(client: ImapFlow, msg: FetchMessageObject): Promise<void> {
    const maxSizeMB = config.emailScraper.maxAttachmentSizeMB
    const maxSizeBytes = maxSizeMB * 1024 * 1024

    if (!msg.source) {
        await client.messageFlagsAdd({ uid: msg.uid }, ['\\Seen'], { uid: true })
        return
    }

    const parsed = await simpleParser(msg.source as any) as ParsedMail

    if (!parsed.attachments || parsed.attachments.length === 0) {
        await client.messageFlagsAdd({ uid: msg.uid }, ['\\Seen'], { uid: true })
        return
    }

    const senderEmail = parsed.from?.value?.[0]?.address || 'unknown@email.com'
    const subject = parsed.subject || 'No Subject'

    logger.info({ from: senderEmail, subject, attachments: parsed.attachments.length }, 'Processing attachments')

    for (const attachment of parsed.attachments) {
        const fileName = attachment.filename || 'attachment'
        const mimeType = attachment.contentType || ''
        const size = attachment.size || 0

        if (!isResumeMime(mimeType, fileName)) {
            logger.debug({ fileName, mimeType }, 'Skipping non-resume attachment')
            continue
        }

        if (size > maxSizeBytes) {
            logger.warn({ fileName, sizeMB: (size / 1024 / 1024).toFixed(1), maxSizeMB }, 'Skipping oversized attachment')
            continue
        }

        if (size < 1024) {
            logger.debug({ fileName, size }, 'Skipping tiny attachment (<1KB)')
            continue
        }

        // Dedup: hash attachment content
        const hash = crypto.createHash('sha256').update(attachment.content).digest('hex').slice(0, 16)
        if (processedHashes.has(hash)) {
            logger.info({ fileName, hash }, 'Skipping duplicate attachment (already processed)')
            continue
        }
        processedHashes.add(hash)

        await resumeQueue.add({
            buffer: attachment.content as any,
            fileName,
            mimeType,
            senderNumber: senderEmail,
            chatId: `email:${senderEmail}`,
            chatType: 'PERSONAL',
            receivedAt: parsed.date || new Date(),
            source: 'EMAIL',
        })

        logger.info({ fileName, from: senderEmail, sizeMB: (size / 1024 / 1024).toFixed(1), hash }, '📧 Resume queued from email')
    }

    await client.messageFlagsAdd({ uid: msg.uid }, ['\\Seen'], { uid: true })
}

// ─── MIME check ───────────────────────────────────────────────────
function isResumeMime(mimeType: string, fileName: string): boolean {
    if (RESUME_MIMES[mimeType]) return true

    const ext = fileName.toLowerCase().split('.').pop()
    if (ext && ['pdf', 'docx', 'doc'].includes(ext)) return true

    if (SKIP_EXTENSIONS.some(skip => fileName.toLowerCase().endsWith(skip))) return false

    return false
}
