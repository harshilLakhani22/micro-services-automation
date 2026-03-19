import mammoth from 'mammoth'

export async function parseDOCX(buffer: Buffer): Promise<string> {
  try {
    const result = await mammoth.extractRawText({ buffer })
    return result.value.trim()
  } catch (err) {
    throw new Error(`DOCX parse failed: ${(err as Error).message}`)
  }
}
