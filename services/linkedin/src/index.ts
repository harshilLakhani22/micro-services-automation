import { logger } from '@hr/utils'
import { LinkedInWorkerBridge } from './bridge'
import { PostManager, ScheduledPost } from './poster/postManager'
import { CandidateFinder, CandidateSearchOpts } from './scraper/candidateFinder'

// Re-export everything
export { LinkedInWorkerBridge } from './bridge'
export { PostManager, ScheduledPost } from './poster/postManager'
export { CandidateFinder, CandidateSearchOpts, CandidateProfile, CandidateSearchResult } from './scraper/candidateFinder'

/**
 * Create a shared bridge + both managers.
 */
export async function createLinkedInService() {
  const bridge = new LinkedInWorkerBridge()
  await bridge.start()
  return {
    bridge,
    poster: new PostManager(bridge),
    finder: new CandidateFinder(bridge),
    close: () => bridge.close(),
  }
}

// ---- CLI for testing ----
if (require.main === module) {
  const action = process.argv[2]

  ;(async () => {
    if (action === 'login-test') {
      const bridge = new LinkedInWorkerBridge()
      await bridge.start()
      await bridge.init(process.env.LINKEDIN_EMAIL!, process.env.LINKEDIN_PASSWORD!, { headless: false })
      const res = await bridge.loginTest()
      logger.info({ res }, 'Login test')
      await bridge.close()

    } else if (action === 'post') {
      const content = process.argv[3]
      if (!content) { console.error('Usage: post "content"'); process.exit(1) }
      const { poster, close } = await createLinkedInService()
      await poster.postNow({ content })
      await close()

    } else if (action === 'search') {
      const keyword = process.argv[3]
      if (!keyword) { console.error('Usage: search "keyword"'); process.exit(1) }
      const { finder, close } = await createLinkedInService()
      const results = await finder.search(keyword, 2)
      console.log(JSON.stringify(results, null, 2))
      await close()

    } else if (action === 'find') {
      // Full pipeline: search + scrape
      const keyword = process.argv[3]
      if (!keyword) { console.error('Usage: find "keyword"'); process.exit(1) }
      const { finder, close } = await createLinkedInService()
      const candidates = await finder.findCandidates({
        keywords: [keyword],
        maxPagesPerKeyword: 2,
        scrapeProfiles: true,
        maxProfilesToScrape: 5,
      })
      console.log(JSON.stringify(candidates, null, 2))
      await close()

    } else if (action === 'connect') {
      const url = process.argv[3]
      const note = process.argv[4]
      if (!url) { console.error('Usage: connect "profileUrl" ["note"]'); process.exit(1) }
      const { finder, close } = await createLinkedInService()
      const res = await finder.connectWith(url, note)
      logger.info({ res }, 'Connect result')
      await close()

    } else {
      console.log(`
LinkedIn Service — Commands:
  login-test                          Test login + screenshot
  post "content"                      Publish a post
  search "keyword"                    Search candidates (quick)
  find "keyword"                      Search + scrape full profiles
  connect "profileUrl" ["note"]       Send connection request
      `)
    }
  })().catch(err => {
    logger.error({ err }, 'Fatal')
    process.exit(1)
  })
}
