import { describe, it, expect } from 'vitest'
import { CoachingFeedbackSchema, generateCoachingFeedback } from './coaching'
import type { AudioSignalMetrics } from '@/services/audio/signal-analysis'

describe('CoachingFeedbackSchema', () => {
  it('validates a conformant coaching feedback object', () => {
    const validData = {
      overallSummary: 'Strong, steady cadence with natural tonal warmth.',
      pacingReview: 'At 140 WPM, your delivery was comfortably within the optimal range.',
      strengths: [
        {
          title: 'Steady Rhythm',
          observation: 'Maintained composure throughout key ideas.',
          evidence: '140 WPM'
        }
      ],
      improvements: [
        {
          area: 'Filler Awareness',
          observation: 'Slight reliance on "um" when transitioning between thoughts.',
          recommendation: 'Embrace a quiet one-second pause instead of vocalizing.',
          evidence: '2 fillers detected'
        }
      ],
      nextExercise: {
        title: 'The Intentional Pause',
        instruction: 'Deliver a 15-second response inserting silence before every bullet point.',
        targetDurationSeconds: 15
      },
      inferenceMetadata: {
        requestedMode: 'PREFER_ON_DEVICE',
        actualSource: 'ON_DEVICE' as const,
        model: 'gemini-nano',
        latencyMs: 142
      }
    }

    const result = CoachingFeedbackSchema.safeParse(validData)
    expect(result.success).toBe(true)
  })

  it('rejects incomplete or malformed coaching data', () => {
    const invalidData = {
      overallSummary: 'Good talk',
      // missing pacingReview, strengths, improvements, nextExercise, inferenceMetadata
    }

    const result = CoachingFeedbackSchema.safeParse(invalidData)
    expect(result.success).toBe(false)
  })
})

describe('generateCoachingFeedback fallback', () => {
  it('generates an evidence-grounded coaching assessment using local fallback', async () => {
    const mockSignalMetrics: AudioSignalMetrics = {
      hasDetectedVoice: true,
      durationSeconds: 15.0,
      speakingDurationSeconds: 13.2,
      pauseCount: 2,
      averagePauseDuration: 0.9,
      pauseDurations: [0.8, 1.0],
      rmsMean: 0.08,
      rmsVariation: 0.03,
      meanPitchHz: 145,
      pitchDynamicRangeSemitones: 4.8,
      pitchVariability: 'conversational',
      endingInflection: 'falling',
      vocalStabilityScore: 91,
      vocalJitterPercent: 0.72,
      estimatedWpm: 138,
      energyContour: [0.2, 0.6, 0.8, 0.5, 0.3],
      pitchContour: [0.4, 0.5, 0.6, 0.4, 0.3],
      analysisVersion: '2.0.0-dsp-yin'
    }

    const feedback = await generateCoachingFeedback(
      mockSignalMetrics,
      ['public-speaking'],
      {
        id: 'pitch-deck-presentation',
        title: 'Pitch Deck & Presentation Drill',
        mission: 'Deliver a crisp, grounded pitch',
        skillsAssessed: ['Pitch Inflection', 'Pacing']
      }
    )

    expect(feedback).toBeDefined()
    expect(feedback.overallSummary).toBeTruthy()
    expect(feedback.pacingReview).toBeTruthy()
    expect(feedback.strengths.length).toBeGreaterThan(0)
    expect(feedback.improvements.length).toBeGreaterThan(0)
    expect(feedback.nextExercise.title).toBeTruthy()
    expect(feedback.inferenceMetadata).toBeDefined()
    expect(['ON_DEVICE', 'IN_CLOUD', 'UNKNOWN']).toContain(feedback.inferenceMetadata.actualSource)
  })

  it('identifies verbal expression hurdle (Situation B) when speaker relies on crutches like "the thing is"', async () => {
    const mockSignalMetrics: AudioSignalMetrics = {
      hasDetectedVoice: true,
      durationSeconds: 20.0,
      speakingDurationSeconds: 18.0,
      pauseCount: 2,
      averagePauseDuration: 1.0,
      pauseDurations: [1.0, 1.0],
      rmsMean: 0.08,
      rmsVariation: 0.03,
      meanPitchHz: 145,
      pitchDynamicRangeSemitones: 4.5,
      pitchVariability: 'conversational',
      endingInflection: 'falling',
      vocalStabilityScore: 88,
      vocalJitterPercent: 0.8,
      estimatedWpm: 140,
      energyContour: [0.5],
      pitchContour: [0.5],
      analysisVersion: '2.1.0'
    }

    const crutchTranscript = 'The thing is, I know what I want to say, but basically it is just really hard to explain.'

    const feedback = await generateCoachingFeedback(
      mockSignalMetrics,
      ['public-speaking'],
      undefined,
      'Project Explanation',
      crutchTranscript
    )

    expect(feedback.primaryDiagnosticPillar).toBe('verbal-expression')
    expect(feedback.diagnosticDiagnosis).toContain('Situation B: Verbal Expression Hurdle')
    expect(feedback.verbalExpression.crutchesIdentified).toContain('the thing is')
    expect(feedback.verbalExpression.crutchesIdentified).toContain('basically')
    expect(feedback.verbalExpression.crutchMoments.length).toBeGreaterThanOrEqual(2)
    expect(feedback.verbalExpression.crutchMoments[0]?.timestampSeconds).toBeGreaterThanOrEqual(0)
    expect(feedback.coachingRewrite).toBeDefined()
    expect(feedback.coachingRewrite?.asSpoken).toContain('The thing is')
    expect(feedback.coachingRewrite?.elevatedVersion).toBeTruthy()
  })

  it('identifies thought organisation hurdle (Situation A) when speaker has false starts and hesitant pauses', async () => {
    const mockSignalMetrics: AudioSignalMetrics = {
      hasDetectedVoice: true,
      durationSeconds: 25.0,
      speakingDurationSeconds: 16.0,
      pauseCount: 4,
      averagePauseDuration: 2.2,
      pauseDurations: [2.0, 2.5],
      rmsMean: 0.07,
      rmsVariation: 0.03,
      meanPitchHz: 140,
      pitchDynamicRangeSemitones: 3.8,
      pitchVariability: 'conversational',
      endingInflection: 'falling',
      vocalStabilityScore: 86,
      vocalJitterPercent: 0.9,
      estimatedWpm: 98,
      energyContour: [0.4],
      pitchContour: [0.4],
      analysisVersion: '2.1.0'
    }

    const hesitantTranscript = 'I understand how this works... but wait, first you have to... actually let me back up.'

    const feedback = await generateCoachingFeedback(
      mockSignalMetrics,
      ['clarity-articulation'],
      undefined,
      'Complex System Explanation',
      hesitantTranscript
    )

    expect(feedback.primaryDiagnosticPillar).toBe('thought-organisation')
    expect(feedback.diagnosticDiagnosis).toContain('Situation A: Thought Organisation Hurdle')
    expect(feedback.thoughtOrganisation.coherenceScore).toBeLessThan(80)
    expect(feedback.coachingRewrite).toBeDefined()
  })
})
