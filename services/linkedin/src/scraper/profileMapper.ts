import { ParsedResume } from '@hr/types'

export function mapLinkedInProfile(profile: any): Partial<ParsedResume> {
  return {
    fullName: profile.fullName || profile.name,
    email: profile.email || null,
    phone: profile.phone || null,
    location: profile.location || null,
    currentRole: profile.headline || null,
    skills: profile.skills || [],
    summary: profile.summary || null,
    workExperience: (profile.experience || []).map((exp: any) => ({
      company: exp.companyName,
      role: exp.title,
      duration: exp.duration,
      description: exp.description || '',
    })),
    education: (profile.education || []).map((edu: any) => ({
      degree: edu.degreeName,
      institution: edu.schoolName,
      year: edu.timePeriod?.endDate?.year?.toString() || '',
    })),
  }
}
