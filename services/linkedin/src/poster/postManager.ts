/**
 * Post Manager — schedules and executes LinkedIn posts via the Python worker.
 */

import { LinkedInWorkerBridge } from '../bridge'
import { config } from '@hr/config'
import { logger } from '@hr/utils'

export interface ScheduledPost {
  content: string
  imagePath?: string
  hashtags?: string[]
  scheduledAt?: Date // if omitted, posts immediately
}

export class PostManager {
  private bridge: LinkedInWorkerBridge
  private initialized = false

  constructor(bridge: LinkedInWorkerBridge) {
    this.bridge = bridge
  }

  /**
   * Initialize browser session.
   */
  async init() {
    if (this.initialized) return
    const res = await this.bridge.init(
      config.linkedin.email,
      config.linkedin.password,
      {
        proxy: config.linkedin.proxy,
        headless: config.linkedin.headless ?? false,
      }
    )
    if (!res.ok) throw new Error(`Init failed: ${res.error}`)
    this.initialized = true
    logger.info('PostManager initialized')
  }

  /**
   * Publish a single post now.
   */
  async postNow(post: ScheduledPost): Promise<boolean> {
    await this.init()

    // Build content with hashtags
    let content = post.content
    if (post.hashtags?.length) {
      content += '\n\n' + post.hashtags.map(t => `#${t}`).join(' ')
    }

    logger.info({ contentLen: content.length, hasImage: !!post.imagePath }, 'Publishing post')
    const res = await this.bridge.post(content, post.imagePath)

    if (res.ok) {
      logger.info('Post published successfully')
    } else {
      logger.error({ error: res.error }, 'Post failed')
    }
    return res.ok
  }

  /**
   * Run a batch of posts with random delays between them.
   */
  async runBatch(posts: ScheduledPost[], minGapMs = 4 * 3600_000, maxGapMs = 8 * 3600_000) {
    for (let i = 0; i < posts.length; i++) {
      const post = posts[i]
      logger.info({ index: i + 1, total: posts.length }, 'Processing post')

      // If scheduledAt is set and in the future, wait
      if (post.scheduledAt) {
        const waitMs = post.scheduledAt.getTime() - Date.now()
        if (waitMs > 0) {
          logger.info({ waitMin: Math.round(waitMs / 60000) }, 'Waiting for scheduled time')
          await sleep(waitMs)
        }
      }

      const ok = await this.postNow(post)
      if (!ok) {
        logger.warn({ index: i + 1 }, 'Skipping failed post, continuing batch')
      }

      // Random gap before next post
      if (i < posts.length - 1) {
        const gap = minGapMs + Math.random() * (maxGapMs - minGapMs)
        logger.info({ gapHours: (gap / 3600000).toFixed(1) }, 'Waiting before next post')
        await sleep(gap)
      }
    }
    logger.info('Batch complete')
  }

  async close() {
    await this.bridge.close()
    this.initialized = false
  }
}

function sleep(ms: number) {
  return new Promise(r => setTimeout(r, ms))
}
