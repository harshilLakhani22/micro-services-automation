export type CandidateSource = 'LINKEDIN' | 'WHATSAPP' | 'EMAIL' | 'MANUAL'
export type ChatType = 'PERSONAL' | 'GROUP'
export type CandidateStatus = 'NEW' | 'HR_REVIEW' | 'TL_REVIEW' | 'SELECTED' | 'REJECTED'

export interface WorkExperience {
  company: string
  role: string
  duration: string
  description: string
}

export interface Education {
  degree: string
  institution: string
  year: string
}

export interface ParsedResume {
  fullName: string
  email: string | null
  phone: string | null
  location: string | null
  experienceYears: number | null
  currentRole: string | null
  skills: string[]
  workExperience: WorkExperience[]
  education: Education[]
  languages: string[]
  summary: string | null
}

export interface ResumeJob {
  buffer: Buffer
  fileName: string
  mimeType: string
  senderNumber: string
  chatId: string
  chatType: ChatType
  receivedAt: Date
  source: CandidateSource
}
