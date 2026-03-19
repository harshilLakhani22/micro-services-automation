import { prisma } from '@hr/database'
import { logger } from '@hr/utils'
import { scoreCandidate, ScoreResult, JobRequirementInput, CandidateInput } from './scorer'

export interface MatchResult {
    candidateId: string
    fullName: string
    score: number
    reasoning: string
    skillsMatched: string[]
    skillsMissing: string[]
    email: string | null
    phone: string | null
    currentRole: string | null
    experienceYears: number | null
}

export async function shortlistCandidatesForJob(jobId: string): Promise<MatchResult[]> {
    // 1. Get the job requirement
    const job = await prisma.jobRequirement.findUnique({ where: { id: jobId } })
    if (!job) throw new Error('Job not found')

    const jobInput: JobRequirementInput = {
        title: job.title,
        description: job.description,
        skills: job.skills,
        experienceMin: job.experienceMin,
        experienceMax: job.experienceMax,
        location: job.location,
    }

    // 2. Get all candidates that haven't been scored for this job yet
    //    (candidates with no jobRequirementId or a different one, and not REJECTED status)
    const candidates = await prisma.candidate.findMany({
        where: {
            status: { notIn: ['REJECTED'] },
            fullName: { not: 'Unknown (parse failed)' },
        },
        orderBy: { createdAt: 'desc' },
        take: 100, // Cap at 100 candidates per scoring run
    })

    if (candidates.length === 0) {
        logger.info({ jobId }, 'No candidates to score')
        return []
    }

    logger.info({ jobId, candidateCount: candidates.length }, '🎯 Starting AI shortlisting...')

    const results: MatchResult[] = []

    // 3. Score each candidate (with delay to avoid rate limiting)
    for (const candidate of candidates) {
        try {
            const candInput: CandidateInput = {
                fullName: candidate.fullName,
                skills: candidate.skills,
                experienceYears: candidate.experienceYears,
                currentRole: candidate.currentRole,
                location: candidate.location,
                summary: candidate.summary,
                aiSummary: candidate.aiSummary,
                workExperience: candidate.workExperience,
                education: candidate.education,
            }

            const scoreResult: ScoreResult = await scoreCandidate(jobInput, candInput)

            // 4. Update candidate with AI score and link to job
            await prisma.candidate.update({
                where: { id: candidate.id },
                data: {
                    aiScore: scoreResult.score,
                    jobRequirementId: jobId,
                },
            })

            results.push({
                candidateId: candidate.id,
                fullName: candidate.fullName,
                score: scoreResult.score,
                reasoning: scoreResult.reasoning,
                skillsMatched: scoreResult.skillsMatched,
                skillsMissing: scoreResult.skillsMissing,
                email: candidate.email,
                phone: candidate.phone,
                currentRole: candidate.currentRole,
                experienceYears: candidate.experienceYears,
            })

            logger.info(
                { candidateName: candidate.fullName, score: scoreResult.score },
                `✅ Scored candidate`
            )

            // Small delay between calls to avoid rate limiting
            await new Promise(resolve => setTimeout(resolve, 1000))
        } catch (err: any) {
            logger.error({ err: err.message, candidateName: candidate.fullName }, 'Failed to score candidate')
        }
    }

    // 5. Sort by score descending
    results.sort((a, b) => b.score - a.score)

    logger.info({ jobId, scored: results.length }, '🎯 Shortlisting complete')

    return results
}
