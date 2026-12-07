import { numberEs, scientific } from './numbers'
import type { PhysicalSettings } from './presets'
import {
  criticalImpactParameter,
  gravitationalRedshift,
  hawkingTemperatureK,
  kerrHorizonRatio,
  photonSphereRatio,
  progradeIscoRatio,
  schwarzschildRadiusKm,
  timeDilationFactor,
} from '../physics/relativity'

export type DocTabId = 'fisica' | 'motor' | 'glosario'
export type GlossaryCategory = 'Física' | 'Observación' | 'Motor 3D'
export type DocDiagramId = 'zones' | 'lensing' | 'tidal' | 'pipeline'
export type DocDemoAction =
  | 'horizon-shadow'
  | 'lensing-rays'
  | 'doppler-disco'
  | 'time-dilation'
  | 'rosette-probe'
  | 'plunge-probe'
  | 'm87-radio'
  | 'thermal-map'
  | 'compare-kerr'
  | 'flamm-grid'

export interface DocDemoMeta {
  action: DocDemoAction
  label: string
}

export interface DocTopic {
  id: string
  tab: Exclude<DocTabId, 'glosario'>
  kicker: string
  title: string
  summary: string
  formula: string
  formulaCaption: string
  diagram?: DocDiagramId
  howItWorks: readonly string[]
  codeFiles: readonly string[]
  callout: string
  demo: DocDemoMeta
  secondaryDemo?: DocDemoMeta
}

export interface GlossaryTerm {
  id: string
  term: string
  symbol: string
  category: GlossaryCategory
  definition: string
  relation: string
}

export interface ShortcutItem {
  keys: string
  action: string
  detail: string
}

export interface LivePhysicsSnapshot {
  presetName: string
  massLabel: string
  spinLabel: string
  schwarzschildKm: string
  horizonRatio: string
  iscoRatio: string
  photonRatio: string
  criticalImpact: string
  clockRate: string
  redshiftZ: string
  hawkingK: string
}

export const DOC_TOPICS: readonly DocTopic[] = [
  {
    id: 'horizonte-sombra',
    tab: 'fisica',
    kicker: 'Relatividad General · 01',
    title: 'Horizonte de eventos y sombra óptica',
    summary:
      'El disco negro que ves en el centro no es únicamente el horizonte de eventos: corresponde a la sombra gravitacional, unas 2,6 veces mayor en Schwarzschild porque cualquier fotón que se acerque por debajo del parámetro de impacto crítico termina capturado.',
    formula: 'rₛ = 2GM / c²   ·   r₊ = (rₛ / 2)(1 + √(1 − a*²))',
    formulaCaption:
      'Todas las distancias del observatorio se normalizan a rₛ = 1. Al aumentar el giro adimensional a*, el horizonte r₊ se contrae desde 1,00 rₛ hasta 0,50 rₛ.',
    diagram: 'zones',
    howItWorks: [
      'En un agujero negro sin rotación (a* = 0, métrica de Schwarzschild), la frontera sin retorno está exactamente en r = 1,00 rₛ.',
      'Cuando hay giro rápido (métrica de Kerr, como en Gargantúa con a* = 0,99), el horizonte se encoge y el arrastre de marco vuelve asimétrica la silueta.',
      'La región oscura aparente abarca hasta b_c ≈ 2,598 rₛ: los rayos con menor parámetro de impacto caen hacia r₊ en lugar de escapar hacia la cámara.',
    ],
    codeFiles: ['src/physics/relativity.ts', 'src/shaders/blackHoleShader.ts'],
    callout:
      'La sombra observada por el EHT en M87* y Sagitario A* coincide con la predicción relativista del parámetro crítico b_c, no con el tamaño geométrico puro de r₊.',
    demo: {
      action: 'horizon-shadow',
      label: 'Ver horizonte Schwarzschild en 3D',
    },
  },
  {
    id: 'lente-fotones',
    tab: 'fisica',
    kicker: 'Óptica Relativista · 02',
    title: 'Lente gravitacional y esfera de fotones',
    summary:
      'La luz viaja en línea recta solo respecto al espacio-tiempo curvo local. Al pasar cerca del pozo gravitatorio, cada rayo sufre una aceleración efectiva proporcional a h² / r⁵ que dobla su trayectoria hasta 180° o lo atrapa orbitando en el anillo de fotones.',
    formula: 'a = −(3/2) rₛ (h² / r⁵) p   ·   b_c = (3√3 / 2) rₛ ≈ 2,598 rₛ',
    formulaCaption:
      'Aceleración geodésica nula implementada en idénticas unidades tanto en el integrador RK4 de TypeScript como en el shader GLSL del raymarcher.',
    diagram: 'lensing',
    howItWorks: [
      'A r_fotón = 1,5 rₛ (en Schwarzschild) la luz puede describir órbitas circulares inestables alrededor del agujero negro.',
      'El brillo que parece rodear por arriba y por debajo a la sombra proviene de la parte trasera del disco de acreción, cuya luz se curva sobre los polos.',
      'El Laboratorio de fotones lanza un abanico de 7 rayos con distintos parámetros de impacto b y los clasifica en capturados, anillo de fotones o deflectados.',
    ],
    codeFiles: ['src/physics/relativity.ts', 'src/physics/photonFan.ts', 'src/scene/GeodesicLayer.ts'],
    callout:
      'Un fotón que roza b ≈ b_c puede completar más de una vuelta entera antes de escapar, generando imágenes secundarias y terciarias en el borde de la sombra.',
    demo: {
      action: 'lensing-rays',
      label: 'Disparar abanico de 7 fotones',
    },
  },
  {
    id: 'disco-doppler',
    tab: 'fisica',
    kicker: 'Astrofísica de Plasma · 03',
    title: 'Disco de acreción, ISCO y beaming Doppler',
    summary:
      'El gas ionizado no puede orbitar de forma estable tan cerca del horizonte como quiera: existe un límite interior (ISCO) bajo el cual se precipita al interior. La rotación relativista de ese plasma genera una marcada asimetría luminosa por efecto Doppler.',
    formula: 'T(r) ∝ r⁻³/⁴   ·   g = ν_obs / ν_em   ·   I_obs ∝ g³',
    formulaCaption:
      'Perfil térmico de disco delgado junto al factor de corrimiento Doppler relativista g aplicado al radiador de cuerpo negro de Planck.',
    howItWorks: [
      'En Schwarzschild la órbita circular estable más interna (ISCO) está en 3,00 rₛ; con giro prógrado extremo a* = 0,998 cae hasta ~0,62 rₛ (y ~0,50 rₛ en a* = 1).',
      'El lado del disco que avanza hacia el observador concentra su radiación y se desplaza al azul-blanco; el lado que se aleja se atenúa y enrojece.',
      'Puedes desactivar el beaming Doppler o cambiar la inclinación y spin en los Controles físicos para aislar este efecto óptico en vivo.',
    ],
    codeFiles: ['src/physics/relativity.ts', 'src/shaders/blackHoleShader.ts', 'src/components/PhysicalDrawer.tsx'],
    callout:
      'En Gargantúa (inclinación 84° y giro 0,99), la mitad izquierda brilla con intensidad incandescente mientras la derecha pierde flujo por beaming relativista.',
    demo: {
      action: 'doppler-disco',
      label: 'Abrir controles sobre Gargantúa',
    },
  },
  {
    id: 'dilatacion-temporal',
    tab: 'fisica',
    kicker: 'Relojes Relativistas · 04',
    title: 'Dilatación temporal y congelamiento óptico',
    summary:
      'Cuanto más profundo desciende un reloj en el pozo gravitatorio, más lento late su tiempo propio τ respecto al reloj de un observador lejano t. En el límite r → rₛ la razón Δτ / Δt tiende a cero y la imagen vista desde afuera queda congelada.',
    formula: 'Δτ / Δt = √(1 − rₛ / r)   ·   1 + z = (1 − rₛ / r)⁻¹/²',
    formulaCaption:
      'Factor exacto de dilatación gravitacional en métrica de Schwarzschild y corrimiento al rojo z de la señal emitida.',
    howItWorks: [
      'El instrumento de Telemetría muestra dos relojes reales en paralelo: el reloj propio de la sonda y el reloj lejano de referencia en Tierra.',
      'A 1,25 rₛ la sonda avanza a menos de la mitad del ritmo lejano (Δτ/Δt ≈ 0,447) y los fotones pierden energía escapando del pozo gravitacional.',
      'Cuando una sonda en caída se aproxima al horizonte, su desplazamiento visual se detiene en tiempo coordenado y su señal pasa a régimen congelado.',
    ],
    codeFiles: ['src/components/TimeDilationClock.tsx', 'src/physics/relativity.ts', 'src/audio/relativityAudio.ts'],
    callout:
      'Con la sonificación activada escucharás el descenso de frecuencia (redshift acústico) y la desaceleración real del pulso de reloj al acercarte al horizonte.',
    demo: {
      action: 'time-dilation',
      label: 'Acercar sonda a 1,25 rₛ y medir relojes',
    },
  },
  {
    id: 'sondas-espaguetificacion',
    tab: 'fisica',
    kicker: 'Dinámica Orbital · 05',
    title: 'Sondas con masa, rosetas y espaguetificación',
    summary:
      'A diferencia de los fotones, una sonda masiva sigue geodésicas temporales gobernadas por un potencial efectivo relativista. Las órbitas elípticas cercanas precesan formando rosetas, y al caer sufren fuerzas de marea que estiran la nave verticalmente.',
    formula: 'V_eff(r) = (1 − rₛ / r)(1 + L² / r²)   ·   a_marea = (2GM / r³) Δh',
    formulaCaption:
      'Potencial efectivo para partículas con masa y aceleración diferencial de marea sobre una estructura de altura Δh = 2 m.',
    diagram: 'tidal',
    howItWorks: [
      'La simulación 3D calcula trayectorias RK4 con tres regímenes predefinidos: órbita circular estable, precesión relativista en roseta y caída radial.',
      'Puedes alternar entre una masa de referencia (10 M☉, mareas letales fuera del horizonte) y la masa del objeto activo (en supermasivos como M87* el gradiente en r₊ es sorprendentemente suave).',
      'La cápsula 3D en escena se deforma en tiempo real proporcionalmente al gradiente radial de marea antes de congelarse en el horizonte.',
    ],
    codeFiles: ['src/physics/probe.ts', 'src/scene/GeodesicLayer.ts', 'src/components/PhotonDrawer.tsx'],
    callout:
      'La fuerza de marea crece como 1 / M² en el horizonte: un astronauta sobreviviría cruzar r₊ en M87*, pero sería desgarrado miles de kilómetros antes en un agujero negro estelar.',
    demo: {
      action: 'rosette-probe',
      label: 'Lanzar órbita en roseta',
    },
    secondaryDemo: {
      action: 'plunge-probe',
      label: 'Lanzar caída con espaguetificación',
    },
  },
  {
    id: 'telescopios-chorros',
    tab: 'fisica',
    kicker: 'Observación Multi-banda · 06',
    title: 'Chorros polares y filtros de telescopio (EHT)',
    summary:
      'Los núcleos activos como M87* extraen energía rotacional por campos magnéticos polares (mecanismo Blandford–Znajek) lanzando chorros relativistas. Además, la apariencia cambia radicalmente entre banda óptica y radiointerferometría VLBI a 1,3 mm.',
    formula: 'θ_VLBI ≈ λ / B ≈ 20 μas   ·   λ_EHT = 1,3 mm (230 GHz)',
    formulaCaption:
      'Resolución angular de síntesis por apertura terrestre usada en el filtro Radio EHT con desenfoque de haz gaussiano y paleta anaranjada.',
    howItWorks: [
      'Modo Óptico: integra radiación térmica de cuerpo negro de Planck con textura de plasma en movimiento y brillo ACES + bloom.',
      'Modo Radio EHT 1,3 mm: aplica un segundo pase offscreen (beamTarget) que emula el haz sintético de ~20 microsegundos de arco del Event Horizon Telescope.',
      'Modo Térmico: reemplaza el color realista por un mapa cuantitativo del factor de desplazamiento Doppler y corrimiento gravitacional z.',
    ],
    codeFiles: ['src/shaders/blackHoleShader.ts', 'src/scene/BlackHoleEngine.ts', 'src/components/VisionControl.tsx'],
    callout:
      'Cambiar entre Óptico, Radio EHT y Térmico demuestra por qué las imágenes reales del EHT lucen como un anillo difuso brillante pese a la nitidez teórica del raytracing.',
    demo: {
      action: 'm87-radio',
      label: 'Ver M87* en Radio EHT 1,3 mm',
    },
    secondaryDemo: {
      action: 'thermal-map',
      label: 'Ver mapa térmico de redshift',
    },
  },
  {
    id: 'pipeline-mrt',
    tab: 'motor',
    kicker: 'Arquitectura WebGL 2 · 01',
    title: 'Raymarching geodésico con 4 texturas MRT',
    summary:
      'Cada píxel del lienzo integra su propio rayo curvo en GPU. Para alcanzar 60 FPS sin recalcular el raymarching entero en cada cuadro cuando la cámara está quieta, el motor separa el trazado geométrico de la animación del plasma usando Multiple Render Targets.',
    formula: 'transferTarget (RGBA16F × 4) → plasmaAtlas (3D) → displayFragment → Bloom',
    formulaCaption:
      'Arquitectura de caché MRT en WebGL 2: la geometría relativista solo se traza cuando cambia la cámara o un parámetro físico.',
    diagram: 'pipeline',
    howItWorks: [
      '1. transferFragment (4 salidas MRT): integra la geodésica por pasos adaptativos y guarda en 4 texturas flotantes la intersección primaria del disco, la secundaria, el cielo de fondo / chorros polares y la profundidad normalizada.',
      '2. Caché inteligente (transferDirty): si no mueves la cámara ni cambias spin o lente, los 4 buffers reutilizan los impactos sin repetir el bucle pesado de raymarching.',
      '3. displayFragment + postproceso: muestrea un atlas 3D turbulento en movimiento continuo, calcula cuerpo negro + Doppler + modo de visión y escribe gl_FragDepth para ocluir mallas y trayectorias 3D de Three.js.',
    ],
    codeFiles: ['src/scene/BlackHoleEngine.ts', 'src/shaders/blackHoleShader.ts'],
    callout:
      'Al escribir gl_FragDepth desde el shader de pantalla, los rayos RK4, la sonda 3D y el paraboloide de Flamm desaparecen físicamente detrás de la sombra del agujero negro.',
    demo: {
      action: 'doppler-disco',
      label: 'Inspeccionar shader en acción',
    },
  },
  {
    id: 'comparador-split',
    tab: 'motor',
    kicker: 'Arquitectura WebGL 2 · 02',
    title: 'Comparador Schwarzschild vs Kerr en 1 solo contexto',
    summary:
      'Abrir dos contextos WebGL 2 simultáneos duplicaría VRAM y dispararía pérdidas de contexto en laptops o móviles. Por eso el comparador dividido evalúa ambas métricas dentro del mismo fragment shader según la coordenada horizontal vUv.x.',
    formula: 'metricAt(vUv.x) → { spin: a*_left ↔ a*_right, frameDrag }',
    formulaCaption:
      'Bifurcación en tiempo real por píxel dentro de una sola pasada MRT sin duplicar render targets ni compilaciones de shader.',
    howItWorks: [
      'A la izquierda del divisor (vUv.x < uSplit) el shader fija spin = 0 (sombra simétrica de Schwarzschild, horizonte en 1,00 rₛ).',
      'A la derecha del divisor el shader aplica spin = max(uSpin, 0,99) (arrastre de marco Kerr y asimetría Doppler pronunciada).',
      'Ambos lados comparten exactamente la misma cámara orbital y ángulo de inclinación para hacer una comparación científica justa.',
    ],
    codeFiles: ['src/shaders/blackHoleShader.ts', 'src/components/CompareOverlay.tsx', 'src/scene/BlackHoleEngine.ts'],
    callout:
      'Arrastra el divisor central para ver cómo el arrastre de marco desplaza la sombra hacia un lado al instante respecto a la solución estática de 1916.',
    demo: {
      action: 'compare-kerr',
      label: 'Abrir comparador Schwarzschild vs Kerr',
    },
  },
  {
    id: 'integrador-rk4',
    tab: 'motor',
    kicker: 'Simulación Híbrida · 03',
    title: 'Geodésicas RK4 en TypeScript y malla de Flamm 3D',
    summary:
      'Mientras la GPU traza millones de fotones de fondo, el núcleo TypeScript ejecuta un integrador Runge-Kutta de 4.º orden (RK4) con paso adaptativo h para calcular trayectorias exactas exportables en 3D y medir ángulos de deflexión y capturas.',
    formula: 'yₙ₊₁ = yₙ + (h/6)(k₁ + 2k₂ + 2k₃ + k₄)   ·   z(r) = 2√(rₛ(r − rₛ))',
    formulaCaption:
      'Paso Runge-Kutta 4 para geodésicas nulas/temporales junto al embudo espacial clásico del paraboloide de Flamm.',
    howItWorks: [
      'src/physics/relativity.ts integra fotones sin masa y determina con intersección analítica exacta en el último paso cuándo un rayo cruza el horizonte r₊.',
      'src/physics/probe.ts resuelve geodésicas temporales con masa, precesión perihelial, reloj propio τ(t) y tensor diferencial de marea.',
      'GeodesicLayer.ts convierte las curvas y la malla curva de Flamm en geometría Three.js compuesta sobre el mismo buffer de profundidad del shader.',
    ],
    codeFiles: ['src/physics/relativity.ts', 'src/physics/probe.ts', 'src/scene/GeodesicLayer.ts'],
    callout:
      'Activar la Malla 3D revela cómo la geometría ecuatorial se estira en un pozo parabólico conforme r se aproxima a rₛ.',
    demo: {
      action: 'flamm-grid',
      label: 'Activar malla de Flamm 3D',
    },
  },
  {
    id: 'sonificacion-enlaces',
    tab: 'motor',
    kicker: 'Instrumentación Web · 04',
    title: 'Sonificación Web Audio, postales PNG y URLs compartibles',
    summary:
      'El observatorio traduce magnitudes relativistas a estímulos auditivos y permite compartir o archivar exactamente la configuración física y cámara actual sin backend ni base de datos.',
    formula: 'f_audio ∝ (Δτ / Δt) · f₀   ·   ?preset=…&spin=…&inc=…',
    formulaCaption:
      'Síntesis procedural en tiempo real mediante osciladores Web Audio API y serialización determinista de parámetros en la URL.',
    howItWorks: [
      'RelativityAudio crea un dron subgrabe continuo y un metrónomo pulsado cuyo timbre y cadencia se comprimen o frenan según el radio y la dilatación temporal activa.',
      'captureSnapshot() compone en un canvas temporal el fotograma WebGL con una banda tipográfica de metadatos científicos (objeto, spin a* y filtro activo) para descarga en PNG.',
      'sceneUrl.ts codifica y valida en query params el preset, parámetros físicos, visión, malla, anotaciones y ángulos exactos de cámara.',
    ],
    codeFiles: ['src/audio/relativityAudio.ts', 'src/data/sceneUrl.ts', 'src/scene/BlackHoleEngine.ts'],
    callout:
      'Prueba el botón Compartir vista tras ajustar cualquier inclinación o filtro: otra persona abrirá exactamente el mismo encuadre relativista.',
    demo: {
      action: 'time-dilation',
      label: 'Probar telemetría y relojes en vivo',
    },
  },
]

export const GLOSSARY_TERMS: readonly GlossaryTerm[] = [
  {
    id: 'rs',
    term: 'Radio de Schwarzschild',
    symbol: 'rₛ = 2GM / c²',
    category: 'Física',
    definition:
      'Radio del horizonte de eventos de un agujero negro esférico sin rotación. En este simulador actúa como unidad base normalizada (rₛ = 1).',
    relation: 'Para el Sol sería ≈ 2,95 km; en Sagitario A* equivale a ≈ 12,25 millones de km.',
  },
  {
    id: 'rplus',
    term: 'Horizonte externo de Kerr',
    symbol: 'r₊',
    category: 'Física',
    definition:
      'Superficie límite sin retorno de un agujero negro en rotación. Se contrae al aumentar el giro a*, llegando a la mitad de rₛ en el caso extremo.',
    relation: 'r₊ = (rₛ / 2)(1 + √(1 − a*²))',
  },
  {
    id: 'isco',
    term: 'ISCO (Órbita estable más interna)',
    symbol: 'r_ISCO',
    category: 'Física',
    definition:
      'Distancia mínima donde una partícula con masa o elemento de gas del disco puede mantener una órbita circular estable sin caer directamente.',
    relation: '3,00 rₛ para Schwarzschild; desciende hacia 0,50 rₛ en Kerr prógrado.',
  },
  {
    id: 'photon-sphere',
    term: 'Esfera / órbita de fotones',
    symbol: 'r_fotón',
    category: 'Física',
    definition:
      'Cáscara esférica (1,50 rₛ sin giro) donde la gravedad curva la trayectoria de la luz en círculos cerrados pero inestables.',
    relation: 'Cualquier perturbación mínima hace que el fotón escape o caiga al horizonte.',
  },
  {
    id: 'impact-param',
    term: 'Parámetro de impacto crítico',
    symbol: 'b_c ≈ 2,598 rₛ',
    category: 'Física',
    definition:
      'Distancia perpendicular mínima desde la línea de visión hasta el centro que define el borde de la sombra oscura aparente del agujero negro.',
    relation: 'Todo fotón entrante con b < b_c resulta capturado aunque pase fuera de rₛ.',
  },
  {
    id: 'spin',
    term: 'Parámetro de spin adimensional',
    symbol: 'a* = Jc / GM²',
    category: 'Física',
    definition:
      'Medida normalizada de la velocidad angular de rotación de un agujero negro de Kerr, acotada físicamente entre 0 y 1.',
    relation: 'Produce arrastre del espacio-tiempo (frame dragging) y acerca la ISCO.',
  },
  {
    id: 'doppler',
    term: 'Beaming Doppler relativista',
    symbol: 'I_obs ∝ g³',
    category: 'Observación',
    definition:
      'Amplificación del brillo y desplazamiento hacia tonos blanco-azulados en el plasma del disco que se acerca al observador a fracción significativa de c.',
    relation: 'Responsable de la asimetría derecha/izquierda en los discos inclinados.',
  },
  {
    id: 'redshift',
    term: 'Corrimiento al rojo gravitacional',
    symbol: 'z = Δλ / λ',
    category: 'Física',
    definition:
      'Pérdida de energía (aumento de longitud de onda) que sufren los fotones al escalar hacia afuera desde un pozo gravitatorio profundo.',
    relation: 'Crece sin límite (z → ∞) cuando el emisor se aproxima a r₊.',
  },
  {
    id: 'time-dilation',
    term: 'Dilatación temporal gravitacional',
    symbol: 'Δτ / Δt',
    category: 'Física',
    definition:
      'Diferencia en el ritmo de paso del tiempo entre un reloj sometido a gravedad intensa (τ) y un observador lejano casi inercial (t).',
    relation: 'Δτ / Δt = √(1 − rₛ / r) en geometría estática.',
  },
  {
    id: 'rosette',
    term: 'Precesión en roseta',
    symbol: 'Δφ > 0',
    category: 'Física',
    definition:
      'Rotación progresiva del periastro de una órbita elíptica causada por la curvatura relativista; impide que la elipse cierre sobre sí misma.',
    relation: 'Mismo mecanismo observado en Mercurio, aquí amplificado decenas de grados por vuelta.',
  },
  {
    id: 'spaghettification',
    term: 'Espaguetificación por marea',
    symbol: 'a_marea = 2GMΔh / r³',
    category: 'Física',
    definition:
      'Estiramiento radial y compresión transversal provocados por el enorme gradiente gravitacional entre la cabeza y los pies de un cuerpo en caída.',
    relation: 'Más violenta en el horizonte de agujeros negros pequeños que en supermasivos.',
  },
  {
    id: 'flamm',
    term: 'Paraboloide de Flamm',
    symbol: 'z(r) = 2√(rₛ(r − rₛ))',
    category: 'Motor 3D',
    definition:
      'Inmersión isométrica 3D de un corte ecuatorial constante de Schwarzschild que ilustra cuánto aumenta la distancia radial propia cerca de rₛ.',
    relation: 'Visible en escena activando la capa Malla 3D.',
  },
  {
    id: 'eht',
    term: 'Radiointerferometría EHT (1,3 mm)',
    symbol: 'λ = 1,3 mm',
    category: 'Observación',
    definition:
      'Técnica VLBI del Event Horizon Telescope que combina radiotelescopios repartidos por la Tierra para alcanzar resolución de ~20 microsegundos de arco.',
    relation: 'Simulada en el filtro Radio EHT con convolución gaussiana de haz.',
  },
  {
    id: 'hawking',
    term: 'Temperatura de Hawking',
    symbol: 'T_H ∝ 1 / M',
    category: 'Física',
    definition:
      'Radiación térmica cuántica teórica asociada al horizonte de eventos; inversamente proporcional a la masa total del agujero negro.',
    relation: 'En objetos astrofísicos reales es billones de veces más fría que el fondo cósmico.',
  },
  {
    id: 'raymarching',
    term: 'Raymarching geodésico',
    symbol: 'GPU Stepper',
    category: 'Motor 3D',
    definition:
      'Algoritmo de renderizado que avanza paso a paso a lo largo de trayectorias curvas en cada píxel en lugar de trazar líneas rectas o triángulos clásicos.',
    relation: 'Permite doblar la vista del disco trasero y el fondo estelar sin deformar mallas.',
  },
  {
    id: 'mrt',
    term: 'MRT (Multiple Render Targets)',
    symbol: '4 × RGBA16F',
    category: 'Motor 3D',
    definition:
      'Capacidad de WebGL 2 para escribir en cuatro texturas de coma flotante en una sola pasada de shader, cacheando geometría mientras anima el plasma.',
    relation: 'Separa raymarching pesado del postproceso y el atlas 3D de turbulencia.',
  },
]

export const SHORTCUT_REFERENCE: readonly ShortcutItem[] = [
  { keys: 'G', action: 'Abrir o cerrar Guía', detail: 'Abre esta documentación científica y del motor 3D' },
  { keys: 'Espacio', action: 'Pausar / Reanudar', detail: 'Detiene o reactiva el flujo del plasma y la sonda' },
  { keys: 'R', action: 'Restablecer cámara', detail: 'Vuelve a la distancia e inclinación del escenario activo' },
  { keys: 'F', action: 'Disparar fotones', detail: 'Lanza el abanico de 7 geodésicas nulas con b crítico' },
  { keys: 'H', action: 'Modo cine', detail: 'Oculta toda la interfaz HUD para observación limpia' },
  { keys: '← / →', action: 'Capítulos del recorrido', detail: 'Navega entre los 6 capítulos cuando el tour está abierto' },
  { keys: 'Esc', action: 'Cerrar panel activo', detail: 'Cierra la guía, tarjetas, cajones o el modo cine' },
  { keys: 'Arrastrar / Rueda', action: 'Orbitar y hacer zoom', detail: 'Rota inclinación/azimut y varía distancia en unidades rₛ' },
]

function normalizeSearch(value: string) {
  return value
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
}

export function filterGlossary(
  query: string,
  category: 'Todos' | GlossaryCategory = 'Todos',
): GlossaryTerm[] {
  const needle = normalizeSearch(query)
  return GLOSSARY_TERMS.filter((entry) => {
    if (category !== 'Todos' && entry.category !== category) return false
    if (!needle) return true
    const haystack = normalizeSearch(
      `${entry.term} ${entry.symbol} ${entry.definition} ${entry.relation} ${entry.category}`,
    )
    return haystack.includes(needle)
  })
}

export function buildLiveSnapshot(
  presetName: string,
  settings: PhysicalSettings,
  probeRadius: number,
): LivePhysicsSnapshot {
  const safeRadius = Math.max(probeRadius, 1.01)
  const dilation = timeDilationFactor(safeRadius)
  const redshift = gravitationalRedshift(safeRadius)
  return {
    presetName,
    massLabel: `${scientific(settings.mass, 2)} M☉`,
    spinLabel: `a* = ${numberEs(settings.spin, 3)}`,
    schwarzschildKm: `${scientific(schwarzschildRadiusKm(settings.mass), 2)} km`,
    horizonRatio: `${numberEs(kerrHorizonRatio(settings.spin), 3)} rₛ`,
    iscoRatio: `${numberEs(progradeIscoRatio(settings.spin), 2)} rₛ`,
    photonRatio: `${numberEs(photonSphereRatio(settings.spin), 2)} rₛ`,
    criticalImpact: `${numberEs(criticalImpactParameter(settings.spin), 2)} rₛ`,
    clockRate: `${numberEs(dilation * 100, 1)}% (${numberEs(safeRadius, 2)} rₛ)`,
    redshiftZ: `z = ${numberEs(redshift, 3)}`,
    hawkingK: `${scientific(hawkingTemperatureK(settings.mass), 2)} K`,
  }
}
