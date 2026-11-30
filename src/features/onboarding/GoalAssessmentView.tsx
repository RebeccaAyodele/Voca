import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { ArrowLeft, ArrowRight, Check, Award, MessageSquare, Volume2, Mic } from 'lucide-react'
import { useAuthStore } from '@/features/auth/authStore'
import type { SpeakingGoal } from '@/domain/user/types'

interface GoalOption {
  id: SpeakingGoal
  title: string
  description: string
  icon: React.ComponentType<{ className?: string }>
}

const GOAL_OPTIONS: GoalOption[] = [
  {
    id: 'public-speaking',
    title: 'Public Speaking & Keynotes',
    description: 'Command rooms with poise, clear projection, and breath control.',
    icon: Award
  },
  {
    id: 'social-confidence',
    title: 'Everyday Social Confidence',
    description: 'Express yourself freely with warmth, vocal variety, and ease.',
    icon: MessageSquare
  },
  {
    id: 'clarity-articulation',
    title: 'Vocal Clarity & Articulation',
    description: 'Refine resonance, master pacing, and sharpen enunciation.',
    icon: Volume2
  },
  {
    id: 'interviews-pitches',
    title: 'High-Stakes Interviews & Pitches',
    description: 'Deliver structured, persuasive, and authentic answers under pressure.',
    icon: Mic
  }
]

export default function GoalAssessmentView() {
  const navigate = useNavigate()
  const { profile, updateGoals } = useAuthStore()

  const [selectedGoals, setSelectedGoals] = useState<SpeakingGoal[]>(
    profile?.goals && profile.goals.length > 0 ? profile.goals : ['public-speaking']
  )
  const [saving, setSaving] = useState(false)

  const toggleGoal = (id: SpeakingGoal) => {
    setSelectedGoals((prev) => {
      if (prev.includes(id)) {
        if (prev.length === 1) return prev
        return prev.filter((g) => g !== id)
      } else {
        return [...prev, id]
      }
    })
  }

  const handleContinue = async () => {
    try {
      setSaving(true)
      await updateGoals(selectedGoals)
      navigate('/dashboard')
    } catch {
      navigate('/dashboard')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="bg-voca-canvas text-voca-ink h-screen h-[100dvh] max-h-[100dvh] flex flex-col justify-between px-4 sm:px-6 py-4 sm:py-6 max-w-lg mx-auto overflow-y-auto sm:overflow-hidden select-none">
      <div className="flex-1 flex flex-col min-h-0">
        {/* Top Navigation */}
        <div className="flex items-center justify-between py-1 mb-2 sm:mb-3 shrink-0">
          <button
            onClick={() => navigate('/auth')}
            className="w-10 h-10 rounded-full bg-voca-subtle flex items-center justify-center text-voca-ink hover:bg-voca-surface-high transition-transform active:scale-95 shadow-xs cursor-pointer"
            type="button"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5" />
          </button>
          <div className="w-10 h-10"></div>
        </div>

        {/* Editorial Headline Section */}
        <div className="flex flex-col gap-1 mb-3 sm:mb-4 shrink-0">
          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-voca-ink leading-tight tracking-tight">
            What is your primary <span className="text-voca-tangerine">communication</span> goal?
          </h1>
          <p className="text-xs sm:text-sm text-voca-muted max-w-xs font-body">
            Select your main focus areas to calibrate your personalized practice cadence.
          </p>
        </div>

        {/* Interactive Assessment Goal Cards */}
        <div aria-label="Communication Goals" className="flex-1 min-h-0 overflow-y-auto pr-0.5 flex flex-col gap-2.5 mb-3" role="group">
          {GOAL_OPTIONS.map((goal) => {
            const isSelected = selectedGoals.includes(goal.id)
            const Icon = goal.icon

            return (
              <div
                key={goal.id}
                role="checkbox"
                aria-checked={isSelected}
                tabIndex={0}
                onClick={() => toggleGoal(goal.id)}
                onKeyDown={(e) => {
                  if (e.key === ' ' || e.key === 'Enter') {
                    e.preventDefault()
                    toggleGoal(goal.id)
                  }
                }}
                className={`relative flex items-start gap-3 p-3 sm:p-3.5 rounded-xl transition-all cursor-pointer border ${
                  isSelected
                    ? 'bg-voca-surface border-voca-tangerine shadow-md shadow-voca-tangerine/10'
                    : 'bg-voca-surface-low border-transparent hover:bg-voca-surface hover:border-voca-border'
                }`}
              >
                {/* Icon Container */}
                <div
                  className={`w-9 h-9 sm:w-10 sm:h-10 shrink-0 rounded-full flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-voca-tangerine-subtle text-voca-primary'
                      : 'bg-voca-surface-high text-voca-muted'
                  }`}
                >
                  <Icon className="w-4 h-4 sm:w-5 sm:h-5" />
                </div>

                {/* Content */}
                <div className="flex flex-col flex-1 min-w-0 pr-6">
                  <span className="font-display font-bold text-xs sm:text-sm text-voca-ink">{goal.title}</span>
                  <p className="text-[11px] sm:text-xs text-voca-muted mt-0.5 leading-snug font-body">{goal.description}</p>
                </div>

                {/* Checkmark Indicator */}
                {isSelected && (
                  <div className="absolute right-3 top-3.5 w-5 h-5 rounded-full bg-voca-tangerine text-voca-surface flex items-center justify-center shadow-xs">
                    <Check className="w-3 h-3 stroke-[3]" />
                  </div>
                )}
              </div>
            )
          })}
        </div>
      </div>

      {/* Bottom Action Area */}
      <div className="flex flex-col items-center gap-2.5 sm:gap-3 mt-auto pt-2 shrink-0">
        {/* Step Indicator Dots (Step 3 of 5) */}
        <div aria-label="Step 3 of 5" className="flex items-center justify-center gap-1.5 py-0.5">
          <span className="w-1.5 h-1.5 rounded-full bg-voca-border-subtle"></span>
          <span className="w-1.5 h-1.5 rounded-full bg-voca-border-subtle"></span>
          <span className="w-6 h-1.5 rounded-full bg-voca-tangerine transition-all duration-300"></span>
          <span className="w-1.5 h-1.5 rounded-full bg-voca-border-subtle"></span>
          <span className="w-1.5 h-1.5 rounded-full bg-voca-border-subtle"></span>
        </div>

        {/* Primary CTA Button */}
        <button
          onClick={handleContinue}
          disabled={saving}
          type="button"
          className="w-full h-13 sm:h-14 rounded-full bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-lg shadow-voca-tangerine/25 active:scale-[0.98] transition-all cursor-pointer disabled:opacity-60"
        >
          <span>{saving ? 'Saving goals...' : 'Continue to Dashboard'}</span>
          <ArrowRight className="w-4 h-4 sm:w-5 sm:h-5" />
        </button>

        {/* Skip Baseline Option */}
        <button
          type="button"
          onClick={() => navigate('/dashboard')}
          className="text-xs font-semibold text-voca-muted hover:text-voca-ink py-0.5 transition-colors cursor-pointer"
        >
          Skip and go to Dashboard
        </button>

        {/* Helper Context Text */}
        <p className="text-[11px] sm:text-xs text-voca-muted text-center max-w-xs font-body">
          You can adjust or add goals anytime in your studio settings.
        </p>
      </div>
    </div>
  )
}
