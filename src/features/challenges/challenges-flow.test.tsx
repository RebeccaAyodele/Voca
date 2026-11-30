import { describe, it, expect, vi } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import ScrollDurationPicker from '@/components/ui/ScrollDurationPicker'
import ChallengePreviewModal from './ChallengePreviewModal'
import ChallengesView from './ChallengesView'
import { getChallengeById } from '@/domain/challenges/catalog'

describe('Challenge UI & Interaction Tests', () => {
  // -------------------------------------------------------------
  // 1. ScrollDurationPicker Component
  // -------------------------------------------------------------
  describe('ScrollDurationPicker', () => {
    it('renders with initial duration and tick marks', () => {
      const handleChange = vi.fn()
      render(<ScrollDurationPicker value={3} onChange={handleChange} min={1} max={5} />)

      expect(screen.getByText('3')).toBeInTheDocument()
      expect(screen.getByText('minutes')).toBeInTheDocument()
      expect(screen.getByText('1m')).toBeInTheDocument()
      expect(screen.getByText('3m')).toBeInTheDocument()
      expect(screen.getByText('5m')).toBeInTheDocument()
    })

    it('changes value when clicking a minute mark on the ruler', () => {
      const handleChange = vi.fn()
      render(<ScrollDurationPicker value={3} onChange={handleChange} min={1} max={5} />)

      const fiveMinMark = screen.getByText('5m')
      fireEvent.click(fiveMinMark)

      expect(handleChange).toHaveBeenCalledWith(5)
    })

    it('changes value when clicking the 1m mark', () => {
      const handleChange = vi.fn()
      render(<ScrollDurationPicker value={3} onChange={handleChange} min={1} max={5} />)

      const oneMinMark = screen.getByText('1m')
      fireEvent.click(oneMinMark)

      expect(handleChange).toHaveBeenCalledWith(1)
    })
  })

  // -------------------------------------------------------------
  // 2. ChallengePreviewModal for All 5 Challenges
  // -------------------------------------------------------------
  describe('ChallengePreviewModal for Each Drill', () => {
    it('renders Drill 1: The 60-Second Impromptu Challenge', () => {
      const drill = getChallengeById('the-60-second-challenge')!
      const handleStart = vi.fn()
      const handleClose = vi.fn()

      render(
        <ChallengePreviewModal
          challenge={drill}
          isOpen={true}
          onClose={handleClose}
          onStart={handleStart}
        />
      )

      expect(screen.getByText(drill.title)).toBeInTheDocument()
      expect(screen.getByText('Speaking Duration')).toBeInTheDocument()
      expect(screen.getByText(/Start Drill/i)).toBeInTheDocument()

      fireEvent.click(screen.getByText(/Start Drill/i))
      expect(handleStart).toHaveBeenCalledWith(drill, expect.objectContaining({ durationMinutes: 1 }))
    })

    it('renders Drill 2: Five-Second Rapid Response Drill', () => {
      const drill = getChallengeById('five-second-response')!
      const handleStart = vi.fn()

      render(
        <ChallengePreviewModal
          challenge={drill}
          isOpen={true}
          onClose={vi.fn()}
          onStart={handleStart}
        />
      )

      expect(screen.getByText(drill.title)).toBeInTheDocument()
      expect(screen.getByText(drill.tagline)).toBeInTheDocument()

      fireEvent.click(screen.getByText(/Start Drill/i))
      expect(handleStart).toHaveBeenCalledWith(drill, expect.objectContaining({ durationMinutes: 1 }))
    })

    it('renders Drill 3: Storytelling & Narrative Arc', () => {
      const drill = getChallengeById('tell-me-a-story')!
      const handleStart = vi.fn()

      render(
        <ChallengePreviewModal
          challenge={drill}
          isOpen={true}
          onClose={vi.fn()}
          onStart={handleStart}
        />
      )

      expect(screen.getByText(drill.title)).toBeInTheDocument()
      expect(screen.getByText(drill.tagline)).toBeInTheDocument()

      fireEvent.click(screen.getByText(/Start Drill/i))
      expect(handleStart).toHaveBeenCalled()
    })

    it('renders Drill 4: Pitch Deck Presentation Drill with file upload area', async () => {
      const drill = getChallengeById('pitch-deck-presentation')!
      const handleStart = vi.fn()

      render(
        <ChallengePreviewModal
          challenge={drill}
          isOpen={true}
          onClose={vi.fn()}
          onStart={handleStart}
        />
      )

      expect(screen.getByText(drill.title)).toBeInTheDocument()
      expect(screen.getByText(/Click to upload pitch deck/i)).toBeInTheDocument()

      // Test synthetic deck file upload
      const testFile = new File(
        [
          `Slide 1: Problem statement\nSlide 2: Solution architecture\nSlide 3: Market size & ask`
        ],
        'seed-deck.txt',
        { type: 'text/plain' }
      )

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
      expect(fileInput).not.toBeNull()

      fireEvent.change(fileInput, { target: { files: [testFile] } })

      await waitFor(() => {
        expect(screen.getByText('seed-deck.txt')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText(/Start Drill/i))
      expect(handleStart).toHaveBeenCalledWith(
        drill,
        expect.objectContaining({
          deckData: expect.objectContaining({ fileName: 'seed-deck.txt' })
        })
      )
    })

    it('renders Drill 5: AI Mock Interview with CV upload area', async () => {
      const drill = getChallengeById('the-mock-interview')!
      const handleStart = vi.fn()

      render(
        <ChallengePreviewModal
          challenge={drill}
          isOpen={true}
          onClose={vi.fn()}
          onStart={handleStart}
        />
      )

      expect(screen.getByText(drill.title)).toBeInTheDocument()
      expect(screen.getByText(/Click to upload your CV \/ Resume/i)).toBeInTheDocument()

      // Test synthetic resume file upload
      const testResume = new File(
        [
          `John Doe - Principal Engineer\nExperience: Led cross functional infrastructure systems\nSkills: Distributed systems, system design`
        ],
        'john-resume.txt',
        { type: 'text/plain' }
      )

      const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement
      expect(fileInput).not.toBeNull()

      fireEvent.change(fileInput, { target: { files: [testResume] } })

      await waitFor(() => {
        expect(screen.getByText('john-resume.txt')).toBeInTheDocument()
      })

      fireEvent.click(screen.getByText(/Start Drill/i))
      expect(handleStart).toHaveBeenCalledWith(
        drill,
        expect.objectContaining({
          resumeData: expect.objectContaining({ fileName: 'john-resume.txt' })
        })
      )
    })
  })

  // -------------------------------------------------------------
  // 3. ChallengesView 2-Tier Exploration
  // -------------------------------------------------------------
  describe('ChallengesView Navigation', () => {
    it('renders categories and navigates to drill list upon selection', () => {
      render(
        <MemoryRouter>
          <ChallengesView />
        </MemoryRouter>
      )

      expect(screen.getByText('Explore by Speaking Skill')).toBeInTheDocument()
      expect(screen.getByText('Spontaneous speaking')).toBeInTheDocument()
      expect(screen.getByText('Storytelling & narrative')).toBeInTheDocument()
      expect(screen.getByText('Professional communication')).toBeInTheDocument()

      // Click on Spontaneous speaking category
      fireEvent.click(screen.getByText('Spontaneous speaking'))

      // Should now show exercises inside this category
      expect(screen.getByText('The 60-Second Impromptu Challenge')).toBeInTheDocument()
      expect(screen.getByText('Five-Second Rapid Response Drill')).toBeInTheDocument()
      expect(screen.getByText('Back to all skills')).toBeInTheDocument()

      // Click Back to all skills
      fireEvent.click(screen.getByText('Back to all skills'))
      expect(screen.getByText('Explore by Speaking Skill')).toBeInTheDocument()
    })
  })
})
