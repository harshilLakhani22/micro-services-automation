import fs from 'fs'
import path from 'path'

const UPLOAD_DIR = path.resolve(__dirname, '../../uploads')

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true })
}

export async function saveFileLocally(
  buffer: Buffer,
  fileName: string
): Promise<string> {
  const safeName = `${Date.now()}-${fileName.replace(/\s+/g, '_')}`
  const filePath = path.join(UPLOAD_DIR, safeName)
  fs.writeFileSync(filePath, buffer)
  return filePath
}
