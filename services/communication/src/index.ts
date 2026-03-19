import { config } from '@hr/config'
import { logger } from '@hr/utils'
import { startEmailPoller, stopEmailPoller } from './email/imapPoller'

async function main() {
    logger.info('📧 Communication service starting...')

    // Start email resume poller
    try {
        await startEmailPoller()
    } catch (err: any) {
        logger.error({ err: err.message }, 'Failed to start email poller')
    }

    // Graceful shutdown
    const shutdown = async (signal: string) => {
        logger.info({ signal }, 'Shutting down communication service...')
        stopEmailPoller()
        process.exit(0)
    }

    process.on('SIGTERM', () => shutdown('SIGTERM'))
    process.on('SIGINT', () => shutdown('SIGINT'))
}

main().catch((err) => {
    logger.error({ err }, 'Communication service failed to start')
    process.exit(1)
})
