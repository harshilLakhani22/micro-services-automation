import Tesseract from 'tesseract.js'

export async function parseImage(buffer: Buffer): Promise<string> {
  try {
    const { data: { text } } = await Tesseract.recognize(buffer, 'eng')
    return text.trim()
  } catch (err) {
    throw new Error(`OCR parse failed: ${(err as Error).message}`)
  }
}
