import { useRef, useEffect } from 'react'

interface ScrollDurationPickerProps {
  value: number // in minutes: 1, 2, 3, 4, 5
  onChange: (val: number) => void
  options?: number[] // defaults to [1, 2, 3, 4, 5]
}

export default function ScrollDurationPicker({
  value,
  onChange,
  options = [1, 2, 3, 4, 5]
}: ScrollDurationPickerProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  // Auto-scroll the selected option into center on mount or value change
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const activeEl = container.querySelector(`[data-duration="${value}"]`) as HTMLElement | null
    if (activeEl) {
      activeEl.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' })
    }
  }, [value])

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-voca-muted font-display">
          Target Duration
        </span>
        <span className="text-xs font-bold text-voca-primary font-display tabular-nums">
          {value} {value === 1 ? 'minute' : 'minutes'}
        </span>
      </div>

      {/* Horizontal Scroll Wheel */}
      <div
        ref={containerRef}
        role="radiogroup"
        aria-label="Select practice duration"
        className="flex items-center gap-2 overflow-x-auto py-1 px-1 no-scrollbar scroll-smooth snap-x snap-mandatory select-none"
      >
        {options.map((mins) => {
          const isSelected = value === mins
          return (
            <button
              key={mins}
              type="button"
              data-duration={mins}
              role="radio"
              aria-checked={isSelected}
              onClick={() => onChange(mins)}
              className={`snap-center shrink-0 h-10 px-4 rounded-xl font-display font-bold text-xs sm:text-sm transition-all cursor-pointer flex items-center justify-center gap-1.5 border ${
                isSelected
                  ? 'bg-voca-tangerine text-voca-surface border-voca-tangerine shadow-sm scale-105'
                  : 'bg-voca-surface-low text-voca-muted border-voca-border hover:bg-voca-surface hover:text-voca-ink'
              }`}
            >
              <span>{mins}</span>
              <span className="text-[10px] font-normal uppercase opacity-80">{mins === 1 ? 'min' : 'mins'}</span>
            </button>
          )
        })}
      </div>
    </div>
  )
}
