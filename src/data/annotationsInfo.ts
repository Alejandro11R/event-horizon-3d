import type { PhysicalSettings } from './presets'
import { numberEs, scientific } from './numbers'
import {
  criticalImpactParameter,
  kerrHorizonRatio,
  photonSphereRatio,
  progradeIscoRatio,
  schwarzschildRadiusKm,
} from '../physics/relativity'

interface ScientificNote {
  label: string
  color: string
  intuition: string
  mechanism: string
  current: (settings: PhysicalSettings, inclination: number) => string
  fact: string
  source: string
  institution: string
}

// Misma órbita de referencia y aproximación de velocidad que en el sombreador del disco.
export const dopplerRadius = (spin: number) => Math.max(3.5, progradeIscoRatio(spin) + 1)
function dopplerReading(s: PhysicalSettings, inclination: number, approaching: boolean) {
  const r = dopplerRadius(s.spin)
  const beta = Math.min(0.73, Math.sqrt(0.5 / (r - kerrHorizonRatio(s.spin))))
  const projected = beta * Math.sin((inclination * Math.PI) / 180) * (approaching ? 1 : -1)
  const delta = Math.sqrt(1 - beta * beta) / (1 - projected)
  return (
    'A ' +
    numberEs(r) +
    ' rₛ, v ≈ ' +
    numberEs(beta) +
    ' c. Para i = ' +
    numberEs(inclination, 1) +
    '°, el factor Doppler estimado es δ ≈ ' +
    numberEs(delta) +
    '.'
  )
}

const nasaAnatomy = 'https://science.nasa.gov/universe/black-holes/anatomy/'
const nasaSpin = 'https://www.nasa.gov/image-article/how-measure-spin-of-black-hole/'
export const annotationsInfo = {
  horizon: {
    label: 'Horizonte de eventos (r₊)',
    color: '#f0d4a8',
    intuition: 'Es la frontera a partir de la cual ni una señal de luz puede regresar al exterior.',
    mechanism:
      'Dentro del horizonte, todos los caminos que la luz puede seguir hacia el futuro se quedan dentro del agujero.',
    current: (s) => {
      const h = kerrHorizonRatio(s.spin)
      return (
        'r₊ = ½(1 + √(1 − a*²)) rₛ = ' +
        numberEs(h, 3) +
        ' rₛ ≈ ' +
        scientific(h * schwarzschildRadiusKm(s.mass)) +
        ' km.'
      )
    },
    fact: 'En 2019 el EHT publicó la imagen del plasma que perfila la sombra de M87*, obtenida a 1,3 mm.',
    source: 'https://www.eso.org/public/spain/images/eso1907a/',
    institution: 'ESO / EHT',
  },
  photons: {
    label: 'Esfera de fotones',
    color: '#67d7ff',
    intuition: 'A este radio la luz puede dar vueltas, como si rozara el borde de una trampa.',
    mechanism:
      'La curvatura permite una órbita de luz inestable. Una pequeña desviación acaba en escape o captura. En Kerr, el radio depende del sentido y del plano de la órbita.',
    current: (s) =>
      'Órbita ecuatorial prógrada a r = ' +
      numberEs(photonSphereRatio(s.spin), 3) +
      ' rₛ. Su impacto crítico es b_c = ' +
      numberEs(criticalImpactParameter(s.spin), 3) +
      ' rₛ.',
    fact: 'La luz que completa más vueltas antes de escapar produce imágenes del disco cada vez más finas junto al borde de la sombra.',
    source: nasaAnatomy,
    institution: 'NASA',
  },
  isco: {
    label: 'ISCO',
    color: '#ffc574',
    intuition: 'Es la órbita circular estable más cercana que puede seguir la materia en caída libre.',
    mechanism:
      'Más adentro, una pequeña perturbación radial crece. El giro permite al plasma que orbita en el mismo sentido acercarse más.',
    current: (s) =>
      'Con a* = ' +
      numberEs(s.spin, 3) +
      ', r_ISCO = ' +
      numberEs(progradeIscoRatio(s.spin), 3) +
      ' rₛ en la órbita prógrada.',
    fact: 'El perfil de la línea de hierro en rayos X permite estimar hasta dónde llega el disco y deducir el giro del agujero negro.',
    source: nasaSpin,
    institution: 'NASA',
  },
  blue: {
    label: 'Lado Doppler azul (acercándose)',
    color: '#65cfff',
    intuition: 'El plasma que viene hacia ti concentra más luz en tu dirección.',
    mechanism:
      'El movimiento acorta el intervalo entre crestas de la onda recibida y concentra la emisión hacia delante. Suben la frecuencia y el brillo.',
    current: (s, i) => dopplerReading(s, i, true),
    fact: 'El mismo aumento de brillo hace que el chorro de una galaxia que apunta hacia nosotros pueda destacar sobre el chorro opuesto.',
    source: nasaAnatomy,
    institution: 'NASA',
  },
  red: {
    label: 'Lado Doppler rojo (alejándose)',
    color: '#ff899f',
    intuition: 'El plasma que se aleja envía una luz más tenue y desplazada hacia el rojo.',
    mechanism:
      'Las crestas llegan más separadas. Cada fotón trae menos energía y la emisión se concentra en la dirección contraria al observador.',
    current: (s, i) => dopplerReading(s, i, false),
    fact: 'Los espectros de discos reales muestran una extensa ala roja en la línea de hierro. En ella también interviene el corrimiento gravitacional.',
    source: nasaSpin,
    institution: 'NASA',
  },
} satisfies Record<string, ScientificNote>
export type AnnotationId = keyof typeof annotationsInfo
