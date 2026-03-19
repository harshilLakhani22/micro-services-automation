import { GoogleGenerativeAI } from '@google/generative-ai'
import { config } from '@hr/config'
import { logger } from '@hr/utils'

const genAI = new GoogleGenerativeAI(config.gemini.apiKey)

export interface ScoreResult {
    score: number
    reasoning: string
    skillsMatched: string[]
    skillsMissing: string[]
}

export interface JobRequirementInput {
    title: string
    description: string
    skills: string[]
    experienceMin: number
    experienceMax: number
    location: string | null
}

export interface CandidateInput {
    fullName: string
    skills: string[]
    experienceYears: number | null
    currentRole: string | null
    location: string | null
    summary: string | null
    aiSummary: string | null
    workExperience: any
    education: any
}

const SCORING_PROMPT = `You are an expert HR recruiter. Score this candidate against the job requirement.

Return ONLY valid JSON in this exact format:
{
  "score": <0-100 integer>,
  "reasoning": "<2-3 sentences explaining the score>",
  "skillsMatched": ["skill1", "skill2"],
  "skillsMissing": ["skill3"]
}

Scoring criteria:
- Skills match: 50% weight (how many required skills does the candidate have)
- Experience match: 25% weight (is their experience within the required range)
- Role relevance: 15% weight (is their current/past role relevant to this job)
- Location match: 10% weight (same city/region preferred)

Job Requirement:
Title: {JOB_TITLE}
Description: {JOB_DESC}
Required Skills: {JOB_SKILLS}
Experience: {JOB_EXP_MIN}-{JOB_EXP_MAX} years
Location: {JOB_LOCATION}

Candidate:
Name: {CAND_NAME}
Current Role: {CAND_ROLE}
Experience: {CAND_EXP} years
Skills: {CAND_SKILLS}
Location: {CAND_LOCATION}
Summary: {CAND_SUMMARY}
`

async function sleep(ms: number) {
    return new Promise(resolve => setTimeout(resolve, ms))
}

export async function scoreCandidate(
    job: JobRequirementInput,
    candidate: CandidateInput,
    retries = 3
): Promise<ScoreResult> {
    const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' })

    const prompt = SCORING_PROMPT
        .replace('{JOB_TITLE}', job.title)
        .replace('{JOB_DESC}', job.description.slice(0, 500))
        .replace('{JOB_SKILLS}', job.skills.join(', '))
        .replace('{JOB_EXP_MIN}', String(job.experienceMin))
        .replace('{JOB_EXP_MAX}', String(job.experienceMax))
        .replace('{JOB_LOCATION}', job.location || 'Any')
        .replace('{CAND_NAME}', candidate.fullName)
        .replace('{CAND_ROLE}', candidate.currentRole || 'Not specified')
        .replace('{CAND_EXP}', candidate.experienceYears != null ? String(candidate.experienceYears) : 'Not specified')
        .replace('{CAND_SKILLS}', candidate.skills.join(', '))
        .replace('{CAND_LOCATION}', candidate.location || 'Not specified')
        .replace('{CAND_SUMMARY}', candidate.aiSummary || candidate.summary || 'Not available')

    for (let attempt = 1; attempt <= retries; attempt++) {
        try {
            const result = await model.generateContent(prompt)
            const raw = result.response.text()
            const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

            try {
                const parsed = JSON.parse(cleaned) as ScoreResult
                // Clamp score to 0-100
                parsed.score = Math.max(0, Math.min(100, Math.round(parsed.score)))
                return parsed
            } catch {
                const match = cleaned.match(/\{[\s\S]*\}/)
                if (match) {
                    const parsed = JSON.parse(match[0]) as ScoreResult
                    parsed.score = Math.max(0, Math.min(100, Math.round(parsed.score)))
                    return parsed
                }
                throw new Error('Gemini returned invalid JSON for scoring')
            }
        } catch (err: any) {
            if (err?.status === 429 && attempt < retries) {
                const waitMs = attempt * 5000
                logger.warn({ attempt, waitMs }, 'Rate limited during scoring, retrying...')
                await sleep(waitMs)
                continue
            }
            throw err
        }
    }

    throw new Error('Max retries exceeded for scoring')
}
