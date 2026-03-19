/**
 * PM2 Ecosystem Configuration for HR Automation
 *
 * Usage:
 *   npm run pm2:start    — Start all services
 *   npm run pm2:stop     — Stop all services
 *   npm run pm2:logs     — View combined logs
 *   npm run pm2:status   — Check process health
 *   npm run pm2:restart  — Restart all services
 */
module.exports = {
    apps: [
        {
            name: 'hr-api',
            cwd: './services/api',
            script: 'npx',
            args: 'ts-node src/index.ts',
            env: {
                NODE_ENV: 'production',
            },
            // Graceful shutdown
            kill_timeout: 5000,
            // Auto-restart
            max_restarts: 10,
            restart_delay: 2000,
            // Logs
            error_file: './logs/api-error.log',
            out_file: './logs/api-out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
        },
        {
            name: 'hr-whatsapp',
            cwd: './services/whatsapp',
            script: 'npx',
            args: 'ts-node -r tsconfig-paths/register src/index.ts',
            env: {
                NODE_ENV: 'production',
            },
            // Give WhatsApp extra time for graceful shutdown (session save)
            kill_timeout: 10000,
            // Auto-restart with more patience
            max_restarts: 20,
            restart_delay: 5000,
            // Logs
            error_file: './logs/whatsapp-error.log',
            out_file: './logs/whatsapp-out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
        },
        {
            name: 'hr-job-posting',
            cwd: './services/job-posting',
            script: 'npx',
            args: 'ts-node -r tsconfig-paths/register src/index.ts',
            env: {
                NODE_ENV: 'production',
            },
            kill_timeout: 5000,
            max_restarts: 10,
            restart_delay: 2000,
            error_file: './logs/job-posting-error.log',
            out_file: './logs/job-posting-out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
        },
        {
            name: 'hr-shortlisting',
            cwd: './services/shortlisting',
            script: 'npx',
            args: 'ts-node src/index.ts',
            env: {
                NODE_ENV: 'production',
            },
            kill_timeout: 5000,
            max_restarts: 10,
            restart_delay: 2000,
            error_file: './logs/shortlisting-error.log',
            out_file: './logs/shortlisting-out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
        },
        {
            name: 'hr-communication',
            cwd: './services/communication',
            script: 'npx',
            args: 'ts-node src/index.ts',
            env: {
                NODE_ENV: 'production',
            },
            kill_timeout: 5000,
            max_restarts: 10,
            restart_delay: 2000,
            error_file: './logs/communication-error.log',
            out_file: './logs/communication-out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
        },
        {
            name: 'hr-linkedin',
            cwd: './services/linkedin',
            script: 'npx',
            args: 'ts-node src/index.ts',
            env: {
                NODE_ENV: 'production',
            },
            kill_timeout: 5000,
            max_restarts: 10,
            restart_delay: 2000,
            error_file: './logs/linkedin-error.log',
            out_file: './logs/linkedin-out.log',
            merge_logs: true,
            log_date_format: 'YYYY-MM-DD HH:mm:ss',
        },
    ],
}
