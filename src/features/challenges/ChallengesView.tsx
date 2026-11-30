import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  ChevronRight,
  ArrowLeft
} from 'lucide-react'
import {
  CHALLENGE_CATEGORIES,
  CHALLENGES,
  type Challenge,
  type ChallengeCategoryId
} from '@/domain/challenges'
import ChallengePreviewModal from './ChallengePreviewModal'

import type { ParsedDeck, ParsedResume } from '@/services/documents/deck-parser'

export default function ChallengesView() {
  const navigate = useNavigate()
  const [selectedCategory, setSelectedCategory] = useState<ChallengeCategoryId | null>(null)
  const [previewChallenge, setPreviewChallenge] = useState<Challenge | null>(null)

  const activeCategory = CHALLENGE_CATEGORIES.find((c) => c.id === selectedCategory)
  const categoryExercises = selectedCategory
    ? CHALLENGES.filter((c) => c.categoryId === selectedCategory)
    : []

  const handleStartChallenge = (
    challenge: Challenge,
    options?: { durationMinutes?: number; deckData?: ParsedDeck; resumeData?: ParsedResume }
  ) => {
    setPreviewChallenge(null)
    if (options?.deckData) {
      sessionStorage.setItem('voca_deck_data', JSON.stringify(options.deckData))
    } else {
      sessionStorage.removeItem('voca_deck_data')
    }
    if (options?.resumeData) {
      sessionStorage.setItem('voca_resume_data', JSON.stringify(options.resumeData))
    } else {
      sessionStorage.removeItem('voca_resume_data')
    }
    const durationParam = options?.durationMinutes ? `&duration=${options.durationMinutes * 60}` : ''
    navigate(`/studio?challengeId=${challenge.id}${durationParam}`)
  }

  return (
    <div className="px-4 sm:px-6 py-4 max-w-xl sm:max-w-4xl mx-auto space-y-4 flex-1 flex flex-col w-full pb-8">
      {/* 2-Tier Exploration: Categories vs Exercises */}
      <div className="space-y-4">
        {!selectedCategory ? (
          /* Tier 1: 8 Clean Category Cards */
          <div>
            <div className="flex items-center justify-between pb-3 border-b border-voca-border mb-4">
              <div>
                <h2 className="font-display text-xl font-bold text-voca-ink">Explore by Speaking Skill</h2>
                <p className="text-xs text-voca-muted font-body">Select a focus area to browse dedicated drills</p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 sm:gap-4">
              {CHALLENGE_CATEGORIES.map((cat) => (
                <div
                  key={cat.id}
                  onClick={() => setSelectedCategory(cat.id)}
                  className="p-5 rounded-xl bg-voca-surface border border-voca-border hover:border-voca-tangerine hover:shadow-xs transition-all cursor-pointer group flex items-center justify-between"
                >
                  <div className="pr-4">
                    <h3 className="font-display font-bold text-base text-voca-ink group-hover:text-voca-primary transition-colors">
                      {cat.title}
                    </h3>
                    <p className="text-xs text-voca-muted font-body mt-0.5 leading-snug">{cat.tagline}</p>
                    <span className="inline-block mt-2 text-[10px] font-bold text-voca-muted uppercase tracking-wider font-display">
                      {cat.challengeCount} {cat.challengeCount === 1 ? 'drill' : 'drills'}
                    </span>
                  </div>
                  <div className="w-8 h-8 rounded-lg bg-voca-surface-low group-hover:bg-voca-tangerine group-hover:text-voca-surface text-voca-muted flex items-center justify-center transition-colors shrink-0">
                    <ChevronRight className="w-4 h-4" />
                  </div>
                </div>
              ))}
            </div>
          </div>
        ) : (
          /* Tier 2: Selected Category's Exercises with clean Back button */
          <div className="space-y-4 animate-in fade-in duration-200">
            <div className="flex items-center justify-between pb-3 border-b border-voca-border">
              <button
                onClick={() => setSelectedCategory(null)}
                type="button"
                className="flex items-center gap-1.5 text-xs font-bold text-voca-primary hover:underline font-display cursor-pointer"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Back to all skills</span>
              </button>
              <span className="text-xs font-semibold text-voca-muted font-display bg-voca-subtle px-3 py-1 rounded-md">
                {activeCategory?.title}
              </span>
            </div>

            <div className="space-y-3">
              {categoryExercises.map((challenge) => (
                <div
                  key={challenge.id}
                  onClick={() => setPreviewChallenge(challenge)}
                  className="p-5 rounded-xl bg-voca-surface border border-voca-border hover:border-voca-tangerine hover:shadow-xs transition-all cursor-pointer group flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs text-voca-muted font-mono font-medium flex items-center gap-1">
                        <Clock className="w-3.5 h-3.5 text-voca-muted" />
                        {challenge.estimatedMinutes}
                      </span>
                    </div>

                    <h3 className="font-display font-extrabold text-lg text-voca-ink group-hover:text-voca-primary transition-colors">
                      {challenge.title}
                    </h3>
                    <p className="text-xs text-voca-muted font-body mt-1 leading-relaxed">
                      {challenge.tagline}
                    </p>
                  </div>

                  <div className="mt-4 pt-3 border-t border-voca-surface-low flex items-center justify-between">
                    <span className="text-[11px] font-semibold text-voca-muted">
                      {challenge.skillsAssessed.join(' · ')}
                    </span>
                    <span className="text-xs font-bold text-voca-primary font-display flex items-center gap-1 group-hover:translate-x-0.5 transition-transform">
                      <span>View challenge</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Challenge Preview Modal */}
      <ChallengePreviewModal
        challenge={previewChallenge}
        isOpen={Boolean(previewChallenge)}
        onClose={() => setPreviewChallenge(null)}
        onStart={handleStartChallenge}
      />
    </div>
  )
}
