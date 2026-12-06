import type { CameraView, PresetId } from './presets'

interface Chapter {
  id: string
  title: string
  text: string
  preset: PresetId
  camera: CameraView
  toggle?: 'lensing' | 'doppler'
}

export const guidedTour = [
  {
    id: 'sombra',
    title: 'Sombra y horizonte de eventos',
    text: 'Mira el centro oscuro. Aquí, sin rotación, el horizonte está en r₊ = rₛ. La gravedad captura incluso luz que pasa de lado y agranda su silueta. Desde lejos, el radio de la sombra alcanza 2,6 rₛ.',
    preset: 'schwarzschild',
    camera: { distance: 21, inclination: 30, azimuth: 0 },
  },
  {
    id: 'lente',
    title: 'Lente gravitacional',
    text: 'Observa Gargantúa casi de canto. La luz de la cara posterior del disco sigue caminos curvos hasta tus ojos. Apaga la lente y vuelve a encenderla para descubrir de dónde salen los arcos de arriba y abajo.',
    preset: 'gargantua',
    camera: { distance: 21, inclination: 84, azimuth: 0 },
    toggle: 'lensing',
  },
  {
    id: 'doppler',
    title: 'Efecto Doppler relativista',
    text: 'Compara los dos lados. A la izquierda el plasma se acerca a una fracción apreciable de la velocidad de la luz y se ve más brillante y azul. A la derecha se aleja y su luz se enrojece. Prueba el interruptor.',
    preset: 'gargantua',
    camera: { distance: 21, inclination: 74, azimuth: 9 },
    toggle: 'doppler',
  },
  {
    id: 'fotones',
    title: 'Esfera de fotones e ISCO',
    text: 'Sigue los siete rayos. Con un impacto crítico b_c ≈ 2,598 rₛ, la luz puede rodear el agujero a 1,5 rₛ. La materia necesita más margen. Su última órbita circular estable, la ISCO, está en 3 rₛ.',
    preset: 'laboratorio',
    camera: { distance: 27, inclination: 52, azimuth: -12 },
  },
  {
    id: 'chorros',
    title: 'Chorros relativistas de M87*',
    text: 'Busca los dos haces que salen por los polos. El giro arrastra el espacio-tiempo y puede ceder energía al plasma. Campos magnéticos enrollados guían y estrechan los chorros muy lejos del disco.',
    preset: 'm87',
    camera: { distance: 26, inclination: 68, azimuth: 3 },
  },
  {
    id: 'tiempo',
    title: 'Dilatación temporal',
    text: 'Acerca la sonda al horizonte y compara los segundos. Mientras transcurre una hora a bordo, en la Tierra lejana pasan varias. Los dos relojes conservan el tiempo que ya han acumulado.',
    preset: 'schwarzschild',
    camera: { distance: 13, inclination: 56, azimuth: 0 },
  },
] as const satisfies readonly Chapter[]
