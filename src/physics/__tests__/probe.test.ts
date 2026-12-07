import { describe, expect, it } from 'vitest'
import { integrateMassiveProbe, probeFrameAt, tidalRegime, type ProbePreset } from '../probe'

const circular = integrateMassiveProbe({ preset: 'circular' })
const rosette = integrateMassiveProbe({ preset: 'rosette' })
const plunge = integrateMassiveProbe({ preset: 'plunge' })

describe('geodésicas temporales de Schwarzschild', () => {
  it('mantiene acotada la órbita circular por encima de la ISCO durante una vuelta', () => {
    expect(circular.outcome).toBe('stable-orbit')
    expect(circular.minRadius).toBeGreaterThan(3)
    expect(circular.maxRadius - circular.minRadius).toBeLessThan(1e-9)
    const first = circular.samples[0],
      last = circular.samples.at(-1)!
    expect(last.phi - first.phi).toBeCloseTo(2 * Math.PI, 9)
    expect(last.t / last.tau).toBeCloseTo(1 / Math.sqrt(1 - 1.5 / first.radius), 9)
    expect(first.speedC).toBeCloseTo(1 / Math.sqrt(2 * (first.radius - 1)), 10)
  })

  it('resuelve cinco periastros que avanzan en ángulo en una roseta de ocho vueltas', () => {
    const { samples } = rosette
    expect(rosette.outcome).toBe('precession')
    expect(rosette.minRadius).toBeGreaterThan(1)
    expect(rosette.maxRadius / rosette.minRadius).toBeGreaterThan(2)
    const pericentres = samples.filter(
      (s, i) => i > 0 && samples[i - 1].radialVelocity < 0 && s.radialVelocity >= 0,
    )
    expect(pericentres).toHaveLength(5)
    for (let i = 1; i < pericentres.length; i++) {
      expect((pericentres[i].phi - pericentres[i - 1].phi) / (2 * Math.PI)).toBeCloseTo(1.6, 2)
    }
    expect(samples.at(-1)!.phi - samples[0].phi).toBeCloseTo(16 * Math.PI, 8)
    expect(samples.at(-1)!.radius).toBeCloseTo(samples[0].radius, 6)
  })

  it('localiza la última señal de la caída y resuelve su corrimiento y la ralentización óptica', () => {
    const first = plunge.samples[0],
      last = plunge.samples.at(-1)!
    expect(plunge.outcome).toBe('captured')
    expect(last.radius).toBeCloseTo(1.02, 10)
    expect(last.radius).toBeGreaterThan(1)
    expect(last.redshift).toBeCloseTo(Math.sqrt(51) - 1, 8)
    expect(last.speedC).toBeGreaterThan(0.98)
    expect(last.clockRate).toBeLessThan(0.03 * first.clockRate)
    expect(tidalRegime(first.tidalG)).toBe('Zona segura')
    expect(tidalRegime(last.tidalG)).toBe('Espaguetificación')
    expect(probeFrameAt(plunge, last.t - 0.01).frozen).toBe(false)
    expect(probeFrameAt(plunge, last.t + 10)).toEqual({ ...last, frozen: true })
  })

  it('calcula la aceleración diferencial en 1,8 m en g, con escalas r⁻³ y M⁻²', () => {
    const first = plunge.samples[0],
      last = plunge.samples.at(-1)!
    const rsMetres = (2 * 6.6743e-11 * 1.98847e30 * plunge.massSolar) / 299792458 ** 2
    const expectedG =
      (2 * 6.6743e-11 * 1.98847e30 * plunge.massSolar * 1.8) / (first.radius * rsMetres) ** 3 / 9.80665
    expect(first.tidalG).toBeCloseTo(expectedG, 9)
    expect(last.tidalG / first.tidalG).toBeCloseTo((first.radius / last.radius) ** 3, 8)
    const heavier = integrateMassiveProbe({ preset: 'plunge', massSolar: 2 * plunge.massSolar })
    expect(heavier.samples[0].tidalG).toBeCloseTo(first.tidalG / 4, 9)
    expect(heavier.secondsPerUnit).toBeCloseTo(2 * plunge.secondsPerUnit, 12)
  })

  it('distingue los tres regímenes en sus umbrales exactos', () => {
    expect([0, 4.999, 5, 99.999, 100, 1000].map(tidalRegime)).toEqual([
      'Zona segura',
      'Zona segura',
      'Tensión extrema',
      'Tensión extrema',
      'Espaguetificación',
      'Espaguetificación',
    ])
  })

  it.each([circular, rosette, plunge])(
    'conserva energía, relojes crecientes y magnitudes finitas en $preset',
    (probe) => {
      let previous = probe.samples[0]
      for (const s of probe.samples) {
        const f = 1 - 1 / s.radius
        expect(s.radialVelocity ** 2 + f * (1 + (probe.angularMomentum / s.radius) ** 2)).toBeCloseTo(
          probe.energy ** 2,
          7,
        )
        expect(Object.values(s).flat().every(Number.isFinite)).toBe(true)
        expect(s.speedC).toBeLessThan(1)
        expect(s.t - previous.t).toBeGreaterThanOrEqual(s.tau - previous.tau)
        expect(s.tau).toBeGreaterThanOrEqual(previous.tau)
        expect(Math.hypot(...s.position)).toBeCloseTo(s.radius, 10)
        previous = s
      }
    },
  )

  it('conserva el plano inclinado y los relojes al repetir la trayectoria', () => {
    const tilted = integrateMassiveProbe({ preset: 'rosette', inclinationDeg: 55 })
    const last = tilted.samples.at(-1)!
    const before = probeFrameAt(tilted, 1),
      after = probeFrameAt(tilted, last.t + 1)
    expect(after.tau - before.tau).toBeCloseTo(last.tau, 9)
    expect(after.phi - before.phi).toBeCloseTo(16 * Math.PI, 8)
    expect(after.position[1] / after.position[2]).toBeCloseTo(Math.tan((55 * Math.PI) / 180), 10)
    after.position.forEach((coordinate, i) => expect(coordinate).toBeCloseTo(before.position[i], 8))
  })

  it.each(['circular', 'rosette', 'plunge'] as ProbePreset[])(
    'mantiene lecturas finitas en masas extremas para %s',
    (preset) => {
      for (const massSolar of [10, 10 ** 10.2]) {
        const probe = integrateMassiveProbe({ preset, massSolar, inclinationDeg: 90 })
        expect(probe.samples.every((s) => Object.values(s).flat().every(Number.isFinite))).toBe(true)
      }
    },
  )
  it('rechaza condiciones que producirían escalas o tiempos no finitos', () => {
    for (const massSolar of [NaN, Infinity, 0, -1, Number.MIN_VALUE, Number.MAX_VALUE]) {
      expect(() => integrateMassiveProbe({ preset: 'plunge', massSolar })).toThrow(RangeError)
    }
    expect(() => integrateMassiveProbe({ preset: 'circular', inclinationDeg: NaN })).toThrow(RangeError)
    expect(() => probeFrameAt(rosette, Infinity)).toThrow(RangeError)
  })
})
