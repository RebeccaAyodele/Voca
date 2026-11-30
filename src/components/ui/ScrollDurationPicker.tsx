import { useRef, useEffect, useState, useCallback } from 'react'

interface ScrollDurationPickerProps {
  value: number // in minutes: 1, 2, 3, 4, 5
  onChange: (val: number) => void
  min?: number // defaults to 1
  max?: number // defaults to 5
}

export default function ScrollDurationPicker({
  value,
  onChange,
  min = 1,
  max = 5
}: ScrollDurationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)
  const isDraggingRef = useRef(false)
  const [internalValue, setInternalValue] = useState(value)

  useEffect(() => {
    setInternalValue(value)
  }, [value])

  const clampMinutes = (v: number) => Math.max(min, Math.min(max, Math.round(v)))

  const updateFromPointer = (clientX: number) => {
    if (!containerRef.current) return
    const rect = containerRef.current.getBoundingClientRect()
    const padding = 28
    const usableWidth = rect.width - padding * 2
    const relativeX = Math.max(0, Math.min(usableWidth, clientX - rect.left - padding))
    const ratio = usableWidth > 0 ? relativeX / usableWidth : 0
    const rawVal = min + ratio * (max - min)
    const nextVal = clampMinutes(rawVal)
    if (nextVal !== internalValue) {
      setInternalValue(nextVal)
      onChange(nextVal)
    }
  }

  // Handle direct click or drag on the ruler
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = true
    e.currentTarget.setPointerCapture(e.pointerId)
    updateFromPointer(e.clientX)
  }

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (!isDraggingRef.current) return
    updateFromPointer(e.clientX)
  }

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    isDraggingRef.current = false
    try {
      e.currentTarget.releasePointerCapture(e.pointerId)
    } catch {
      // ignore
    }
  }

  // Handle wheel scrolling over the ruler
  const handleWheel = useCallback(
    (e: React.WheelEvent<HTMLDivElement>) => {
      e.preventDefault()
      const direction = e.deltaX !== 0 ? Math.sign(e.deltaX) : Math.sign(e.deltaY)
      const nextVal = clampMinutes(internalValue + direction)
      if (nextVal !== internalValue) {
        setInternalValue(nextVal)
        onChange(nextVal)
      }
    },
    [internalValue, onChange]
  )

  // Slider change helper
  const handleSliderChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const nextVal = parseInt(e.target.value, 10)
    setInternalValue(nextVal)
    onChange(nextVal)
  }

  return (
    <div className="flex flex-col gap-2.5 w-full select-none">
      {/* Header with Large Visual Indicator */}
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-voca-muted font-display">
          Speaking Duration
        </span>
        <div className="flex items-baseline gap-1">
          <span className="font-display font-black text-lg text-voca-primary tabular-nums">
            {internalValue}
          </span>
          <span className="text-xs font-bold text-voca-ink font-display">
            {internalValue === 1 ? 'minute' : 'minutes'}
          </span>
        </div>
      </div>

      {/* Tactile Horizontal Ruler & Scrubber */}
      <div
        ref={containerRef}
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onWheel={handleWheel}
        className="relative w-full h-16 rounded-xl bg-voca-surface-low border border-voca-border overflow-hidden cursor-ew-resize flex flex-col justify-end pb-2 px-6 shadow-inner touch-none"
        title="Drag or scroll horizontally to set speaking duration"
      >
        {/* Needle Indicator gliding to current value */}
        <div
          style={{ left: `calc(28px + (100% - 56px) * ${(internalValue - min) / (max - min)})` }}
          className="absolute top-0 -translate-x-1/2 z-20 flex flex-col items-center pointer-events-none transition-all duration-150 ease-out"
        >
          <div className="w-2.5 h-2 bg-voca-tangerine rounded-b-sm shadow-sm" />
          <div className="w-0.5 h-9 bg-voca-tangerine shadow-sm" />
        </div>

        {/* Dynamic Ruler Track */}
        <div className="relative w-full h-8 flex items-end justify-between z-10 px-1 pointer-events-none">
          {[1, 2, 3, 4, 5].map((m) => {
            const isSelected = m === internalValue
            return (
              <div
                key={m}
                onClick={(e) => {
                  e.stopPropagation()
                  setInternalValue(m)
                  onChange(m)
                }}
                className="flex flex-col items-center gap-1 cursor-pointer pointer-events-auto transition-transform active:scale-95"
              >
                <span
                  className={`text-[10px] font-display font-extrabold tabular-nums transition-colors ${
                    isSelected ? 'text-voca-primary scale-110 font-black' : 'text-voca-muted hover:text-voca-ink'
                  }`}
                >
                  {m}m
                </span>
                <div
                  className={`w-0.5 transition-all ${
                    isSelected
                      ? 'h-4 bg-voca-primary scale-x-125'
                      : m === 3
                      ? 'h-3.5 bg-voca-border'
                      : 'h-2.5 bg-voca-border/80'
                  }`}
                />
              </div>
            )
          })}
        </div>

        {/* Intermediate Tick Marks */}
        <div className="absolute bottom-2 left-6 right-6 flex justify-between pointer-events-none opacity-40">
          {Array.from({ length: 21 }).map((_, i) => (
            <div
              key={i}
              className={`w-px ${i % 5 === 0 ? 'h-3 bg-voca-border' : 'h-1.5 bg-voca-border/60'}`}
            />
          ))}
        </div>

        {/* Native Range Slider for Full Keyboard & Accessibility */}
        <input
          type="range"
          min={min}
          max={max}
          step={1}
          value={internalValue}
          onChange={handleSliderChange}
          aria-label="Target speaking duration in minutes"
          className="sr-only"
        />
      </div>

      {/* Guide text */}
      <div className="flex justify-between text-[10px] text-voca-muted font-body px-1">
        <span>1m (Quick take)</span>
        <span>3m (Balanced)</span>
        <span>5m (Deep exploration)</span>
      </div>
    </div>
  )
}
