/**
 * Pure client-side pitch deck and presentation document parser.
 * Supports .txt, .md, .pdf, and .pptx without heavy native server dependencies.
 * Extracts key slide cues and caps token length for Firebase Hybrid AI.
 */

export interface ParsedDeck {
  fileName: string
  rawText: string
  slideCues: string[]
  wordCount: number
}

const MAX_DECK_CHARS = 4000 // approx 750 tokens, clean safety budget for hybrid inference

export async function parseDeckFile(file: File): Promise<ParsedDeck> {
  const fileName = file.name
  const ext = fileName.split('.').pop()?.toLowerCase() || ''

  let extractedText = ''

  if (ext === 'txt' || ext === 'md' || ext === 'json' || ext === 'csv') {
    extractedText = await file.text()
  } else if (ext === 'pdf') {
    extractedText = await parsePdfBinary(file)
  } else if (ext === 'pptx') {
    extractedText = await parsePptxBinary(file)
  } else {
    // Fallback: read text stream
    try {
      extractedText = await file.text()
    } catch {
      extractedText = ''
    }
  }

  // Clean extracted text: collapse excessive whitespace
  const clean = extractedText
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ') // strip control chars
    .replace(/\s+/g, ' ')
    .trim()

  const cappedText = clean.slice(0, MAX_DECK_CHARS)
  const words = cappedText.split(/\s+/).filter(Boolean)

  // Extract up to 6 key bullet points / slide cues
  const slideCues = extractSlideCues(cappedText)

  return {
    fileName,
    rawText: cappedText,
    slideCues,
    wordCount: words.length
  }
}

/**
 * Extracts human-readable text strings from PDF binary stream.
 */
async function parsePdfBinary(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  let text = ''
  
  // Convert bytes to string in chunks to avoid stack overflow
  const chunkSize = 8192
  let raw = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    raw += String.fromCharCode.apply(null, Array.from(bytes.subarray(i, i + chunkSize)))
  }

  // Regex to extract text blocks in PDF streams: (text) Tj or [(text)] TJ
  const matches = raw.match(/\((.*?)\)\s*Tj/g) || []
  for (const m of matches) {
    const content = m.replace(/^\(/, '').replace(/\)\s*Tj$/, '').trim()
    if (content.length > 2 && !content.startsWith('%')) {
      text += content + ' '
    }
  }

  // Fallback: extract any ASCII text sequences of length >= 4
  if (text.length < 50) {
    const asciiMatches = raw.match(/[A-Za-z0-9 ,.;:!?'"()\-]{5,}/g) || []
    text = asciiMatches.slice(0, 100).join(' ')
  }

  return text
}

/**
 * Extracts text from PPTX binary by finding XML drawing text tags <a:t>...</a:t>
 */
async function parsePptxBinary(file: File): Promise<string> {
  const buffer = await file.arrayBuffer()
  const bytes = new Uint8Array(buffer)
  
  // Search for UTF-8 text representations
  const decoder = new TextDecoder('utf-8', { fatal: false })
  const raw = decoder.decode(bytes)

  const textTags = raw.match(/<a:t[^>]*>(.*?)<\/a:t>/gi) || []
  const pieces: string[] = []

  for (const tag of textTags) {
    const val = tag.replace(/<[^>]+>/g, '').trim()
    if (val.length > 1) {
      pieces.push(val)
    }
  }

  if (pieces.length > 0) {
    return pieces.join(' ')
  }

  // Fallback: search for words
  const words = raw.match(/[A-Z][a-z]{3,}(?: [A-Za-z]{2,})*/g) || []
  return words.slice(0, 80).join(' ')
}

/**
 * Derives 4 to 6 structural slide cues from extracted text.
 */
function extractSlideCues(text: string): string[] {
  if (!text) {
    return [
      'Problem & Customer Pain Point',
      'Unique Value Proposition & Solution',
      'Market Size & Business Traction',
      'The Ask, Milestones & Vision'
    ]
  }

  // Split into sentences
  const sentences = text
    .split(/[.!?\n]/)
    .map((s) => s.trim())
    .filter((s) => s.length > 15 && s.length < 120)

  if (sentences.length >= 3) {
    return sentences.slice(0, 5)
  }

  return [
    'Opening Thesis & Problem Statement',
    'Core Solution & Competitive Advantage',
    'Market Traction & Financial Model',
    'Strategic Request & Next Milestones'
  ]
}

export interface ParsedResume {
  fileName: string
  rawText: string
  rolesAndSkills: string[]
  followUpQuestions: string[]
  wordCount: number
}

export async function parseResumeFile(file: File): Promise<ParsedResume> {
  const fileName = file.name
  const ext = fileName.split('.').pop()?.toLowerCase() || ''

  let extractedText = ''

  if (ext === 'txt' || ext === 'md') {
    extractedText = await file.text()
  } else if (ext === 'pdf') {
    extractedText = await parsePdfBinary(file)
  } else {
    try {
      extractedText = await file.text()
    } catch {
      extractedText = ''
    }
  }

  const clean = extractedText
    .replace(/[^\x20-\x7E\n\r\t]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

  const cappedText = clean.slice(0, MAX_DECK_CHARS)
  const words = cappedText.split(/\s+/).filter(Boolean)

  const lower = cappedText.toLowerCase()
  const rolesAndSkills: string[] = []

  const keywords = [
    'leadership',
    'management',
    'engineering',
    'architecture',
    'product strategy',
    'design systems',
    'growth & analytics',
    'team building',
    'stakeholder communication'
  ]
  for (const kw of keywords) {
    if (lower.includes(kw)) {
      rolesAndSkills.push(kw.charAt(0).toUpperCase() + kw.slice(1))
    }
  }

  if (rolesAndSkills.length === 0) {
    rolesAndSkills.push('Professional Experience', 'Cross-functional Collaboration', 'Problem Solving')
  }

  const followUpQuestions: string[] = [
    'Interviewer Follow-up: Could you share a specific time you faced unexpected pushback from stakeholders, and how you responded?',
    'Interviewer Follow-up: Looking back at that project, what was the most difficult trade-off you had to make?'
  ]

  return {
    fileName,
    rawText: cappedText,
    rolesAndSkills,
    followUpQuestions,
    wordCount: words.length
  }
}
