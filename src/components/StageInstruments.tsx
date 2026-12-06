import { useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import { ArrowUpRight, BookOpen, Plus, X } from 'lucide-react'
import { annotationsInfo, type AnnotationId } from '../data/annotationsInfo'
import type { PhysicalSettings } from '../data/presets'
import { ScientificText } from './InstrumentControls'
import type { Anchor, LiveMetrics } from '../scene/BlackHoleEngine'

export function Orientation({ metrics, roll }: { metrics: LiveMetrics; roll: number }) {
  const theta = (metrics.azimuth * Math.PI) / 180,
    phi = (metrics.inclination * Math.PI) / 180,
    rho = (roll * Math.PI) / 180
  const front = [Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)]
  const up = [-Math.sin(rho), Math.cos(rho), 0]
  const right = [up[1] * front[2], -up[0] * front[2], up[0] * front[1] - up[1] * front[0]]
  const len = Math.max(0.0001, Math.hypot(...right))
  right.forEach((v, i) => (right[i] = v / len))
  const top = [
    front[1] * right[2] - front[2] * right[1],
    front[2] * right[0] - front[0] * right[2],
    front[0] * right[1] - front[1] * right[0],
  ]
  const axes = ['X', 'Y', 'Z']
    .map((label, i) => ({
      label,
      z: front[i],
      x: right[i] * 20,
      y: -top[i] * 20,
      tint: ['#cc9b69', '#83bfae', '#81a9c4'][i],
    }))
    .sort((a, b) => a.z - b.z)
  return (
    <svg
      className="orientation"
      viewBox="0 0 68 64"
      role="img"
      aria-label="Orientación de los ejes tridimensionales"
    >
      <circle
        cx="33"
        cy="31"
        r="17"
        fill="none"
        stroke="#8e99a8"
        strokeWidth=".6"
        strokeDasharray="1 4"
        opacity=".36"
      />
      {axes.map((a) => (
        <g key={a.label}>
          <path d={'M33 31l' + a.x + ' ' + a.y} fill="none" stroke={a.tint} strokeWidth="1.1" />
          <circle cx={33 + a.x} cy={31 + a.y} r="1.6" fill={a.tint} />
          <text
            x={33 + a.x * 1.36 + (Math.abs(a.x) < 3 ? 4 : 0)}
            y={34 + a.y * 1.36}
            textAnchor="middle"
            fill={a.tint}
          >
            {a.label}
          </text>
        </g>
      ))}
      <circle cx="33" cy="31" r="2" fill="#e1dbc9" />
    </svg>
  )
}

interface AnnotationProps {
  anchors: Anchor[]
  drawerOpen: boolean
  stage: RefObject<HTMLElement | null>
  selected: AnnotationId | null
  select: (id: AnnotationId) => void
}
interface PanelBounds {
  left: number
  right: number
  top: number
  bottom: number
}
export function AnnotationOverlay({ anchors, drawerOpen, stage, selected, select }: AnnotationProps) {
  const root = useRef<HTMLDivElement>(null)
  const [bounds, setBounds] = useState({ left: 0, right: 0, top: 0, bottom: 0 })
  const [panels, setPanels] = useState<PanelBounds[]>([])
  useLayoutEffect(() => {
    const node = root.current
    const field = stage.current
    if (!node || !field) return
    const drawer = drawerOpen ? field.querySelector('.drawer') : null
    const instruments = [...field.querySelectorAll('.science-card, .telemetry-card, .object-info')]
    const resize = () => {
      const view = node.getBoundingClientRect(),
        frame = field.getBoundingClientRect()
      let left = frame.left - view.left + 8,
        right = frame.right - view.left - 8
      let top = frame.top - view.top + 14
      const bottom = frame.bottom - view.top - 54
      if (drawer) {
        const panel = drawer.getBoundingClientRect()
        if (panel.width > frame.width * 0.75) top = Math.max(top, panel.bottom - view.top + 18)
        else if (drawer.classList.contains('physical-drawer')) left = panel.right - view.left + 12
        else right = panel.left - view.left - 12
      }
      const panels = instruments.map((element) => {
        const r = element.getBoundingClientRect()
        if (element.classList.contains('science-card') && r.width > frame.width * 0.7)
          top = Math.max(top, r.bottom - view.top + 5)
        return {
          left: r.left - view.left,
          right: r.right - view.left,
          top: r.top - view.top,
          bottom: r.bottom - view.top,
        }
      })
      setPanels(panels.filter((p) => p.right > p.left))
      setBounds({ left, right, top, bottom })
    }
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    observer.observe(field)
    if (drawer) observer.observe(drawer)
    instruments.forEach((element) => observer.observe(element))
    resize()
    return () => observer.disconnect()
  }, [drawerOpen, stage, anchors.length, selected])
  const { left, right, top, bottom } = bounds
  const available = right - left
  const compact = available < 650
  const width = Math.min(compact ? 144 : 192, available * 0.39)
  const layouts = ([-1, 1] as const).flatMap((side) => {
    const group = anchors.filter((a) => a.visible && a.side === side).sort((a, b) => a.y - b.y)
    const gap = Math.min(compact ? 43 : 38, Math.max(30, (bottom - top) / Math.max(group.length, 1)))
    if (available < 100 || bottom - top < group.length * gap) return []
    let last = top
    return group.map((a, i) => {
      const y = Math.min(
        bottom - 18 - (group.length - 1 - i) * gap,
        Math.max(last + gap, a.y + (i - (group.length - 1) / 2) * gap * 1.4),
      )
      last = y
      let start = left,
        end = right
      for (const panel of panels) {
        if (y + 18 < panel.top || y - 18 > panel.bottom) continue
        if (panel.right < left + available * 0.55) start = Math.max(start, panel.right + 9)
        if (panel.left > left + available * 0.45) end = Math.min(end, panel.left - 9)
      }
      const desired =
        side === -1
          ? Math.min(a.x - width - 30, left + available * 0.3 - width / 2)
          : Math.max(a.x + 30, left + available * 0.7 - width / 2)
      const x = Math.min(right - width, Math.max(start, Math.min(end - width, desired)))
      return { a, x, y, edge: side === -1 ? x + width : x }
    })
  })
  return (
    <div ref={root} className="annotation-overlay" aria-label="Anotaciones científicas">
      <svg width="100%" height="100%" aria-hidden="true">
        {layouts.map(({ a, edge, y }) => (
          <g key={a.id}>
            <path
              d={'M' + a.x + ' ' + a.y + ' L' + (edge - a.side * 14) + ' ' + y + ' H' + edge}
              fill="none"
              stroke={annotationsInfo[a.id].color}
              strokeOpacity=".65"
              strokeWidth=".85"
            />
            <circle cx={a.x} cy={a.y} r="2.3" fill={annotationsInfo[a.id].color} />
          </g>
        ))}
      </svg>
      {layouts.map(({ a, x, y }) => (
        <button
          type="button"
          className="annotation-pin"
          key={a.id}
          id={'annotation-' + a.id}
          aria-expanded={selected === a.id}
          aria-controls={selected === a.id ? 'science-card' : undefined}
          style={{ left: x, top: y, width, color: annotationsInfo[a.id].color }}
          onClick={() => select(a.id)}
        >
          {annotationsInfo[a.id].label}
          <Plus size={12} />
        </button>
      ))}
    </div>
  )
}

export function ScienceCard({
  id,
  settings,
  inclination,
  close,
}: {
  id: AnnotationId
  settings: PhysicalSettings
  inclination: number
  close: () => void
}) {
  const info = annotationsInfo[id]
  const heading = useRef<HTMLHeadingElement>(null)
  useEffect(() => {
    heading.current?.focus({ preventScroll: true })
  }, [id])
  return (
    <aside className="science-card glass" id="science-card" aria-labelledby="science-title">
      <div className="science-header">
        <span>
          <BookOpen size={14} /> Ficha científica
        </span>
        <button className="icon-button" aria-label="Cerrar ficha científica" onClick={close}>
          <X size={15} />
        </button>
      </div>
      <h2 id="science-title" ref={heading} tabIndex={-1} style={{ color: info.color }}>
        {info.label}
      </h2>
      <dl>
        <dt>Qué es</dt>
        <dd>{info.intuition}</dd>
        <dt>Por qué ocurre</dt>
        <dd>{info.mechanism}</dd>
        <dt>Con los parámetros actuales</dt>
        <dd className="science-reading">
          <ScientificText text={info.current(settings, inclination)} />
        </dd>
        <dt>Dato real</dt>
        <dd>
          {info.fact}{' '}
          <a href={info.source} target="_blank" rel="noreferrer">
            {info.institution}
            <ArrowUpRight size={11} />
          </a>
        </dd>
      </dl>
    </aside>
  )
}
