export interface JobInput {
  title: string              // "React.js Developer"
  skills: string[]           // ["React", "Node.js", "TypeScript"]
  experienceMin: number      // 2
  experienceMax: number      // 5
  location: string           // "Ahmedabad"
  salaryRange?: string       // "5-8 LPA"
  jobType: 'full-time' | 'part-time' | 'contract' | 'internship'
  description: string        // Additional details
  companyName: string        // "XYZ Tech"
  contactPhone?: string      // WhatsApp number for applications
  contactEmail?: string      // Email for applications
  logoPath?: string          // Path to company logo PNG
}

export interface GeneratedPost {
  linkedinText: string       // Professional post for LinkedIn
  whatsappText: string       // Casual message for WhatsApp groups
  imageBase64: string        // Generated poster image (base64 PNG)
  imagePath: string          // Saved image file path
}
