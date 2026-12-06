import { schwarzschildRadiusKm } from '../physics/relativity'
import { numberEs } from './numbers'

export const benchmarks = [
  { label: 'Ciudad', reference: 'la extensión de una ciudad de 30 km', km: 30 },
  { label: 'Sol', reference: 'el diámetro del Sol', km: 1_390_000 },
  { label: 'Órbita de Mercurio', reference: 'el diámetro de la órbita de Mercurio', km: 116_000_000 },
  { label: 'Órbita de la Tierra', reference: 'el diámetro de la órbita terrestre', km: 299_200_000 },
  { label: 'Órbita de Neptuno', reference: 'el diámetro de la órbita de Neptuno', km: 9_000_000_000 },
] as const

// Regla fija de 1 a 10¹¹ km. Cada década ocupa la misma anchura para todas las masas del simulador.
export const logPosition = (km: number) => Math.max(0, Math.min(1, Math.log10(km) / 11))

export function scaleComparison(mass: number) {
  const diameter = 2 * schwarzschildRadiusKm(mass)
  const nearest = benchmarks.reduce((best, next) =>
    Math.abs(Math.log(diameter / next.km)) < Math.abs(Math.log(diameter / best.km)) ? next : best,
  )
  const ratio = diameter / nearest.km
  const comparison =
    ratio < 1
      ? 'Su diámetro alcanza el ' +
        numberEs(ratio * 100, 1) +
        ' % ' +
        ('de ' + nearest.reference).replace(/^de el /, 'del ') +
        '.'
      : 'Su diámetro equivale a ' + numberEs(ratio, ratio < 10 ? 2 : 1) + ' veces ' + nearest.reference + '.'
  return { diameter, nearest, ratio, comparison }
}

export function formatKm(km: number) {
  if (km >= 1e6)
    return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 2 }).format(km / 1e6) + ' mill. km'
  return new Intl.NumberFormat('es-ES', { maximumFractionDigits: 0 }).format(km) + ' km'
}
