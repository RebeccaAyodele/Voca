import type { AudioSignalMetrics } from '@/services/audio/signal-analysis'

export interface ChallengePromptContext {
  id?: string
  title: string
  mission: string
  skillsAssessed: string[]
  prompt?: string
  challengeType?: 'standard' | 'rapid-fire' | 'storytelling' | 'pitch-deck' | 'mock-interview'
  rapidFirePrompts?: string[]
  deckData?: {
    fileName: string
    slideCues: string[]
    rawText: string
  }
  resumeData?: {
    fileName: string
    rolesAndSkills: string[]
    rawText: string
  }
}

export interface BuildCoachingPromptOptions {
  signalMetrics: AudioSignalMetrics
  userGoals: string[]
  challengeContext?: ChallengePromptContext
  promptTopic?: string
  transcript?: string
}

/**
 * Challenge-specific evaluation rubrics mapped to each of Voca's exercises.
 */
export const CHALLENGE_EVALUATION_GUIDES: Record<string, string> = {
  'the-60-second-challenge': `
Evaluate for SPONTANEOUS MOMENTUM & CADENCE:
- Steady flow across the speaking duration with balanced breath pauses.
- Dynamic vocal inflection vs falling into a monotone drone.
- Grounded conclusion before time expires.`,

  'five-second-response': `
Evaluate for 5-SECOND RAPID RESPONSE & ZERO-LATENCY SPONTANEITY:
- Rapid verbal retrieval: did the speaker commit immediately to each new prompt without halting, hesitating, or stalling?
- Immediate downward pitch cadence on the opening sentence of each answer (signaling certainty).
- Agile topic transitions with zero filler pauses (um, uh, you know).`,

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
Evaluate for 3-ACT NARRATIVE ARC & EMOTIONAL INFLECTION:
- 3-Act Structure: Hook in the opening 25%, Tension & Conflict in the middle 50%, Resolution & Lesson in the final 25%.
- Descriptive phrasing: vivid imagery and sensory verbs.
- Emotional inflection: dynamic pitch and energy shifts reflecting tension and resolution.`,

  'the-mini-presentation': `
Evaluate for KEYNOTE PROJECTION & SIGNPOSTING:
- Clear vocal emphasis on signposts ("First", "The primary lesson").
- Confident posture and breath breaks after major points.`,

  'the-elevator-pitch': `
Evaluate for CONCISENESS & VOCAL CONVICTION:
- High energy and decisive falling cadences at sentence ends.
- Efficient flow within 45 seconds without running out of air.`,

  'pitch-deck-presentation': `
Evaluate for PITCH DECK ALIGNMENT, AUDIENCE FIT & INVESTOR CONVICTION:
- Deck alignment: clear articulation of slide cues (Problem, Differentiated Solution, Business Traction, Ask).
- Audience adaptation: tailored tone suitable for an investor or stakeholder committee.
- Investor conviction: steady, confident cadence without rambling or defensive qualifiers.`,

  'the-mock-interview': `
Evaluate for EXECUTIVE BEHAVIORAL INTERVIEW PRESENCE & STAR RIGOR:
- Structured Answers using STAR (Situation, Task, Action, Result) with 60% of focus on personal Actions.
- Adaptability to follow-up probing questions: how smoothly did the candidate transition when the interviewer intervened?
- CV alignment: faithfulness to the background claimed without defensive over-justification.
- Vocal composure: diaphragmatic stability, low tremor/low jitter under pressure.`
}

/**
 * Builds the complete system prompt for Voca's Acoustic Hybrid AI Coaching inference.
 */
export function buildCoachingPrompt({
  signalMetrics,
  userGoals,
  challengeContext,
  promptTopic,
  transcript
}: BuildCoachingPromptOptions): string {
  const specificGuide = challengeContext?.id && CHALLENGE_EVALUATION_GUIDES[challengeContext.id]
    ? CHALLENGE_EVALUATION_GUIDES[challengeContext.id]
    : challengeContext?.title
      ? Object.entries(CHALLENGE_EVALUATION_GUIDES).find(([key]) =>
        challengeContext.title.toLowerCase().replace(/[^a-z0-9]/g, '-').includes(key)
      )?.[1]
      : null

  const topicName = promptTopic || challengeContext?.prompt || challengeContext?.title || 'Speaking Drill'

  const deckSection = challengeContext?.deckData
    ? `\nPITCH DECK OUTLINE & SLIDE CUES (UPLOADED BY SPEAKER):
Deck Document: ${challengeContext.deckData.fileName}
Key Slide Cues:
${challengeContext.deckData.slideCues.map((c, i) => `  ${i + 1}. ${c}`).join('\n')}
Deck Text Extract:
"${challengeContext.deckData.rawText.slice(0, 1500)}"
* Special Evaluation: Evaluate how faithfully the speaker covered their slide claims, their audience framing, and their investor conviction.\n`
    : ''

  const rapidFireSection = challengeContext?.challengeType === 'rapid-fire'
    ? `\nRAPID-FIRE DRILL SPECS:
A new question was presented every 5 seconds.
Prompts:
${challengeContext.rapidFirePrompts?.map((p, i) => `  - Q${i + 1}: ${p}`).join('\n') || 'Questions rotated every 5 seconds'}
* Special Evaluation: Prioritize verbal agility, prompt reaction speed, and avoiding stalling pauses.\n`
    : ''

  const storytellingSection = challengeContext?.challengeType === 'storytelling'
    ? `\nSTORYTELLING & NARRATIVE ARC DRILL SPECS:
* Special Evaluation: Measure the 3-act narrative arc:
  - Phase 1 (0-25%): Hook & context setting
  - Phase 2 (25-75%): Obstacle, tension & conflict
  - Phase 3 (75-100%): Resolution & transformation
* Note descriptive phrasing and emotional pitch inflection.\n`
    : ''

  const resumeSection = challengeContext?.resumeData
    ? `\nCANDIDATE CV / RESUME CONTEXT (UPLOADED BY SPEAKER):
Document: ${challengeContext.resumeData.fileName}
Extracted Background & Skills: ${challengeContext.resumeData.rolesAndSkills.join(', ')}
CV Text Extract:
"${challengeContext.resumeData.rawText.slice(0, 1500)}"
* Special Evaluation: Measure how faithfully the candidate backs up their resume claims using the STAR structure (Situation, Task, Action, Result) and how smoothly they handle interviewer follow-up questions.\n`
    : ''

  return `You are Voca's Executive AI Speech & Communication Diagnostic Agent.
Your mission is to understand what the speaker said, how they said it, and deeply REASON across their verbal expression, thought organisation, and vocal delivery.

TOPIC / PROMPT ADDRESSED:
"${topicName}"
${deckSection}${rapidFireSection}${storytellingSection}${resumeSection}
SPOKEN WORDS & TRANSCRIPT:
${transcript && transcript.trim().length > 0 ? `"${transcript}"` : '(Transcript not captured by browser Speech API; evaluate from acoustic telemetry and topic alignment)'}

ACOUSTIC MEASUREMENTS (MEASURED ON-DEVICE VIA DSP):
- Talking Speed: ${signalMetrics.estimatedWpm} words per minute (Optimal conversational sweet spot: 130-160 WPM)
- Speaking Duration: ${signalMetrics.speakingDurationSeconds}s (Total recorded: ${signalMetrics.durationSeconds}s)
- Natural Breath Pauses: ${signalMetrics.pauseCount} pauses (Average pause duration: ${signalMetrics.averagePauseDuration}s)
- Pitch Dynamic Range: ${signalMetrics.pitchDynamicRangeSemitones} semitones (Evaluation: ${signalMetrics.pitchVariability})
- Vocal Stability Score: ${signalMetrics.vocalStabilityScore}/100 (Jitter: ${signalMetrics.vocalJitterPercent}%)
- Sentence Ending Cadence: ${signalMetrics.endingInflection === 'falling' ? 'Downward authority' : signalMetrics.endingInflection === 'rising' ? 'Rising up-talk (questioning tone)' : 'Neutral transition'}
- Primary Goals: ${userGoals.join(', ')}
${challengeContext ? `- Drill: "${challengeContext.title}" (${challengeContext.mission})` : '- Mode: Freeform Speaking Practice'}
${specificGuide ? `\nDrill Evaluation Rubric:\n${specificGuide}` : ''}

CRITICAL AGENT REASONING GUIDELINES:
You must analyze the speaker across three core communication dimensions:
1. THOUGHT ORGANISATION:
   - Did the speaker organize their thoughts into a coherent sequence (e.g. Thesis -> Supporting Reason -> Example)?
   - Did they start sentences and abandon them halfway through (incomplete thoughts)?
   - Situation A Check: Did they understand the concept well, but struggle to arrange their explanation into a coherent sequence?
2. VERBAL EXPRESSION:
   - Did they use precise descriptive vocabulary or fall into vague generalizations?
   - Did they use verbal crutches ("the thing is...", "I don't know how to explain it...", "you know", "actually", "basically", "like")?
   - Unnecessary wordiness: Taking too long to communicate a relatively simple point.
   - Situation B Check: Did they know what they wanted to say, but struggle with word-finding, crutches, and circular phrasing?
3. VOCAL & PHYSICAL DELIVERY:
   - Talking speed, pitch dynamic range (monotone vs expressive), sentence ending cadence (up-talk vs grounded conviction), and vocal stability.

DIAGNOSTIC CLASSIFICATION:
Classify their primary hurdle into one of three pillars:
- "thought-organisation" (struggling to sequence thoughts or maintain logical flow)
- "verbal-expression" (struggling with word-finding, verbal crutches, repetition, wordiness)
- "delivery" (pacing too rushed/slow, monotone, low vocal projection, or nervous tremor)

EXECUTIVE "BEFORE & AFTER" PHRASING REWRITE:
Extract one exact sentence from the speaker's take that contained verbal crutches, hesitations, or circular wordiness.
- asSpoken: Quote the exact verbatim sentence from the speaker's take (use their actual spoken words, not a generic template).
- elevatedVersion: Provide a concise, high-impact executive rephrase of that exact thought.
- reasoning: Explain why this revised version lands with much greater clarity and authority.

Return a valid JSON object matching this schema:
{
  "overallSummary": "Warm, encouraging 2-sentence assessment of their vocal presence, pacing, and delivery in plain English.",
  "pacingReview": "1-sentence review of their talking speed and natural breath pauses.",
  "primaryDiagnosticPillar": "thought-organisation" | "verbal-expression" | "delivery",
  "diagnosticDiagnosis": "Insightful 1-2 sentence diagnosis identifying whether their friction was structuring their thoughts (Situation A), verbal expression & word-finding (Situation B), or acoustic delivery.",
  "thoughtOrganisation": {
    "structureType": "e.g. Point-Reason-Example, Chronological, or Meandering",
    "coherenceScore": 85,
    "observation": "Assessment of how logically thoughts were sequenced."
  },
  "verbalExpression": {
    "vocabularyPrecision": "e.g. Crisp & Specific, Vague / Circular, or Wordy",
    "crutchesIdentified": ["the thing is", "basically"],
    "crutchMoments": [
      {
        "phrase": "basically",
        "timestampSeconds": 4
      }
    ],
    "incompleteSentencesCount": 0,
    "concisenessRating": "Direct & Punchy | Wordy | Tangled"
  },
  "coachingRewrite": {
    "asSpoken": "Quote of how they phrased it",
    "elevatedVersion": "How to say it with executive impact",
    "reasoning": "Why this revision works"
  },
  "strengths": [
    {
      "title": "Clear Strength (e.g. 'Grounded Vocal Stability' or 'Conversational Pacing')",
      "observation": "What specifically worked well in their physical delivery or expression.",
      "evidence": "Concrete acoustic observation or spoken evidence."
    }
  ],
  "improvements": [
    {
      "area": "Focus Area (e.g. 'Thought Sequencing' or 'Verbal Crutches')",
      "observation": "What specific communication habit was noticed.",
      "recommendation": "One practical, actionable cue they can apply on their next take.",
      "evidence": "Concrete metric or phrasing noticed."
    }
  ],
  "nextExercise": {
    "title": "Short practical drill name",
    "instruction": "Simple step-by-step physical instruction for a 30-45 second practice drill.",
    "targetDurationSeconds": 30
  }
}`
}
