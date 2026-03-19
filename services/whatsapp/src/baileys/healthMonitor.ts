import { logger } from '@hr/utils'

export type ConnectionState = 'disconnected' | 'connecting' | 'connected'

interface HealthStats {
    state: ConnectionState
    connectedAt: Date | null
    lastDisconnectedAt: Date | null
    reconnectionCount: number
    uptimeSeconds: number
    processUptimeSeconds: number
}

let currentState: ConnectionState = 'disconnected'
let connectedAt: Date | null = null
let lastDisconnectedAt: Date | null = null
let reconnectionCount = 0
const processStartedAt = new Date()

let disconnectWarningTimer: NodeJS.Timeout | null = null
const DISCONNECT_WARNING_MS = 5 * 60 * 1000 // 5 minutes

/**
 * Update the WhatsApp connection state
 */
export function setConnectionState(state: ConnectionState): void {
    const prevState = currentState
    currentState = state

    if (state === 'connected') {
        connectedAt = new Date()

        if (prevState === 'disconnected' || prevState === 'connecting') {
            if (reconnectionCount > 0) {
                logger.info({ reconnectionCount }, 'WhatsApp reconnected successfully')
            }
        }

        // Clear any disconnect warning timer
        if (disconnectWarningTimer) {
            clearTimeout(disconnectWarningTimer)
            disconnectWarningTimer = null
        }
    }

    if (state === 'disconnected') {
        lastDisconnectedAt = new Date()
        reconnectionCount++

        // Set a warning timer
        disconnectWarningTimer = setTimeout(() => {
            if (currentState === 'disconnected') {
                logger.warn({
                    disconnectedFor: '5+ minutes',
                    reconnectionCount,
                }, '⚠️ WhatsApp has been disconnected for over 5 minutes!')
            }
        }, DISCONNECT_WARNING_MS)
    }

    if (state === 'connecting') {
        logger.info({ attempt: reconnectionCount }, 'WhatsApp connecting...')
    }
}

/**
 * Get current health statistics for the /health endpoint
 */
export function getHealthStats(): HealthStats {
    const now = new Date()
    const uptimeSeconds = connectedAt && currentState === 'connected'
        ? Math.floor((now.getTime() - connectedAt.getTime()) / 1000)
        : 0
    const processUptimeSeconds = Math.floor((now.getTime() - processStartedAt.getTime()) / 1000)

    return {
        state: currentState,
        connectedAt,
        lastDisconnectedAt,
        reconnectionCount,
        uptimeSeconds,
        processUptimeSeconds,
    }
}

/**
 * Cleanup timers on shutdown
 */
export function stopHealthMonitor(): void {
    if (disconnectWarningTimer) {
        clearTimeout(disconnectWarningTimer)
        disconnectWarningTimer = null
    }
}
