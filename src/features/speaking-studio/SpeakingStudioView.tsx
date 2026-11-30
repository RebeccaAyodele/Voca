import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  RotateCcw,
  Play,
  Pause,
  AlertCircle,
  X,
  Check,
  Volume2,
  VolumeX,
  ChevronUp,
  Info,
  Lock,
  Sparkles,
  FileText,
  Briefcase
} from 'lucide-react'
import { AudioRecorderEngine } from '@/services/audio/recorder'
import { saveAudioRecording } from '@/services/persistence/indexed-db'
import { getChallengeById } from '@/domain/challenges'
import { useAuthStore } from '@/features/auth/authStore'
import { generateDynamicScenario, type GeneratedScenario } from '@/services/ai/scenario-generator'
import { SoundformBlob } from './SoundformBlob'
import type { AudioRecording, RecorderStatus } from '@/services/audio/audio-types'
import type { ParsedDeck, ParsedResume } from '@/services/documents/deck-parser'

const BASELINE_PROMPT_OPTIONS = [
  'Think of an idea or project you genuinely care about. Explain why it matters to someone hearing it for the first time.',
  'Share an unexpected lesson you learned from a recent challenge, and how it shifted your perspective.',
  'Describe what authentic communication means to you, and the vocal presence you want to embody.',
  'Introduce yourself and the core passion driving your work in three clear, resonant sentences.'
]

type StudioStep = 'prompt' | 'prep' | 'recording' | 'review'

export default function SpeakingStudioView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const challengeId = searchParams.get('challengeId')
  const durationParam = searchParams.get('duration')
  const challenge = challengeId ? getChallengeById(challengeId) : null

  const isChallengeMode = Boolean(challenge)
  const targetDurationSeconds = durationParam
    ? parseInt(durationParam, 10)
    : (challenge ? challenge.speakingDurationSeconds : 15)
  const initialPrepSeconds = challenge ? challenge.prepDurationSeconds : 15

  const [deckData] = useState<ParsedDeck | null>(() => {
    try {
      const raw = sessionStorage.getItem('voca_deck_data')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const [resumeData] = useState<ParsedResume | null>(() => {
    try {
      const raw = sessionStorage.getItem('voca_resume_data')
      return raw ? JSON.parse(raw) : null
    } catch {
      return null
    }
  })

  const [promptIndex] = useState(0)
  const [step, setStep] = useState<StudioStep>('prompt')
  const [prepSecondsLeft, setPrepSecondsLeft] = useState(initialPrepSeconds)
  const [status, setStatus] = useState<RecorderStatus>('idle')
  const [isPaused, setIsPaused] = useState(false)
  const [secondsElapsed, setSecondsElapsed] = useState(0)
  const [currentVolume, setCurrentVolume] = useState(0)
  const [recording, setRecording] = useState<AudioRecording | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [errorMessage, setErrorMessage] = useState<string | null>(null)
  const [isPromptExpanded, setIsPromptExpanded] = useState(false)
  const [hasDetectedVoice, setHasDetectedVoice] = useState(false)
  const [showTooShortWarning, setShowTooShortWarning] = useState(false)

  const recorderRef = useRef<AudioRecorderEngine | null>(null)
  const timerRef = useRef<NodeJS.Timeout | null>(null)
  const prepTimerRef = useRef<NodeJS.Timeout | null>(null)
  const audioPlayerRef = useRef<HTMLAudioElement | null>(null)

  const profile = useAuthStore((state) => state.profile)
  const [scenario, setScenario] = useState<GeneratedScenario | null>(null)
  const [isGeneratingScenario, setIsGeneratingScenario] = useState(false)
  const [usedPrompts, setUsedPrompts] = useState<string[]>([])

  // Rapid Fire dynamic calculation
  const isRapidFire = challenge?.challengeType === 'rapid-fire'
  const rapidFirePrompts = challenge?.rapidFirePrompts || [
    'What is an underrated skill everyone should learn?',
    'If you could ban one workplace habit, what would it be?',
    'What advice would you give your 18-year-old self?',
    'Name one decision that changed your entire perspective.',
    'What makes a conversation truly memorable to you?',
    'How do you know when it is time to pivot?',
    'What is one common belief you strongly disagree with?',
    'Describe your ideal working state in three words.'
  ]
  const rapidFireInterval = challenge?.rapidFireIntervalSeconds || 5
  const currentRapidFireIndex = Math.min(
    Math.floor(secondsElapsed / rapidFireInterval),
    rapidFirePrompts.length - 1
  )
  const currentRapidFirePrompt = rapidFirePrompts[currentRapidFireIndex]
  const promptSecondsLeft = rapidFireInterval - (secondsElapsed % rapidFireInterval)

  // Storytelling narrative arc calculation
  const isStorytelling = challenge?.challengeType === 'storytelling'
  const hookDuration = Math.round(targetDurationSeconds * 0.25)
  const conflictDuration = Math.round(targetDurationSeconds * 0.75)
  const storyPhase = secondsElapsed < hookDuration ? 1 : secondsElapsed < conflictDuration ? 2 : 3

  // Mock Interview calculation
  const isMockInterview = challenge?.challengeType === 'mock-interview' || Boolean(resumeData)
  const interviewPhase1Threshold = Math.round(targetDurationSeconds * 0.4)
  const interviewPhase2Threshold = Math.round(targetDurationSeconds * 0.75)
  const interviewPhase = secondsElapsed < interviewPhase1Threshold ? 1 : secondsElapsed < interviewPhase2Threshold ? 2 : 3

  const interviewQuestion =
    interviewPhase === 1
      ? (resumeData && resumeData.rolesAndSkills.length > 0
          ? `Walk me through how your experience in ${resumeData.rolesAndSkills[0]} prepared you for high-stakes problem solving, and a concrete result you produced.`
          : challenge?.speakingPrompt || 'Walk me through a challenging project from your career, your personal actions, and the measurable outcome.')
      : interviewPhase === 2
      ? (resumeData?.followUpQuestions?.[0] || 'Interviewer Follow-up: Could you share a specific time you faced unexpected pushback from stakeholders, and how you responded?')
      : (resumeData?.followUpQuestions?.[1] || 'Interviewer Follow-up: Looking back at that project, what was the most difficult trade-off you had to make?')

  const activePrompt = scenario
    ? scenario.prompt
    : challenge
    ? challenge.speakingPrompt
    : BASELINE_PROMPT_OPTIONS[promptIndex]

  // Automatically load a dynamic AI scenario on mount / when challengeId changes
  useEffect(() => {
    let isMounted = true

    async function loadInitialScenario() {
      setIsGeneratingScenario(true)
      try {
        const id = challengeId || 'baseline-speaking'
        const goals = profile?.goals || []
        const result = await generateDynamicScenario(id, goals, [])
        if (isMounted) {
          setScenario(result)
          setUsedPrompts([result.prompt])
        }
      } catch (err) {
        console.warn('Could not load AI scenario:', err)
      } finally {
        if (isMounted) {
          setIsGeneratingScenario(false)
        }
      }
    }

    loadInitialScenario()

    return () => {
      isMounted = false
    }
  }, [challengeId, profile?.goals])

  const handleGenerateNewScenario = async () => {
    if (isGeneratingScenario) return
    setIsGeneratingScenario(true)
    try {
      const id = challengeId || 'baseline-speaking'
      const goals = profile?.goals || []
      const result = await generateDynamicScenario(id, goals, usedPrompts)
      setScenario(result)
      setUsedPrompts((prev) => [...prev, result.prompt])
    } catch (err) {
      console.warn('Error generating AI scenario:', err)
    } finally {
      setIsGeneratingScenario(false)
    }
  }

  useEffect(() => {
    recorderRef.current = new AudioRecorderEngine()

    return () => {
      if (recorderRef.current) {
        recorderRef.current.dispose()
      }
      if (timerRef.current) {
        clearInterval(timerRef.current)
      }
      if (prepTimerRef.current) {
        clearInterval(prepTimerRef.current)
      }
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
    }
  }, [audioUrl])

  // Step 2: Start 15s preparation countdown
  const handleStartPrep = () => {
    setStep('prep')
    setPrepSecondsLeft(initialPrepSeconds)

    if (prepTimerRef.current) {
      clearInterval(prepTimerRef.current)
    }

    prepTimerRef.current = setInterval(() => {
      setPrepSecondsLeft((prev) => {
        if (prev <= 1) {
          if (prepTimerRef.current) clearInterval(prepTimerRef.current)
          handleStartRecording()
          return 0
        }
        return prev - 1
      })
    }, 1000)
  }

  // Skip preparation countdown directly into recording
  const handleSkipPrepToSpeak = () => {
    if (prepTimerRef.current) {
      clearInterval(prepTimerRef.current)
      prepTimerRef.current = null
    }
    handleStartRecording()
  }

  // Step 3: Start active recording
  const handleStartRecording = async () => {
    try {
      setErrorMessage(null)
      setStatus('requesting')
      setStep('recording')
      setIsPaused(false)
      setSecondsElapsed(0)
      setHasDetectedVoice(false)
      setShowTooShortWarning(false)

      if (!recorderRef.current) {
        recorderRef.current = new AudioRecorderEngine()
      }

      await recorderRef.current.start((amplitudes) => {
        // Average amplitude normalized to 0..1
        const avg = amplitudes.reduce((a, b) => a + b, 0) / amplitudes.length
        const normalized = Math.min(1, Math.max(0, (avg - 8) / 36))
        setCurrentVolume(normalized)
        if (normalized > 0.08) {
          setHasDetectedVoice(true)
        }
      })

      setStatus('recording')

      if (timerRef.current) {
        clearInterval(timerRef.current)
      }

      timerRef.current = setInterval(() => {
        setSecondsElapsed((prev) => {
          if (prev >= targetDurationSeconds - 1) {
            handleStopRecording()
            return targetDurationSeconds
          }
          return prev + 1
        })
      }, 1000)
    } catch (err: unknown) {
      setStatus('error')
      setStep('prompt')
      const msg = err instanceof Error ? err.message : 'Microphone permission was denied or is unavailable.'
      setErrorMessage(msg)
    }
  }

  // Pause / Resume recording toggle
  const handleTogglePause = () => {
    if (!recorderRef.current) return

    if (isPaused) {
      recorderRef.current.resume()
      setIsPaused(false)
      timerRef.current = setInterval(() => {
        setSecondsElapsed((prev) => {
          if (prev >= targetDurationSeconds - 1) {
            handleStopRecording()
            return targetDurationSeconds
          }
          return prev + 1
        })
      }, 1000)
    } else {
      recorderRef.current.pause()
      setIsPaused(true)
      if (timerRef.current) {
        clearInterval(timerRef.current)
        timerRef.current = null
      }
    }
  }

  // Ergonomic stop check (Nielsen Heuristic #5: Error Prevention for brief recordings)
  const handleAttemptStop = () => {
    if (secondsElapsed < 5) {
      if (!isPaused) {
        handleTogglePause()
      }
      setShowTooShortWarning(true)
      return
    }
    handleStopRecording()
  }

  const handleResumeFromTooShort = () => {
    setShowTooShortWarning(false)
    if (isPaused) {
      handleTogglePause()
    }
  }

  const handleForceFinish = () => {
    setShowTooShortWarning(false)
    handleStopRecording()
  }

  // Stop recording and move to review step
  const handleStopRecording = async () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }

    if (!recorderRef.current) return

    try {
      const rec = await recorderRef.current.stop()
      setRecording(rec)
      await saveAudioRecording(rec)

      const url = URL.createObjectURL(rec.blob)
      setAudioUrl(url)
      setStatus('stopped')
      setStep('review')
      setCurrentVolume(0)
    } catch (err: unknown) {
      setStatus('error')
      const msg = err instanceof Error ? err.message : 'Failed to finalize audio recording.'
      setErrorMessage(msg)
    }
  }

  // Restart current session
  const handleRestartSession = () => {
    if (timerRef.current) {
      clearInterval(timerRef.current)
      timerRef.current = null
    }
    if (recorderRef.current) {
      recorderRef.current.dispose()
      recorderRef.current = new AudioRecorderEngine()
    }
    setSecondsElapsed(0)
    setIsPaused(false)
    setCurrentVolume(0)
    handleStartRecording()
  }

  // Discard and re-record
  const handleDiscard = () => {
    if (audioPlayerRef.current) {
      audioPlayerRef.current.pause()
    }
    if (audioUrl) {
      URL.revokeObjectURL(audioUrl)
      setAudioUrl(null)
    }
    setRecording(null)
    setSecondsElapsed(0)
    setIsPlaying(false)
    setStatus('idle')
    setStep('prompt')
  }

  const toggleAudioPlayback = () => {
    if (!audioPlayerRef.current) return

    if (isPlaying) {
      audioPlayerRef.current.pause()
      setIsPlaying(false)
    } else {
      audioPlayerRef.current.play()
      setIsPlaying(true)
    }
  }

  const handleAnalyze = () => {
    if (!recording) return
    const promptValue = isRapidFire
      ? `Rapid Response Drill: ${rapidFirePrompts.slice(0, currentRapidFireIndex + 1).length} questions presented`
      : isMockInterview
      ? `AI Mock Interview with follow-up probing: ${interviewQuestion}`
      : activePrompt

    const query = new URLSearchParams({
      recId: recording.id,
      ...(challenge ? { challengeId: challenge.id } : {}),
      ...(promptValue ? { prompt: promptValue } : {})
    })
    navigate(`/analysis?${query.toString()}`)
  }

  const formatMinSec = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = sec % 60
    return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`
  }

  // ==========================================
  // STAGE 3: ACTIVE RECORDING (STITCH FOCUSED)
  // Matches Stitch screen fd6bf7ee58994227bcbcf0c24d238198
  // ==========================================
  if (step === 'recording') {
    return (
      <div className="bg-voca-canvas text-voca-ink h-[100dvh] max-h-[100dvh] flex flex-col justify-between overflow-hidden select-none relative">
        {/* Minimal Top Bar (Exit action + live timer pill + prompt info toggle) */}
        <header className="w-full z-50 pt-safe px-6 flex items-center justify-between">
          <div className="h-16 flex items-center justify-between w-full max-w-md mx-auto">
            <button
              aria-label="Exit Session"
              onClick={() => {
                if (timerRef.current) clearInterval(timerRef.current)
                if (recorderRef.current) recorderRef.current.dispose()
                setStep('prompt')
              }}
              className="min-w-[44px] min-h-[44px] -ml-2 rounded-xl flex items-center justify-center text-voca-muted hover:text-voca-ink hover:bg-voca-surface-low transition-colors active:scale-95 cursor-pointer"
              type="button"
            >
              <X className="w-6 h-6" />
            </button>

            {/* Live Timer Pill */}
            <div className="flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-voca-surface border border-voca-border shadow-xs">
              <span
                className={`w-2 h-2 rounded-full ${
                  isPaused ? 'bg-voca-muted' : 'bg-voca-primary animate-pulse'
                }`}
              />
              <span className="font-display font-semibold text-xs tracking-wider text-voca-ink tabular-nums">
                {formatMinSec(secondsElapsed)} / {formatMinSec(targetDurationSeconds)}
              </span>
            </div>

            {/* Toggle Full Prompt Button */}
            <button
              type="button"
              onClick={() => setIsPromptExpanded(!isPromptExpanded)}
              aria-label="Toggle full prompt details"
              className="min-w-[44px] min-h-[44px] -mr-2 rounded-xl flex items-center justify-center text-voca-muted hover:text-voca-ink hover:bg-voca-surface-low transition-colors cursor-pointer"
              title={isPromptExpanded ? 'Hide prompt details' : 'View full prompt details'}
            >
              {isPromptExpanded ? <ChevronUp className="w-5 h-5" /> : <Info className="w-5 h-5 text-voca-primary" />}
            </button>
          </div>
        </header>

        {/* Microphone Silence Warning (Nielsen Heuristic #1) */}
        {secondsElapsed >= 3 && !hasDetectedVoice && !isPaused && (
          <div className="absolute top-16 left-0 right-0 mx-auto w-fit z-40 px-3.5 py-1.5 rounded-full bg-voca-surface border border-voca-warning/40 text-voca-ink text-xs font-body flex items-center gap-1.5 shadow-md animate-in fade-in">
            <VolumeX className="w-3.5 h-3.5 text-voca-warning shrink-0" />
            <span>No audio detected yet — check if your mic is muted</span>
          </div>
        )}

        {/* Central Focal Point: Breathing Voca Acoustic Soundform from Stitch */}
        <main className="flex-1 flex flex-col items-center justify-center relative w-full px-6 my-auto">
          <SoundformBlob
            isRecording={status === 'recording'}
            isPaused={isPaused}
            volume={currentVolume}
          />

          {/* Contextual Drill Prompts & Live HUD */}
          {isRapidFire ? (
            <div className="relative z-10 mt-3 w-full max-w-sm text-center px-4 py-3 rounded-2xl bg-voca-surface/95 backdrop-blur-md border border-voca-border shadow-xs animate-in fade-in">
              <div className="flex items-center justify-between mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-voca-primary font-display flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-voca-tangerine" />
                  Q{currentRapidFireIndex + 1} of {rapidFirePrompts.length}
                </span>
                <span className="text-[10px] font-bold text-voca-muted font-display tabular-nums">
                  Next in {promptSecondsLeft}s
                </span>
              </div>
              <div className="w-full h-1 bg-voca-surface-low rounded-full overflow-hidden mb-2">
                <div
                  className="h-full bg-voca-tangerine transition-all duration-300 ease-linear"
                  style={{ width: `${((rapidFireInterval - promptSecondsLeft) / rapidFireInterval) * 100}%` }}
                />
              </div>
              <p className="font-display font-extrabold text-sm sm:text-base text-voca-ink leading-snug">
                “{currentRapidFirePrompt}”
              </p>
              <span className="text-[10px] text-voca-muted font-body mt-1 block">
                Answer with immediate instinct — do not hesitate.
              </span>
            </div>
          ) : isStorytelling ? (
            <div className="relative z-10 mt-3 w-full max-w-sm px-4 py-3 rounded-2xl bg-voca-surface/95 backdrop-blur-md border border-voca-border shadow-xs animate-in fade-in space-y-2">
              <div className="flex items-center justify-between text-[10px] font-bold font-display uppercase tracking-wider">
                <span className="text-voca-primary">Narrative Arc</span>
                <span className="text-voca-ink">
                  {storyPhase === 1 ? 'Phase 1: The Hook' : storyPhase === 2 ? 'Phase 2: The Conflict' : 'Phase 3: The Resolution'}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-1.5">
                <div className={`h-1.5 rounded-full transition-colors ${storyPhase === 1 ? 'bg-voca-tangerine' : storyPhase > 1 ? 'bg-voca-primary/40' : 'bg-voca-surface-low'}`} />
                <div className={`h-1.5 rounded-full transition-colors ${storyPhase === 2 ? 'bg-voca-tangerine' : storyPhase > 2 ? 'bg-voca-primary/40' : 'bg-voca-surface-low'}`} />
                <div className={`h-1.5 rounded-full transition-colors ${storyPhase === 3 ? 'bg-voca-tangerine' : 'bg-voca-surface-low'}`} />
              </div>
              <div className="text-center pt-0.5">
                <p className="font-display font-bold text-xs sm:text-sm text-voca-ink leading-snug">
                  {storyPhase === 1
                    ? 'Hook the listener: Set the scene & grab attention.'
                    : storyPhase === 2
                    ? 'Tension & Obstacle: Describe what went wrong or challenged you.'
                    : 'The Resolution: Deliver the transformation or lesson learned.'}
                </p>
                <span className="text-[10px] text-voca-muted font-body mt-1 block italic truncate">
                  “{challenge?.speakingPrompt}”
                </span>
              </div>
            </div>
          ) : deckData || challenge?.challengeType === 'pitch-deck' ? (
            <div className="relative z-10 mt-3 w-full max-w-sm px-4 py-3 rounded-2xl bg-voca-surface/95 backdrop-blur-md border border-voca-border shadow-xs animate-in fade-in space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-voca-primary font-display flex items-center gap-1.5 truncate max-w-[200px]">
                  <FileText className="w-3.5 h-3.5 shrink-0" />
                  {deckData ? deckData.fileName : 'Pitch Deck Presentation'}
                </span>
                <span className="text-[10px] text-voca-muted font-display font-semibold">
                  {deckData ? `${deckData.slideCues.length} cues` : 'Deck Drill'}
                </span>
              </div>
              {deckData && deckData.slideCues.length > 0 ? (
                <div className="text-left bg-voca-surface-low rounded-xl p-2.5 space-y-1 max-h-24 overflow-y-auto no-scrollbar">
                  <ul className="space-y-1">
                    {deckData.slideCues.map((cue, idx) => (
                      <li key={idx} className="text-xs text-voca-ink font-body flex items-start gap-1.5">
                        <span className="text-voca-primary font-bold text-[10px] mt-0.5 shrink-0">{idx + 1}.</span>
                        <span className="truncate">{cue}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="font-display font-semibold text-xs sm:text-sm text-voca-ink text-center leading-relaxed">
                  “{challenge?.speakingPrompt || 'Present your pitch deck clearly to the investor committee.'}”
                </p>
              )}
            </div>
          ) : isMockInterview ? (
            <div className="relative z-10 mt-3 w-full max-w-sm px-4 py-3 rounded-2xl bg-voca-surface/95 backdrop-blur-md border border-voca-border shadow-xs animate-in fade-in space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-bold uppercase tracking-wider text-voca-primary font-display flex items-center gap-1.5">
                  <Briefcase className="w-3.5 h-3.5 text-voca-tangerine" />
                  {interviewPhase === 1
                    ? 'Interviewer • Opening Question'
                    : interviewPhase === 2
                    ? 'Interviewer • Live Follow-up #1'
                    : 'Interviewer • Live Follow-up #2'}
                </span>
                <span className="text-[10px] font-bold text-voca-muted font-display">
                  {resumeData ? 'CV Tailored' : 'Behavioral'}
                </span>
              </div>
              <p className="font-display font-bold text-xs sm:text-sm text-voca-ink leading-snug">
                “{interviewQuestion}”
              </p>
              <div className="flex items-center justify-between text-[10px] text-voca-muted pt-1 border-t border-voca-surface-low font-body">
                <span>{resumeData ? `CV: ${resumeData.fileName}` : 'Use STAR: Situation, Task, Action, Result'}</span>
                {interviewPhase < 3 && (
                  <span className="text-voca-primary font-semibold">
                    Follow-up at {interviewPhase === 1 ? '40%' : '75%'} mark
                  </span>
                )}
              </div>
            </div>
          ) : (
            /* Legible Prompt Reminder (HCI: Recognition Over Recall) */
            <div
              onClick={() => setIsPromptExpanded(!isPromptExpanded)}
              className="relative z-10 mt-3 max-w-sm text-center px-4 py-2.5 rounded-2xl bg-voca-surface/90 backdrop-blur-md border border-voca-border shadow-xs cursor-pointer hover:bg-voca-surface transition-all duration-200"
            >
              <p className="font-display font-semibold text-xs sm:text-sm text-voca-ink leading-relaxed">
                “{activePrompt}”
              </p>

              {isPromptExpanded && challenge && (
                <div className="mt-2.5 pt-2 border-t border-voca-surface-low text-left space-y-1.5 animate-in fade-in">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-voca-primary font-display block">
                    Focus Anchors:
                  </span>
                  <p className="text-[11px] text-voca-muted font-body leading-relaxed">
                    {challenge.mission}
                  </p>
                  <div className="flex flex-wrap gap-1.5 pt-1">
                    {challenge.skillsAssessed.map((skill, idx) => (
                      <span
                        key={idx}
                        className="text-[10px] font-medium bg-voca-surface-low px-2 py-0.5 rounded-md text-voca-muted"
                      >
                        • {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </main>

        {/* Serene Bottom Controls (Fitts's Law Ergonomic Primary Action) */}
        <footer className="w-full pb-safe px-6 mb-8 flex flex-col items-center justify-center z-50">
          <div className="w-full max-w-sm flex items-center justify-between gap-3 px-2">
            {/* Secondary Action: Restart */}
            <button
              onClick={handleRestartSession}
              type="button"
              aria-label="Restart Session"
              className="w-12 h-12 rounded-xl bg-voca-surface hover:bg-voca-surface-high border border-voca-border shadow-xs flex items-center justify-center text-voca-muted hover:text-voca-ink active:scale-95 transition-all cursor-pointer shrink-0"
              title="Restart session"
            >
              <RotateCcw className="w-5 h-5 text-voca-ink" />
            </button>

            {/* Primary Action: Done Speaking (Large Fitts's Target) */}
            <button
              onClick={handleAttemptStop}
              type="button"
              className="flex-1 h-13 sm:h-14 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm shadow-sm flex items-center justify-center gap-2 active:scale-98 transition-all cursor-pointer"
            >
              <Check className="w-5 h-5 stroke-[2.5]" />
              <span>Done Speaking</span>
            </button>

            {/* Secondary Action: Pause / Resume */}
            <button
              onClick={handleTogglePause}
              type="button"
              aria-label={isPaused ? 'Resume recording' : 'Pause recording'}
              className="w-12 h-12 rounded-xl bg-voca-surface hover:bg-voca-surface-high border border-voca-border shadow-xs flex items-center justify-center text-voca-ink active:scale-95 transition-all cursor-pointer shrink-0"
              title={isPaused ? 'Resume recording' : 'Pause recording'}
            >
              {isPaused ? (
                <Play className="w-5 h-5 fill-current ml-0.5 text-voca-primary" />
              ) : (
                <Pause className="w-5 h-5 fill-current text-voca-muted" />
              )}
            </button>
          </div>
        </footer>

        {/* Accidental Brief Recording Guard Modal (Nielsen Heuristic #5) */}
        {showTooShortWarning && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs animate-in fade-in">
            <div className="w-full max-w-sm rounded-2xl bg-voca-canvas border border-voca-border p-6 shadow-2xl text-center space-y-4">
              <div className="w-12 h-12 rounded-xl bg-voca-subtle text-voca-primary flex items-center justify-center mx-auto border border-voca-border">
                <Info className="w-6 h-6 text-voca-tangerine" />
              </div>
              <div>
                <h3 className="font-display font-bold text-lg text-voca-ink">
                  Only {secondsElapsed} Seconds Spoken
                </h3>
                <p className="font-body text-xs text-voca-muted mt-1 leading-relaxed">
                  Speaking for at least 15 seconds allows Voca to accurately measure your talking speed, natural pauses, and thought progression.
                </p>
              </div>
              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={handleResumeFromTooShort}
                  className="w-full h-12 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm shadow-xs cursor-pointer transition-all active:scale-95"
                >
                  Keep Speaking
                </button>
                <button
                  type="button"
                  onClick={handleRestartSession}
                  className="w-full h-11 rounded-xl bg-voca-surface hover:bg-voca-surface-high border border-voca-border text-voca-ink font-display font-bold text-xs cursor-pointer transition-colors"
                >
                  Start Over
                </button>
                <button
                  type="button"
                  onClick={handleForceFinish}
                  className="text-[11px] font-body text-voca-muted hover:text-voca-ink hover:underline pt-1 cursor-pointer"
                >
                  Finish anyway with {secondsElapsed}s
                </button>
              </div>
            </div>
          </div>
        )}
      </div>
    )
  }

  // ==========================================
  // STAGE 2: PREPARATION PHASE (15 SECONDS)
  // Shows the topic with the countdown timer
  // ==========================================
  if (step === 'prep') {
    const prepProgress = ((initialPrepSeconds - prepSecondsLeft) / initialPrepSeconds) * 100

    return (
      <div className="bg-voca-canvas text-voca-ink h-[100dvh] max-h-[100dvh] flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-6 max-w-lg mx-auto overflow-hidden select-none">
        <header className="flex items-center justify-between w-full mb-4">
          <button
            onClick={() => {
              if (prepTimerRef.current) clearInterval(prepTimerRef.current)
              setStep('prompt')
            }}
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-voca-subtle hover:bg-voca-surface-high transition-colors shadow-xs active:scale-95 cursor-pointer"
            type="button"
            aria-label="Cancel preparation"
          >
            <ArrowLeft className="w-5 h-5 text-voca-ink" />
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display">
            Preparation Phase
          </span>
        </header>

        <main className="flex-1 flex flex-col justify-center my-auto w-full">
          {/* Active Speaking Prompt Card - Read and gather thoughts */}
          <div className="w-full rounded-2xl bg-voca-surface p-5 border border-voca-border shadow-xs mb-6">
            <span className="text-[10px] font-bold uppercase tracking-wider text-voca-muted font-display block mb-2">
              Your Speaking Prompt
            </span>
            <p className="font-display text-xl sm:text-2xl font-semibold text-voca-ink leading-relaxed">
              “{activePrompt}”
            </p>
          </div>

          {/* Central Serene Countdown Ring */}
          <div className="flex flex-col items-center justify-center text-center my-6">
            <div className="relative w-36 h-36 flex items-center justify-center mb-4">
              {/* Circular SVG Ring */}
              <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="stroke-voca-border-subtle"
                  strokeWidth="5"
                  fill="none"
                />
                <circle
                  cx="50"
                  cy="50"
                  r="42"
                  className="stroke-voca-tangerine transition-all duration-1000 ease-linear"
                  strokeWidth="5"
                  strokeDasharray="264"
                  strokeDashoffset={264 - (264 * prepProgress) / 100}
                  strokeLinecap="round"
                  fill="none"
                />
              </svg>
              <div className="absolute flex flex-col items-center">
                <span className="font-display text-4xl font-extrabold text-voca-ink tabular-nums">
                  {prepSecondsLeft}
                </span>
                <span className="text-[10px] uppercase font-bold tracking-wider text-voca-muted font-display">
                  Seconds
                </span>
              </div>
            </div>

            <p className="font-display text-base font-bold text-voca-ink mb-1">
              Take a calm breath. Gather your thoughts.
            </p>
            <p className="font-body text-xs text-voca-muted max-w-xs leading-relaxed">
              Recording starts automatically when the timer reaches zero, or tap below when ready.
            </p>
          </div>
        </main>

        <footer className="w-full flex flex-col items-center mt-auto pb-4">
          <button
            onClick={handleSkipPrepToSpeak}
            type="button"
            className="w-full flex items-center justify-center gap-2 h-13 sm:h-14 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base shadow-sm active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>I'm Ready to Speak</span>
            <ArrowRight className="w-5 h-5" />
          </button>
        </footer>
      </div>
    )
  }

  // ==========================================
  // STAGE 4: REVIEW & PLAYBACK
  // ==========================================
  if (step === 'review') {
    return (
      <div className="bg-voca-canvas text-voca-ink h-[100dvh] max-h-[100dvh] flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-6 max-w-lg mx-auto overflow-hidden select-none">
        <header className="flex items-center justify-between w-full mb-4">
          <button
            onClick={handleDiscard}
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-voca-subtle hover:bg-voca-surface-high transition-colors shadow-xs active:scale-95 cursor-pointer"
            type="button"
            aria-label="Discard and return"
          >
            <ArrowLeft className="w-5 h-5 text-voca-ink" />
          </button>
          <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display">
            Session Take Ready
          </span>
        </header>

        <main className="flex-1 flex flex-col justify-center w-full my-auto">
          {/* Celebratory Tag */}
          <div className="flex flex-col items-center text-center mb-6">
            <div className="w-12 h-12 rounded-xl bg-voca-subtle text-voca-primary flex items-center justify-center mb-3 shadow-xs">
              <Sparkles className="w-6 h-6 text-voca-tangerine" />
            </div>
            <h1 className="font-display text-2xl font-bold text-voca-ink">
              Take captured
            </h1>
            <p className="font-body text-xs text-voca-muted mt-1">
              Duration: {formatMinSec(secondsElapsed)} • Review playback or submit for coaching analysis
            </p>
          </div>

          {/* Audio Player Card */}
          <div className="w-full rounded-2xl bg-voca-surface p-5 border border-voca-border shadow-xs flex flex-col items-center gap-4 mb-6">
            <div className="flex items-center gap-4">
              <button
                onClick={toggleAudioPlayback}
                type="button"
                className="flex items-center justify-center w-12 h-12 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface shadow-xs cursor-pointer transition-transform active:scale-95"
                aria-label={isPlaying ? 'Pause playback' : 'Play take'}
              >
                {isPlaying ? <Pause className="w-5 h-5 fill-current" /> : <Play className="w-5 h-5 fill-current ml-0.5" />}
              </button>

              <div className="flex flex-col">
                <span className="font-display font-bold text-sm text-voca-ink">
                  {isPlaying ? 'Playing back take' : 'Listen to your voice'}
                </span>
                <span className="font-body text-xs text-voca-muted">
                  Recorded in local IndexedDB
                </span>
              </div>
            </div>

            {/* Hidden HTML5 Audio Element */}
            {audioUrl && (
              <audio
                ref={audioPlayerRef}
                src={audioUrl}
                onEnded={() => setIsPlaying(false)}
                className="hidden"
              />
            )}

            <button
              onClick={handleDiscard}
              type="button"
              className="flex items-center gap-1.5 px-4 py-2 rounded-lg bg-voca-surface-low border border-voca-border text-xs font-semibold text-voca-muted hover:text-voca-ink transition-colors cursor-pointer"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              <span>Discard & Re-record</span>
            </button>
          </div>
        </main>

        <footer className="w-full flex flex-col items-center mt-auto pb-4 gap-3">
          <button
            onClick={handleAnalyze}
            type="button"
            className="w-full flex items-center justify-center gap-2 h-13 sm:h-14 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base shadow-sm active:scale-[0.99] transition-all cursor-pointer"
          >
            <span>Analyze Take & Get Feedback</span>
            <ArrowRight className="w-5 h-5" />
          </button>
          <div className="flex items-center gap-1.5 text-voca-muted">
            <Lock className="w-3.5 h-3.5 text-voca-muted-subtle" />
            <span className="text-[11px] text-voca-muted font-body">
              Speech analysis runs via Firebase Hybrid AI
            </span>
          </div>
        </footer>
      </div>
    )
  }

  // ==========================================
  // STAGE 1: TOPIC FIRST (PROMPT INTRODUCTION)
  // Shows topic/prompt BEFORE the 15-second countdown begins!
  // ==========================================
  return (
    <div className="bg-voca-canvas text-voca-ink h-[100dvh] max-h-[100dvh] flex flex-col justify-between px-4 sm:px-8 py-4 sm:py-6 max-w-lg mx-auto overflow-y-auto sm:overflow-hidden select-none">
      <div className="flex flex-col w-full pb-4 select-none">
        {/* Top Header */}
        <header className="flex items-center justify-between w-full mb-4">
          <button
            onClick={() => navigate(isChallengeMode ? '/challenges' : '/dashboard')}
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-voca-subtle hover:bg-voca-surface-high transition-colors shadow-xs active:scale-95 cursor-pointer"
            type="button"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-voca-ink" />
          </button>
          <span className="text-xs font-semibold text-voca-muted font-display bg-voca-subtle px-3 py-1 rounded-md">
            {challenge ? challenge.title : 'Speaking Practice'}
          </span>
        </header>

        {/* Editorial Headline */}
        <div className="flex flex-col mb-4">
          <h1 className="font-display text-3xl font-extrabold text-voca-ink leading-tight">
            {challenge ? challenge.title : 'Freeform Speaking Practice'}
          </h1>
          <p className="text-sm text-voca-muted mt-1 leading-relaxed font-body">
            {challenge
              ? challenge.tagline
              : 'Speak naturally on any topic to measure your talking speed, pitch range, and vocal stability.'}
          </p>
        </div>

        {/* Error notification */}
        {errorMessage && (
          <div className="mb-4 p-3 rounded-xl bg-red-50 border border-voca-danger/20 text-voca-danger text-xs flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{errorMessage}</span>
          </div>
        )}

        {/* 1. Speaking Prompt Card */}
        <div className="relative w-full rounded-2xl bg-voca-surface p-5 border border-voca-border shadow-xs mb-4">
          <div className="flex items-center justify-between pb-3 mb-2 border-b border-voca-surface-low">
            <div className="flex items-center gap-1.5">
              <Volume2 className="w-4 h-4 text-voca-primary" />
              <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display">
                Speaking Prompt
              </span>
            </div>
            <button
              type="button"
              onClick={handleGenerateNewScenario}
              disabled={isGeneratingScenario}
              className="h-8 px-3 rounded-lg bg-voca-subtle hover:bg-voca-surface-high border border-voca-border text-xs font-semibold text-voca-ink flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 active:scale-95"
              title="Generate a fresh speaking topic with AI"
            >
              <Sparkles className={`w-3.5 h-3.5 text-voca-tangerine ${isGeneratingScenario ? 'animate-spin' : ''}`} />
              <span>{isGeneratingScenario ? 'Generating...' : 'New Topic'}</span>
            </button>
          </div>

          {/* Prompt Content */}
          {isGeneratingScenario ? (
            <div className="py-4 space-y-2.5 animate-pulse">
              <div className="h-5 bg-voca-surface-low rounded-md w-4/5" />
              <div className="h-5 bg-voca-surface-low rounded-md w-3/5" />
            </div>
          ) : (
            <p className="font-display text-xl sm:text-2xl text-voca-ink leading-relaxed font-semibold py-2">
              “{activePrompt}”
            </p>
          )}
        </div>

        {/* Time Structure Breakdown Banner */}
        <div className="rounded-xl bg-voca-surface-low p-3.5 border border-voca-border/80 flex items-center justify-between text-xs text-voca-muted font-body mb-4">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-voca-tangerine" />
            <span>Preparation: <strong>{initialPrepSeconds}s</strong></span>
          </div>
          <span className="text-voca-border">•</span>
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-voca-primary" />
            <span>Speaking: <strong>{targetDurationSeconds}s</strong></span>
          </div>
        </div>
      </div>

      {/* Primary Bottom Actions */}
      <footer className="flex flex-col items-center w-full mt-auto pb-2 gap-3">
        {/* Primary CTA: Start 15s Preparation */}
        <button
          onClick={handleStartPrep}
          type="button"
          className="w-full flex items-center justify-center gap-2 h-13 sm:h-14 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base shadow-sm active:scale-[0.99] transition-all cursor-pointer"
        >
          <span>Start {initialPrepSeconds}s Preparation</span>
          <ArrowRight className="w-5 h-5" />
        </button>

        {/* Skip Prep Direct Option */}
        <button
          onClick={handleStartRecording}
          type="button"
          className="text-xs font-semibold text-voca-muted hover:text-voca-ink py-2 transition-colors cursor-pointer"
        >
          Skip preparation and speak immediately
        </button>

        {/* Privacy Note */}
        <div className="flex items-center justify-center gap-1.5 mt-1 text-voca-muted">
          <Lock className="w-3.5 h-3.5 text-voca-muted-subtle" />
          <p className="text-[11px] text-voca-muted-subtle text-center font-body">
            Your recording stays local in IndexedDB until you submit it for analysis.
          </p>
        </div>
      </footer>
    </div>
  )
}
