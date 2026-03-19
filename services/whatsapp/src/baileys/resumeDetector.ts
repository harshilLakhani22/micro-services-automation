import pdfParse from 'pdf-parse'
import mammoth from 'mammoth'

// ─── Pre-filter keywords (checked BEFORE downloading) ───────────────────────

const HARD_NO_KEYWORDS = [
  'invoice', 'bill', 'receipt', 'report', 'proposal',
  'contract', 'agreement', 'offer letter', 'nda',
  'presentation', 'brochure', 'certificate', 'marksheet',
  'quotation', 'purchase order', 'payslip', 'salary slip',
  'tax', 'gst', 'statement', 'balance sheet', 'ledger'
]

// ─── Content signals (checked AFTER downloading) ────────────────────────────

const RESUME_CONTENT_SIGNALS = [
  'experience', 'work experience', 'skills', 'education',
  'objective', 'career objective', 'summary', 'professional summary',
  'projects', 'internship', 'bachelor', 'b.tech', 'b.e', 'mba',
  'bsc', 'graduated', 'worked at', 'years of', 'proficient',
  'expertise', 'achievements', 'hobbies', 'references', 'declaration',
  'linkedin', 'github', 'portfolio', 'certifications', 'languages known',
  'date of birth', 'nationality', 'marital status', 'address'
]

const MIN_SIGNAL_HITS = 3 // need at least 3 signals to confirm resume

// ─── Types ───────────────────────────────────────────────────────────────────

export type PreFilterResult = 'SKIP' | 'DOWNLOAD'
export type SniffResult = 'RESUME' | 'NOT_RESUME'

// ─── Step 1: Pre-filter (before downloading) ─────────────────────────────────
// Only eliminates OBVIOUS non-resumes to save bandwidth.
// Does NOT try to confirm resumes — that's content sniff's job.

export function preFilter(fileName: string, caption = ''): PreFilterResult {
  const combined = `${fileName} ${caption}`.toLowerCase()

  if (HARD_NO_KEYWORDS.some(kw => combined.includes(kw))) {
    return 'SKIP'
  }

  return 'DOWNLOAD'
}

// ─── Step 2: Content sniff (after downloading) ───────────────────────────────
// The REAL decision maker. Reads first page and scores resume signals.

export async function sniffContent(buffer: Buffer, mimeType: string): Promise<SniffResult> {
  let text = ''

  try {
    if (mimeType.includes('pdf')) {
      const data = await pdfParse(buffer, { max: 1 }) // first page only
      text = data.text.toLowerCase()
    } else if (
      mimeType.includes('word') ||
      mimeType.includes('openxmlformats')
    ) {
      const result = await mammoth.extractRawText({ buffer })
      text = result.value.slice(0, 1500).toLowerCase()
    } else {
      // Unknown type — can't sniff
      return 'NOT_RESUME'
    }
  } catch {
    // Parse failed — treat as NOT resume (safe default)
    return 'NOT_RESUME'
  }

  if (!text || text.length < 50) return 'NOT_RESUME'

  const hits = RESUME_CONTENT_SIGNALS.filter(signal => text.includes(signal))

  return hits.length >= MIN_SIGNAL_HITS ? 'RESUME' : 'NOT_RESUME'
}

// ─── Mime category helper ────────────────────────────────────────────────────

export function getMimeCategory(mimeType: string): 'pdf' | 'docx' | 'image' | 'unknown' {
  if (mimeType.includes('pdf')) return 'pdf'
  if (mimeType.includes('word') || mimeType.includes('openxmlformats')) return 'docx'
  if (mimeType.includes('image')) return 'image'
  return 'unknown'
}
