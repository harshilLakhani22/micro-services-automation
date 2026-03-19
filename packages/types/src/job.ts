export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'
export type Platform = 'LINKEDIN' | 'INDEED' | 'NAUKRI' | 'APNA'
export type PostingStatus = 'PENDING' | 'POSTED' | 'FAILED'

export interface JobRequirementInput {
  title: string
  description: string
  skills: string[]
  experience: number
  location?: string
  budget?: string
  requestedBy: string
}
