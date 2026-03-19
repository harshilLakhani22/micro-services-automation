import { JobInput, GeneratedPost } from './types'
import { generatePostText } from './textGenerator'
import { generatePostImage, generateAllTemplates, AVAILABLE_TEMPLATES } from './imageGenerator'
import { logger } from '@hr/utils'

export async function generateJobPost(job: JobInput, templateId?: string): Promise<GeneratedPost> {
  logger.info({ title: job.title, templateId }, 'Generating job post content...')

  const [textResult, imageResult] = await Promise.all([
    generatePostText(job),
    generatePostImage(job, templateId),
  ])

  logger.info({ imagePath: imageResult.imagePath }, 'Job post generated ✅')

  return {
    linkedinText: textResult.linkedinText,
    whatsappText: textResult.whatsappText,
    imageBase64: imageResult.imageBase64,
    imagePath: imageResult.imagePath,
  }
}

export { generatePostImage, generateAllTemplates, AVAILABLE_TEMPLATES } from './imageGenerator'
export { JobInput, GeneratedPost } from './types'
