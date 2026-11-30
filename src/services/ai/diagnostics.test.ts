import { describe, it, expect } from 'vitest'
import { checkHybridCapabilities, runDiagnosticsInference } from './diagnostics'

describe('Hybrid AI Diagnostics & Telemetry Service', () => {
  it('detects hybrid environment capabilities safely', async () => {
    const caps = await checkHybridCapabilities()
    expect(caps).toBeDefined()
    expect(typeof caps.hasWindowAi).toBe('boolean')
    expect(typeof caps.hasChromePromptApi).toBe('boolean')
    expect(['available', 'downloadable', 'downloading', 'unavailable', 'unknown']).toContain(caps.nanoAvailability)
    expect(caps.isFirebaseAiConnected).toBe(true)
  })

  it('runs diagnostic inference for PREFER_ON_DEVICE and reports routing telemetry', async () => {
    const result = await runDiagnosticsInference(
      'Evaluate pacing of 140 WPM with steady breath intervals.',
      'PREFER_ON_DEVICE'
    )
    expect(result).toBeDefined()
    expect(result.requestedMode).toBe('PREFER_ON_DEVICE')
    expect(['ON_DEVICE', 'IN_CLOUD']).toContain(result.actualSource)
    expect(result.response.length).toBeGreaterThan(0)
    expect(typeof result.latencyMs).toBe('number')
    expect(result.model.length).toBeGreaterThan(0)
  })

  it('runs diagnostic inference for ONLY_IN_CLOUD and reports routing telemetry', async () => {
    const result = await runDiagnosticsInference(
      'Evaluate pacing of 165 WPM with 3 filler words.',
      'ONLY_IN_CLOUD'
    )
    expect(result).toBeDefined()
    expect(result.requestedMode).toBe('ONLY_IN_CLOUD')
    expect(result.actualSource).toBe('IN_CLOUD')
    expect(result.response.length).toBeGreaterThan(0)
    expect(typeof result.latencyMs).toBe('number')
    expect(result.model.length).toBeGreaterThan(0)
  })
})
