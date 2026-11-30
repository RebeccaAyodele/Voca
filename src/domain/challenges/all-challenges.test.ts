import { describe, it, expect } from 'vitest'
import { CHALLENGES, getChallengeById } from './catalog'
import { buildCoachingPrompt } from '@/services/ai/prompts/coaching-prompt'
import { parseDeckFile, parseResumeFile } from '@/services/documents/deck-parser'
import type { AudioSignalMetrics } from '@/services/audio/signal-analysis'

const mockMetrics: AudioSignalMetrics = {
  hasDetectedVoice: true,
  durationSeconds: 60,
  speakingDurationSeconds: 52,
  pauseCount: 6,
  averagePauseDuration: 0.8,
  pauseDurations: [0.8, 0.7, 0.9, 0.8, 0.8, 0.8],
  rmsMean: 0.12,
  rmsVariation: 0.04,
  meanPitchHz: 145,
  pitchDynamicRangeSemitones: 4.6,
  pitchVariability: 'conversational',
  endingInflection: 'falling',
  vocalStabilityScore: 88,
  vocalJitterPercent: 0.8,
  estimatedWpm: 142,
  energyContour: [0.5, 0.6, 0.5],
  pitchContour: [140, 150, 142],
  analysisVersion: '2.0.0'
}

describe('All 5 Core Interactive Speaking Drills Verification', () => {
  it('has exactly 5 verified interactive drills', () => {
    expect(CHALLENGES.length).toBe(5)
    const ids = CHALLENGES.map((c) => c.id)
    expect(ids).toEqual([
      'the-60-second-challenge',
      'five-second-response',
      'tell-me-a-story',
      'pitch-deck-presentation',
      'the-mock-interview'
    ])
  })

  // -------------------------------------------------------------
  // DRILL 1: The 60-Second Impromptu Challenge
  // -------------------------------------------------------------
  it('verifies Drill 1: The 60-Second Impromptu Challenge', () => {
    const drill = getChallengeById('the-60-second-challenge')
    expect(drill).toBeDefined()
    expect(drill?.title).toContain('The 60-Second')
    expect(drill?.categoryId).toBe('spontaneous-speaking')
    expect(drill?.allowedDurationsMinutes).toEqual([1, 2, 3, 4, 5])
    expect(drill?.prepDurationSeconds).toBeGreaterThanOrEqual(10)

    const prompt = buildCoachingPrompt({
      signalMetrics: mockMetrics,
      userGoals: ['spontaneous-speaking'],
      challengeContext: {
        id: drill!.id,
        title: drill!.title,
        mission: drill!.mission,
        skillsAssessed: drill!.skillsAssessed,
        challengeType: drill!.challengeType
      }
    })
    expect(prompt).toContain('SPONTANEOUS MOMENTUM')
  })

  // -------------------------------------------------------------
  // DRILL 2: Five-Second Rapid Response
  // -------------------------------------------------------------
  it('verifies Drill 2: Five-Second Rapid Response (5s prompt rotation)', () => {
    const drill = getChallengeById('five-second-response')
    expect(drill).toBeDefined()
    expect(drill?.challengeType).toBe('rapid-fire')
    expect(drill?.rapidFireIntervalSeconds).toBe(5)
    expect(drill?.rapidFirePrompts && drill.rapidFirePrompts.length).toBeGreaterThanOrEqual(5)

    const prompt = buildCoachingPrompt({
      signalMetrics: mockMetrics,
      userGoals: ['spontaneous-speaking'],
      challengeContext: {
        id: drill!.id,
        title: drill!.title,
        mission: drill!.mission,
        skillsAssessed: drill!.skillsAssessed,
        challengeType: drill!.challengeType,
        rapidFirePrompts: drill!.rapidFirePrompts
      }
    })
    expect(prompt).toContain('RAPID-FIRE DRILL SPECS')
    expect(prompt).toContain('5-SECOND RAPID RESPONSE')
  })

  // -------------------------------------------------------------
  // DRILL 3: Storytelling & Narrative Arc
  // -------------------------------------------------------------
  it('verifies Drill 3: Storytelling & Narrative Arc (3-act guidance)', () => {
    const drill = getChallengeById('tell-me-a-story')
    expect(drill).toBeDefined()
    expect(drill?.challengeType).toBe('storytelling')
    expect(drill?.categoryId).toBe('storytelling')

    const prompt = buildCoachingPrompt({
      signalMetrics: mockMetrics,
      userGoals: ['storytelling'],
      challengeContext: {
        id: drill!.id,
        title: drill!.title,
        mission: drill!.mission,
        skillsAssessed: drill!.skillsAssessed,
        challengeType: drill!.challengeType
      }
    })
    expect(prompt).toContain('STORYTELLING & NARRATIVE ARC DRILL SPECS')
    expect(prompt).toContain('Phase 1 (0-25%): Hook')
    expect(prompt).toContain('Phase 2 (25-75%): Obstacle')
    expect(prompt).toContain('Phase 3 (75-100%): Resolution')
  })

  // -------------------------------------------------------------
  // DRILL 4: Pitch Deck Presentation Drill
  // -------------------------------------------------------------
  it('verifies Drill 4: Pitch Deck Presentation Drill & Document Parser', async () => {
    const drill = getChallengeById('pitch-deck-presentation')
    expect(drill).toBeDefined()
    expect(drill?.challengeType).toBe('pitch-deck')
    expect(drill?.supportsUpload).toBe(true)
    expect(drill?.uploadType).toBe('pitch-deck')

    // Test Document Parser on synthetic deck outline
    const mockDeckFile = new File(
      [
        `Voca Pitch Deck
Problem: Traditional public speaking training is inaccessible, subjective, and nerve-wracking.
Solution: Voca provides on-device acoustic telemetry paired with hybrid AI coaching.
Traction: Over 500 active beta sessions with 88% retention.
Business Model: Freemium subscription targeting young professionals.
The Ask: Raising $1.5M seed to expand offline on-device neural models.`
      ],
      'voca-seed-deck.txt',
      { type: 'text/plain' }
    )

    const parsed = await parseDeckFile(mockDeckFile)
    expect(parsed.fileName).toBe('voca-seed-deck.txt')
    expect(parsed.slideCues.length).toBeGreaterThan(0)
    expect(parsed.wordCount).toBeGreaterThan(15)

    const prompt = buildCoachingPrompt({
      signalMetrics: mockMetrics,
      userGoals: ['professional-communication'],
      challengeContext: {
        id: drill!.id,
        title: drill!.title,
        mission: drill!.mission,
        skillsAssessed: drill!.skillsAssessed,
        challengeType: drill!.challengeType,
        deckData: parsed
      }
    })
    expect(prompt).toContain('PITCH DECK OUTLINE & SLIDE CUES')
    expect(prompt).toContain('voca-seed-deck.txt')
    expect(prompt).toContain('PITCH DECK ALIGNMENT')
  })

  // -------------------------------------------------------------
  // DRILL 5: AI Mock Interview with CV Upload
  // -------------------------------------------------------------
  it('verifies Drill 5: AI Mock Interview with CV Upload & Follow-ups', async () => {
    const drill = getChallengeById('the-mock-interview')
    expect(drill).toBeDefined()
    expect(drill?.challengeType).toBe('mock-interview')
    expect(drill?.supportsUpload).toBe(true)
    expect(drill?.uploadType).toBe('resume')

    // Test Resume Parser on synthetic CV
    const mockResumeFile = new File(
      [
        `Jane Doe - Senior Engineering Manager
Professional Summary: 8 years leading cross-functional teams in software architecture and product strategy.
Key Experience: Led team building and engineering execution for distributed cloud systems.
Skills: Architecture, Management, Leadership, Stakeholder communication.`
      ],
      'jane-doe-resume.txt',
      { type: 'text/plain' }
    )

    const parsedResume = await parseResumeFile(mockResumeFile)
    expect(parsedResume.fileName).toBe('jane-doe-resume.txt')
    expect(parsedResume.rolesAndSkills.length).toBeGreaterThan(0)
    expect(parsedResume.followUpQuestions.length).toBe(2)

    const prompt = buildCoachingPrompt({
      signalMetrics: mockMetrics,
      userGoals: ['professional-communication'],
      challengeContext: {
        id: drill!.id,
        title: drill!.title,
        mission: drill!.mission,
        skillsAssessed: drill!.skillsAssessed,
        challengeType: drill!.challengeType,
        resumeData: parsedResume
      }
    })
    expect(prompt).toContain('CANDIDATE CV / RESUME CONTEXT')
    expect(prompt).toContain('jane-doe-resume.txt')
    expect(prompt).toContain('EXECUTIVE BEHAVIORAL INTERVIEW PRESENCE & STAR RIGOR')
  })
})
