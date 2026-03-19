import pdfParse from 'pdf-parse'

export async function parsePDF(buffer: Buffer): Promise<string> {
  try {
    const data = await pdfParse(buffer)
    return data.text.trim()
  } catch (err) {
    throw new Error(`PDF parse failed: ${(err as Error).message}`)
  }
}
