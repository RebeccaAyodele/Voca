import type { Challenge, ChallengeCategory } from './types'

export const CHALLENGE_CATEGORIES: ChallengeCategory[] = [
  {
    id: 'spontaneous-speaking',
    title: 'Spontaneous speaking',
    tagline: 'Think quickly. Speak naturally.',
    challengeCount: 2
  },
  {
    id: 'thought-organisation',
    title: 'Thought organisation',
    tagline: 'Structure your ideas clearly.',
    challengeCount: 2
  },
  {
    id: 'everyday-conversation',
    title: 'Everyday conversation',
    tagline: 'Connect and communicate.',
    challengeCount: 2
  },
  {
    id: 'storytelling',
    title: 'Storytelling',
    tagline: 'Make your stories engaging.',
    challengeCount: 1
  },
  {
    id: 'public-speaking',
    title: 'Public speaking',
    tagline: 'Present with confidence.',
    challengeCount: 2
  },
  {
    id: 'voice-and-delivery',
    title: 'Voice and delivery',
    tagline: 'Improve how you sound.',
    challengeCount: 1
  },
  {
    id: 'professional-communication',
    title: 'Professional communication',
    tagline: 'Communicate effectively at work.',
    challengeCount: 1
  },
  {
    id: 'confidence-under-pressure',
    title: 'Confidence under pressure',
    tagline: 'Stay composed when speaking.',
    challengeCount: 1
  }
]

export const CHALLENGES: Challenge[] = [
  {
    id: 'the-60-second-challenge',
    title: 'The 60-Second Challenge',
    categoryId: 'spontaneous-speaking',
    difficulty: 'Beginner',
    estimatedMinutes: '1 min',
    tagline: 'Speak about a random topic for one minute without preparation.',
    skillsAssessed: ['Fluency', 'Vocabulary', 'Coherence'],
    mission: 'Speak continuously about the prompt for 60 seconds without long halts. Express a complete thought from start to finish.',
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
    title: 'Five-Second Rapid Response',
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
    id: 'make-your-point',
    title: 'Make Your Point',
    categoryId: 'thought-organisation',
    difficulty: 'Intermediate',
    estimatedMinutes: '3–5 min',
    tagline: 'Clearly state your opinion, explain why you believe it and give an example.',
    skillsAssessed: ['Structure', 'Clarity', 'Reasoning'],
    mission: 'Answer the question below. Clearly state your opinion, explain why you believe it and give an example.',
    speakingPrompt: 'Do you think people spend too much time worrying about what others think of them?',
    focusPoints: [
      'Start with a clear opinion.',
      'Give at least one supporting reason.',
      'Include a real or hypothetical example.',
      'End with a conclusion.'
    ],
    prepDurationSeconds: 15,
    speakingDurationSeconds: 60,
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'explain-it-simply',
    title: 'Explain It Simply',
    categoryId: 'thought-organisation',
    difficulty: 'Intermediate',
    estimatedMinutes: '1–5 min',
    tagline: 'Take a complex concept and explain it so a 10-year-old would understand.',
    skillsAssessed: ['Clarity', 'Vocabulary', 'Audience adaptation'],
    mission: 'Deconstruct an intricate idea using vivid metaphors and zero unnecessary jargon.',
    speakingPrompt: 'Explain how the Internet works as if you are explaining it to a curious 10-year-old.',
    focusPoints: [
      'Use a relatable physical metaphor (like postal letters or roads).',
      'Avoid technical jargon.',
      'Ensure the core mechanism is crystal clear.'
    ],
    prepDurationSeconds: 20,
    speakingDurationSeconds: 60,
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'keep-the-conversation-alive',
    title: 'Keep the Conversation Alive',
    categoryId: 'everyday-conversation',
    difficulty: 'Beginner',
    estimatedMinutes: '3–5 min',
    tagline: 'Answer warmly and toss the conversational ball back.',
    skillsAssessed: ['Responsiveness', 'Listening', 'Conversational flow'],
    mission: 'Respond to a casual remark, share a personal touchpoint, and end with an open question to invite connection.',
    speakingPrompt: "Do you believe social media has brought people closer together or made us more isolated?",
    focusPoints: [
      'Acknowledge multiple perspectives with genuine warmth.',
      'Share a personal reflection or concrete observation.',
      'Toss the conversational ball back with an open question.'
    ],
    prepDurationSeconds: 15,
    speakingDurationSeconds: 60
  },
  {
    id: 'first-impressions',
    title: 'First Impressions',
    categoryId: 'everyday-conversation',
    difficulty: 'Beginner',
    estimatedMinutes: '2–3 min',
    tagline: 'Introduce yourself memorably in under 45 seconds.',
    skillsAssessed: ['Confidence', 'Clarity', 'Introductions'],
    mission: 'Deliver a warm, concise self-introduction that highlights who you are, what you care about, and sparks curiosity.',
    speakingPrompt: "Introduce yourself, what drives your work, and one value you never compromise on.",
    focusPoints: [
      'State your name with clear vocal presence.',
      'Focus on what excites you, not just credentials.',
      'Keep your tone warm and inviting.'
    ],
    prepDurationSeconds: 15,
    speakingDurationSeconds: 45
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
    id: 'the-mini-presentation',
    title: 'The Mini Presentation',
    categoryId: 'public-speaking',
    difficulty: 'Intermediate',
    estimatedMinutes: '1–5 min',
    tagline: 'Present with confidence, structure, and audience engagement.',
    skillsAssessed: ['Structure', 'Delivery', 'Audience engagement'],
    mission: 'Present an idea cleanly to a group: capture attention, articulate two supporting points, and leave a memorable closing.',
    speakingPrompt: 'Speak on why universal access to quality education is the most critical investment for the next decade.',
    focusPoints: [
      'Open with a compelling hook or provocative question.',
      'Deliver two distinct, well-paced arguments.',
      'End with an actionable call to action.'
    ],
    prepDurationSeconds: 25,
    speakingDurationSeconds: 90,
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'read-it-with-expression',
    title: 'Read It With Expression',
    categoryId: 'voice-and-delivery',
    difficulty: 'Beginner',
    estimatedMinutes: '2–3 min',
    tagline: 'Improve how you sound through vocal variety and pacing.',
    skillsAssessed: ['Articulation', 'Pacing', 'Vocal variation'],
    mission: 'Read the supplied passage aloud. Avoid robotic cadence; modulate your tempo and emphasize operative verbs and nouns.',
    speakingPrompt: "“We do not learn from experience... we learn from reflecting on experience. When we rush from one commitment to the next, we collect moments without extracting their meaning. The courage to pause is the real catalyst of wisdom.”",
    focusPoints: [
      'Vary your pitch between sentences.',
      'Pause after pivotal words for emphasis.',
      'Articulate consonant endings crisply.'
    ],
    prepDurationSeconds: 20,
    speakingDurationSeconds: 60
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
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'the-mock-interview',
    title: 'The Mock Interview',
    categoryId: 'public-speaking',
    difficulty: 'Advanced',
    estimatedMinutes: '3–5 min',
    tagline: 'Structure a thoughtful response with composure.',
    skillsAssessed: ['Structure', 'Responsiveness', 'Composure'],
    mission: 'Answer directly with composure: state your philosophy, describe your actions, and share the outcome.',
    speakingPrompt: 'How do you approach a constructive disagreement when working with someone whose background is very different from yours?',
    focusPoints: [
      'Give quick context without getting bogged down in backstory.',
      'Focus 60% of your time on YOUR specific actions.',
      'Highlight the concrete resolution or lesson.'
    ],
    prepDurationSeconds: 25,
    speakingDurationSeconds: 90,
    allowedDurationsMinutes: [1, 2, 3, 4, 5]
  },
  {
    id: 'recover-gracefully',
    title: 'Recover Gracefully',
    categoryId: 'confidence-under-pressure',
    difficulty: 'Advanced',
    estimatedMinutes: '1–3 min',
    tagline: 'Stay composed when speaking and pivot smoothly under pressure.',
    skillsAssessed: ['Composure', 'Adaptability', 'Fluency'],
    mission: 'Start speaking, deliberately pause as if you lost your thought, take a calm breath, and bridge back smoothly without apologizing profusely.',
    speakingPrompt: "Speak on what resilience means to you, and how a significant mistake helped you mature.",
    focusPoints: [
      "Do not say 'Sorry' or panic.",
      'Use silence as a sign of poise.',
      'Bridge seamlessly back to your core point.'
    ],
    prepDurationSeconds: 10,
    speakingDurationSeconds: 60,
    allowedDurationsMinutes: [1, 2, 3]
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
    return CHALLENGES.find((c) => c.id === 'pitch-deck-presentation') || CHALLENGES[0]!
  }
  if (primaryGoal === 'clarity-articulation') {
    return CHALLENGES.find((c) => c.id === 'make-your-point') || CHALLENGES[0]!
  }
  if (primaryGoal === 'social-confidence') {
    return CHALLENGES.find((c) => c.id === 'five-second-response') || CHALLENGES[0]!
  }
  // Default for public-speaking or unset
  return CHALLENGES[0]! // The 60-Second Challenge
}

export const TODAY_DAILY_CHALLENGE: Challenge = CHALLENGES[0]! // The 60-Second Challenge
