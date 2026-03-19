import fs from 'fs'
import path from 'path'
import { logger } from '@hr/utils'
import { config } from '@hr/config'

const SESSION_DIR = path.resolve(config.whatsapp.sessionPath)
const BACKUP_DIR = path.resolve(config.whatsapp.sessionPath + '-backups')
const MAX_BACKUPS = 3
const BACKUP_INTERVAL_MS = 30 * 60 * 1000 // 30 minutes

let backupTimer: NodeJS.Timeout | null = null

/**
 * Copy a directory recursively
 */
function copyDirSync(src: string, dest: string): void {
    if (!fs.existsSync(src)) return
    fs.mkdirSync(dest, { recursive: true })

    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
        const srcPath = path.join(src, entry.name)
        const destPath = path.join(dest, entry.name)
        if (entry.isDirectory()) {
            copyDirSync(srcPath, destPath)
        } else {
            fs.copyFileSync(srcPath, destPath)
        }
    }
}

/**
 * Remove a directory recursively
 */
function rmDirSync(dir: string): void {
    if (!fs.existsSync(dir)) return
    fs.rmSync(dir, { recursive: true, force: true })
}

/**
 * Create a timestamped backup of the session folder.
 * Keeps only the last MAX_BACKUPS copies.
 */
export function createSessionBackup(): boolean {
    try {
        if (!fs.existsSync(SESSION_DIR)) {
            logger.warn('No session directory found — skipping backup')
            return false
        }

        // Check the session dir actually has files
        const files = fs.readdirSync(SESSION_DIR)
        if (files.length === 0) {
            logger.warn('Session directory is empty — skipping backup')
            return false
        }

        fs.mkdirSync(BACKUP_DIR, { recursive: true })

        const timestamp = Date.now()
        const backupPath = path.join(BACKUP_DIR, `backup-${timestamp}`)
        copyDirSync(SESSION_DIR, backupPath)

        // Prune old backups — keep only the latest MAX_BACKUPS
        const allBackups = fs.readdirSync(BACKUP_DIR)
            .filter(name => name.startsWith('backup-'))
            .sort()
            .reverse()

        for (let i = MAX_BACKUPS; i < allBackups.length; i++) {
            const oldBackup = path.join(BACKUP_DIR, allBackups[i])
            rmDirSync(oldBackup)
            logger.info({ deleted: allBackups[i] }, 'Pruned old session backup')
        }

        logger.info({ backupPath, totalBackups: Math.min(allBackups.length, MAX_BACKUPS) },
            'Session backup created successfully')
        return true
    } catch (err) {
        logger.error({ err }, 'Failed to create session backup')
        return false
    }
}

/**
 * Try to restore the session from the most recent backup.
 * Returns true if a backup was restored.
 */
export function restoreSessionFromBackup(): boolean {
    try {
        if (!fs.existsSync(BACKUP_DIR)) {
            logger.info('No backup directory found — fresh start required')
            return false
        }

        const allBackups = fs.readdirSync(BACKUP_DIR)
            .filter(name => name.startsWith('backup-'))
            .sort()
            .reverse()

        if (allBackups.length === 0) {
            logger.info('No backups available — fresh start required')
            return false
        }

        const latestBackup = path.join(BACKUP_DIR, allBackups[0])
        const backupFiles = fs.readdirSync(latestBackup)

        if (backupFiles.length === 0) {
            logger.warn('Latest backup is empty — cannot restore')
            return false
        }

        // Wipe the corrupted session and restore from backup
        rmDirSync(SESSION_DIR)
        copyDirSync(latestBackup, SESSION_DIR)

        logger.info({ restored: allBackups[0], files: backupFiles.length },
            '✅ Session restored from backup — no QR scan needed')
        return true
    } catch (err) {
        logger.error({ err }, 'Failed to restore session from backup')
        return false
    }
}

/**
 * Check if the session directory is healthy (exists and has key files)
 */
export function isSessionHealthy(): boolean {
    if (!fs.existsSync(SESSION_DIR)) return false

    const files = fs.readdirSync(SESSION_DIR)
    // A valid Baileys session should have creds.json at minimum
    return files.some(f => f.includes('creds'))
}

/**
 * Start the automatic backup timer
 */
export function startBackupSchedule(): void {
    // Take an immediate backup on startup (if session exists)
    if (isSessionHealthy()) {
        createSessionBackup()
    }

    backupTimer = setInterval(() => {
        if (isSessionHealthy()) {
            createSessionBackup()
        }
    }, BACKUP_INTERVAL_MS)

    logger.info({ intervalMinutes: BACKUP_INTERVAL_MS / 60000 },
        'Session backup schedule started')
}

/**
 * Stop the backup timer (for graceful shutdown)
 */
export function stopBackupSchedule(): void {
    if (backupTimer) {
        clearInterval(backupTimer)
        backupTimer = null
    }
}
