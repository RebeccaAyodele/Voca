import { describe, it, expect } from 'vitest'
import { getAdaptiveRecommendation } from './recommendation-engine'
import type { SessionResult } from '@/services/persistence/indexed-db'

describe('Adaptive Recommendation Engine', () => {
  it('recommends onboarding challenge based on user goal when no prior sessions exist', () => {
    const recPublicSpeaking = getAdaptiveRecommendation(null, 'public-speaking')
    expect(recPublicSpeaking.challenge.id).toBe('the-60-second-challenge')
    expect(recPublicSpeaking.isBasedOnHabits).toBe(false)

    const recInterview = getAdaptiveRecommendation(null, 'interview-pitch')
    expect(recInterview.challenge.id).toBe('the-mock-interview')

    const recClarity = getAdaptiveRecommendation(null, 'clarity-articulation')
    expect(recClarity.challenge.id).toBe('the-60-second-challenge')
  })

  it('recommends pacing & pause drills when previous session was fast (>165 WPM)', () => {
    const mockFastSession: SessionResult = {
      id: 'session-1',
      recId: 'rec-1',
      createdAt: new Date().toISOString(),
      transcript: 'I talk really fast when I get excited or nervous about things.',
      wordsPerMinute: 182,
      wordCount: 13,
      fillerCount: 0,
      fillerPercentage: 0,
      pauseCount: 1,
      overallSummary: 'Fast pace',
      priorityArea: 'Pacing',
      priorityRecommendation: 'Slow down and insert pauses'
    }

    const rec = getAdaptiveRecommendation(mockFastSession, 'public-speaking')
    expect(rec.isBasedOnHabits).toBe(true)
    expect(rec.habitObserved).toContain('182 words/min')
    expect(rec.challenge.id).toBe('the-60-second-challenge')
  })

  it('recommends pause and filler recovery when previous session had high filler percentage', () => {
    const mockFillerSession: SessionResult = {
      id: 'session-2',
      recId: 'rec-2',
      createdAt: new Date().toISOString(),
      transcript: 'Um, like, basically we should, uh, launch tomorrow.',
      wordsPerMinute: 135,
      wordCount: 8,
      fillerCount: 3,
      fillerPercentage: 37.5,
      pauseCount: 2,
      overallSummary: 'Good ideas with some fillers',
      priorityArea: 'Word Fillers',
      priorityRecommendation: 'Use silent pause instead of um'
    }

    const rec = getAdaptiveRecommendation(mockFillerSession, 'public-speaking')
    expect(rec.isBasedOnHabits).toBe(true)
    expect(rec.habitObserved).toContain('Transition fillers')
    expect(rec.challenge.id).toBe('the-60-second-challenge')
  })

  it('recommends vocal variety when baseline has monotone pitch range (<2.8 semitones)', () => {
    const mockMonotoneSession: SessionResult = {
      id: 'session-4',
      recId: 'rec-4',
      createdAt: new Date().toISOString(),
      wordsPerMinute: 135,
      wordCount: 45,
      fillerCount: 0,
      fillerPercentage: 0,
      pauseCount: 2,
      pitchRangeSemitones: 2.1,
      vocalStabilityScore: 88,
      endingInflection: 'falling',
      overallSummary: 'Monotone delivery',
      priorityArea: 'Vocal Inflection',
      priorityRecommendation: 'Vary pitch dynamically'
    }

    const rec = getAdaptiveRecommendation(mockMonotoneSession, 'public-speaking')
    expect(rec.isBasedOnHabits).toBe(true)
    expect(rec.challenge.id).toBe('tell-me-a-story')
    expect(rec.habitObserved).toContain('2.1 semitones')
  })

  it('recommends downward authority when baseline detected up-talk rising inflections', () => {
    const mockUpTalkSession: SessionResult = {
      id: 'session-5',
      recId: 'rec-5',
      createdAt: new Date().toISOString(),
      wordsPerMinute: 135,
      wordCount: 45,
      fillerCount: 0,
      fillerPercentage: 0,
      pauseCount: 2,
      pitchRangeSemitones: 4.5,
      vocalStabilityScore: 88,
      endingInflection: 'rising',
      overallSummary: 'Questioning tone',
      priorityArea: 'Sentence Endings',
      priorityRecommendation: 'End on downward pitch'
    }

    const rec = getAdaptiveRecommendation(mockUpTalkSession, 'public-speaking')
    expect(rec.isBasedOnHabits).toBe(true)
    expect(rec.challenge.id).toBe('the-60-second-challenge')
    expect(rec.habitObserved).toContain('Rising sentence-ending inflections')
  })

  it('recommends composure and breathing when baseline has low vocal stability (<80%)', () => {
    const mockJitterSession: SessionResult = {
      id: 'session-6',
      recId: 'rec-6',
      createdAt: new Date().toISOString(),
      wordsPerMinute: 135,
      wordCount: 45,
      fillerCount: 0,
      fillerPercentage: 0,
      pauseCount: 2,
      pitchRangeSemitones: 4.5,
      vocalStabilityScore: 72,
      endingInflection: 'falling',
      overallSummary: 'Breath jitter',
      priorityArea: 'Vocal Stability',
      priorityRecommendation: 'Take deep diaphragmatic breaths'
    }

    const rec = getAdaptiveRecommendation(mockJitterSession, 'public-speaking')
    expect(rec.isBasedOnHabits).toBe(true)
    expect(rec.challenge.id).toBe('the-mock-interview')
    expect(rec.habitObserved).toContain('72%')
  })
})
