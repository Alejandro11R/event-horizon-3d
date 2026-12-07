import { useRef, type PointerEvent } from 'react'
import { ChevronLeft, ChevronRight } from 'lucide-react'

export function CompareOverlay({ split, change }: { split: number; change: (split: number) => void }) {
  const area = useRef<HTMLDivElement>(null)
  const drag = useRef<{ id: number; x: number; split: number; width: number; moved: boolean } | null>(null)
  const place = (value: number) => change(Math.max(0.05, Math.min(0.95, value)))
  function move(event: PointerEvent<HTMLButtonElement>) {
    const start = drag.current
    if (!start || event.pointerId !== start.id) return
    const dx = event.clientX - start.x
    if (Math.abs(dx) > 3) start.moved = true
    if (start.moved) place(start.split + dx / start.width)
  }
  return (
    <div className="compare-overlay" ref={area}>
      <div className="compare-badges">
        <div className="compare-badge schwarzschild">
          <strong>Schwarzschild</strong>
          <span> · a* = 0,00</span>
          <span> · r₊ = 1,00 rₛ</span>
          <span> · ISCO = 3,00 rₛ</span>
        </div>
        <div className="compare-badge kerr">
          <strong>Kerr Extremo</strong>
          <span> · a* = 0,99</span>
          <span> · r₊ = 0,57 rₛ</span>
          <span> · ISCO = 0,73 rₛ</span>
        </div>
      </div>
      <div className="compare-divider" style={{ left: split * 100 + '%' }}>
        <button
          type="button"
          role="slider"
          className="compare-handle"
          aria-label="Divisor de comparación"
          aria-orientation="horizontal"
          aria-valuemin={5}
          aria-valuemax={95}
          aria-valuenow={Math.round(split * 100)}
          aria-valuetext={Math.round(split * 100) + ' % Schwarzschild'}
          title="Arrastra el divisor, toca sus flechas o usa las teclas izquierda y derecha"
          onPointerDown={(e) => {
            if (!e.isPrimary || e.button !== 0 || !area.current) return
            drag.current = {
              id: e.pointerId,
              x: e.clientX,
              split,
              width: area.current.getBoundingClientRect().width,
              moved: false,
            }
            e.currentTarget.setPointerCapture(e.pointerId)
          }}
          onPointerMove={move}
          onPointerUp={(e) => {
            const start = drag.current
            if (!start || start.id !== e.pointerId) return
            move(e)
            if (!start.moved) {
              const handle = e.currentTarget.getBoundingClientRect()
              const step = e.clientX < handle.left + handle.width / 2 ? -0.05 : 0.05
              place(split + step)
            }
            drag.current = null
            e.currentTarget.releasePointerCapture(e.pointerId)
          }}
          onLostPointerCapture={() => {
            drag.current = null
          }}
          onKeyDown={(e) => {
            const step = e.shiftKey ? 0.1 : 0.01
            const positions: Record<string, number> = {
              ArrowLeft: split - step,
              ArrowRight: split + step,
              Home: 0.05,
              End: 0.95,
            }
            if (!(e.key in positions)) return
            e.preventDefault()
            place(positions[e.key])
          }}
        >
          <ChevronLeft size={15} aria-hidden="true" />
          <ChevronRight size={15} aria-hidden="true" />
        </button>
      </div>
    </div>
  )
}
