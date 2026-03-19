import dotenv from 'dotenv'
import path from 'path'

dotenv.config({ path: path.resolve(__dirname, '../../../.env') })

const required = ['DATABASE_URL', 'REDIS_URL']
for (const key of required) {
  if (!process.env[key]) {
    throw new Error(`[Config] Missing required environment variable: ${key}`)
  }
}

export const config = {
  env: process.env.NODE_ENV || 'development',
  port: parseInt(process.env.PORT || '3000', 10),
  apiSecret: process.env.API_SECRET || 'change-me',
  db: { url: process.env.DATABASE_URL! },
  redis: { url: process.env.REDIS_URL! },
  anthropic: { apiKey: process.env.ANTHROPIC_API_KEY || '' },
  gemini: { apiKey: process.env.GEMINI_API_KEY || '' },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
  },
  storage: {
    bucket: process.env.S3_BUCKET || 'hr-resumes',
    region: process.env.S3_REGION || 'ap-south-1',
    accessKey: process.env.S3_ACCESS_KEY || '',
    secretKey: process.env.S3_SECRET_KEY || '',
  },
  whatsapp: {
    sessionPath: process.env.WA_SESSION_PATH || './wa-session',
    businessToken: process.env.WA_BUSINESS_TOKEN || '',
    phoneNumberId: process.env.WA_PHONE_NUMBER_ID || '',
    webhookSecret: process.env.WA_WEBHOOK_SECRET || '',
  },
  apify: {
    token: process.env.APIFY_API_TOKEN || '',
    linkedinActorId: process.env.LINKEDIN_ACTOR_ID || '',
  },
  linkedin: {
    clientId: process.env.LINKEDIN_CLIENT_ID || '',
    clientSecret: process.env.LINKEDIN_CLIENT_SECRET || '',
    email: process.env.LINKEDIN_EMAIL || '',
    password: process.env.LINKEDIN_PASSWORD || '',
    proxy: process.env.LINKEDIN_PROXY || '',
    headless: process.env.LINKEDIN_HEADLESS === 'true',
  },
  sendgrid: {
    apiKey: process.env.SENDGRID_API_KEY || '',
    from: process.env.EMAIL_FROM || 'hr@company.com',
  },
  emailScraper: {
    imapHost: process.env.IMAP_HOST || 'imap.gmail.com',
    imapPort: parseInt(process.env.IMAP_PORT || '993', 10),
    imapUser: process.env.IMAP_USER || '',
    imapPassword: process.env.IMAP_PASSWORD || '',
    pollIntervalMs: parseInt(process.env.EMAIL_POLL_INTERVAL_MS || '120000', 10), // 2 minutes
    maxAttachmentSizeMB: parseInt(process.env.EMAIL_MAX_ATTACHMENT_MB || '15', 10),
  },
} as const

export type Config = typeof config
