import { generateJobPost, JobInput } from './generator'

const sampleJob: JobInput = {
  title: 'React.js Developer',
  skills: ['React.js', 'Node.js', 'TypeScript', 'MongoDB', 'REST APIs'],
  experienceMin: 2,
  experienceMax: 5,
  location: 'Ahmedabad, Gujarat',
  salaryRange: '5-8 LPA',
  jobType: 'full-time',
  description: 'Looking for a passionate React developer to build modern web applications. Must have experience with hooks, state management, and API integration.',
  companyName: 'XYZ Tech Solutions',
  contactPhone: '+91 81400 10069',
  contactEmail: 'hr@xyztech.com',
}

async function main() {
  console.log('🚀 Generating job post...\n')

  try {
    const result = await generateJobPost(sampleJob)

    console.log('═══════════════════════════════════════')
    console.log('📘 LINKEDIN POST:')
    console.log('═══════════════════════════════════════')
    console.log(result.linkedinText)

    console.log('\n═══════════════════════════════════════')
    console.log('💬 WHATSAPP MESSAGE:')
    console.log('═══════════════════════════════════════')
    console.log(result.whatsappText)

    console.log('\n═══════════════════════════════════════')
    console.log('🖼️  IMAGE SAVED:')
    console.log('═══════════════════════════════════════')
    console.log(result.imagePath)

    console.log('\n✅ Done! Open the image file to see the poster.')
  } catch (err) {
    console.error('❌ Error:', err)
  }
}

main()
