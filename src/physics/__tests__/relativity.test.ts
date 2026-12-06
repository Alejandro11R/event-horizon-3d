import { describe, expect, it } from 'vitest'
import {
  schwarzschildRadiusKm,
  kerrHorizonRatio,
  progradeIscoRatio,
  photonSphereRatio,
  criticalImpactParameter,
  timeDilationFactor,
  gravitationalRedshift,
  hawkingTemperatureK,
  integratePhotonGeodesic,
} from '../relativity'

describe('radios y escalas relativistas', () => {
  it('recupera los límites de Schwarzschild', () => {
    expect(schwarzschildRadiusKm(1)).toBeCloseTo(2.95334, 4)
    expect(kerrHorizonRatio(0)).toBe(1)
    expect(progradeIscoRatio(0)).toBe(3)
    expect(photonSphereRatio(0)).toBeCloseTo(1.5, 13)
    expect(criticalImpactParameter()).toBeCloseTo((3 * Math.sqrt(3)) / 2, 13)
  })
  it('reproduce la ISCO de Bardeen y los límites de Kerr extremo', () => {
    expect(progradeIscoRatio(0.5)).toBeCloseTo(4.23300253 / 2, 7)
    expect(progradeIscoRatio(0.99)).toBeCloseTo(1.45449794 / 2, 7)
    expect(progradeIscoRatio(0.99999999)).toBeCloseTo(0.5, 2)
    expect(kerrHorizonRatio(1)).toBe(0.5)
    expect(progradeIscoRatio(1)).toBe(0.5)
    expect(photonSphereRatio(1)).toBeCloseTo(0.5, 13)
    expect(criticalImpactParameter(1)).toBeCloseTo(1, 12)
  })
  it('ordena y contrae las superficies prógradas al aumentar el spin', () => {
    for (let i = 1; i <= 99; i++) {
      const a = i / 100
      expect(kerrHorizonRatio(a)).toBeLessThan(photonSphereRatio(a))
      expect(photonSphereRatio(a)).toBeLessThan(progradeIscoRatio(a))
      for (const radius of [
        kerrHorizonRatio,
        photonSphereRatio,
        progradeIscoRatio,
        criticalImpactParameter,
      ]) {
        expect(radius(a)).toBeLessThan(radius(a - 0.01))
      }
    }
  })
  it('escala el radio y la temperatura de Hawking con la masa', () => {
    expect(schwarzschildRadiusKm(4.15e6)).toBeCloseTo(4.15e6 * schwarzschildRadiusKm(1), 5)
    expect(hawkingTemperatureK(1)).toBeCloseTo(6.17e-8, 10)
    expect(hawkingTemperatureK(1) / hawkingTemperatureK(1e8)).toBeCloseTo(1e8, 5)
  })
  it('describe el reloj estático y el corrimiento al rojo', () => {
    expect(timeDilationFactor(0)).toBe(0)
    expect(timeDilationFactor(0.8)).toBe(0)
    expect(timeDilationFactor(1)).toBe(0)
    expect(gravitationalRedshift(1)).toBe(Infinity)
    expect(timeDilationFactor(2)).toBeCloseTo(Math.SQRT1_2)
    expect(gravitationalRedshift(2)).toBeCloseTo(Math.SQRT2 - 1)
    for (const r of [1.01, 1.5, 3, 10, 100]) {
      expect(timeDilationFactor(r)).toBeLessThan(timeDilationFactor(r * 2))
      expect(gravitationalRedshift(r)).toBeGreaterThan(gravitationalRedshift(r * 2))
    }
  })
  it('rechaza masas, radios y spins fuera del dominio', () => {
    for (const value of [-1, 0, Infinity, NaN]) {
      expect(() => schwarzschildRadiusKm(value)).toThrow(RangeError)
      expect(() => hawkingTemperatureK(value)).toThrow(RangeError)
      if (value !== 0) expect(() => timeDilationFactor(value)).toThrow(RangeError)
    }
    for (const spin of [-0.2, 1.01, NaN]) expect(() => progradeIscoRatio(spin)).toThrow(RangeError)
  })
})

describe('integración afín RK4 de fotones', () => {
  const bc = criticalImpactParameter()
  it.each([0, 0.5, 2.2, bc * 0.999])('absorbe b=%f en el horizonte', (impactParameter) => {
    const ray = integratePhotonGeodesic({ impactParameter })
    expect(ray.outcome).toBe('captured')
    expect(Math.hypot(...ray.points.at(-1)!)).toBeCloseTo(1, 8)
    expect(ray.minRadius).toBe(1)
  })
  it('resuelve la órbita crítica mediante permanencia y vueltas reales', () => {
    const ray = integratePhotonGeodesic({ impactParameter: bc })
    expect(ray.outcome).toBe('photon-ring')
    expect(ray.minRadius).toBeCloseTo(1.5, 2)
    expect(ray.revolutions).toBeGreaterThanOrEqual(2)
    expect(ray.deflectionDeg).toBeGreaterThan(500)
  })
  it.each([bc * 1.001, 3.2, 4.5, 6])('dispersa b=%f y alcanza el radio de escape', (impactParameter) => {
    const ray = integratePhotonGeodesic({ impactParameter })
    expect(ray.outcome).toBe('deflected')
    expect(ray.minRadius).toBeGreaterThan(1.5)
    expect(Math.hypot(...ray.points.at(-1)!)).toBeGreaterThanOrEqual(25)
    expect(ray.deflectionDeg).toBeGreaterThan(0)
  })
  it('conserva la integral radial en el periastro', () => {
    const b = 4
    const { minRadius: r } = integratePhotonGeodesic({ impactParameter: b })
    expect(1 - b ** 2 / r ** 2 + b ** 2 / r ** 3).toBeCloseTo(0, 3)
  })
  it('recupera 2rₛ/b en el campo débil', () => {
    const { deflectionDeg } = integratePhotonGeodesic({
      impactParameter: 80,
      startRadius: 1000,
      escapeRadius: 1000,
    })
    expect((deflectionDeg * Math.PI) / 180).toBeCloseTo(2 / 80, 3)
  })
  it('preserva el plano orbital inclinado y la simetría de Schwarzschild', () => {
    const flat = integratePhotonGeodesic({ impactParameter: 3.1 })
    const tilted = integratePhotonGeodesic({ impactParameter: 3.1, inclinationDeg: 37 })
    expect(tilted.minRadius).toBeCloseTo(flat.minRadius, 10)
    expect(tilted.deflectionDeg).toBeCloseTo(flat.deflectionDeg, 8)
    expect(tilted.points.every(([, y, z]) => Math.abs(y - z * Math.tan((37 * Math.PI) / 180)) < 1e-10)).toBe(
      true,
    )
  })
  it('traza rectas euclidianas al desactivar la lente, también con spin', () => {
    const ray = integratePhotonGeodesic({
      impactParameter: 2,
      spin: 0.99,
      lensing: false,
      inclinationDeg: 28,
    })
    expect(ray.outcome).toBe('deflected')
    expect(ray.minRadius).toBeCloseTo(2, 3)
    expect(ray.deflectionDeg).toBe(0)
    expect(integratePhotonGeodesic({ impactParameter: 0.4, lensing: false }).outcome).toBe('captured')
  })
  it('produce arrastre determinista y coordenadas finitas en todo el abanico', () => {
    const options = { impactParameter: 3.3, inclinationDeg: 26, spin: 0.998 }
    expect(integratePhotonGeodesic(options)).toEqual(integratePhotonGeodesic(options))
    expect(integratePhotonGeodesic(options).deflectionDeg).not.toBeCloseTo(
      integratePhotonGeodesic({ ...options, spin: 0 }).deflectionDeg,
      1,
    )
    for (const spin of [0, 0.5, 0.998, 1])
      for (const b of [0.5, 2, bc, 3.7, 6]) {
        const ray = integratePhotonGeodesic({ impactParameter: b, spin, inclinationDeg: 32 })
        expect(ray.points.flat().every(Number.isFinite)).toBe(true)
        expect([ray.minRadius, ray.deflectionDeg, ray.revolutions].every(Number.isFinite)).toBe(true)
      }
  })
  it('valida los datos de lanzamiento', () => {
    for (const b of [-1, Infinity, NaN, 24])
      expect(() => integratePhotonGeodesic({ impactParameter: b })).toThrow(RangeError)
  })
})
