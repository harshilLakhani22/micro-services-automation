import Bull, { Queue } from 'bull'
import { config } from '@hr/config'

const queues = new Map<string, Queue>()

export function createQueue<T = unknown>(name: string): Queue<T> {
  if (queues.has(name)) return queues.get(name) as Queue<T>

  const queue = new Bull<T>(name, { redis: config.redis.url })

  queue.on('failed', (job, err) => {
    console.error(`[Queue:${name}] Job ${job.id} failed:`, err.message)
  })

  queues.set(name, queue)
  return queue
}
