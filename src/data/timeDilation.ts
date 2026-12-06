import { timeDilationFactor } from '../physics/relativity'
import { numberEs } from './numbers'

export const PROBE_MIN = 1.03
export const PROBE_MAX = 30

export function dilationMultiplier(radius: number) {
  return radius === Infinity ? 1 : 1 / timeDilationFactor(radius)
}

export function formatDilationMultiplier(radius: number) {
  const hours = dilationMultiplier(radius)
  if (!Number.isFinite(hours)) return 'En el límite del horizonte, el factor tiende a infinito.'
  const [unit, value] =
    hours >= 24 * 365.25
      ? (['año', hours / (24 * 365.25)] as const)
      : hours >= 48
        ? (['día', hours / 24] as const)
        : (['hora', hours] as const)
  const rounded = Number(value.toFixed(2))
  const amount = rounded === 1 ? '1 ' + unit : numberEs(rounded) + ' ' + unit + 's'
  return '1 hora aquí = ' + amount + ' en la Tierra'
}

export interface ProbeReading {
  radius: number
  since: number
  ship: number
  earth: number
}

// El tiempo real del navegador marca los segundos propios de la nave.
export function readClocks(probe: ProbeReading, now: number) {
  const seconds = Math.max(0, now - probe.since) / 1000
  return { ship: probe.ship + seconds, earth: probe.earth + seconds * dilationMultiplier(probe.radius) }
}
