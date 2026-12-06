import { describe, expect, it } from 'vitest'
import { guidedTour } from '../guidedTour'
import { LIMITS, PRESETS, presetCamera } from '../presets'
import { benchmarks, formatKm, logPosition, scaleComparison } from '../scaleComparator'
import { parseSceneUrl, serializeSceneUrl } from '../sceneUrl'
import { dilationMultiplier, formatDilationMultiplier, PROBE_MIN, readClocks } from '../timeDilation'
import { annotationsInfo } from '../annotationsInfo'

describe('Viaje hacia el Horizonte', () => {
  it('organiza las seis paradas en el orden de los experimentos', () => {
    expect(guidedTour.map((ch) => ch.id)).toEqual([
      'sombra',
      'lente',
      'doppler',
      'fotones',
      'chorros',
      'tiempo',
    ])
    expect(guidedTour[1].toggle).toBe('lensing')
    expect(guidedTour[2].toggle).toBe('doppler')
    expect(guidedTour[1].camera.inclination).toBeGreaterThan(80)
    expect(guidedTour[5].camera.distance).toBeLessThan(guidedTour[4].camera.distance)
  })
  it.each(guidedTour)('vincula $title a un escenario y una cámara utilizables', (chapter) => {
    expect(PRESETS.some((p) => p.id === chapter.preset)).toBe(true)
    expect(chapter.text.length).toBeGreaterThan(60)
    for (const key of ['distance', 'inclination', 'azimuth'] as const) {
      expect(chapter.camera[key]).toBeGreaterThanOrEqual(LIMITS[key][0])
      expect(chapter.camera[key]).toBeLessThanOrEqual(LIMITS[key][1])
    }
  })
  it('usa el modelo estático para la sombra y los relojes, siete rayos para el laboratorio y chorros para M87*', () => {
    const stages = guidedTour.map((ch) => PRESETS.find((p) => p.id === ch.preset)!)
    expect([stages[0].settings.spin, stages[5].settings.spin]).toEqual([0, 0])
    expect([stages[1].id, stages[2].id]).toEqual(['gargantua', 'gargantua'])
    expect(stages[3].grid && stages[3].burst).toBe(true)
    expect(stages[4].id).toBe('m87')
    expect(stages[4].settings.jets).toBe(true)
  })
  it('sustituye los radios ecuatoriales de Gargantúa en las fichas', () => {
    expect(annotationsInfo.horizon.current(PRESETS[0].settings)).toContain('0,571 rₛ')
    expect(annotationsInfo.isco.current(PRESETS[0].settings)).toContain('0,727 rₛ')
    expect(annotationsInfo.photons.current(PRESETS[4].settings)).toContain('2,598 rₛ')
  })
})

describe('comparador de escala', () => {
  it('usa el diámetro y lo hace proporcional a la masa', () => {
    expect(scaleComparison(1).diameter).toBeCloseTo(5.90668, 4)
    expect(scaleComparison(2e6).diameter / scaleComparison(1e6).diameter).toBe(2)
  })
  it('identifica cinco referencias en km y distingue diámetro orbital de distancia al Sol', () => {
    expect(benchmarks.map((b) => b.label)).toEqual([
      'Ciudad',
      'Sol',
      'Órbita de Mercurio',
      'Órbita de la Tierra',
      'Órbita de Neptuno',
    ])
    expect(benchmarks.map((b) => b.km)).toEqual([30, 1_390_000, 116_000_000, 299_200_000, 9_000_000_000])
    expect(formatKm(1_390_000)).toBe('1,39 mill. km')
    expect(formatKm(30)).toBe('30 km')
  })
  it('asigna el mismo espacio a cada década y abarca todo el intervalo del control', () => {
    expect(logPosition(100) - logPosition(10)).toBeCloseTo(logPosition(1e10) - logPosition(1e9), 12)
    expect(logPosition(30)).toBeGreaterThan(0)
    expect(logPosition(scaleComparison(LIMITS.mass[1]).diameter)).toBeLessThan(1)
  })
  it('calcula una comparación legible con la referencia más próxima', () => {
    const m87 = scaleComparison(6.5e9)
    expect(m87.nearest.label).toBe('Órbita de Neptuno')
    expect(m87.ratio).toBeCloseTo(4.27, 2)
    expect(m87.comparison).toContain('4,27 veces el diámetro')
    expect(scaleComparison(200_000).comparison).toContain('% del diámetro del Sol')
  })
})

describe('enlaces de escena', () => {
  it.each(PRESETS)('abre $name con sus propios valores por omisión', (preset) => {
    const parsed = parseSceneUrl('?preset=' + preset.id)
    expect(parsed).toEqual({
      preset,
      settings: preset.settings,
      camera: presetCamera(preset),
      grid: preset.grid,
      annotations: false,
    })
    expect(parsed.settings).not.toBe(preset.settings)
  })
  it('conserva subruta, fragmento y parámetros ajenos al cambiar la escena', () => {
    const scene = parseSceneUrl(
      '?preset=m87&vision=2&distance=18.4&inclination=127.3&azimuth=-158.7&mass=7000&spin=0&grid=1&annotations=1&jets=0&lensing=0&doppler=0&temperature=8600&density=0&exposure=0.8&speed=1.9&bloom=0',
    )
    const link = new URL(serializeSceneUrl('https://museo.example/event-horizon-3d/?idioma=es#cielo', scene))
    expect(link.pathname).toBe('/event-horizon-3d/')
    expect(link.hash).toBe('#cielo')
    expect(link.searchParams.get('idioma')).toBe('es')
    expect(parseSceneUrl(link.search)).toEqual(scene)
  })
  it('comparte la cámara orbitada aunque sea distinta de la inclinación del escenario', () => {
    const scene = parseSceneUrl('')
    scene.camera = { inclination: 127, distance: 40, azimuth: 89 }
    const link = new URL(serializeSceneUrl('https://museo.example/?density=0&bloom=0', scene))
    expect(parseSceneUrl(link.search).camera).toEqual(scene.camera)
    expect(parseSceneUrl(link.search).settings.inclination).toBe(127)
    expect(link.searchParams.has('density')).toBe(false)
    expect(link.searchParams.has('bloom')).toBe(false)
  })
  it('acota los valores finitos a los mismos límites de los instrumentos y la cámara', () => {
    const scene = parseSceneUrl(
      '?distance=0&inclination=270&azimuth=-999&mass=1e200&spin=-4&temperature=30000',
    )
    expect(scene.camera).toEqual({
      distance: LIMITS.distance[0],
      inclination: LIMITS.inclination[1],
      azimuth: LIMITS.azimuth[0],
    })
    expect(scene.settings.mass).toBe(LIMITS.mass[1])
    expect(scene.settings.spin).toBe(0)
    expect(scene.settings.temperature).toBe(20000)
  })
  it('descarta valores vacíos, no finitos, filtros desconocidos y booleanos ambiguos', () => {
    expect(
      parseSceneUrl(
        '?preset=%3C%2Fscript%3E&spin=&mass=NaN&distance=1e999&inclination=0x42&vision=1.5&grid=talvez&doppler=no',
      ),
    ).toEqual(parseSceneUrl(''))
    expect(parseSceneUrl('?preset=m87&jets=false&grid=true').settings.jets).toBe(false)
    expect(parseSceneUrl('?preset=m87&jets=false&grid=true').grid).toBe(true)
  })
})

describe('tiempo propio de la nave y tiempo en la Tierra', () => {
  it('expresa una hora propia cerca del horizonte y el límite divergente', () => {
    expect(dilationMultiplier(PROBE_MIN)).toBeCloseTo(5.85947, 4)
    expect(formatDilationMultiplier(PROBE_MIN)).toBe('1 hora aquí = 5,86 horas en la Tierra')
    expect(formatDilationMultiplier(1 + 1e-10)).toContain('años en la Tierra')
    expect(formatDilationMultiplier(1)).toContain('infinito')
  })
  it('recupera la misma hora en el campo lejano y el plural en el intervalo del control', () => {
    expect(formatDilationMultiplier(Infinity)).toBe('1 hora aquí = 1 hora en la Tierra')
    expect(formatDilationMultiplier(1e9)).toBe(formatDilationMultiplier(Infinity))
    expect(formatDilationMultiplier(30)).toBe('1 hora aquí = 1,02 horas en la Tierra')
  })
  it('cambia el ritmo en el instante de mover la sonda sin reescalar el pasado', () => {
    const probe = { radius: 4 / 3, since: 0, ship: 0, earth: 0 }
    const reading = readClocks(probe, 5000)
    expect(reading).toEqual({ ship: 5, earth: 10 })
    const after = readClocks({ ...reading, radius: PROBE_MIN, since: 5000 }, 7000)
    expect(after.ship).toBe(7)
    expect(after.earth).toBeCloseTo(10 + 2 * dilationMultiplier(PROBE_MIN))
  })
})
