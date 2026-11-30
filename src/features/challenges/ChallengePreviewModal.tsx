import { X, ArrowRight } from 'lucide-react'
import type { Challenge } from '@/domain/challenges/types'

interface ChallengePreviewModalProps {
  challenge: Challenge | null
  isOpen: boolean
  onClose: () => void
  onStart: (challenge: Challenge) => void
}

export default function ChallengePreviewModal({
  challenge,
  isOpen,
  onClose,
  onStart
}: ChallengePreviewModalProps) {
  if (!isOpen || !challenge) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-voca-ink/50 backdrop-blur-xs animate-in fade-in duration-200">
      <div
        className="relative w-full max-w-md rounded-2xl bg-voca-surface border border-voca-border p-6 sm:p-7 shadow-xl flex flex-col gap-5 select-none"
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
        <div className="pr-6 space-y-1.5">
          <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display block">
            Speaking Drill
          </span>
          <h2 className="font-display text-2xl sm:text-3xl font-extrabold text-voca-ink tracking-tight">
            {challenge.title}
          </h2>
          <p className="text-sm text-voca-muted font-body leading-relaxed pt-1">
            {challenge.tagline}
          </p>
        </div>

        {/* Clean Timing Structure */}
        <div className="rounded-xl bg-voca-surface-low p-4 border border-voca-border/80 flex items-center justify-between text-xs text-voca-muted font-body">
          <div>
            <span className="block text-[10px] uppercase font-bold text-voca-muted font-display">Preparation</span>
            <span className="font-bold text-voca-ink tabular-nums text-sm">{challenge.prepDurationSeconds} seconds</span>
          </div>
          <div className="h-6 w-px bg-voca-border" />
          <div>
            <span className="block text-[10px] uppercase font-bold text-voca-muted font-display">Speaking</span>
            <span className="font-bold text-voca-ink tabular-nums text-sm">{challenge.speakingDurationSeconds} seconds</span>
          </div>
        </div>

        {/* Action Button: Boxy rounded-xl with generous padding */}
        <button
          onClick={() => onStart(challenge)}
          type="button"
          className="w-full h-13 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.99] transition-all"
        >
          <span>Start Drill</span>
          <ArrowRight className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}
