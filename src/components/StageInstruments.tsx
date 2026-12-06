import { useLayoutEffect, useRef, useState } from 'react'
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

export function AnnotationOverlay({ anchors }: { anchors: Anchor[] }) {
  const root = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useLayoutEffect(() => {
    if (!root.current) return
    const node = root.current
    const resize = () => setSize({ w: node.clientWidth, h: node.clientHeight })
    const observer = new ResizeObserver(resize)
    observer.observe(node)
    resize()
    return () => observer.disconnect()
  }, [])
  const { w, h } = size,
    mobile = w < 680
  const width = mobile ? Math.min(158, w * 0.41) : 210,
    gap = mobile ? 49 : 34
  const layouts = ([-1, 1] as const).flatMap((side) => {
    const group = anchors.filter((a) => a.visible && a.side === side).sort((a, b) => a.y - b.y)
    const bottom = h * (mobile ? 0.68 : 0.72)
    let last = h * (mobile ? 0.32 : 0.34) - gap
    return group.map((a, i) => {
      const y = Math.min(
        bottom - (group.length - 1 - i) * gap,
        Math.max(last + gap, a.y + (i - (group.length - 1) / 2) * gap * 1.25),
      )
      last = y
      const x =
        side === -1
          ? Math.max(12, Math.min(a.x - width - 36, w * 0.29 - width / 2))
          : Math.min(w - width - 12, Math.max(a.x + 36, w * 0.71 - width / 2))
      return { a, x, y, edge: side === -1 ? x + width : x }
    })
  })
  return (
    <div ref={root} className="annotation-overlay" aria-label="Anotaciones científicas">
      <svg width="100%" height="100%" aria-hidden="true">
        {layouts.map(({ a, edge, y }) => (
          <g key={a.label}>
            <path
              d={'M' + a.x + ' ' + a.y + ' L' + (edge - a.side * 14) + ' ' + y + ' H' + edge}
              fill="none"
              stroke={a.color}
              strokeOpacity=".65"
              strokeWidth=".85"
            />
            <circle cx={a.x} cy={a.y} r="2.3" fill={a.color} />
          </g>
        ))}
      </svg>
      {layouts.map(({ a, x, y }) => (
        <span
          key={a.label}
          style={{ left: x, top: y, width, color: a.color, textAlign: a.side === -1 ? 'right' : 'left' }}
        >
          {a.label}
        </span>
      ))}
    </div>
  )
}
