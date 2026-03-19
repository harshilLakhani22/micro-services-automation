import { GoogleGenerativeAI } from '@google/generative-ai'
import { config } from '@hr/config'
import { JobInput } from './types'

const genAI = new GoogleGenerativeAI(config.gemini.apiKey)

const TEXT_PROMPT = `You are an HR social media expert. Generate job posting text for TWO platforms.

Job Details:
- Title: {title}
- Company: {companyName}
- Skills: {skills}
- Experience: {experienceMin}-{experienceMax} years
- Location: {location}
- Salary: {salaryRange}
- Type: {jobType}
- Description: {description}
- Contact Phone: {contactPhone}
- Contact Email: {contactEmail}

Return ONLY valid JSON with this structure:
{
  "linkedinText": "Professional LinkedIn post with relevant hashtags. Keep it engaging, use line breaks, professional tone. Include all job details. 200-300 words.",
  "whatsappText": "Short casual WhatsApp message with emojis. Key details only. Max 100 words. Easy to read on phone. Include contact info."
}

IMPORTANT: 
- LinkedIn should have hashtags like #hiring #reactjs etc
- WhatsApp should be short, punchy, emoji-rich
- Both should mention how to apply (phone/email)
- Return ONLY JSON, no markdown`

function fillTemplate(template: string, job: JobInput): string {
  return template
    .replace('{title}', job.title)
    .replace('{companyName}', job.companyName)
    .replace('{skills}', job.skills.join(', '))
    .replace('{experienceMin}', String(job.experienceMin))
    .replace('{experienceMax}', String(job.experienceMax))
    .replace('{location}', job.location)
    .replace('{salaryRange}', job.salaryRange || 'Not disclosed')
    .replace('{jobType}', job.jobType)
    .replace('{description}', job.description)
    .replace('{contactPhone}', job.contactPhone || 'N/A')
    .replace('{contactEmail}', job.contactEmail || 'N/A')
}

export async function generatePostText(job: JobInput): Promise<{ linkedinText: string; whatsappText: string }> {
  const model = genAI.getGenerativeModel({ model: 'gemini-3.1-pro-preview' })
  const prompt = fillTemplate(TEXT_PROMPT, job)

  const result = await model.generateContent(prompt)
  const raw = result.response.text()
  const cleaned = raw.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim()

  try {
    return JSON.parse(cleaned)
  } catch {
    const match = cleaned.match(/\{[\s\S]*\}/)
    if (match) return JSON.parse(match[0])
    throw new Error('Gemini returned invalid JSON for post text')
  }
}
