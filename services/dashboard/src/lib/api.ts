const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000/api'

export interface Job {
  id: string
  title: string
  description: string
  skills: string[]
  experienceMin: number
  experienceMax: number
  location: string | null
  salaryRange: string | null
  jobType: string
  companyName: string
  contactPhone: string | null
  contactEmail: string | null
  status: 'DRAFT' | 'GENERATED' | 'APPROVED' | 'REJECTED' | 'POSTED'
  requestedBy: string
  generatedImage: string | null
  generatedImageUrl: string | null
  linkedinText: string | null
  whatsappText: string | null
  generatedAt: string | null
  createdAt: string
  updatedAt: string
  _count?: { candidates: number; jobPostings: number }
}

export interface Candidate {
  id: string
  source: 'LINKEDIN' | 'WHATSAPP' | 'EMAIL' | 'MANUAL'
  rawFileUrl: string | null
  fullName: string
  email: string | null
  phone: string | null
  location: string | null
  experienceYears: number | null
  currentRole: string | null
  skills: string[]
  workExperience: any
  education: any
  languages: string[]
  summary: string | null
  aiSummary: string | null
  waPhone: string | null
  linkedinUrl: string | null
  aiScore: number | null
  status: 'NEW' | 'HR_REVIEW' | 'TL_REVIEW' | 'SELECTED' | 'REJECTED'
  jobRequirementId: string | null
  createdAt: string
  updatedAt: string
}

export interface Template {
  id: string
  name: string
}

export interface TemplatePreview {
  templateId: string
  templateName: string
  imagePath: string
}

export interface DashboardStats {
  jobs: { total: number; draft: number; generated: number; approved: number; posted: number }
  candidates: { total: number; whatsapp: number; email: number; linkedin: number; manual: number }
  recentCandidates: Candidate[]
  recentJobs: Job[]
}

export interface CreateJobInput {
  title: string
  description: string
  skills: string[]
  experienceMin: number
  experienceMax: number
  location: string
  salaryRange?: string
  jobType: string
  companyName: string
  contactPhone?: string
  contactEmail?: string
  requestedBy: string
}

async function fetchAPI(path: string, options?: RequestInit) {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json' },
    ...options,
  })
  if (!res.ok) {
    const err = await res.json().catch(() => ({ error: res.statusText }))
    throw new Error(err.error || err.details || 'API Error')
  }
  return res.json()
}

export const api = {
  // Dashboard
  stats: (): Promise<DashboardStats> => fetchAPI('/stats'),

  // Jobs
  jobs: {
    list: (): Promise<Job[]> => fetchAPI('/jobs'),
    get: (id: string): Promise<Job> => fetchAPI(`/jobs/${id}`),
    create: (data: CreateJobInput) => fetchAPI('/jobs', { method: 'POST', body: JSON.stringify(data) }),
    generate: (id: string, templateId?: string) => fetchAPI(`/jobs/${id}/generate`, { method: 'POST', body: JSON.stringify({ templateId }) }),
    generatePreviews: (id: string): Promise<TemplatePreview[]> => fetchAPI(`/jobs/${id}/generate-previews`, { method: 'POST' }),
    templates: (): Promise<Template[]> => fetchAPI('/jobs/templates'),
    preview: (id: string) => fetchAPI(`/jobs/${id}/preview`),
    approve: (id: string, approvedBy: string) => fetchAPI(`/jobs/${id}/approve`, { method: 'PATCH', body: JSON.stringify({ approvedBy }) }),
    reject: (id: string) => fetchAPI(`/jobs/${id}/reject`, { method: 'PATCH' }),
    post: (id: string, platforms: string[], whatsappGroups?: string[]) => fetchAPI(`/jobs/${id}/post`, { method: 'POST', body: JSON.stringify({ platforms, whatsappGroups }) }),
    shortlist: (id: string) => fetchAPI(`/jobs/${id}/shortlist`, { method: 'POST' }),
    getCandidates: (id: string): Promise<Candidate[]> => fetchAPI(`/jobs/${id}/candidates`),
    imageUrl: (id: string) => `${API_URL}/jobs/${id}/image`,
    templateImageUrl: (id: string, path: string) => `${API_URL}/jobs/${id}/template-image?path=${encodeURIComponent(path)}`,
  },

  // Candidates
  candidates: {
    list: (filters?: { status?: string; source?: string; jobRequirementId?: string; search?: string }): Promise<Candidate[]> => {
      const params = new URLSearchParams()
      if (filters?.status) params.set('status', filters.status)
      if (filters?.source) params.set('source', filters.source)
      if (filters?.jobRequirementId) params.set('jobRequirementId', filters.jobRequirementId)
      if (filters?.search) params.set('search', filters.search)
      const qs = params.toString()
      return fetchAPI(`/candidates${qs ? `?${qs}` : ''}`)
    },
    get: (id: string): Promise<Candidate> => fetchAPI(`/candidates/${id}`),
    updateStatus: (id: string, status: string) => fetchAPI(`/candidates/${id}/status`, { method: 'PATCH', body: JSON.stringify({ status }) }),
  },
}
