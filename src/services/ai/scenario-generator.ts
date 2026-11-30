import { getAI, getGenerativeModel, GoogleAIBackend, InferenceMode } from 'firebase/ai'
import { z } from 'zod'
import { firebaseApp, isFirebaseConfigured } from '@/services/firebase/app'

export interface GeneratedScenario {
  prompt: string
  context?: string
  focusTip: string
  source: 'ON_DEVICE_AI' | 'CLOUD_AI' | 'OFFLINE_BANK'
}

const GeneratedScenarioSchema = z.object({
  prompt: z.string().min(10),
  context: z.string().optional(),
  focusTip: z.string().min(5)
})

/**
 * Rich offline bank of diverse speaking scenarios across Voca's 5 core interactive drills.
 * Used when offline, during network latency, or as instant cache before AI streams.
 */
export const OFFLINE_SCENARIO_BANK: Record<string, Array<{ prompt: string; context?: string; focusTip: string }>> = {
  'the-60-second-challenge': [
    {
      prompt: 'If you could change one thing about how modern cities are designed, what would it be and why?',
      context: 'Urban design and living standards',
      focusTip: 'Keep your flow steady across the minute without freezing.'
    },
    {
      prompt: 'Is it better to master a single craft deeply or be proficient in ten different skills?',
      context: 'General philosophy & career growth',
      focusTip: 'State your stance in the opening 10 seconds and conclude with a decisive takeaway.'
    },
    {
      prompt: 'What is a book, movie, or song that genuinely shifted how you see the world, and what was that shift?',
      context: 'Culture and personal influence',
      focusTip: 'Avoid listing plot details; focus on your personal takeaway.'
    },
    {
      prompt: 'If humans could live comfortably on another planet, would you volunteer to be in the first colony?',
      context: 'Exploration and risk-taking',
      focusTip: 'Balance optimism with realism to maintain credibility.'
    },
    {
      prompt: 'Why do you think hobbies that require physical patience (like gardening or woodworking) are becoming popular again?',
      context: 'Modern society & digital burnout',
      focusTip: 'Use conversational transitions like "The deeper reason is..."'
    }
  ],

  'five-second-response': [
    {
      prompt: 'What is an underrated skill that everyone should learn in their twenties?',
      context: 'Immediate instinct challenge',
      focusTip: 'Commit immediately in your first sentence; do not stall with "well, uh".'
    },
    {
      prompt: 'Should companies have mandatory four-day work weeks?',
      context: 'Workplace policy',
      focusTip: 'Say "Yes" or "No" right away and back it up with your strongest point.'
    },
    {
      prompt: 'Is failure genuinely a better teacher than success?',
      context: 'Mindset & learning',
      focusTip: 'Deliver your opening sentence with a grounded downward pitch.'
    },
    {
      prompt: 'What piece of conventional advice do you think is completely wrong?',
      context: 'Counterintuitive thinking',
      focusTip: 'Do not apologize or hesitate; trust your instinct.'
    },
    {
      prompt: 'If you had to pick one quality that defines a great friend, what is it?',
      context: 'Relationships and values',
      focusTip: 'Pick one word immediately and expand on it.'
    }
  ],

  'tell-me-a-story': [
    {
      prompt: 'Share a personal experience where an unexpected setback ended up transforming how you see the world.',
      context: 'Narrative Arc & Transformation',
      focusTip: 'Hook the listener in the first 25%, describe the conflict in the middle, and land the lesson.'
    },
    {
      prompt: 'Tell the story of a pivotal decision you made that went completely against what everyone else expected.',
      context: 'Courage & Turning Points',
      focusTip: 'Pause slightly before revealing the decisive moment.'
    },
    {
      prompt: 'Describe a moment in your life where a small, seemingly insignificant encounter had a massive long-term impact.',
      context: 'Vivid Phrasing & Emotion',
      focusTip: 'Use sensory details to paint the setting and mood.'
    },
    {
      prompt: 'Talk about a moment when you had to stand up for something you believed in.',
      context: 'Conviction & Courage',
      focusTip: 'Speak with calm conviction; let key sentences land before continuing.'
    }
  ],

  'pitch-deck-presentation': [
    {
      prompt: 'Present your pitch deck to an investor committee: clearly articulate the customer friction, your unfair advantage, and your milestone ask.',
      context: 'Investor Pitch',
      focusTip: 'Hook the room with the core problem within the first 30 seconds.'
    },
    {
      prompt: 'Walk through your company traction and financial unit economics with executive composure.',
      context: 'Traction & Business Model',
      focusTip: 'Anchor your claims with specific metrics rather than vague promises.'
    },
    {
      prompt: 'Pitch your expansion strategy and describe why your team is uniquely positioned to win.',
      context: 'Competitive Advantage',
      focusTip: 'Deliver a crisp, decisive ask and timeline before the timer expires.'
    }
  ],

  'the-mock-interview': [
    {
      prompt: 'Walk me through a challenging project or conflict from your career, your personal actions, and the measurable outcome.',
      context: 'Behavioral Interview',
      focusTip: 'Spend 60% of your time on YOUR specific actions using the STAR method.'
    },
    {
      prompt: 'Describe a time when you faced unexpected stakeholder pushback, and how you bridged the alignment gap.',
      context: 'Stakeholder Alignment',
      focusTip: 'Acknowledge the interviewer follow-up questions with calm poise.'
    },
    {
      prompt: 'What was the most difficult architectural or strategic trade-off you made in a recent role, and what did you learn?',
      context: 'Strategic Decision-Making',
      focusTip: 'State the trade-off clearly without being defensive.'
    }
  ]
}

/**
 * Dynamically generates a fresh, contextual speaking scenario using Firebase AI Logic,
 * falling back to the rich offline scenario bank when offline.
 */
export async function generateDynamicScenario(
  challengeId: string,
  userGoals: string[] = [],
  excludePrompts: string[] = []
): Promise<GeneratedScenario> {
  const bank = OFFLINE_SCENARIO_BANK[challengeId] || OFFLINE_SCENARIO_BANK['the-60-second-challenge']!
  const availableOffline = bank.filter((item) => !excludePrompts.includes(item.prompt))
  const offlineFallback = availableOffline.length > 0
    ? availableOffline[Math.floor(Math.random() * availableOffline.length)]!
    : bank[Math.floor(Math.random() * bank.length)]!

  if (!isFirebaseConfigured) {
    return {
      prompt: offlineFallback.prompt,
      context: offlineFallback.context,
      focusTip: offlineFallback.focusTip,
      source: 'OFFLINE_BANK'
    }
  }

  try {
    const ai = getAI(firebaseApp, { backend: new GoogleAIBackend() })
    const model = getGenerativeModel(ai, {
      mode: InferenceMode.PREFER_ON_DEVICE,
      inCloudParams: {
        model: 'gemini-1.5-flash'
      }
    })

    const promptInstruction = `You are Voca's speaking prompt generator.
Create ONE clean, direct, real-world speaking topic or question for the exercise: "${challengeId}".

User's communication goals: ${userGoals.length > 0 ? userGoals.join(', ') : 'Everyday presence, clarity, confident delivery'}

CRITICAL GUIDELINES:
- DO NOT invent complex roleplay scenarios. NEVER write "Imagine you are in a room...", "You are speaking to your colleagues...", or "Picture yourself at a conference...".
- Keep the prompt punchy, clean, and direct (1-2 sentences). Ask a compelling real-world question or topic to speak about (e.g. feminism, universal education, modern work-life balance, how technology impacts relationships, what makes a true leader, etc.).
- It must be completely different from these previously practiced prompts: ${JSON.stringify(excludePrompts.slice(-3))}

Return ONLY a valid JSON object matching this schema:
{
  "prompt": "The clean, direct speaking topic or question (1-2 sentences)",
  "context": "Short 2-3 word theme (e.g. 'Gender & Equality', 'Modern Education', 'Workplace Culture')",
  "focusTip": "One practical speaking tip (e.g. 'State your main stance in your very first sentence')"
}`

    const result = await model.generateContent(promptInstruction)
    const rawText = result.response.text()
    const cleanJson = rawText.replace(/```json/g, '').replace(/```/g, '').trim()
    const parsed = JSON.parse(cleanJson)
    const validated = GeneratedScenarioSchema.parse(parsed)

    const actualSource = (result.response as unknown as { inferenceSource?: 'ON_DEVICE' | 'IN_CLOUD' }).inferenceSource
    return {
      prompt: validated.prompt,
      context: validated.context || offlineFallback.context,
      focusTip: validated.focusTip,
      source: actualSource === 'ON_DEVICE' ? 'ON_DEVICE_AI' : 'CLOUD_AI'
    }
  } catch (error) {
    console.warn('Dynamic scenario generation used offline bank fallback:', error)
    return {
      prompt: offlineFallback.prompt,
      context: offlineFallback.context,
      focusTip: offlineFallback.focusTip,
      source: 'OFFLINE_BANK'
    }
  }
}
