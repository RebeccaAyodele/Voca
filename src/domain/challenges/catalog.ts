import type { Challenge, ChallengeCategory } from './types'

export const CHALLENGE_CATEGORIES: ChallengeCategory[] = [
  {
    id: 'spontaneous-speaking',
    title: 'Spontaneous speaking',
    tagline: 'Think quickly. Speak naturally without long pauses.',
    challengeCount: 2
  },
  {
    id: 'storytelling',
    title: 'Storytelling & narrative',
    tagline: 'Hook listeners, navigate tension, and land resonant lessons.',
    challengeCount: 1
  },
  {
    id: 'professional-communication',
    title: 'Professional communication',
    tagline: 'Deliver high-stakes pitches and excel in AI mock interviews.',
    challengeCount: 2
  }
]

export const CHALLENGES: Challenge[] = [
  {
    id: 'the-60-second-challenge',
    title: 'The 60-Second Impromptu Challenge',
    categoryId: 'spontaneous-speaking',
    difficulty: 'Beginner',
    estimatedMinutes: '1–5 min',
    tagline: 'Speak fluently on a surprise prompt without preparation.',
    skillsAssessed: ['Fluency', 'Spontaneity', 'Pacing cadence'],
    mission: 'Speak continuously about the prompt without long halts. Express a complete thought from start to finish.',
    speakingPrompt: 'If you could change one thing about how modern cities are designed, what would it be and why?',
    focusPoints: [
      'Keep your flow steady without feeling rushed.',
      'Connect thoughts with natural transitions.',
      'Conclude cleanly before the timer ends.'
    ],
    prepDurationSeconds: 15,
    speakingDurationSeconds: 60,
    challengeType: 'standard',
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'five-second-response',
    title: 'Five-Second Rapid Response Drill',
    categoryId: 'spontaneous-speaking',
    difficulty: 'Intermediate',
    estimatedMinutes: '1–5 min',
    tagline: 'Answer surprise questions that pop up every 5 seconds to build instant agility.',
    skillsAssessed: ['Spontaneity', 'Quick verbal retrieval', 'Zero latency'],
    mission: 'A new prompt pops up every 5 seconds. Answer each with immediate instinctive composure without stalling.',
    speakingPrompt: 'What is an underrated skill that everyone should learn in their twenties?',
    focusPoints: [
      'React immediately to each new prompt.',
      'State your immediate instinct in the first sentence.',
      'Do not freeze or stall with filler words.'
    ],
    prepDurationSeconds: 5,
    speakingDurationSeconds: 60,
    challengeType: 'rapid-fire',
    rapidFireIntervalSeconds: 5,
    rapidFirePrompts: [
      'What is an underrated skill everyone should learn?',
      'If you could ban one workplace habit, what would it be?',
      'What advice would you give your 18-year-old self?',
      'Name one decision that changed your entire perspective.',
      'What makes a conversation truly memorable to you?',
      'How do you know when it is time to pivot?',
      'What is one common belief you strongly disagree with?',
      'Describe your ideal working state in three words.'
    ],
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'tell-me-a-story',
    title: 'Storytelling & Narrative Arc',
    categoryId: 'storytelling',
    difficulty: 'Intermediate',
    estimatedMinutes: '1–5 min',
    tagline: 'Hook the listener, describe the tension or conflict, and deliver the resolution or lesson.',
    skillsAssessed: ['Narrative arc', 'Descriptive phrasing', 'Emotional inflection'],
    mission: 'Deliver a compelling narrative: hook the listener in the first 25%, build the tension in the middle 50%, and land a resonant resolution or lesson in the final 25%.',
    speakingPrompt: 'Share a personal experience where an unexpected setback ended up transforming how you see the world.',
    focusPoints: [
      'Hook the listener within the first 25% of your time.',
      'Navigate the tension or central conflict in the middle 50%.',
      'Deliver a clear resolution and takeaway in the final 25%.'
    ],
    prepDurationSeconds: 20,
    speakingDurationSeconds: 90,
    challengeType: 'storytelling',
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'pitch-deck-presentation',
    title: 'Pitch Deck & Presentation Drill',
    categoryId: 'professional-communication',
    difficulty: 'Advanced',
    estimatedMinutes: '1–5 min',
    tagline: 'Upload your pitch deck slides (PDF, PPTX, or text) and pitch with confidence while AI evaluates deck alignment.',
    skillsAssessed: ['Deck alignment', 'Value proposition', 'Pacing', 'Investor conviction'],
    mission: 'Present your pitch deck cleanly. Cover your slide cues, communicate key data clearly, and maintain strong audience conviction.',
    speakingPrompt: 'Present your pitch deck to an investor committee: clearly articulate the problem, your differentiated solution, business traction, and your funding ask.',
    focusPoints: [
      'Hook the room with the core problem within the first 30 seconds.',
      'Hit each slide cue and core metric cleanly without rushing.',
      'Conclude with an unmistakable ask and next milestone.'
    ],
    prepDurationSeconds: 20,
    speakingDurationSeconds: 120,
    challengeType: 'pitch-deck',
    supportsUpload: true,
    uploadType: 'pitch-deck',
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'the-mock-interview',
    title: 'AI Mock Interview',
    categoryId: 'professional-communication',
    difficulty: 'Advanced',
    estimatedMinutes: '1–5 min',
    tagline: 'Upload your CV / Resume to simulate an actual executive interview with live follow-up questions.',
    skillsAssessed: ['STAR structure', 'Executive composure', 'Resume alignment', 'Adaptability'],
    mission: 'Answer behavioral interview questions tailored to your background. Adapt smoothly as the interviewer introduces surprise follow-up questions mid-session.',
    speakingPrompt: 'Walk me through a challenging project or conflict from your career, your personal actions, and the measurable outcome.',
    focusPoints: [
      'Use the STAR method: Situation, Task, Action, Result.',
      'Acknowledge and adapt when the interviewer asks follow-ups.',
      'Maintain steady eye contact and diaphragmatic vocal composure.'
    ],
    prepDurationSeconds: 20,
    speakingDurationSeconds: 120,
    challengeType: 'mock-interview',
    supportsUpload: true,
    uploadType: 'resume',
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  }
]

export function getChallengeById(id: string): Challenge | undefined {
  return CHALLENGES.find((c) => c.id === id)
}

export function getChallengesByCategory(categoryId: string): Challenge[] {
  return CHALLENGES.filter((c) => c.categoryId === categoryId)
}

export function getRecommendedDailyChallenge(primaryGoal?: string): Challenge {
  if (primaryGoal === 'interview-pitch') {
    return CHALLENGES.find((c) => c.id === 'the-mock-interview') || CHALLENGES[0]!
  }
  if (primaryGoal === 'clarity-articulation') {
    return CHALLENGES.find((c) => c.id === 'the-60-second-challenge') || CHALLENGES[0]!
  }
  if (primaryGoal === 'social-confidence') {
    return CHALLENGES.find((c) => c.id === 'five-second-response') || CHALLENGES[0]!
  }
  return CHALLENGES[0]! // The 60-Second Impromptu Challenge
}

export const TODAY_DAILY_CHALLENGE: Challenge = CHALLENGES[0]!
