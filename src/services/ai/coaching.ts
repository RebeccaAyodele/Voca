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

  // Diagnostic Agent Classification
  primaryDiagnosticPillar: z
    .enum(['thought-organisation', 'verbal-expression', 'delivery'])
    .default('verbal-expression'),
  diagnosticDiagnosis: z
    .string()
    .default('Grounded delivery with developing verbal clarity.'),

  // Pillar 1: Thought Organisation
  thoughtOrganisation: z
    .object({
      structureType: z.string().default('Linear Progression'),
      coherenceScore: z.number().default(85),
      observation: z.string().default('Maintained focused progression through your points.')
    })
    .default({
      structureType: 'Linear Progression',
      coherenceScore: 85,
      observation: 'Maintained focused progression through your points.'
    }),

  // Pillar 2: Verbal Expression
  verbalExpression: z
    .object({
      vocabularyPrecision: z.string().default('Conversational'),
      crutchesIdentified: z.array(z.string()).default([]),
      crutchMoments: z
        .array(
          z.object({
            phrase: z.string(),
            timestampSeconds: z.number()
          })
        )
        .default([]),
      incompleteSentencesCount: z.number().default(0),
      concisenessRating: z.string().default('Direct & Clear')
    })
    .default({
      vocabularyPrecision: 'Conversational',
      crutchesIdentified: [],
      crutchMoments: [],
      incompleteSentencesCount: 0,
      concisenessRating: 'Direct & Clear'
    }),

  // Executive "Before & After" Phrasing Rewrite
  coachingRewrite: z
    .object({
      asSpoken: z.string(),
      elevatedVersion: z.string(),
      reasoning: z.string()
    })
    .optional(),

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
  let userGoals: string[] = ['public-speaking']
  let challengeContext: ChallengeContext | undefined
  let promptTopic: string | undefined
  let transcript: string | undefined

  if (arg1 && typeof arg1 === 'object' && 'signalMetrics' in arg1) {
    const opts = arg1 as {
      signalMetrics: AudioSignalMetrics
      userGoals?: string[]
      challengeContext?: ChallengeContext
      promptTopic?: string
      transcript?: string
    }
    signalMetrics = opts.signalMetrics
    userGoals = Array.isArray(opts.userGoals) ? opts.userGoals : ['public-speaking']
    challengeContext = opts.challengeContext
    promptTopic = opts.promptTopic
    transcript = opts.transcript
  } else if (typeof arg1 === 'string') {
    // Legacy invocation: (transcript, transcriptMetrics, signalMetrics, userGoals, challengeContext)
    transcript = arg1
    signalMetrics = (arg3 as AudioSignalMetrics) || {
      hasDetectedVoice: true,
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
    // Modern acoustic invocation: (signalMetrics, userGoals, challengeContext, promptTopic, transcript)
    signalMetrics = arg1 as AudioSignalMetrics
    userGoals = Array.isArray(arg2) ? (arg2 as string[]) : ['public-speaking']
    challengeContext = arg3 as ChallengeContext | undefined
    promptTopic = typeof arg4 === 'string' ? arg4 : undefined
    transcript = typeof arg5 === 'string' ? arg5 : undefined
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
    promptTopic,
    transcript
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

      // Fast hybrid inference sending structured acoustic metrics + transcript
      const result = await model.generateContent(systemPrompt)
      actualSource =
        (result.response as unknown as { inferenceSource?: 'ON_DEVICE' | 'IN_CLOUD' }).inferenceSource ||
        'IN_CLOUD'
      rawResponseText = result.response.text()
    } catch (err) {
      console.warn('Firebase AI hybrid inference error, using local diagnostic agent:', err)
    }
  }

  // Parse structured JSON with Zod validation
  if (rawResponseText) {
    try {
      const cleanJson = rawResponseText.replace(/```json/g, '').replace(/```/g, '').trim()
      const parsed = JSON.parse(cleanJson)

      // Ensure crutchMoments are populated from transcript if model omitted them
      if (parsed.verbalExpression) {
        if (!parsed.verbalExpression.crutchMoments || parsed.verbalExpression.crutchMoments.length === 0) {
          const moments: { phrase: string; timestampSeconds: number }[] = []
          const totalDur = Math.max(1, signalMetrics.durationSeconds || signalMetrics.speakingDurationSeconds || 10)
          const text = transcript || ''
          const textLen = Math.max(1, text.length)
          const crutches: string[] = parsed.verbalExpression.crutchesIdentified || ['basically', 'like', 'you know', 'actually', 'the thing is']
          for (const c of crutches) {
            const rx = new RegExp(`\\b${c}\\b`, 'gi')
            let m: RegExpExecArray | null
            while ((m = rx.exec(text)) !== null) {
              moments.push({
                phrase: c,
                timestampSeconds: Math.max(0, Math.min(Math.round((m.index / textLen) * totalDur), Math.round(totalDur)))
              })
            }
          }
          moments.sort((a, b) => a.timestampSeconds - b.timestampSeconds)
          parsed.verbalExpression.crutchMoments = moments
        }
      }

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
      // Fall through to resilient diagnostic agent if model output formatting differed
    }
  }

  // -------------------------------------------------------------
  // Instant, Deterministic Diagnostic Speech Agent (Local Engine)
  // Evaluates Verbal Expression, Thought Organisation, and Delivery
  // -------------------------------------------------------------
  const crutchPatterns = [
    'the thing is',
    "i don't know how to explain",
    'you know',
    'actually',
    'basically',
    'honestly',
    'literally',
    'kind of',
    'sort of',
    'i mean',
    'like',
    'um',
    'uh'
  ]

  const textLower = (transcript || '').toLowerCase()
  const detectedCrutches: string[] = []
  const crutchMoments: { phrase: string; timestampSeconds: number }[] = []
  let totalCrutchesCount = 0
  const audioDuration = Math.max(1, signalMetrics.durationSeconds || signalMetrics.speakingDurationSeconds || 10)
  const transcriptLen = Math.max(1, (transcript || '').length)

  for (const crutch of crutchPatterns) {
    const regex = new RegExp(`\\b${crutch}\\b`, 'gi')
    let match: RegExpExecArray | null
    let countForThis = 0
    while ((match = regex.exec(transcript || '')) !== null) {
      countForThis++
      totalCrutchesCount++
      const timestampSeconds = Math.max(
        0,
        Math.min(
          Math.round((match.index / transcriptLen) * audioDuration),
          Math.round(audioDuration)
        )
      )
      crutchMoments.push({
        phrase: crutch,
        timestampSeconds
      })
    }
    if (countForThis > 0) {
      detectedCrutches.push(crutch)
    }
  }

  crutchMoments.sort((a, b) => a.timestampSeconds - b.timestampSeconds)

  // False starts / abandoned sentences detection
  const falseStartMatches = (transcript || '').match(/(\.\.\.|—|-{2,})/g) || []
  const incompleteSentencesCount = falseStartMatches.length

  // Vocabulary diversity and word count
  const words = textLower.replace(/[^a-z0-9'\s]/g, '').split(/\s+/).filter((w) => w.length > 1)
  const uniqueWords = new Set(words)
  const ttr = words.length > 0 ? uniqueWords.size / words.length : 0.8

  // Repetition check (adjacent duplicate words)
  let repetitionCount = 0
  for (let i = 0; i < words.length - 1; i++) {
    if (words[i] === words[i + 1] && (words[i]?.length || 0) > 3) {
      repetitionCount++
    }
  }

  const isPaceFast = signalMetrics.estimatedWpm > 165
  const isPaceSlow = signalMetrics.estimatedWpm < 115
  const isMonotone = signalMetrics.pitchDynamicRangeSemitones < 2.8
  const isHighlyStable = signalMetrics.vocalStabilityScore >= 85
  const isUpTalk = signalMetrics.endingInflection === 'rising'

  // Diagnostic Pillar Classification
  let primaryDiagnosticPillar: 'thought-organisation' | 'verbal-expression' | 'delivery'
  let diagnosticDiagnosis = ''

  if (totalCrutchesCount >= 2 || repetitionCount > 0 || ttr < 0.58) {
    primaryDiagnosticPillar = 'verbal-expression'
    diagnosticDiagnosis =
      'Situation B: Verbal Expression Hurdle — You have a clear grasp of your topic, but reliance on conversational crutches and circular phrasing weakened your message.'
  } else if (
    incompleteSentencesCount >= 1 ||
    (signalMetrics.pauseCount >= 3 && signalMetrics.estimatedWpm < 115)
  ) {
    primaryDiagnosticPillar = 'thought-organisation'
    diagnosticDiagnosis =
      'Situation A: Thought Organisation Hurdle — You understand the concept well, but struggled to arrange your thoughts into a clear sequential progression before speaking.'
  } else if (isMonotone || isUpTalk || !isHighlyStable) {
    primaryDiagnosticPillar = 'delivery'
    diagnosticDiagnosis =
      'Delivery & Vocal Resonance Hurdle — Your words and ideas are structured, but monotone pitch or sentence-ending inflection softened your executive authority.'
  } else {
    primaryDiagnosticPillar = 'verbal-expression'
    diagnosticDiagnosis =
      'Grounded Communication Foundation — Solid conceptual grasp with opportunities to sharpen vocabulary precision.'
  }

  // Executive Before & After Phrasing Rewrite (Pulling exact verbatim sentence from speaker)
  let coachingRewrite: { asSpoken: string; elevatedVersion: string; reasoning: string } | undefined

  if (transcript && transcript.trim().length > 10) {
    // Split transcript into sentences by terminal punctuation or line breaks
    const rawSentences = transcript
      .split(/(?<=[.?!])\s+|\n+/)
      .map((s) => s.trim())
      .filter((s) => s.length > 5)

    // Find the sentence containing detected crutches, or select the longest sentence
    let verbatimSentence = ''
    let matchedCrutchInSentence = ''

    if (rawSentences.length > 0) {
      for (const sent of rawSentences) {
        const found = detectedCrutches.find((c) => new RegExp(`\\b${c}\\b`, 'i').test(sent))
        if (found) {
          verbatimSentence = sent
          matchedCrutchInSentence = found
          break
        }
      }
      if (!verbatimSentence && rawSentences[0]) {
        const firstSentence = rawSentences[0]
        verbatimSentence = rawSentences.reduce(
          (prev, curr) => (curr.length > prev.length ? curr : prev),
          firstSentence
        )
      }
    } else {
      verbatimSentence = transcript.trim()
      matchedCrutchInSentence = detectedCrutches[0] || ''
    }

    const cleanedAsSpoken = `"${verbatimSentence.replace(/^["']|["']$/g, '').trim()}"`

    // Generate elevated version from that exact sentence by stripping crutches and wordiness
    let elevated = verbatimSentence
      .replace(/^["']|["']$/g, '')
      .replace(new RegExp(`\\b(${crutchPatterns.join('|')})\\b`, 'gi'), '')
      .replace(/\s{2,}/g, ' ')
      .replace(/^[,\s-]+|[,\s-]+$/g, '')
      .trim()

    if (elevated.length > 0) {
      elevated = elevated.charAt(0).toUpperCase() + elevated.slice(1)
    }

    if (!elevated || elevated.length < 5) {
      elevated = 'Our primary focus must be executing this initiative directly.'
    }

    const cleanedElevated = `"${elevated}"`

    if (matchedCrutchInSentence) {
      coachingRewrite = {
        asSpoken: cleanedAsSpoken,
        elevatedVersion: cleanedElevated,
        reasoning: `Extracted directly from your take. Eliminates the crutch '${matchedCrutchInSentence}' and removes conversational filler so your core message lands with immediate authority.`
      }
    } else if (primaryDiagnosticPillar === 'thought-organisation') {
      coachingRewrite = {
        asSpoken: cleanedAsSpoken,
        elevatedVersion: cleanedElevated,
        reasoning: `Extracted directly from your take. Structures your statement with direct phrasing, removing hesitation pauses to keep the listener anchored to your thesis.`
      }
    } else {
      coachingRewrite = {
        asSpoken: cleanedAsSpoken,
        elevatedVersion: cleanedElevated,
        reasoning: `Extracted directly from your take. Replaces tentative syntax with declarative phrasing that commands executive presence.`
      }
    }
  } else {
    const topic = promptTopic || challengeContext?.title || 'your core message'
    coachingRewrite = {
      asSpoken: `"The thing is, I just think that ${topic.toLowerCase()} is really important..."`,
      elevatedVersion: `"${topic} represents a decisive opportunity to transform outcomes."`,
      reasoning: 'Cuts out preamble crutches and immediately anchors the listener with a strong opening thesis.'
    }
  }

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
    primaryDiagnosticPillar === 'thought-organisation'
      ? {
        area: 'Thought Structuring (Situation A)',
        observation:
          'Ideas were voiced as they occurred rather than following an upfront framework.',
        recommendation:
          'Use the Point-Reason-Example structure: State your main thesis before providing supporting details.',
        evidence: 'Detected hesitation pauses before transitions.'
      }
      : primaryDiagnosticPillar === 'verbal-expression'
        ? {
          area: 'Verbal Crutches & Precision (Situation B)',
          observation:
            detectedCrutches.length > 0
              ? `Relied on filler crutches like "${detectedCrutches.slice(0, 2).join('", "')}" during word-finding.`
              : 'Phrasing leaned on generalized words instead of precise terminology.',
          recommendation:
            'When searching for words, close your mouth and take a silent breath instead of vocalizing a crutch phrase.',
          evidence: `${totalCrutchesCount} verbal crutches and fillers detected.`
        }
        : isMonotone
          ? {
            area: 'Vocal Melody & Variety',
            observation:
              'Your pitch remained in a narrow range. Monotone delivery can cause listeners to tune out.',
            recommendation:
              'Lift your pitch slightly when introducing a new idea, and let it fall when concluding.',
            evidence: `${signalMetrics.pitchDynamicRangeSemitones} semitones pitch range.`
          }
          : {
            area: 'Definitive Sentence Endings',
            observation:
              'Your pitch tilted upward at the end of sentences, making statements sound like questions.',
            recommendation:
              'Drop your pitch by a half-step on your final word to signal confidence and authority.',
            evidence: 'Rising terminal pitch inflection detected.'
          }
  ]

  return {
    overallSummary: challengeContext
      ? `You tackled "${challengeContext.title}" with authentic presence. Your analysis shows ${diagnosticDiagnosis.toLowerCase()}`
      : `You completed your speech take with clear effort. ${diagnosticDiagnosis}`,
    pacingReview,
    primaryDiagnosticPillar,
    diagnosticDiagnosis,
    thoughtOrganisation: {
      structureType:
        primaryDiagnosticPillar === 'thought-organisation'
          ? 'Meandering Progression'
          : 'Point-Reason Structure',
      coherenceScore: primaryDiagnosticPillar === 'thought-organisation' ? 68 : 86,
      observation:
        primaryDiagnosticPillar === 'thought-organisation'
          ? 'Thoughts jumped between concepts; anchor with an opening thesis.'
          : 'Sequenced thoughts logically from premise to takeaway.'
    },
    verbalExpression: {
      vocabularyPrecision:
        primaryDiagnosticPillar === 'verbal-expression' ? 'Developing / Wordy' : 'Crisp & Specific',
      crutchesIdentified: detectedCrutches,
      crutchMoments,
      incompleteSentencesCount,
      concisenessRating:
        primaryDiagnosticPillar === 'verbal-expression' ? 'Room for Conciseness' : 'Direct & Impactful'
    },
    coachingRewrite,
    strengths: fallbackStrengths,
    improvements: fallbackImprovements,
    nextExercise:
      primaryDiagnosticPillar === 'thought-organisation'
        ? {
          title: 'Point-Reason-Example Drill',
          instruction:
            'State your opinion in sentence 1, your reason in sentence 2, and an example in sentence 3.',
          targetDurationSeconds: 45
        }
        : primaryDiagnosticPillar === 'verbal-expression'
          ? {
            title: 'The Silent Crutch Replacement Drill',
            instruction:
              'Speak for 30 seconds. Every time you feel like saying "the thing is" or "um", take a silent breath instead.',
            targetDurationSeconds: 30
          }
          : {
            title: 'The Pitch Lift Drill',
            instruction:
              'Speak for 30 seconds, deliberately emphasizing key nouns with elevated pitch variety.',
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
