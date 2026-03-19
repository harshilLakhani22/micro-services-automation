import { config } from '@hr/config'
import { logger } from '@hr/utils'

export async function runLinkedInScraper(searchQuery: string): Promise<any[]> {
  const { ApifyClient } = await import('apify-client')
  const client = new ApifyClient({ token: config.apify.token })

  logger.info({ searchQuery }, 'Starting LinkedIn scrape via Apify')

  const run = await client.actor(config.apify.linkedinActorId).call({
    searchQuery,
    maxResults: 50,
  })

  const { items } = await client.dataset(run.defaultDatasetId).listItems()
  return items
}
