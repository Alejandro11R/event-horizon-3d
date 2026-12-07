import { describe, expect, it } from 'vitest'
import { PRESETS } from '../presets'
import {
  buildLiveSnapshot,
  DOC_TOPICS,
  filterGlossary,
  GLOSSARY_TERMS,
  SHORTCUT_REFERENCE,
} from '../documentation'

describe('documentación científica y arquitectura 3D', () => {
  it('incluye módulos completos para física relativista y motor 3D con demos válidos', () => {
    const physicsTopics = DOC_TOPICS.filter((topic) => topic.tab === 'fisica')
    const engineTopics = DOC_TOPICS.filter((topic) => topic.tab === 'motor')

    expect(physicsTopics).toHaveLength(6)
    expect(engineTopics).toHaveLength(4)

    const ids = new Set(DOC_TOPICS.map((topic) => topic.id))
    expect(ids.size).toBe(DOC_TOPICS.length)

    for (const topic of DOC_TOPICS) {
      expect(topic.title.length).toBeGreaterThan(6)
      expect(topic.formula.length).toBeGreaterThan(5)
      expect(topic.howItWorks.length).toBeGreaterThanOrEqual(3)
      expect(topic.codeFiles.length).toBeGreaterThanOrEqual(1)
      expect(topic.demo.label.length).toBeGreaterThan(4)
    }
  })

  it('filtra el glosario por texto sin importar tildes y por categoría', () => {
    expect(GLOSSARY_TERMS.length).toBeGreaterThanOrEqual(15)
    expect(SHORTCUT_REFERENCE.length).toBeGreaterThanOrEqual(6)

    const all = filterGlossary('', 'Todos')
    expect(all.length).toBe(GLOSSARY_TERMS.length)

    const orbitaMatches = filterGlossary('orbita', 'Todos')
    expect(orbitaMatches.some((item) => item.id === 'isco')).toBe(true)

    const engineOnly = filterGlossary('', 'Motor 3D')
    expect(engineOnly.length).toBeGreaterThanOrEqual(2)
    expect(engineOnly.every((item) => item.category === 'Motor 3D')).toBe(true)

    expect(filterGlossary('término-inexistente-xyz', 'Todos')).toHaveLength(0)
  })

  it('calcula métricas instantáneas coherentes para Schwarzschild y Kerr extremo', () => {
    const schwarzschild = PRESETS.find((p) => p.id === 'schwarzschild')!
    const gargantua = PRESETS.find((p) => p.id === 'gargantua')!

    const snapS = buildLiveSnapshot(schwarzschild.name, schwarzschild.settings, 3.0)
    const snapK = buildLiveSnapshot(gargantua.name, gargantua.settings, 1.25)

    expect(snapS.horizonRatio).toBe('1,000 rₛ')
    expect(snapS.iscoRatio).toBe('3,00 rₛ')
    expect(snapS.criticalImpact).toBe('2,60 rₛ')

    expect(snapK.presetName).toBe('Gargantúa')
    expect(snapK.horizonRatio).toBe('0,571 rₛ')
    expect(snapK.iscoRatio).toBe('0,73 rₛ')
    expect(snapK.clockRate).toContain('44,7%')
  })
})
