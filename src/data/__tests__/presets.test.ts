import { describe, expect, it } from 'vitest'
import { PRESETS, QUALITY } from '../presets'
import { lensFan } from '../../physics/photonFan'
import {
  criticalImpactParameter,
  integratePhotonGeodesic,
  kerrHorizonRatio,
  progradeIscoRatio,
} from '../../physics/relativity'

describe('catálogo del observatorio', () => {
  it('ofrece cinco modelos distintos y los cuatro niveles especificados', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(5)
    expect(Object.values(QUALITY).map((q) => [q.steps, q.dpr])).toEqual([
      [72, 1],
      [110, 1.25],
      [150, 1.5],
      [210, 2],
    ])
  })
  it('reproduce las condiciones iniciales de cada objeto', () => {
    const [g, s, m, bh, lab] = PRESETS
    expect(g.settings.spin).toBe(0.99)
    expect(s.settings.mass).toBe(4.15e6)
    expect(m.settings.mass).toBe(6.5e9)
    expect(m.settings.jets).toBe(true)
    expect(bh.settings.spin).toBe(0)
    expect(lab.grid && lab.burst).toBe(true)
  })
  it.each(PRESETS)('$name tiene un disco y una cámara exteriores al horizonte', (p) => {
    expect(p.settings.spin).toBeLessThanOrEqual(0.998)
    expect(p.settings.mass).toBeGreaterThan(0)
    expect(kerrHorizonRatio(p.settings.spin)).toBeLessThan(progradeIscoRatio(p.settings.spin))
    expect(p.outerRadius).toBeGreaterThan(progradeIscoRatio(p.settings.spin))
    expect(p.distance).toBeGreaterThan(p.outerRadius)
    expect(p.settings.inclination).toBeGreaterThan(0)
    expect(p.settings.inclination).toBeLessThan(90)
  })
})

describe('ráfaga del laboratorio', () => {
  it.each([0.5, 0.502, 1, 2.598, 5.998, 6])('separa siete impactos dentro del intervalo para b=%f', (b) => {
    const values = lensFan(b)
    expect(new Set(values).size).toBe(7)
    expect(values).toEqual([...values].sort((a, c) => a - c))
    expect(Math.min(...values)).toBeGreaterThanOrEqual(0.5)
    expect(Math.max(...values)).toBeLessThanOrEqual(6)
  })
  it('abarca captura, órbita crítica y escape con la configuración del escenario', () => {
    const lab = PRESETS.find((p) => p.burst)!
    const outcomes = lensFan(criticalImpactParameter()).map(
      (impactParameter) =>
        integratePhotonGeodesic({
          impactParameter,
          spin: lab.settings.spin,
          lensing: lab.settings.lensing,
          inclinationDeg: -23,
          startRadius: 12,
          escapeRadius: 16,
        }).outcome,
    )
    expect(new Set(outcomes)).toEqual(new Set(['captured', 'photon-ring', 'deflected']))
  })
})
