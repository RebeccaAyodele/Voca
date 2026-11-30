import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import {
  ArrowRight,
  Clock,
  Flame,
  Award,
  ChevronRight,
  ArrowLeft
} from 'lucide-react'
import {
  CHALLENGE_CATEGORIES,
  CHALLENGES,
  type Challenge,
  type ChallengeCategoryId
} from '@/domain/challenges'
import { getAllSessionResults } from '@/services/persistence/indexed-db'
import ChallengePreviewModal from './ChallengePreviewModal'

export default function ChallengesView() {
  const navigate = useNavigate()
  const [selectedCategory, setSelectedCategory] = useState<ChallengeCategoryId | null>(null)
  const [previewChallenge, setPreviewChallenge] = useState<Challenge | null>(null)
  const [totalSessions, setTotalSessions] = useState(0)
  const [streakDays, setStreakDays] = useState(0)

  useEffect(() => {
    async function loadStats() {
      const sessions = await getAllSessionResults()
      setTotalSessions(sessions.length)

      if (sessions.length > 0) {
        const days = new Set(
          sessions.map((s) => new Date(s.createdAt).toISOString().split('T')[0])
        )
        setStreakDays(days.size)
      } else {
        setStreakDays(0)
      }
    }
    loadStats()
  }, [])

  const activeCategory = CHALLENGE_CATEGORIES.find((c) => c.id === selectedCategory)
  const categoryExercises = selectedCategory
    ? CHALLENGES.filter((c) => c.categoryId === selectedCategory)
    : []

  const handleStartChallenge = (challenge: Challenge) => {
    setPreviewChallenge(null)
    navigate(`/studio?challengeId=${challenge.id}`)
  }

  return (
    <div className="px-4 sm:px-6 py-6 max-w-xl sm:max-w-4xl mx-auto space-y-6 flex-1 flex flex-col w-full pb-8">
      {/* View Header */}
      <div>
        <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display block mb-1">
          Targeted Practice
        </span>
        <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-voca-ink tracking-tight">
          Challenges Library
        </h1>
        <p className="text-sm sm:text-base text-voca-muted font-body mt-1">
          Focused speaking exercises designed to build specific communication skills.
        </p>
      </div>

      {/* Progress & Streak Stats Row */}
      <div className="grid grid-cols-2 gap-3 sm:gap-4">
        <div className="p-4 rounded-xl bg-voca-surface border border-voca-border shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-voca-subtle text-voca-primary flex items-center justify-center shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <p className="font-display text-xl font-extrabold text-voca-ink tabular-nums">{totalSessions}</p>
            <p className="text-[11px] text-voca-muted font-body">Takes recorded</p>
          </div>
        </div>

        <div className="p-4 rounded-xl bg-voca-surface border border-voca-border shadow-xs flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg bg-voca-subtle text-voca-tangerine flex items-center justify-center shrink-0">
            <Flame className="w-5 h-5 text-voca-tangerine" />
          </div>
          <div>
            <p className="font-display text-xl font-extrabold text-voca-ink tabular-nums">{streakDays} {streakDays === 1 ? 'day' : 'days'}</p>
            <p className="text-[11px] text-voca-muted font-body">Practice streak</p>
          </div>
        </div>
      </div>

      {/* 2-Tier Exploration: Categories vs Exercises */}
      <div className="space-y-4 pt-2">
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
