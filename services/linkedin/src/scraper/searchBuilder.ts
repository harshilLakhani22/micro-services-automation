interface JobRequirement {
  title: string
  skills: string[]
  location?: string
  experience: number
}

export function buildLinkedInQuery(req: JobRequirement): string {
  const parts = [req.title, ...req.skills.slice(0, 3)]
  if (req.location) parts.push(req.location)
  return parts.join(' ')
}
