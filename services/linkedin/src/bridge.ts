/**
 * Python Worker Bridge
 * Spawns Camoufox Python worker, communicates via JSON stdin/stdout.
 */

import { spawn, ChildProcess } from 'child_process'
import { EventEmitter } from 'events'
import { randomUUID } from 'crypto'
import path from 'path'
import { logger } from '@hr/utils'

const WORKER_PATH = path.resolve(__dirname, '..', 'automation', 'worker.py')
const PYTHON = process.env.PYTHON_BIN || path.resolve(__dirname, '..', 'automation', 'venv', 'bin', 'python3')

interface WorkerResponse {
  id: string
  ok: boolean
  data?: any
  error?: string
  status?: string
}

type Pending = {
  resolve: (res: WorkerResponse) => void
  reject: (err: Error) => void
  timer: NodeJS.Timeout
}

export class LinkedInWorkerBridge extends EventEmitter {
  private proc: ChildProcess | null = null
  private pending = new Map<string, Pending>()
  private buffer = ''
  private ready = false

  async start(): Promise<void> {
    return new Promise((resolve, reject) => {
      logger.info({ worker: WORKER_PATH }, 'Spawning LinkedIn worker')
      this.proc = spawn(PYTHON, [WORKER_PATH], {
        stdio: ['pipe', 'pipe', 'pipe'],
        cwd: path.dirname(WORKER_PATH),
      })

      this.proc.stdout!.on('data', (chunk: Buffer) => {
        this.buffer += chunk.toString()
        const lines = this.buffer.split('\n')
        this.buffer = lines.pop() || ''
        for (const line of lines) {
          if (!line.trim()) continue
          try {
            const msg: WorkerResponse = JSON.parse(line)
            if (msg.id === '_ready') {
              this.ready = true
              logger.info('LinkedIn worker ready')
              resolve()
              continue
            }
            const p = this.pending.get(msg.id)
            if (p) {
              clearTimeout(p.timer)
              this.pending.delete(msg.id)
              p.resolve(msg)
            }
          } catch {
            logger.warn({ line }, 'Non-JSON from worker')
          }
        }
      })

      this.proc.stderr!.on('data', (chunk: Buffer) => {
        const t = chunk.toString().trim()
        if (t) logger.debug({ src: 'python' }, t)
      })

      this.proc.on('exit', (code) => {
        logger.warn({ code }, 'Worker exited')
        this.ready = false
        this.proc = null
        for (const [, p] of this.pending) {
          clearTimeout(p.timer)
          p.reject(new Error(`Worker exited (code ${code})`))
        }
        this.pending.clear()
      })

      this.proc.on('error', reject)
      setTimeout(() => { if (!this.ready) reject(new Error('Worker startup timeout')) }, 30000)
    })
  }

  async send(action: string, payload: Record<string, any> = {}, timeoutMs = 120000): Promise<WorkerResponse> {
    if (!this.proc || !this.ready) throw new Error('Worker not running')
    const id = randomUUID()
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id)
        reject(new Error(`Timeout: ${action} (${timeoutMs}ms)`))
      }, timeoutMs)
      this.pending.set(id, { resolve, reject, timer })
      this.proc!.stdin!.write(JSON.stringify({ id, action, payload }) + '\n')
    })
  }

  // ---- Convenience methods ----

  async init(email: string, password: string, opts?: { proxy?: string; headless?: boolean }) {
    return this.send('init', { email, password, ...opts }, 180000)
  }

  async post(content: string, imagePath?: string) {
    return this.send('post', { content, imagePath }, 120000)
  }

  async searchCandidates(keyword: string, maxPages = 3) {
    return this.send('search', { keyword, maxPages }, 180000)
  }

  async scrapeProfile(profileUrl: string) {
    return this.send('scrape_profile', { profileUrl }, 60000)
  }

  async connect(profileUrl: string, note?: string) {
    return this.send('connect', { profileUrl, note }, 60000)
  }

  async message(profileUrl: string, message: string) {
    return this.send('message', { profileUrl, message }, 60000)
  }

  async loginTest() {
    return this.send('login_test')
  }

  async close() {
    if (!this.proc) return
    try { await this.send('close', {}, 10000) } catch {}
    this.proc.kill()
    this.proc = null
    this.ready = false
  }
}
