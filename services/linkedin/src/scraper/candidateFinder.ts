/**
 * Candidate Finder — searches LinkedIn, scrapes profiles, manages pipeline.
 * Replaces the Apify-based approach with our own Camoufox automation.
 */

import { LinkedInWorkerBridge } from '../bridge'
import { config } from '@hr/config'
import { logger } from '@hr/utils'

export interface CandidateSearchResult {
  profileUrl: string
  name: string | null
  headline: string | null
  location: string | null
}

export interface CandidateProfile {
  profileUrl: string
  name: string | null
  headline: string | null
  location: string | null
  about: string | null
  currentCompany: string | null
  experience: { role: string; company: string | null; duration: string | null }[]
  education: { institution: string; degree: string | null; year: string | null }[]
  skills: string[]
  connectionDegree: string | null
}

export interface CandidateSearchOpts {
  keywords: string[]
  maxPagesPerKeyword?: number
  scrapeProfiles?: boolean       // scrape full profiles after search
  maxProfilesToScrape?: number   // limit full scrapes
  delayBetweenScrapes?: number   // ms between profile scrapes
}

export class CandidateFinder {
  private bridge: LinkedInWorkerBridge
  private initialized = false

  constructor(bridge: LinkedInWorkerBridge) {
    this.bridge = bridge
  }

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
  }

  /**
   * Search LinkedIn for candidates matching keywords.
   */
  async search(keyword: string, maxPages = 3): Promise<CandidateSearchResult[]> {
    await this.init()
    logger.info({ keyword, maxPages }, 'Searching candidates')

    const res = await this.bridge.searchCandidates(keyword, maxPages)
    if (!res.ok) {
      logger.error({ error: res.error }, 'Search failed')
      return []
    }

    const profiles: CandidateSearchResult[] = res.data?.profiles || []
    logger.info({ count: profiles.length, keyword }, 'Search complete')
    return profiles
  }

  /**
   * Scrape full profile details for a candidate.
   */
  async getProfile(profileUrl: string): Promise<CandidateProfile | null> {
    await this.init()
    logger.info({ profileUrl }, 'Scraping profile')

    const res = await this.bridge.scrapeProfile(profileUrl)
    if (!res.ok) {
      logger.error({ error: res.error, profileUrl }, 'Profile scrape failed')
      return null
    }
    return res.data?.profile || null
  }

  /**
   * Full pipeline: search multiple keywords → scrape top profiles → return enriched candidates.
   */
  async findCandidates(opts: CandidateSearchOpts): Promise<CandidateProfile[]> {
    const {
      keywords,
      maxPagesPerKeyword = 3,
      scrapeProfiles = true,
      maxProfilesToScrape = 20,
      delayBetweenScrapes = 8000,
    } = opts

    // Step 1: Search all keywords, collect unique profiles
    const seen = new Set<string>()
    const searchResults: CandidateSearchResult[] = []

    for (const kw of keywords) {
      const results = await this.search(kw, maxPagesPerKeyword)
      for (const r of results) {
        if (r.profileUrl && !seen.has(r.profileUrl)) {
          seen.add(r.profileUrl)
          searchResults.push(r)
        }
      }
      // Delay between searches
      await sleep(randomBetween(5000, 12000))
    }

    logger.info({ total: searchResults.length, keywords: keywords.length }, 'Search phase complete')

    if (!scrapeProfiles) {
      return searchResults.map(r => ({
        ...r,
        about: null,
        currentCompany: null,
        experience: [],
        education: [],
        skills: [],
        connectionDegree: null,
      }))
    }

    // Step 2: Scrape top profiles
    const toScrape = searchResults.slice(0, maxProfilesToScrape)
    const enriched: CandidateProfile[] = []

    for (let i = 0; i < toScrape.length; i++) {
      const r = toScrape[i]
      logger.info({ index: i + 1, total: toScrape.length, url: r.profileUrl }, 'Scraping')

      const profile = await this.getProfile(r.profileUrl)
      if (profile) enriched.push(profile)

      // Random delay between scrapes (human-like)
      if (i < toScrape.length - 1) {
        await sleep(randomBetween(delayBetweenScrapes, delayBetweenScrapes * 2))
      }
    }

    logger.info({ enriched: enriched.length }, 'Candidate pipeline complete')
    return enriched
  }

  /**
   * Send connection request to a candidate.
   */
  async connectWith(profileUrl: string, note?: string) {
    await this.init()
    return this.bridge.connect(profileUrl, note)
  }

  /**
   * Send a message to a connected candidate.
   */
  async messageTo(profileUrl: string, message: string) {
    await this.init()
    return this.bridge.message(profileUrl, message)
  }
}

function sleep(ms: number) { return new Promise(r => setTimeout(r, ms)) }
function randomBetween(min: number, max: number) { return min + Math.random() * (max - min) }
