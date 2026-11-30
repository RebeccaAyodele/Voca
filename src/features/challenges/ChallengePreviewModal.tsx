import { useState, useRef, useEffect } from 'react'
import { X, ArrowRight, Upload, CheckCircle2, AlertCircle, Loader2, Briefcase } from 'lucide-react'
import type { Challenge } from '@/domain/challenges/types'
import ScrollDurationPicker from '@/components/ui/ScrollDurationPicker'
import { parseDeckFile, parseResumeFile, type ParsedDeck, type ParsedResume } from '@/services/documents/deck-parser'

interface ChallengePreviewModalProps {
  challenge: Challenge | null
  isOpen: boolean
  onClose: () => void
  onStart: (
    challenge: Challenge,
    options?: { durationMinutes?: number; deckData?: ParsedDeck; resumeData?: ParsedResume }
  ) => void
}

export default function ChallengePreviewModal({
  challenge,
  isOpen,
  onClose,
  onStart
}: ChallengePreviewModalProps) {
  const [duration, setDuration] = useState<number>(() => {
    return challenge ? Math.max(1, Math.round(challenge.speakingDurationSeconds / 60)) : 1
  })
  const [deckData, setDeckData] = useState<ParsedDeck | null>(null)
  const [resumeData, setResumeData] = useState<ParsedResume | null>(null)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadError, setUploadError] = useState<string | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (challenge) {
      setDuration(Math.max(1, Math.round(challenge.speakingDurationSeconds / 60)))
      setDeckData(null)
      setResumeData(null)
      setUploadError(null)
    }
  }, [challenge?.id])

  if (!isOpen || !challenge) return null

  const isResume = challenge.uploadType === 'resume'

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file) return
    setIsUploading(true)
    setUploadError(null)
    try {
      if (isResume) {
        const parsed = await parseResumeFile(file)
        if (parsed.wordCount < 10) {
          setUploadError('Could not extract text from this CV. Try a text format or standard PDF.')
        } else {
          setResumeData(parsed)
        }
      } else {
        const parsed = await parseDeckFile(file)
        if (parsed.wordCount < 10) {
          setUploadError('Could not extract text from this file. Try a text outline or export to PDF.')
        } else {
          setDeckData(parsed)
        }
      }
    } catch {
      setUploadError('Failed to parse document. Please check the file format.')
    } finally {
      setIsUploading(false)
    }
  }

  const handleStart = () => {
    onStart(challenge, {
      durationMinutes: duration,
      deckData: deckData || undefined,
      resumeData: resumeData || undefined
    })
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-voca-ink/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md rounded-2xl bg-voca-surface border border-voca-border p-6 sm:p-7 shadow-xl flex flex-col gap-4 max-h-[90dvh] overflow-y-auto select-none"
        role="dialog"
        aria-modal="true"
      >
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-4 right-4 w-8 h-8 rounded-lg bg-voca-subtle flex items-center justify-center text-voca-muted hover:text-voca-ink hover:bg-voca-surface-high transition-colors cursor-pointer"
          type="button"
          aria-label="Close"
        >
          <X className="w-4 h-4" />
        </button>

        {/* Challenge Header */}
        <div className="pr-6 space-y-1">
          <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display block">
            Speaking Drill
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-voca-ink tracking-tight">
            {challenge.title}
          </h2>
          <p className="text-xs sm:text-sm text-voca-muted font-body leading-relaxed pt-0.5">
            {challenge.tagline}
          </p>
        </div>

        {/* Tactile 1-5min Horizontal Ruler Scrubber */}
        {challenge.allowedDurationsMinutes && challenge.allowedDurationsMinutes.length > 1 && (
          <div className="pt-1">
            <ScrollDurationPicker
              value={duration}
              onChange={setDuration}
              min={1}
              max={5}
            />
          </div>
        )}

        {/* Document Upload Dropzone (for Pitch Deck or CV / Resume) */}
        {challenge.supportsUpload && (
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-bold uppercase tracking-wider text-voca-muted font-display">
                {isResume ? 'Upload CV / Resume (PDF, TXT)' : 'Upload Pitch Deck (PDF, PPTX, TXT)'}
              </span>
              <span className="text-[10px] text-voca-muted">Max 15MB</span>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".pdf,.pptx,.ppt,.docx,.txt,.md"
              onChange={handleFileUpload}
              className="hidden"
            />

            {!deckData && !resumeData ? (
              <div
                onClick={() => fileInputRef.current?.click()}
                className={`border-2 border-dashed rounded-xl p-4 text-center cursor-pointer transition-colors ${
                  isUploading
                    ? 'border-voca-tangerine bg-voca-surface-low'
                    : 'border-voca-border hover:border-voca-tangerine bg-voca-surface-low hover:bg-voca-subtle'
                }`}
              >
                {isUploading ? (
                  <div className="flex items-center justify-center gap-2 text-xs font-bold text-voca-primary font-display py-2">
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>{isResume ? 'Analyzing CV background...' : 'Parsing deck outline...'}</span>
                  </div>
                ) : (
                  <div className="flex flex-col items-center gap-1.5 py-1">
                    {isResume ? (
                      <Briefcase className="w-5 h-5 text-voca-muted" />
                    ) : (
                      <Upload className="w-5 h-5 text-voca-muted" />
                    )}
                    <span className="text-xs font-bold text-voca-ink font-display">
                      {isResume ? 'Click to upload your CV / Resume' : 'Click to upload pitch deck'}
                    </span>
                    <span className="text-[11px] text-voca-muted">
                      {isResume
                        ? 'Simulates a real interview with live follow-up questions tailored to your experience'
                        : 'AI analyzes your speech against your slide claims'}
                    </span>
                  </div>
                )}
              </div>
            ) : (
              <div className="rounded-xl border border-voca-border bg-voca-surface-low p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 min-w-0">
                    <CheckCircle2 className="w-4 h-4 text-voca-primary shrink-0" />
                    <span className="text-xs font-bold text-voca-ink truncate font-display">
                      {isResume ? resumeData?.fileName : deckData?.fileName}
                    </span>
                  </div>
                  <button
                    onClick={() => {
                      setDeckData(null)
                      setResumeData(null)
                    }}
                    type="button"
                    className="text-[11px] text-voca-muted hover:text-voca-ink underline cursor-pointer"
                  >
                    Remove
                  </button>
                </div>
                {isResume && resumeData && (
                  <div className="text-[11px] text-voca-muted space-y-1">
                    <span className="font-semibold text-voca-ink block">Detected Background:</span>
                    <p className="text-xs text-voca-ink font-display">
                      {resumeData.rolesAndSkills.join(' · ')}
                    </p>
                  </div>
                )}
                {!isResume && deckData && deckData.slideCues.length > 0 && (
                  <div className="text-[11px] text-voca-muted space-y-1">
                    <span className="font-semibold text-voca-ink block">Detected Slide Cues:</span>
                    <ul className="list-disc pl-4 space-y-0.5">
                      {deckData.slideCues.slice(0, 3).map((cue, idx) => (
                        <li key={idx} className="truncate">{cue}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}

            {uploadError && (
              <div className="flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{uploadError}</span>
              </div>
            )}
          </div>
        )}

        {/* Clean Timing Structure */}
        <div className="rounded-xl bg-voca-surface-low p-3.5 border border-voca-border/80 flex items-center justify-between text-xs text-voca-muted font-body">
          <div>
            <span className="block text-[10px] uppercase font-bold text-voca-muted font-display">Preparation</span>
            <span className="font-bold text-voca-ink tabular-nums text-sm">{challenge.prepDurationSeconds} seconds</span>
          </div>
          <div className="h-6 w-px bg-voca-border" />
          <div>
            <span className="block text-[10px] uppercase font-bold text-voca-muted font-display">Speaking</span>
            <span className="font-bold text-voca-ink tabular-nums text-sm">
              {duration ? `${duration * 60} seconds (${duration} min)` : `${challenge.speakingDurationSeconds} seconds`}
            </span>
          </div>
        </div>

        {/* Action Button: Boxy rounded-xl with generous padding */}
        <button
          onClick={handleStart}
          type="button"
          className="w-full h-12 sm:h-13 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.99] transition-all shrink-0"
        >
          <span>Start Drill</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
