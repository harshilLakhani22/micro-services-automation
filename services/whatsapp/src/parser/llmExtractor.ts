import { GoogleGenerativeAI } from '@google/generative-ai'
import { config } from '@hr/config'
import { ParsedResume } from '@hr/types'

const genAI = new GoogleGenerativeAI(config.gemini.apiKey)

const EXTRACTION_PROMPT = `Extract information from this resume and return ONLY valid JSON.

Return this exact JSON structure (use null for missing fields):
{
  "fullName": "",
  "email": null,
  "phone": null,
  "location": null,
  "experienceYears": null,
  "currentRole": null,
  "skills": [],
  "workExperience": [
    { "company": "", "role": "", "duration": "", "description": "" }
  ],
  "education": [
    { "degree": "", "institution": "", "year": "" }
  ],
  "languages": [],
  "summary": null,
  "aiSummary": "Write 2-3 sentences describing this candidate overall: their experience level, key strengths, and what kind of role they suit best."
}

Resume text:
`

export interface ExtractedResume extends ParsedResume {
  aiSummary: string | null
}

// Retry with delay on 429 rate limit
async function sleep(ms: number) {
  return new Promise(resolve => setTimeout(resolve, ms))
}

export async function extractWithLLM(resumeText: string, retries = 3): Promise<ExtractedResume> {
  const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' })
  const truncated = resumeText.slice(0, 8000)

  for (let attempt = 1; attempt <= retries; attempt++) {
    try {
      const result = await model.generateContent(EXTRACTION_PROMPT + truncated)
      const raw = result.response.text()
      const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

      try {
        return JSON.parse(cleaned) as ExtractedResume
      } catch {
        const match = cleaned.match(/\{[\s\S]*\}/)
        if (match) return JSON.parse(match[0]) as ExtractedResume
        throw new Error('Gemini returned invalid JSON')
      }
    } catch (err: any) {
      if (err?.status === 429 && attempt < retries) {
        const waitMs = attempt * 5000 // 5s, 10s, 15s
        console.log(`Rate limited. Waiting ${waitMs/1000}s before retry ${attempt}/${retries}...`)
        await sleep(waitMs)
        continue
      }
      throw err
    }
  }

  throw new Error('Max retries exceeded')
}
