import puppeteer from 'puppeteer'
import { JobInput } from './types'
import * as fs from 'fs'
import * as path from 'path'

const TEMPLATES_DIR = path.join(__dirname, '..', 'templates')

export const AVAILABLE_TEMPLATES = [
  { id: 'dark-modern', name: 'Dark Modern', file: 'hiring-poster.html' },
  { id: 'bold-editorial', name: 'Bold Editorial', file: 'bold-editorial.html' },
  { id: 'clean-corporate', name: 'Clean Corporate', file: 'clean-corporate.html' },
]

function buildHtml(job: JobInput, templateFile: string): string {
  const templatePath = path.join(TEMPLATES_DIR, templateFile)
  let template = fs.readFileSync(templatePath, 'utf-8')

  template = template
    .replace(/{{title}}/g, job.title)
    .replace(/{{jobType}}/g, job.jobType.replace('-', ' '))
    .replace(/{{experienceRange}}/g, `${job.experienceMin}–${job.experienceMax} Years`)
    .replace(/{{location}}/g, job.location)
    .replace(/{{companyName}}/g, job.companyName)

  // Salary block
  template = template.replace(
    '{{salaryHtml}}',
    job.salaryRange
      ? `<div class="detail-item"><div class="detail-icon-label"><div class="detail-icon icon-sal">💰</div>Salary</div><div class="detail-value">${job.salaryRange}</div></div>`
      : ''
  )

  // Apply block
  template = template.replace(
    '{{applyHtml}}',
    job.contactEmail
      ? `<div class="detail-item"><div class="detail-icon-label"><div class="detail-icon icon-exp">✉️</div>Apply Via</div><div class="detail-value" style="font-size:16px">${job.contactEmail}</div></div>`
      : ''
  )

  // Location block (for clean-corporate template)
  template = template.replace(
    '{{locationHtml}}',
    job.location
      ? `<p style="font-size:20px;color:#666;margin-top:8px;font-weight:600;">📍 ${job.location}</p>`
      : ''
  )

  // Skills
  const skillTagClass = templateFile.includes('bold') ? 'skill-pill' 
    : templateFile.includes('clean') ? 'skill-chip' 
    : 'skill-tag'
  const skillTags = job.skills
    .slice(0, 7)
    .map((s) => `<span class="${skillTagClass}">${s}</span>`)
    .join('\n')
  template = template.replace('{{skillTags}}', skillTags)

  // Contact
  const contactParts: string[] = []
  if (templateFile.includes('bold')) {
    // Bold editorial style
    if (job.contactEmail) contactParts.push(`<div class="email-box">${job.contactEmail}</div>`)
    if (job.contactPhone) contactParts.push(`<div class="phone">📞 ${job.contactPhone}</div>`)
  } else if (templateFile.includes('clean')) {
    // Clean corporate style
    if (job.contactEmail) contactParts.push(`<div class="contact-line"><span class="contact-icon">✉️</span>${job.contactEmail}</div>`)
    if (job.contactPhone) contactParts.push(`<div class="contact-line"><span class="contact-icon">📞</span>${job.contactPhone}</div>`)
  } else {
    // Dark modern style
    if (job.contactPhone) contactParts.push(`<div class="contact-item"><div class="contact-dot"></div>${job.contactPhone}</div>`)
    if (job.contactEmail) contactParts.push(`<div class="contact-item"><div class="contact-dot"></div>${job.contactEmail}</div>`)
  }
  template = template.replace('{{contactHtml}}', contactParts.join('\n'))

  return template
}

export async function generatePostImage(
  job: JobInput,
  templateId?: string
): Promise<{ imageBase64: string; imagePath: string }> {
  const tmpl = AVAILABLE_TEMPLATES.find(t => t.id === templateId) || AVAILABLE_TEMPLATES[0]
  const html = buildHtml(job, tmpl.file)

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  })

  try {
    const page = await browser.newPage()
    await page.setViewport({ width: 1080, height: 1080 })
    await page.setContent(html, { waitUntil: 'networkidle0' })

    const imageBuffer = await page.screenshot({
      type: 'png',
      clip: { x: 0, y: 0, width: 1080, height: 1080 },
    })

    const imageBase64 = Buffer.from(imageBuffer).toString('base64')
    const outputDir = path.join(__dirname, '..', 'output')
    if (!fs.existsSync(outputDir)) fs.mkdirSync(outputDir, { recursive: true })

    const timestamp = Date.now()
    const safeTitle = job.title.replace(/[^a-zA-Z0-9]/g, '_')
    const imagePath = path.join(outputDir, `${safeTitle}_${tmpl.id}_${timestamp}.png`)
    fs.writeFileSync(imagePath, imageBuffer)

    return { imageBase64, imagePath }
  } finally {
    await browser.close()
  }
}

// Generate ALL templates at once for preview
export async function generateAllTemplates(
  job: JobInput
): Promise<Array<{ templateId: string; templateName: string; imageBase64: string; imagePath: string }>> {
  const results: Array<{ templateId: string; templateName: string; imageBase64: string; imagePath: string }> = []
  for (const tmpl of AVAILABLE_TEMPLATES) {
    const result = await generatePostImage(job, tmpl.id)
    results.push({
      templateId: tmpl.id,
      templateName: tmpl.name,
      ...result,
    })
  }
  return results
}
