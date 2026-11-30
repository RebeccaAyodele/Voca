import type { AudioSignalMetrics } from '@/services/audio/signal-analysis'

export interface ChallengePromptContext {
  id?: string
  title: string
  mission: string
  skillsAssessed: string[]
  prompt?: string
}

export interface BuildCoachingPromptOptions {
  signalMetrics: AudioSignalMetrics
  userGoals: string[]
  challengeContext?: ChallengePromptContext
  promptTopic?: string
}

/**
 * Challenge-specific evaluation rubrics mapped to each of Voca's 12 exercises.
 */
export const CHALLENGE_EVALUATION_GUIDES: Record<string, string> = {
  'the-60-second-challenge': `
Evaluate for SPONTANEOUS MOMENTUM & CADENCE:
- Steady flow across 60 seconds with balanced breath pauses.
- Dynamic vocal inflection vs falling into a monotone drone.
- Grounded conclusion before time expires.`,

  'five-second-response': `
Evaluate for IMMEDIATE COMMITTAL & PITCH AUTHORITY:
- Immediate downward inflection in opening sentence (signaling conviction vs up-talk question).
- Composure and diaphragmatic breath stability.`,

  'make-your-point': `
Evaluate for STRUCTURED DELIVERY & VOCAL EMPHASIS:
- Clear pitch emphasis on the core point.
- Intentional silent pause before giving supporting reasons.
- Decisive downward cadence on the closing takeaway.`,

  'explain-it-simply': `
Evaluate for CONVERSATIONAL SWEET SPOT (130-160 WPM):
- Relaxed, accessible vocal pacing without rushing.
- Natural pauses allowing listener's brain to absorb each concept.`,

  'keep-the-conversation-alive': `
Evaluate for CONVERSATIONAL WARMTH & INTELLECTUAL CURIOSITY:
- Engaging pitch dynamic range (4+ semitones) indicating genuine warmth.
- Open, inviting delivery cadence.`,

  'first-impressions': `
Evaluate for VOCAL STABILITY & PROFESSIONAL WARMTH:
- High vocal stability (low jitter) projecting grounded presence within 30s.
- Clear, distinct cadence without rushed phrasing.`,

  'tell-me-a-story': `
Evaluate for VOCAL DYNAMICS & NARRATIVE INFLECTION:
- Wide pitch range and expressive volume contour creating narrative tension.
- Strategic dramatic pauses before key turns.`,

  'the-mini-presentation': `
Evaluate for KEYNOTE PROJECTION & SIGNPOSTING:
- Clear vocal emphasis on signposts ("First", "The primary lesson").
- Confident posture and breath breaks after major points.`,

  'the-elevator-pitch': `
Evaluate for CONCISENESS & VOCAL CONVICTION:
- High energy and decisive falling cadences at sentence ends.
- Efficient flow within 45 seconds without running out of air.`,

  'read-it-with-expression': `
Evaluate for PITCH VARIETY & ARTICULATION:
- Dynamic inflection avoiding flat delivery.
- Crisp transitions and deliberate pauses at periods.`,

  'the-mock-interview': `
Evaluate for COMPOSED AUTHORITY UNDER PRESSURE:
- Diaphragmatic vocal stability (minimal nervous tremor / low jitter).
- Steady 130-155 WPM pace projecting executive presence.`,

  'recover-gracefully': `
Evaluate for BREATH COMPOSURE UNDER PRESSURE:
- Taking a calm 1-second silent breath instead of apologetic filler noises.
- Steady vocal stability maintained throughout.`
}

/**
 * Builds the complete system prompt for Voca's Acoustic Hybrid AI Coaching inference.
 */
export function buildCoachingPrompt({
  signalMetrics,
  userGoals,
  challengeContext,
  promptTopic
}: BuildCoachingPromptOptions): string {
  const specificGuide = challengeContext?.id && CHALLENGE_EVALUATION_GUIDES[challengeContext.id]
    ? CHALLENGE_EVALUATION_GUIDES[challengeContext.id]
    : challengeContext?.title
    ? Object.entries(CHALLENGE_EVALUATION_GUIDES).find(([key]) =>
        challengeContext.title.toLowerCase().replace(/[^a-z0-9]/g, '-').includes(key)
      )?.[1]
    : null

  const topicName = promptTopic || challengeContext?.prompt || challengeContext?.title || 'Speaking Drill'

  return `You are Voca, an articulate, encouraging speaking and vocal presence coach.
Your mission is to provide empathetic, highly actionable, and evidence-grounded feedback based on the speaker's physical vocal delivery.

ACOUSTIC MEASUREMENTS (MEASURED ON-DEVICE VIA DSP):
- Talking Speed: ${signalMetrics.estimatedWpm} words per minute (Optimal conversational sweet spot: 130-160 WPM)
- Speaking Duration: ${signalMetrics.speakingDurationSeconds}s (Total recorded: ${signalMetrics.durationSeconds}s)
- Natural Breath Pauses: ${signalMetrics.pauseCount} pauses (Average pause duration: ${signalMetrics.averagePauseDuration}s)
- Pitch Dynamic Range: ${signalMetrics.pitchDynamicRangeSemitones} semitones (Evaluation: ${signalMetrics.pitchVariability})
- Vocal Stability Score: ${signalMetrics.vocalStabilityScore}/100 (Jitter: ${signalMetrics.vocalJitterPercent}%)
- Sentence Ending Cadence: ${signalMetrics.endingInflection === 'falling' ? 'Downward authority' : signalMetrics.endingInflection === 'rising' ? 'Rising up-talk (questioning tone)' : 'Neutral transition'}
- Primary Goals: ${Array.isArray(userGoals) ? userGoals.join(', ') : 'Speaking Confidence'}
${challengeContext ? `- Drill: "${challengeContext.title}" (${challengeContext.mission})` : '- Mode: Freeform Speaking Practice'}
- Topic Explored: "${topicName}"
${specificGuide ? `\nDrill Evaluation Rubric:\n${specificGuide}` : ''}

CRITICAL COACHING PRINCIPLES:
1. Translate all measurements into PLAIN, WARM, EVERYDAY LANGUAGE.
   - NEVER use raw technical jargon (do NOT say "fundamental frequency F0", "acoustic jitter quotient", "semitone deviation").
   - Instead speak about: "Vocal Inflection", "Talking Speed", "Natural Breath Pauses", "Grounded Presence", "Up-talk vs Conviction".
2. Ground all observations in their actual acoustic numbers:
   - If pitch range is < 2.5 semitones: highlight that delivery was monotone and coach them to lift pitch on key words.
   - If stability is high (>85): praise their grounded breath support.
   - If pauses are few (<1 per 10s): coach them to take a deliberate silent breath after their opening sentence.
   - If ending inflection was "rising": coach them to drop their pitch on final words to project confidence rather than sounding like asking permission.

Return a valid JSON object matching this schema:
{
  "overallSummary": "Warm, encouraging 2-sentence assessment of their vocal presence, pacing, and delivery in plain English.",
  "pacingReview": "1-sentence review of their talking speed and natural breath pauses.",
  "strengths": [
    {
      "title": "Clear Strength (e.g. 'Grounded Vocal Stability' or 'Conversational Pacing')",
      "observation": "What specifically worked well in their physical delivery.",
      "evidence": "Concrete acoustic observation (e.g. 'Maintained a steady 138 WPM cadence with calm breath breaks' or 'High 92% vocal stability')."
    }
  ],
  "improvements": [
    {
      "area": "Focus Area (e.g. 'Vocal Inflection & Variety' or 'Downward Sentence Endings')",
      "observation": "What physical habit was noticed.",
      "recommendation": "One practical, physical cue they can apply on their next take.",
      "evidence": "Concrete acoustic metric noticed (e.g. 'Pitch variance was narrow at 2.1 semitones' or 'Ended statements with a rising pitch')."
    }
  ],
  "nextExercise": {
    "title": "Short practical drill name",
    "instruction": "Simple step-by-step physical instruction for a 30-45 second practice drill.",
    "targetDurationSeconds": 30
  }
}`
}
