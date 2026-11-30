import { useState, useEffect, useRef } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Play,
  Pause,
  Sparkles,
  CheckCircle2,
  Cpu,
  RefreshCw,
  RotateCcw,
  Activity,
  MicOff,
  Brain,
  MessageSquareText,
  Quote,
  FileText,
  Briefcase
} from 'lucide-react'
import HybridDiagnosticsDrawer from '@/components/diagnostics/HybridDiagnosticsDrawer'
import { getAudioRecording, saveSessionResult } from '@/services/persistence/indexed-db'
import { analyzeAudioSignal, type AudioSignalMetrics } from '@/services/audio/signal-analysis'
import { generateCoachingFeedback, type CoachingFeedback } from '@/services/ai/coaching'
import { getChallengeById } from '@/domain/challenges'
import { useAuthStore } from '@/features/auth/authStore'
import type { AudioRecording } from '@/services/audio/audio-types'

export default function AnalysisResultsView() {
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const recId = searchParams.get('recId')
  const challengeId = searchParams.get('challengeId')
  const promptParam = searchParams.get('prompt') || undefined
  const challenge = challengeId ? getChallengeById(challengeId) : null
  const profile = useAuthStore((state) => state.profile)

  const [loading, setLoading] = useState(true)
  const [loadingStage, setLoadingStage] = useState('Extracting acoustic DSP features...')
  const [recording, setRecording] = useState<AudioRecording | null>(null)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [isPlaying, setIsPlaying] = useState(false)
  const [currentTime, setCurrentTime] = useState(0)
  const [isDiagnosticsOpen, setIsDiagnosticsOpen] = useState(false)

  const [signalMetrics, setSignalMetrics] = useState<AudioSignalMetrics | null>(null)
  const [feedback, setFeedback] = useState<CoachingFeedback | null>(null)
  const [deckData, setDeckData] = useState<{ fileName: string; slideCues: string[]; rawText: string } | null>(null)
  const [resumeData, setResumeData] = useState<{ fileName: string; rolesAndSkills: string[]; rawText: string } | null>(null)

  const audioRef = useRef<HTMLAudioElement | null>(null)

  useEffect(() => {
    let active = true

    async function processSpeech() {
      if (!recId) {
        navigate('/studio')
        return
      }

      const rec = await getAudioRecording(recId)
      if (!rec) {
        navigate('/studio')
        return
      }

      if (!active) return
      setRecording(rec)
      const url = URL.createObjectURL(rec.blob)
      setAudioUrl(url)

      try {
        // Stage 1: Pure on-device DSP (Pitch F0 autocorrelation, Jitter stability, energy envelope)
        setLoadingStage('Analyzing vocal pitch inflection & stability...')
        const sig = await analyzeAudioSignal(rec.blob)
        if (!active) return
        setSignalMetrics(sig)

        // If no genuine voice was detected (silence, mic blocked, or ambient hiss)
        if (!sig.hasDetectedVoice) {
          setFeedback(null)
          return
        }

        // Stage 2: Instant hybrid AI coaching using lightweight acoustic parameters
        setLoadingStage('Synthesizing vocal presence coaching...')
        const goals = profile?.goals || ['public-speaking']

        let activeDeckData: { fileName: string; slideCues: string[]; rawText: string } | undefined = undefined
        try {
          const rawDeck = sessionStorage.getItem('voca_deck_data')
          if (rawDeck) {
            const parsed = JSON.parse(rawDeck)
            setDeckData(parsed)
            activeDeckData = parsed
          }
        } catch {
          // ignore
        }

        let activeResumeData: { fileName: string; rolesAndSkills: string[]; rawText: string } | undefined = undefined
        try {
          const rawResume = sessionStorage.getItem('voca_resume_data')
          if (rawResume) {
            const parsed = JSON.parse(rawResume)
            setResumeData(parsed)
            activeResumeData = parsed
          }
        } catch {
          // ignore
        }

        const challengeContext = challenge
          ? {
              id: challenge.id,
              title: challenge.title,
              mission: challenge.mission,
              skillsAssessed: challenge.skillsAssessed,
              prompt: promptParam,
              challengeType: challenge.challengeType,
              rapidFirePrompts: challenge.rapidFirePrompts,
              deckData: activeDeckData,
              resumeData: activeResumeData
            }
          : promptParam
          ? {
              title: 'Speaking Drill',
              mission: 'Speak clearly and authentically',
              skillsAssessed: ['Pitch Inflection', 'Pacing', 'Vocal Stability'],
              prompt: promptParam,
              deckData: activeDeckData,
              resumeData: activeResumeData
            }
          : undefined

        const coach = await generateCoachingFeedback(
          sig,
          goals,
          challengeContext,
          promptParam,
          rec.liveTranscript
        )
        if (!active) return
        setFeedback(coach)

        // Save session result to drive adaptive habit-learning recommendation engine
        const crutchesCount = coach.verbalExpression?.crutchesIdentified?.length || 0
        const estimatedWords = Math.round((sig.estimatedWpm / 60) * sig.speakingDurationSeconds)

        await saveSessionResult({
          id: 'session-' + Date.now().toString(36),
          recId: rec.id,
          challengeId: challenge?.id,
          challengeTitle: challenge?.title || 'Speaking Drill',
          createdAt: new Date().toISOString(),
          transcript: rec.liveTranscript,
          wordsPerMinute: sig.estimatedWpm,
          wordCount: estimatedWords,
          fillerCount: crutchesCount,
          fillerPercentage:
            crutchesCount > 0 && estimatedWords > 0
              ? parseFloat(((crutchesCount / estimatedWords) * 100).toFixed(1))
              : 0,
          pauseCount: sig.pauseCount,
          pitchRangeSemitones: sig.pitchDynamicRangeSemitones,
          vocalStabilityScore: sig.vocalStabilityScore,
          endingInflection: sig.endingInflection,
          overallSummary: coach.overallSummary,
          priorityArea:
            coach.primaryDiagnosticPillar === 'thought-organisation'
              ? 'Thought Organisation'
              : coach.primaryDiagnosticPillar === 'verbal-expression'
              ? 'Verbal Expression'
              : 'Vocal Delivery',
          priorityRecommendation: coach.improvements[0]?.recommendation || ''
        })
      } finally {
        if (active) setLoading(false)
      }
    }

    processSpeech()

    return () => {
      active = false
      if (audioUrl) {
        URL.revokeObjectURL(audioUrl)
      }
    }
  }, [recId])

  const togglePlayAudio = () => {
    if (!audioRef.current) return
    if (isPlaying) {
      audioRef.current.pause()
      setIsPlaying(false)
    } else {
      audioRef.current.play()
      setIsPlaying(true)
    }
  }

  // Seek and play specific moment in the recording
  const seekAndPlay = (seconds: number) => {
    if (!audioRef.current) return
    audioRef.current.currentTime = Math.max(0, Math.min(seconds, signalMetrics?.durationSeconds || 60))
    audioRef.current.play()
    setIsPlaying(true)
  }

  const formatMinSec = (sec: number) => {
    const m = Math.floor(sec / 60)
    const s = Math.floor(sec % 60)
    return `${m < 10 ? '0' + m : m}:${s < 10 ? '0' + s : s}`
  }

  if (loading) {
    return (
      <div className="bg-voca-canvas text-voca-ink h-[100dvh] max-h-[100dvh] flex flex-col items-center justify-center px-6 max-w-lg mx-auto text-center overflow-hidden select-none">
        <div className="relative w-20 h-20 mb-8 flex items-center justify-center">
          <div className="absolute inset-0 rounded-full bg-voca-tangerine/20 animate-ping" />
          <div className="relative w-16 h-16 rounded-full bg-voca-tangerine text-voca-surface flex items-center justify-center shadow-lg">
            <RefreshCw className="w-8 h-8 animate-spin" />
          </div>
        </div>

        <h2 className="font-display text-2xl font-bold text-voca-ink mb-2">Acoustic Analysis</h2>
        <p className="text-sm text-voca-muted max-w-xs font-body animate-pulse">{loadingStage}</p>

        <div className="flex items-center gap-2 mt-8">
          <div className="w-2 h-2 rounded-full bg-voca-tangerine" />
          <div className="w-2 h-2 rounded-full bg-voca-tangerine" />
          <div className="w-2 h-2 rounded-full bg-voca-tangerine animate-pulse" />
        </div>
      </div>
    )
  }

  // Handle case where silent audio or non-vocal noise was submitted
  if (signalMetrics && !signalMetrics.hasDetectedVoice) {
    return (
      <div className="bg-voca-canvas text-voca-ink h-[100dvh] max-h-[100dvh] flex flex-col justify-between px-5 sm:px-8 py-6 max-w-lg mx-auto overflow-hidden select-none">
        <header className="flex items-center justify-between w-full mb-4">
          <button
            onClick={() => navigate('/studio')}
            className="flex items-center justify-center w-10 h-10 rounded-xl bg-voca-subtle hover:bg-voca-surface-high transition-colors shadow-xs active:scale-95 cursor-pointer"
            type="button"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-voca-ink" />
          </button>
          <span className="font-display font-bold text-xs uppercase tracking-wider text-voca-danger bg-red-100 dark:bg-red-950/40 text-red-700 dark:text-red-300 px-3 py-1 rounded-full">
            No Speech Detected
          </span>
        </header>

        <div className="flex-1 flex flex-col items-center justify-center text-center my-auto py-6">
          <div className="w-20 h-20 rounded-full bg-red-50 dark:bg-red-950/30 border border-red-200 dark:border-red-800 flex items-center justify-center text-voca-danger mb-6 shadow-sm">
            <MicOff className="w-9 h-9" />
          </div>

          <h1 className="font-display text-2xl sm:text-3xl font-extrabold text-voca-ink tracking-tight mb-2">
            No Clear Voice Detected
          </h1>
          <p className="text-sm text-voca-muted font-body leading-relaxed max-w-xs mb-6">
            The recording contained silence or background noise with no distinguishable vocal resonance. Voca only measures genuine human speech.
          </p>

          {/* Quick Troubleshooting Advice */}
          <div className="w-full rounded-2xl bg-voca-surface p-4 border border-voca-border text-left space-y-2 mb-6 shadow-xs">
            <span className="text-xs font-bold text-voca-ink font-display block">
              Quick Checks Before Retrying:
            </span>
            <ul className="text-xs text-voca-muted font-body space-y-1.5 list-disc list-inside">
              <li>Check that your microphone is unmuted and not blocked.</li>
              <li>Speak at a normal conversational volume.</li>
              <li>Record for at least 5 to 10 seconds so we can measure your pitch contour.</li>
            </ul>
          </div>

          {/* Playback Audio to verify */}
          {audioUrl && (
            <div className="w-full flex items-center justify-between rounded-xl bg-voca-surface-low border border-voca-border p-3 text-xs text-voca-muted font-body">
              <span>Listen to recorded take:</span>
              <button
                type="button"
                onClick={togglePlayAudio}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-voca-surface border border-voca-border font-display font-bold text-voca-ink shadow-2xs hover:bg-voca-surface-high cursor-pointer"
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                <span>{isPlaying ? 'Pause' : 'Play Take'}</span>
              </button>
              <audio ref={audioRef} src={audioUrl} onEnded={() => setIsPlaying(false)} className="hidden" />
            </div>
          )}
        </div>

        <div className="flex flex-col gap-3 w-full mt-auto pt-4">
          <button
            onClick={() => {
              const query = new URLSearchParams()
              if (challengeId) query.set('challengeId', challengeId)
              if (promptParam) query.set('prompt', promptParam)
              navigate(`/studio?${query.toString()}`)
            }}
            type="button"
            className="w-full h-13 sm:h-14 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer active:scale-[0.99] transition-all"
          >
            <RotateCcw className="w-5 h-5" />
            <span>Record Again</span>
          </button>
          <button
            onClick={() => navigate('/challenges')}
            type="button"
            className="w-full h-12 px-6 rounded-xl bg-transparent hover:bg-voca-subtle text-voca-muted font-display font-semibold text-sm flex items-center justify-center cursor-pointer transition-colors"
          >
            Return to Challenges
          </button>
        </div>
      </div>
    )
  }

  const totalDuration = signalMetrics?.durationSeconds || recording?.durationSeconds || 15
  const playheadPercent = Math.min(100, Math.max(0, (currentTime / totalDuration) * 100))

  return (
    <div className="bg-voca-canvas text-voca-ink min-h-screen flex flex-col justify-between px-4 sm:px-8 py-6 max-w-3xl mx-auto pb-28 md:pb-12">
      <div className="flex flex-col w-full pb-6">
        {/* Top Navigation */}
        <header className="flex items-center justify-between w-full mb-4">
          <button
            onClick={() => navigate('/studio')}
            className="flex items-center justify-center w-10 h-10 rounded-lg bg-voca-subtle hover:bg-voca-surface-high transition-colors shadow-xs active:scale-95 cursor-pointer"
            type="button"
            aria-label="Go back"
          >
            <ArrowLeft className="w-5 h-5 text-voca-ink" />
          </button>
          <span className="font-display font-bold text-xs uppercase tracking-wider text-voca-muted">
            {challenge ? challenge.title : 'Speech Analysis Complete'}
          </span>
        </header>

        {/* Editorial Headline */}
        <div className="flex flex-col mb-5">
          <h1 className="font-display text-3xl sm:text-4xl font-extrabold text-voca-ink leading-tight">
            Vocal Profile &amp; <span className="text-voca-tangerine">Presence</span>
          </h1>
          <p className="text-sm sm:text-base text-voca-muted mt-1 leading-relaxed font-body">
            Direct acoustic measurements from your voice waveform paired with instant AI coaching.
          </p>
        </div>

        {/* Dynamic Scenario Prompt Recalled */}
        {promptParam && (
          <div className="mb-5 rounded-2xl bg-voca-surface p-4 border border-voca-border shadow-xs">
            <span className="text-xs font-bold uppercase tracking-wider text-voca-muted font-display block mb-1">
              Speaking Drill Topic
            </span>
            <p className="font-display text-base font-semibold text-voca-ink leading-relaxed">
              "{promptParam}"
            </p>
          </div>
        )}

        {/* Pitch Deck Alignment Callout */}
        {deckData && (
          <div className="mb-5 rounded-xl bg-voca-surface-low p-3.5 border border-voca-border flex items-center justify-between text-xs">
            <span className="font-display font-bold text-voca-ink flex items-center gap-1.5 truncate max-w-[240px]">
              <FileText className="w-4 h-4 text-voca-tangerine shrink-0" />
              Pitch Deck: {deckData.fileName}
            </span>
            <span className="text-voca-primary font-bold font-display shrink-0">
              {deckData.slideCues.length} cues tracked
            </span>
          </div>
        )}

        {/* CV / Resume Alignment Callout */}
        {resumeData && (
          <div className="mb-5 rounded-xl bg-voca-surface-low p-3.5 border border-voca-border flex items-center justify-between text-xs">
            <span className="font-display font-bold text-voca-ink flex items-center gap-1.5 truncate max-w-[240px]">
              <Briefcase className="w-4 h-4 text-voca-tangerine shrink-0" />
              CV Evaluated: {resumeData.fileName}
            </span>
            <span className="text-voca-primary font-bold font-display shrink-0">
              {resumeData.rolesAndSkills.slice(0, 2).join(' · ')}
            </span>
          </div>
        )}

        {/* ========================================================= */}
        {/* FEATURE C: VOCAL RESONANCE & PITCH FINGERPRINT (GRAPH)   */}
        {/* ========================================================= */}
        {signalMetrics && (
          <div className="rounded-2xl bg-voca-surface p-5 border border-voca-border shadow-xs mb-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <span className="text-[10px] font-bold uppercase tracking-wider text-voca-muted font-display block">
                  Acoustic Fingerprint
                </span>
                <h2 className="font-display text-lg font-bold text-voca-ink">
                  Resonance &amp; Pitch Contour
                </h2>
              </div>
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-bold font-display bg-voca-subtle text-voca-ink">
                  <Activity className="w-3.5 h-3.5 text-voca-tangerine" />
                  <span>{signalMetrics.pitchDynamicRangeSemitones} semitones dynamic range</span>
                </span>
              </div>
            </div>

            {/* Interactive Timeline Visualizer */}
            <div
              className="relative h-32 rounded-xl bg-voca-surface-low border border-voca-border/80 overflow-hidden cursor-pointer select-none group"
              onClick={(e) => {
                const rect = e.currentTarget.getBoundingClientRect()
                const clickX = e.clientX - rect.left
                const pct = Math.max(0, Math.min(1, clickX / rect.width))
                seekAndPlay(pct * totalDuration)
              }}
              title="Click anywhere to listen to that exact second"
            >
              {/* Background Energy Amplitude Bars */}
              <div className="absolute inset-x-2 inset-y-3 flex items-end gap-1">
                {signalMetrics.energyContour.map((val, i) => (
                  <div
                    key={i}
                    className="flex-1 bg-voca-tangerine/30 rounded-t-sm transition-all group-hover:bg-voca-tangerine/45"
                    style={{ height: `${Math.max(10, val * 100)}%` }}
                  />
                ))}
              </div>

              {/* Pitch Trajectory Polyline */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none" preserveAspectRatio="none">
                <polyline
                  fill="none"
                  stroke="oklch(0.68 0.17 46)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  points={signalMetrics.pitchContour
                    .map((p, idx) => {
                      const x = (idx / (signalMetrics.pitchContour.length - 1)) * 100
                      const y = 85 - p * 65 // Invert Y coordinate
                      return `${x}%,${y}%`
                    })
                    .join(' ')}
                />
              </svg>

              {/* Detected Verbal Crutch Timeline Markers */}
              {feedback?.verbalExpression?.crutchMoments?.map((m, idx) => {
                const markerPercent = totalDuration > 0 ? Math.min(98, Math.max(2, (m.timestampSeconds / totalDuration) * 100)) : 0
                return (
                  <div
                    key={idx}
                    onClick={(e) => {
                      e.stopPropagation()
                      seekAndPlay(m.timestampSeconds)
                    }}
                    className="absolute top-1 bottom-1 w-1.5 bg-amber-400 hover:bg-amber-500 rounded-full cursor-pointer z-10 transition-transform hover:scale-125 shadow-xs"
                    style={{ left: `${markerPercent}%` }}
                    title={`Crutch detected: "${m.phrase}" (${formatMinSec(m.timestampSeconds)}) - Click to jump & listen`}
                  />
                )
              })}

              {/* Scrubbing Playhead */}
              <div
                className="absolute top-0 bottom-0 w-0.5 bg-voca-ink shadow-sm pointer-events-none transition-all duration-75"
                style={{ left: `${playheadPercent}%` }}
              >
                <div className="w-2.5 h-2.5 rounded-full bg-voca-ink -ml-1 mt-0.5 shadow-xs" />
              </div>

              {/* Timeline Info Overlay */}
              <div className="absolute bottom-1.5 inset-x-3 flex items-center justify-between text-[10px] font-display font-semibold text-voca-muted/80 pointer-events-none">
                <span>0:00</span>
                <span>Click along wave to jump</span>
                <span>{formatMinSec(totalDuration)}</span>
              </div>
            </div>

            {/* Audio Player Controls */}
            <div className="flex items-center justify-between pt-1">
              <div className="flex items-center gap-3">
                <button
                  onClick={togglePlayAudio}
                  type="button"
                  className="w-11 h-11 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface flex items-center justify-center shadow-xs cursor-pointer active:scale-95 transition-all"
                  aria-label={isPlaying ? 'Pause sample' : 'Play audio sample'}
                >
                  {isPlaying ? (
                    <Pause className="w-5 h-5 fill-current" />
                  ) : (
                    <Play className="w-5 h-5 fill-current ml-0.5" />
                  )}
                </button>
                <div>
                  <p className="font-display font-bold text-xs text-voca-ink">Replay Audio Sample</p>
                  <p className="text-[11px] text-voca-muted font-body tabular-nums">
                    {formatMinSec(currentTime)} / {formatMinSec(totalDuration)}
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2 text-xs text-voca-muted font-body">
                <span className="w-2 h-2 rounded-full bg-voca-success" />
                <span>Measured on-device at 48kHz</span>
              </div>
            </div>

            {audioUrl && (
              <audio
                ref={audioRef}
                src={audioUrl}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onEnded={() => setIsPlaying(false)}
                className="hidden"
              />
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* FEATURE A & B: ACOUSTIC PRESENCE & STABILITY METRICS      */}
        {/* ========================================================= */}
        {signalMetrics && (
          <div className="rounded-2xl bg-voca-surface p-5 sm:p-6 border border-voca-border shadow-xs mb-5 space-y-3">
            <div className="flex items-center justify-between pb-2 border-b border-voca-surface-low">
              <span className="text-xs font-bold uppercase tracking-wider text-voca-primary font-display">
                Physical Delivery Pillars
              </span>
              <span className="text-xs text-voca-muted font-body">
                In-browser acoustic measurements
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {/* Feature A: Pitch Dynamic Variety (Avoiding Monotone) */}
              <div className="p-3.5 rounded-xl bg-voca-surface-low border border-voca-border/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase font-bold tracking-wider text-voca-muted font-display block">
                    Pitch Variety
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      signalMetrics.pitchVariability === 'monotone'
                        ? 'bg-amber-100 text-amber-800'
                        : 'bg-emerald-100 text-voca-success'
                    }`}
                  >
                    {signalMetrics.pitchVariability === 'monotone'
                      ? 'Monotone Drone'
                      : signalMetrics.pitchVariability === 'animated'
                      ? 'Highly Animated'
                      : 'Conversational Inflection'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 pt-0.5">
                  <span className="font-display font-extrabold text-2xl text-voca-ink">
                    {signalMetrics.pitchDynamicRangeSemitones}
                  </span>
                  <span className="text-xs font-semibold text-voca-muted">semitones</span>
                </div>
                <p className="text-[11px] text-voca-muted font-body leading-relaxed pt-1 border-t border-voca-border/50">
                  {signalMetrics.pitchDynamicRangeSemitones < 2.8
                    ? 'Narrow pitch band. Try lifting pitch on key verbs to prevent listener fatigue.'
                    : 'Natural conversational melody. Keeps the listener engaged without sounding flat.'}
                </p>
              </div>

              {/* Feature B: Vocal Stability & Jitter (Physical Tremor) */}
              <div className="p-3.5 rounded-xl bg-voca-surface-low border border-voca-border/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase font-bold tracking-wider text-voca-muted font-display block">
                    Vocal Stability
                  </span>
                  <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-emerald-100 text-voca-success">
                    {signalMetrics.vocalStabilityScore >= 85 ? 'Grounded Breath' : 'Slight Tension'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 pt-0.5">
                  <span className="font-display font-extrabold text-2xl text-voca-ink">
                    {signalMetrics.vocalStabilityScore}
                  </span>
                  <span className="text-xs font-semibold text-voca-muted">/ 100</span>
                  <span className="text-[10px] text-voca-muted ml-auto font-mono">
                    {signalMetrics.vocalJitterPercent}% jitter
                  </span>
                </div>
                <p className="text-[11px] text-voca-muted font-body leading-relaxed pt-1 border-t border-voca-border/50">
                  {signalMetrics.vocalStabilityScore >= 85
                    ? 'Diaphragmatic vocal cord stability with low micro-tremor.'
                    : 'Upper chest breathing detected. Take a deep belly breath before starting.'}
                </p>
              </div>

              {/* Talking Speed */}
              <div className="p-3.5 rounded-xl bg-voca-surface-low border border-voca-border/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase font-bold tracking-wider text-voca-muted font-display block">
                    Talking Speed
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      signalMetrics.estimatedWpm >= 130 && signalMetrics.estimatedWpm <= 165
                        ? 'bg-emerald-100 text-voca-success'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {signalMetrics.estimatedWpm < 120
                      ? 'Deliberate / Slow'
                      : signalMetrics.estimatedWpm > 165
                      ? 'Rushed'
                      : 'Conversational Sweet Spot'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 pt-0.5">
                  <span className="font-display font-extrabold text-2xl text-voca-ink">
                    {signalMetrics.estimatedWpm}
                  </span>
                  <span className="text-xs font-semibold text-voca-muted">words/min</span>
                </div>
                <p className="text-[11px] text-voca-muted font-body leading-relaxed pt-1 border-t border-voca-border/50">
                  Optimal retention zone is 130–160 WPM. Gives listener time to absorb thoughts.
                </p>
              </div>

              {/* Sentence Ending Inflection (Up-Talk Detection) */}
              <div className="p-3.5 rounded-xl bg-voca-surface-low border border-voca-border/80 space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-xs uppercase font-bold tracking-wider text-voca-muted font-display block">
                    Sentence Endings
                  </span>
                  <span
                    className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                      signalMetrics.endingInflection === 'falling'
                        ? 'bg-emerald-100 text-voca-success'
                        : 'bg-amber-100 text-amber-800'
                    }`}
                  >
                    {signalMetrics.endingInflection === 'falling'
                      ? 'Downward Authority'
                      : signalMetrics.endingInflection === 'rising'
                      ? 'Rising Up-Talk'
                      : 'Neutral'}
                  </span>
                </div>
                <div className="flex items-baseline gap-1.5 pt-0.5">
                  <span className="font-display font-bold text-base text-voca-ink">
                    {signalMetrics.endingInflection === 'falling'
                      ? 'Confident Cadence'
                      : signalMetrics.endingInflection === 'rising'
                      ? 'Questioning Tone'
                      : 'Level Tone'}
                  </span>
                </div>
                <p className="text-[11px] text-voca-muted font-body leading-relaxed pt-1 border-t border-voca-border/50">
                  {signalMetrics.endingInflection === 'falling'
                    ? 'Dropping pitch at the end of key sentences projects conviction.'
                    : 'Avoid rising pitch at sentence ends (up-talk), which can sound hesitant.'}
                </p>
              </div>
            </div>
          </div>
        )}

        {/* ========================================================= */}
        {/* EXECUTIVE COMMUNICATION DIAGNOSTIC AGENT                  */}
        {/* ========================================================= */}
        {feedback && (
          <div className="rounded-3xl bg-voca-surface p-5 sm:p-6 border border-voca-border shadow-xs mb-5 space-y-4">
            {/* Header with Classification Badge */}
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-voca-surface-low">
              <div className="flex items-center gap-2">
                {feedback.primaryDiagnosticPillar === 'thought-organisation' ? (
                  <Brain className="w-5 h-5 text-indigo-500" />
                ) : feedback.primaryDiagnosticPillar === 'verbal-expression' ? (
                  <MessageSquareText className="w-5 h-5 text-voca-tangerine" />
                ) : (
                  <Activity className="w-5 h-5 text-emerald-500" />
                )}
                <span className="font-display font-bold text-xs uppercase tracking-wider text-voca-ink">
                  AI Diagnostic Assessment
                </span>
              </div>

              <span
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold font-display ${
                  feedback.primaryDiagnosticPillar === 'thought-organisation'
                    ? 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/40 dark:text-indigo-300'
                    : feedback.primaryDiagnosticPillar === 'verbal-expression'
                    ? 'bg-voca-tangerine-subtle text-voca-primary'
                    : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
                }`}
              >
                <span>
                  {feedback.primaryDiagnosticPillar === 'thought-organisation'
                    ? 'Pillar 1: Thought Organisation'
                    : feedback.primaryDiagnosticPillar === 'verbal-expression'
                    ? 'Pillar 2: Verbal Expression'
                    : 'Pillar 3: Vocal Delivery'}
                </span>
              </span>
            </div>

            {/* Diagnostic Diagnosis Callout */}
            <div className="p-4 rounded-2xl bg-voca-surface-low border border-voca-border/80 space-y-1.5">
              <div className="flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-voca-primary font-display">
                  Communication Diagnosis:
                </span>
              </div>
              <p className="font-display font-semibold text-sm sm:text-base text-voca-ink leading-relaxed">
                {feedback.diagnosticDiagnosis}
              </p>
            </div>

            {/* 3 Pillars Diagnostic Audit Breakdown */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              {/* Pillar 1: Thought Organisation */}
              <div className="p-3.5 rounded-2xl bg-voca-surface-low/60 border border-voca-border/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-voca-muted font-display">
                    1. Thought Structuring
                  </span>
                  <span className="text-xs font-bold font-display text-indigo-600 dark:text-indigo-400">
                    {feedback.thoughtOrganisation?.coherenceScore || 85}%
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-voca-ink block">
                    {feedback.thoughtOrganisation?.structureType || 'Point-Reason Flow'}
                  </span>
                  <p className="text-[11px] text-voca-muted font-body mt-1 leading-snug">
                    {feedback.thoughtOrganisation?.observation || 'Arranged thoughts into an understandable progression.'}
                  </p>
                </div>
              </div>

              {/* Pillar 2: Verbal Expression */}
              <div className="p-3.5 rounded-2xl bg-voca-surface-low/60 border border-voca-border/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-voca-muted font-display">
                    2. Verbal Expression
                  </span>
                  <span className="text-xs font-bold font-display text-voca-primary">
                    {feedback.verbalExpression?.concisenessRating || 'Direct'}
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-voca-ink block">
                    Vocabulary: {feedback.verbalExpression?.vocabularyPrecision || 'Conversational'}
                  </span>
                  {feedback.verbalExpression?.crutchMoments && feedback.verbalExpression.crutchMoments.length > 0 ? (
                    <div className="space-y-1.5 mt-2">
                      <span className="text-[10px] text-voca-muted font-semibold block">
                        Tap detected crutch to listen in audio:
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {feedback.verbalExpression.crutchMoments.map((moment, idx) => (
                          <button
                            key={idx}
                            type="button"
                            onClick={() => seekAndPlay(moment.timestampSeconds)}
                            className="inline-flex items-center gap-1.5 px-2 py-1 rounded-lg text-[10px] font-bold bg-amber-100 hover:bg-amber-200 dark:bg-amber-950/60 dark:hover:bg-amber-900/60 text-amber-900 dark:text-amber-200 border border-amber-300 dark:border-amber-800 transition-all active:scale-95 cursor-pointer shadow-2xs group"
                            title={`Jump to ${formatMinSec(moment.timestampSeconds)} in recording`}
                          >
                            <Play className="w-2.5 h-2.5 text-voca-primary fill-current transition-transform group-hover:scale-110" />
                            <span>"{moment.phrase}"</span>
                            <span className="text-[9px] font-mono opacity-75">
                              ({formatMinSec(moment.timestampSeconds)})
                            </span>
                          </button>
                        ))}
                      </div>
                    </div>
                  ) : feedback.verbalExpression?.crutchesIdentified && feedback.verbalExpression.crutchesIdentified.length > 0 ? (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {feedback.verbalExpression.crutchesIdentified.map((c, i) => (
                        <span
                          key={i}
                          className="px-2 py-0.5 rounded-md text-[10px] font-semibold bg-amber-100 dark:bg-amber-950/40 text-amber-800 dark:text-amber-200"
                        >
                          "{c}"
                        </span>
                      ))}
                    </div>
                  ) : (
                    <p className="text-[11px] text-voca-muted font-body mt-1 leading-snug">
                      Zero verbal crutches or filler phrases detected.
                    </p>
                  )}
                </div>
              </div>

              {/* Pillar 3: Vocal Delivery */}
              <div className="p-3.5 rounded-2xl bg-voca-surface-low/60 border border-voca-border/70 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-voca-muted font-display">
                    3. Vocal Delivery
                  </span>
                  <span className="text-xs font-bold font-display text-emerald-600 dark:text-emerald-400">
                    {signalMetrics?.vocalStabilityScore || 85}%
                  </span>
                </div>
                <div>
                  <span className="text-xs font-bold text-voca-ink block">
                    {signalMetrics?.estimatedWpm} WPM • {signalMetrics?.pitchDynamicRangeSemitones} st
                  </span>
                  <p className="text-[11px] text-voca-muted font-body mt-1 leading-snug">
                    {signalMetrics?.pitchDynamicRangeSemitones && signalMetrics.pitchDynamicRangeSemitones < 2.8
                      ? 'Monotone range. Expand pitch dynamics on key nouns.'
                      : 'Resonant inflection and grounded composure.'}
                  </p>
                </div>
              </div>
            </div>

            {/* Executive Before & After Phrasing Rewrite */}
            {feedback.coachingRewrite && (
              <div className="mt-3 p-4 rounded-2xl bg-gradient-to-br from-voca-surface via-voca-surface to-voca-tangerine-subtle/30 border border-voca-tangerine/30 space-y-3">
                <div className="flex items-center gap-1.5">
                  <Quote className="w-4 h-4 text-voca-tangerine" />
                  <span className="text-xs font-bold uppercase tracking-wider text-voca-primary font-display">
                    Executive Phrasing Rewrite (Before &amp; After)
                  </span>
                </div>

                <div className="space-y-2.5">
                  <div className="p-3 rounded-xl bg-voca-surface-low border border-voca-border text-xs">
                    <span className="text-[10px] uppercase font-bold text-voca-muted font-display block mb-0.5">
                      How You Phrased It (Verbatim):
                    </span>
                    <p className="font-body text-voca-muted italic">
                      {feedback.coachingRewrite.asSpoken}
                    </p>
                  </div>

                  <div className="p-3 rounded-xl bg-voca-tangerine-subtle/70 border border-voca-tangerine/40 text-xs">
                    <span className="text-[10px] uppercase font-bold text-voca-primary font-display block mb-0.5">
                      Elevated Executive Delivery:
                    </span>
                    <p className="font-display font-bold text-sm text-voca-ink leading-relaxed">
                      {feedback.coachingRewrite.elevatedVersion}
                    </p>
                  </div>

                  <p className="text-[11px] text-voca-muted font-body leading-relaxed pt-1">
                    <strong className="text-voca-ink font-semibold">Why this works:</strong> {feedback.coachingRewrite.reasoning}
                  </p>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* HYBRID AI COACHING ASSESSMENT                             */}
        {/* ========================================================= */}
        {feedback && (
          <div className="relative rounded-2xl bg-voca-surface p-5 sm:p-6 border border-voca-border shadow-xs mb-5">
            <div className="flex items-center justify-between pb-3 mb-2 border-b border-voca-surface-low">
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-voca-tangerine" />
                <span className="font-display font-bold text-xs uppercase tracking-wider text-voca-ink">
                  Coach Assessment
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsDiagnosticsOpen(true)}
                title="Tap to inspect hybrid AI routing telemetry"
                className="inline-flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold bg-voca-subtle hover:bg-voca-surface-high border border-voca-border text-voca-ink transition-colors cursor-pointer"
              >
                <Cpu className="w-3.5 h-3.5 text-voca-tangerine" />
                <span>
                  {feedback.inferenceMetadata.actualSource === 'ON_DEVICE' ? 'On-Device (Nano)' : 'Cloud Gemini'} •{' '}
                  {feedback.inferenceMetadata.latencyMs}ms
                </span>
              </button>
            </div>
            <p className="text-sm sm:text-base text-voca-ink leading-relaxed font-body mb-3">
              {feedback.overallSummary}
            </p>
            <p className="text-xs sm:text-sm text-voca-muted font-body italic bg-voca-surface-low p-3 rounded-xl border border-voca-border/50 leading-relaxed">
              {feedback.pacingReview}
            </p>
          </div>
        )}

        {/* Strengths & Priority Technique */}
        {feedback && (
          <div className="space-y-3 mb-5">
            {/* Strengths */}
            <div className="rounded-2xl bg-voca-surface p-5 border border-voca-border shadow-xs">
              <div className="flex items-center gap-2 text-voca-success mb-2">
                <CheckCircle2 className="w-4 h-4" />
                <span className="font-display font-bold text-xs uppercase tracking-wider">
                  What Resonated
                </span>
              </div>
              <div className="space-y-2">
                {feedback.strengths.slice(0, 2).map((s, i) => (
                  <div key={i} className="text-xs">
                    <p className="font-bold text-voca-ink font-display text-sm">{s.title}</p>
                    <p className="text-voca-muted font-body mt-0.5 leading-relaxed">{s.observation}</p>
                    <p className="text-voca-muted/80 font-body text-[11px] mt-1 italic">
                      Measured evidence: {s.evidence}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Core Improvement Focus */}
            <div className="rounded-2xl bg-voca-surface p-5 border border-voca-border shadow-xs">
              <span className="text-[10px] font-bold uppercase tracking-wider text-voca-muted font-display block mb-1">
                Priority Physical Focus
              </span>
              {feedback.improvements.slice(0, 1).map((imp, i) => (
                <div key={i} className="space-y-2">
                  <h3 className="font-display font-bold text-base text-voca-ink">{imp.area}</h3>
                  <p className="text-xs sm:text-sm text-voca-ink font-body leading-relaxed">
                    {imp.recommendation}
                  </p>
                  <p className="text-xs text-voca-muted font-body italic">
                    Why: {imp.observation}
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Targeted Next Practice Drill */}
        {feedback?.nextExercise && (
          <div className="rounded-2xl bg-voca-surface border border-voca-border p-5 shadow-xs mb-5">
            <span className="text-[10px] font-bold uppercase tracking-wider text-voca-muted font-display block mb-1">
              Next Recommended Drill
            </span>
            <h3 className="font-display font-bold text-base text-voca-ink">
              {feedback.nextExercise.title}
            </h3>
            <p className="text-xs sm:text-sm text-voca-muted font-body mt-1 leading-relaxed">
              {feedback.nextExercise.instruction}
            </p>
            <div className="mt-3 flex items-center justify-between">
              <span className="text-xs font-semibold text-voca-muted font-display">
                Duration: {feedback.nextExercise.targetDurationSeconds} seconds
              </span>
              <button
                onClick={() => navigate('/studio')}
                type="button"
                className="h-10 px-4 rounded-lg bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-xs flex items-center gap-1.5 shadow-xs cursor-pointer active:scale-95 transition-all"
              >
                <span>Try this drill now</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}

        {/* Navigation Action Buttons */}
        <div className="flex flex-col sm:flex-row gap-3 pt-2">
          <button
            onClick={() => navigate('/studio')}
            type="button"
            className="flex-1 h-13 px-6 rounded-xl bg-voca-tangerine hover:bg-voca-tangerine-hover text-voca-surface font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-sm cursor-pointer transition-all active:scale-[0.99]"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Practice Another Take</span>
          </button>

          <button
            onClick={() => navigate('/dashboard')}
            type="button"
            className="flex-1 h-13 px-6 rounded-xl bg-voca-surface hover:bg-voca-surface-high border border-voca-border text-voca-ink font-display font-bold text-sm sm:text-base flex items-center justify-center gap-2 shadow-xs cursor-pointer transition-all active:scale-[0.99]"
          >
            <span>Back to Dashboard</span>
            <ArrowRight className="w-4 h-4 text-voca-primary" />
          </button>
        </div>
      </div>

      {/* Hybrid Diagnostics Drawer */}
      <HybridDiagnosticsDrawer
        isOpen={isDiagnosticsOpen}
        onClose={() => setIsDiagnosticsOpen(false)}
      />
    </div>
  )
}
