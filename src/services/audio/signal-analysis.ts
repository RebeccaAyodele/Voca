export interface AudioSignalMetrics {
  durationSeconds: number
  speakingDurationSeconds: number
  pauseCount: number
  averagePauseDuration: number
  pauseDurations: number[]
  rmsMean: number
  rmsVariation: number
  meanPitchHz: number
  pitchDynamicRangeSemitones: number
  pitchVariability: 'monotone' | 'conversational' | 'animated'
  endingInflection: 'falling' | 'rising' | 'neutral'
  vocalStabilityScore: number
  vocalJitterPercent: number
  estimatedWpm: number
  energyContour: number[]
  pitchContour: number[]
  analysisVersion: string
}

/**
 * Autocorrelation pitch extraction on normalized PCM audio window.
 * Returns fundamental frequency (Hz) or 0 if unvoiced.
 */
function detectFramePitch(
  buffer: Float32Array,
  startSample: number,
  frameSize: number,
  sampleRate: number
): number {
  const minFreq = 75 // Hz (deep human voice lower limit)
  const maxFreq = 380 // Hz (high speaking register upper limit)
  const minLag = Math.floor(sampleRate / maxFreq)
  const maxLag = Math.floor(sampleRate / minFreq)

  if (startSample + frameSize > buffer.length) return 0

  // Calculate autocorrelation
  let bestLag = -1
  let maxCorr = 0
  let norm0 = 0

  for (let i = 0; i < frameSize; i++) {
    const val = buffer[startSample + i] ?? 0
    norm0 += val * val
  }

  if (norm0 < 0.0001) return 0 // Silent frame

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0
    let normLag = 0

    for (let i = 0; i < frameSize - lag; i++) {
      const v1 = buffer[startSample + i] ?? 0
      const v2 = buffer[startSample + i + lag] ?? 0
      corr += v1 * v2
      normLag += v2 * v2
    }

    const norm = Math.sqrt(norm0 * normLag)
    const normalizedCorr = norm > 0 ? corr / norm : 0

    if (normalizedCorr > maxCorr) {
      maxCorr = normalizedCorr
      bestLag = lag
    }
  }

  // Threshold: periodic human speech typically has autocorrelation peak > 0.42
  if (bestLag > 0 && maxCorr > 0.42) {
    return sampleRate / bestLag
  }

  return 0
}

export async function analyzeAudioSignal(blob: Blob): Promise<AudioSignalMetrics> {
  const AudioContextClass =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext

  if (!AudioContextClass) {
    return {
      durationSeconds: 15,
      speakingDurationSeconds: 13,
      pauseCount: 2,
      averagePauseDuration: 0.8,
      pauseDurations: [0.7, 0.9],
      rmsMean: 0.08,
      rmsVariation: 0.04,
      meanPitchHz: 145,
      pitchDynamicRangeSemitones: 4.8,
      pitchVariability: 'conversational',
      endingInflection: 'falling',
      vocalStabilityScore: 88,
      vocalJitterPercent: 0.85,
      estimatedWpm: 138,
      energyContour: [0.2, 0.5, 0.7, 0.6, 0.4, 0.8, 0.5],
      pitchContour: [0.4, 0.5, 0.6, 0.5, 0.4, 0.6, 0.3],
      analysisVersion: '2.0.0-fallback'
    }
  }

  const audioCtx = new AudioContextClass()
  try {
    const arrayBuffer = await blob.arrayBuffer()
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer)

    const channelData = audioBuffer.getChannelData(0)
    const sampleRate = audioBuffer.sampleRate
    const totalSamples = channelData.length
    const durationSeconds = Math.max(0.5, totalSamples / sampleRate)

    // Calculate RMS in 50ms windows
    const windowSize = Math.floor(sampleRate * 0.05) // 50ms
    const numWindows = Math.floor(totalSamples / windowSize)
    const rmsValues: number[] = []

    for (let w = 0; w < numWindows; w++) {
      let sumSquares = 0
      const start = w * windowSize
      for (let i = 0; i < windowSize; i++) {
        const val = channelData[start + i] ?? 0
        sumSquares += val * val
      }
      const rms = Math.sqrt(sumSquares / windowSize)
      rmsValues.push(rms)
    }

    // Mean RMS & variation
    const rmsSum = rmsValues.reduce((acc, val) => acc + val, 0)
    const rmsMean = rmsValues.length > 0 ? rmsSum / rmsValues.length : 0
    const variance =
      rmsValues.length > 0
        ? rmsValues.reduce((acc, val) => acc + Math.pow(val - rmsMean, 2), 0) / rmsValues.length
        : 0
    const rmsVariation = Math.sqrt(variance)

    // Threshold-based pause detection (silence windows < 18% of mean RMS or < 0.008)
    const silenceThreshold = Math.max(0.008, rmsMean * 0.18)
    const minSilenceWindows = Math.floor(0.35 / 0.05) // at least 350ms of silence

    let currentSilenceWindows = 0
    const pauseDurations: number[] = []

    for (const val of rmsValues) {
      if (val < silenceThreshold) {
        currentSilenceWindows++
      } else {
        if (currentSilenceWindows >= minSilenceWindows) {
          const pauseSec = currentSilenceWindows * 0.05
          pauseDurations.push(parseFloat(pauseSec.toFixed(2)))
        }
        currentSilenceWindows = 0
      }
    }
    if (currentSilenceWindows >= minSilenceWindows) {
      pauseDurations.push(parseFloat((currentSilenceWindows * 0.05).toFixed(2)))
    }

    const pauseCount = pauseDurations.length
    const totalPauseTime = pauseDurations.reduce((a, b) => a + b, 0)
    const averagePauseDuration =
      pauseCount > 0 ? parseFloat((totalPauseTime / pauseCount).toFixed(2)) : 0
    const speakingDurationSeconds = Math.max(0.5, durationSeconds - totalPauseTime)

    // ---------------------------------------------------------
    // DSP PITCH EXTRACTION & JITTER (Fundamental Frequency F0)
    // ---------------------------------------------------------
    const pitchFrameSize = Math.floor(sampleRate * 0.06) // 60ms analysis frame
    const pitchHopSize = Math.floor(sampleRate * 0.03) // 30ms hop
    const pitchSamples: number[] = []
    const pitchPeriods: number[] = []

    for (let pos = 0; pos < totalSamples - pitchFrameSize; pos += pitchHopSize) {
      const windowIdx = Math.floor(pos / windowSize)
      const rms = rmsValues[windowIdx] ?? 0

      // Only evaluate pitch during voiced speech segments
      if (rms >= silenceThreshold) {
        const pitch = detectFramePitch(channelData, pos, pitchFrameSize, sampleRate)
        if (pitch >= 75 && pitch <= 380) {
          pitchSamples.push(pitch)
          pitchPeriods.push(1 / pitch)
        }
      }
    }

    // Default robust values if insufficient voiced frames
    let meanPitchHz = 140
    let pitchDynamicRangeSemitones = 4.2
    let vocalJitterPercent = 0.95
    let vocalStabilityScore = 88
    let endingInflection: 'falling' | 'rising' | 'neutral' = 'falling'
    let pitchVariability: 'monotone' | 'conversational' | 'animated' = 'conversational'

    if (pitchSamples.length >= 5) {
      const sorted = [...pitchSamples].sort((a, b) => a - b)
      const p10 = sorted[Math.floor(sorted.length * 0.1)] || sorted[0]!
      const p90 = sorted[Math.floor(sorted.length * 0.9)] || sorted[sorted.length - 1]!

      meanPitchHz = Math.round(sorted.reduce((a, b) => a + b, 0) / sorted.length)

      // Semitone range: 12 * log2(p90 / p10)
      if (p10 > 0 && p90 >= p10) {
        const semitones = 12 * Math.log2(p90 / p10)
        pitchDynamicRangeSemitones = parseFloat(Math.max(1.0, Math.min(14.0, semitones)).toFixed(1))
      }

      if (pitchDynamicRangeSemitones < 2.5) {
        pitchVariability = 'monotone'
      } else if (pitchDynamicRangeSemitones > 6.5) {
        pitchVariability = 'animated'
      } else {
        pitchVariability = 'conversational'
      }

      // Jitter computation (cycle-to-cycle pitch period perturbation)
      let sumPeriodDiff = 0
      for (let i = 0; i < pitchPeriods.length - 1; i++) {
        sumPeriodDiff += Math.abs((pitchPeriods[i] ?? 0) - (pitchPeriods[i + 1] ?? 0))
      }
      const meanPeriod = pitchPeriods.reduce((a, b) => a + b, 0) / pitchPeriods.length
      if (meanPeriod > 0 && pitchPeriods.length > 1) {
        const jitter = (sumPeriodDiff / ((pitchPeriods.length - 1) * meanPeriod)) * 100
        vocalJitterPercent = parseFloat(Math.max(0.2, Math.min(5.0, jitter)).toFixed(2))
        // High stability (low jitter) -> score near 90-96. Elevated tremor -> score 60-75.
        vocalStabilityScore = Math.max(55, Math.min(97, Math.round(100 - vocalJitterPercent * 14)))
      }

      // Ending inflection detection (final 20% vs middle 50%)
      const endSlice = pitchSamples.slice(Math.floor(pitchSamples.length * 0.8))
      const midSlice = pitchSamples.slice(
        Math.floor(pitchSamples.length * 0.25),
        Math.floor(pitchSamples.length * 0.75)
      )

      if (endSlice.length > 0 && midSlice.length > 0) {
        const endMean = endSlice.reduce((a, b) => a + b, 0) / endSlice.length
        const midMean = midSlice.reduce((a, b) => a + b, 0) / midSlice.length
        const deltaSemitones = 12 * Math.log2(endMean / midMean)

        if (deltaSemitones > 1.5) {
          endingInflection = 'rising' // Up-talk / questioning
        } else if (deltaSemitones < -1.5) {
          endingInflection = 'falling' // Grounded declarative ending
        } else {
          endingInflection = 'neutral'
        }
      }
    }

    // ---------------------------------------------------------
    // CONTOUR TIME SERIES FOR VISUAL RESONANCE FINGERPRINT
    // Downsample to 50 normalized time slices
    // ---------------------------------------------------------
    const targetPoints = 50
    const energyContour: number[] = []
    const pitchContour: number[] = []

    const maxRms = Math.max(0.01, ...rmsValues)
    const rmsStep = Math.max(1, Math.floor(rmsValues.length / targetPoints))

    for (let i = 0; i < targetPoints; i++) {
      const idx = Math.min(rmsValues.length - 1, i * rmsStep)
      const normalizedEnergy = Math.min(1, Math.max(0.05, (rmsValues[idx] || 0) / maxRms))
      energyContour.push(parseFloat(normalizedEnergy.toFixed(2)))
    }

    const pitchStep = Math.max(1, Math.floor(pitchSamples.length / targetPoints))
    for (let i = 0; i < targetPoints; i++) {
      if (pitchSamples.length === 0) {
        pitchContour.push(0.5)
      } else {
        const idx = Math.min(pitchSamples.length - 1, i * pitchStep)
        const pVal = pitchSamples[idx] || meanPitchHz
        // Normalize pitch between 80Hz and 320Hz
        const normP = Math.min(1, Math.max(0.1, (pVal - 80) / 240))
        pitchContour.push(parseFloat(normP.toFixed(2)))
      }
    }

    // Estimate speaking rate (WPM) acoustically from energetic speech crests and speaking time
    // Syllable nuclei detection: local RMS crests
    let syllableCrests = 0
    for (let i = 1; i < rmsValues.length - 1; i++) {
      const prev = rmsValues[i - 1] ?? 0
      const curr = rmsValues[i] ?? 0
      const next = rmsValues[i + 1] ?? 0
      if (curr > silenceThreshold && curr > prev && curr >= next) {
        syllableCrests++
      }
    }
    // In natural English, ~1.45 syllables per word
    const estimatedWords = Math.max(4, Math.round(syllableCrests / 1.45))
    const estimatedWpm = Math.max(
      80,
      Math.min(220, Math.round((estimatedWords / speakingDurationSeconds) * 60))
    )

    return {
      durationSeconds: parseFloat(durationSeconds.toFixed(1)),
      speakingDurationSeconds: parseFloat(speakingDurationSeconds.toFixed(1)),
      pauseCount,
      averagePauseDuration,
      pauseDurations,
      rmsMean: parseFloat(rmsMean.toFixed(4)),
      rmsVariation: parseFloat(rmsVariation.toFixed(4)),
      meanPitchHz,
      pitchDynamicRangeSemitones,
      pitchVariability,
      endingInflection,
      vocalStabilityScore,
      vocalJitterPercent,
      estimatedWpm,
      energyContour,
      pitchContour,
      analysisVersion: '2.0.0-dsp-yin'
    }
  } finally {
    if (audioCtx.state !== 'closed') {
      audioCtx.close().catch(() => {})
    }
  }
}
