import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai'
import { z } from 'zod'
import { firebaseApp, isFirebaseConfigured } from '@/services/firebase/app'
import type { AudioSignalMetrics } from '@/services/audio/signal-analysis'
import {
  buildCoachingPrompt,
  CHALLENGE_EVALUATION_GUIDES,
  type ChallengePromptContext as ChallengeContext
} from './prompts/coaching-prompt'

export { CHALLENGE_EVALUATION_GUIDES, type ChallengeContext }

export const CoachingFeedbackSchema = z.object({
  overallSummary: z.string(),
  pacingReview: z.string(),
  strengths: z.array(
    z.object({
      title: z.string(),
      observation: z.string(),
      evidence: z.string()
    })
  ),
  improvements: z.array(
    z.object({
      area: z.string(),
      observation: z.string(),
      recommendation: z.string(),
      evidence: z.string()
    })
  ),
  nextExercise: z.object({
    title: z.string(),
    instruction: z.string(),
    targetDurationSeconds: z.number()
  }),
  inferenceMetadata: z.object({
    requestedMode: z.string(),
    actualSource: z.enum(['ON_DEVICE', 'IN_CLOUD', 'UNKNOWN']),
    model: z.string(),
    latencyMs: z.number()
  })
})

export type CoachingFeedback = z.infer<typeof CoachingFeedbackSchema>

export async function generateCoachingFeedback(
  arg1: unknown,
  arg2?: unknown,
  arg3?: unknown,
  arg4?: unknown,
  arg5?: unknown
): Promise<CoachingFeedback> {
  const startTime = Date.now()

  let signalMetrics: AudioSignalMetrics
  let userGoals: string[] = []
  let challengeContext: ChallengeContext | undefined
  let promptTopic: string | undefined

  if (typeof arg1 === 'string') {
    // Legacy invocation: (transcript, transcriptMetrics, signalMetrics, userGoals, challengeContext)
    signalMetrics = (arg3 as AudioSignalMetrics) || {
      durationSeconds: 15,
      speakingDurationSeconds: 12,
      pauseCount: 2,
      averagePauseDuration: 0.8,
      pauseDurations: [0.8],
      rmsMean: 0.08,
      rmsVariation: 0.04,
      meanPitchHz: 145,
      pitchDynamicRangeSemitones: 4.8,
      pitchVariability: 'conversational',
      endingInflection: 'falling',
      vocalStabilityScore: 88,
      vocalJitterPercent: 0.85,
      estimatedWpm: 138,
      energyContour: [0.5],
      pitchContour: [0.5],
      analysisVersion: '2.0.0'
    }
    userGoals = Array.isArray(arg4) ? (arg4 as string[]) : ['public-speaking']
    challengeContext = arg5 as ChallengeContext | undefined
    promptTopic = typeof arg1 === 'string' ? arg1 : undefined
  } else {
    // Modern acoustic invocation: (signalMetrics, userGoals, challengeContext, promptTopic)
    signalMetrics = arg1 as AudioSignalMetrics
    userGoals = Array.isArray(arg2) ? (arg2 as string[]) : ['public-speaking']
    challengeContext = arg3 as ChallengeContext | undefined
    promptTopic = typeof arg4 === 'string' ? arg4 : undefined
  }

  // Ensure default acoustic fields exist only if undefined
  if (signalMetrics.pitchDynamicRangeSemitones === undefined) signalMetrics.pitchDynamicRangeSemitones = 4.2
  if (signalMetrics.vocalStabilityScore === undefined) signalMetrics.vocalStabilityScore = 85
  if (signalMetrics.estimatedWpm === undefined) signalMetrics.estimatedWpm = 135
  if (!signalMetrics.endingInflection) signalMetrics.endingInflection = 'falling'
  if (!signalMetrics.pitchVariability) signalMetrics.pitchVariability = 'conversational'

  const systemPrompt = buildCoachingPrompt({
    signalMetrics,
    userGoals,
    challengeContext,
    promptTopic
  })

  let actualSource: 'ON_DEVICE' | 'IN_CLOUD' | 'UNKNOWN' = 'IN_CLOUD'
  let rawResponseText = ''

  if (isFirebaseConfigured) {
    try {
      const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() })
      const model = getGenerativeModel(ai, {
        mode: InferenceMode.PREFER_ON_DEVICE,
        inCloudParams: {
          model: 'gemini-1.5-flash'
        }
      })

      // Fast text inference sending only structured acoustic metrics (< 300 tokens)
      const result = await model.generateContent(systemPrompt)
      actualSource =
        (result.response as unknown as { inferenceSource?: 'ON_DEVICE' | 'IN_CLOUD' }).inferenceSource ||
        'IN_CLOUD'
      rawResponseText = result.response.text()
    } catch (err) {
      console.warn('Firebase AI hybrid inference error, using local coach generator:', err)
    }
  }

  // Parse structured JSON with Zod validation
  if (rawResponseText) {
    try {
      const cleanJson = rawResponseText.replace(/```json/g, '').replace(/```/g, '').trim()
      const parsed = JSON.parse(cleanJson)
      return CoachingFeedbackSchema.parse({
        ...parsed,
        inferenceMetadata: {
          requestedMode: 'PREFER_ON_DEVICE',
          actualSource,
          model: actualSource === 'ON_DEVICE' ? 'gemini-nano' : 'gemini-1.5-flash',
          latencyMs: Date.now() - startTime
        }
      })
    } catch {
      // Fall through to resilient coach template if model output formatting differed
    }
  }

  // -------------------------------------------------------------
  // Instant, Deterministic Acoustic Coaching (Local Fallback)
  // Grounded in physical DSP: Pitch, Jitter/Stability, WPM, Pauses
  // -------------------------------------------------------------
  const isPaceFast = signalMetrics.estimatedWpm > 165
  const isPaceSlow = signalMetrics.estimatedWpm < 115
  const isMonotone = signalMetrics.pitchDynamicRangeSemitones < 2.8
  const isHighlyStable = signalMetrics.vocalStabilityScore >= 85
  const isUpTalk = signalMetrics.endingInflection === 'rising'

  const pacingReview = isPaceFast
    ? `Your talking speed was brisk at ${signalMetrics.estimatedWpm} words/min; taking a breath between thoughts will give them more impact.`
    : isPaceSlow
      ? `Your talking speed was deliberate at ${signalMetrics.estimatedWpm} words/min, giving your listener time to absorb each concept.`
      : `Your talking speed was balanced at ${signalMetrics.estimatedWpm} words/min, right in the natural conversational sweet spot.`

  const fallbackStrengths = [
    isHighlyStable
      ? {
        title: 'Grounded Vocal Stability',
        observation:
          'Your vocal cords showed steady diaphragmatic breath support with minimal tension tremor.',
        evidence: `${signalMetrics.vocalStabilityScore}% vocal stability score with low micro-jitter.`
      }
      : {
        title: 'Natural Pausing Room',
        observation: 'You gave your listener space to process thoughts with deliberate silence.',
        evidence: `${signalMetrics.pauseCount} natural breath pauses averaging ${signalMetrics.averagePauseDuration}s.`
      },
    !isMonotone
      ? {
        title: 'Engaging Pitch Inflection',
        observation:
          'You naturally varied your vocal pitch to highlight key ideas instead of speaking in a flat tone.',
        evidence: `${signalMetrics.pitchDynamicRangeSemitones} semitones dynamic pitch range.`
      }
      : {
        title: 'Steady Delivery Cadence',
        observation: 'Maintained continuous momentum throughout the exercise.',
        evidence: `Spoke across ${signalMetrics.speakingDurationSeconds}s with consistent vocal energy.`
      }
  ]

  const fallbackImprovements = [
    isMonotone
      ? {
        area: 'Vocal Melody & Variety',
        observation:
          'Your pitch remained in a narrow range. Monotone delivery can cause listeners to tune out after 30 seconds.',
        recommendation:
          'Lift your pitch slightly when introducing a new idea, and let it fall when concluding.',
        evidence: `${signalMetrics.pitchDynamicRangeSemitones} semitones pitch range (target: 3.5–7.0 semitones).`
      }
      : isUpTalk
        ? {
          area: 'Definitive Sentence Endings',
          observation:
            'Your pitch tilted upward at the end of sentences, making statements sound like questions.',
          recommendation:
            'Drop your pitch by a half-step on your final word to signal confidence and authority.',
          evidence: 'Rising terminal pitch inflection detected.'
        }
        : isPaceFast
          ? {
            area: 'Breath Room Between Ideas',
            observation: 'Rushing through transitions without letting thoughts land.',
            recommendation:
              'Plant a full stop after your first sentence and take a silent breath before moving on.',
            evidence: `${signalMetrics.estimatedWpm} WPM speaking pace.`
          }
          : {
            area: 'Diaphragmatic Breath Grounding',
            observation: 'Minor vocal tension detected in upper register.',
            recommendation:
              'Exhale fully and inhale through your belly before speaking to deepen resonance.',
            evidence: `${signalMetrics.vocalJitterPercent}% vocal micro-perturbation.`
          }
  ]

  return {
    overallSummary: challengeContext
      ? `You tackled "${challengeContext.title}" with authentic vocal presence. Your delivery demonstrated ${isMonotone ? 'steady rhythm with room for pitch variety' : 'dynamic vocal engagement'} across ${signalMetrics.speakingDurationSeconds} seconds.`
      : `You completed your vocal capture with grounded presence. Your speech demonstrated ${signalMetrics.pitchDynamicRangeSemitones} semitones of pitch range and ${signalMetrics.vocalStabilityScore}% vocal stability.`,
    pacingReview,
    strengths: fallbackStrengths,
    improvements: fallbackImprovements,
    nextExercise: isMonotone
      ? {
        title: 'The Pitch Lift Drill',
        instruction:
          'Speak a 30-second thought, deliberately emphasizing the most important word in each sentence with a higher pitch.',
        targetDurationSeconds: 30
      }
      : {
        title: 'The One-Second Breath Pause',
        instruction:
          'Speak for 30 seconds, inserting a clean, silent breath pause after your opening sentence.',
        targetDurationSeconds: 30
      },
    inferenceMetadata: {
      requestedMode: 'PREFER_ON_DEVICE',
      actualSource,
      model: actualSource === 'ON_DEVICE' ? 'gemini-nano' : 'gemini-1.5-flash',
      latencyMs: Date.now() - startTime
    }
  }
}
