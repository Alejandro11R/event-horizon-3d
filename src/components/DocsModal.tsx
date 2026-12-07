import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Atom,
  BookOpen,
  BookText,
  Compass,
  Cpu,
  FileCode2,
  Keyboard,
  Play,
  Search,
  Sparkles,
  X,
} from 'lucide-react'
import type { PhysicalSettings } from '../data/presets'
import {
  buildLiveSnapshot,
  DOC_TOPICS,
  filterGlossary,
  SHORTCUT_REFERENCE,
  type DocDemoAction,
  type DocDiagramId,
  type DocTabId,
  type GlossaryCategory,
} from '../data/documentation'

interface Props {
  open: boolean
  close: () => void
  presetName: string
  settings: PhysicalSettings
  probeRadius: number
  runDemo: (action: DocDemoAction) => void
}

const CATEGORIES: readonly ('Todos' | GlossaryCategory)[] = [
  'Todos',
  'Física',
  'Observación',
  'Motor 3D',
]

function TopicDiagram({ id }: { id: DocDiagramId }) {
  if (id === 'zones') {
    return (
      <figure className="docs-diagram" aria-label="Diagrama radial de zonas del agujero negro">
        <svg viewBox="0 0 640 176" role="img" aria-label="Horizonte, esfera de fotones, sombra e ISCO">
          <defs>
            <radialGradient id="doc-shadow-grad" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#05070B" />
              <stop offset="68%" stopColor="#05070B" />
              <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.22" />
            </radialGradient>
          </defs>
          <rect x="0" y="0" width="640" height="176" rx="8" fill="#070B12" stroke="#22303C" />
          <line x1="68" y1="86" x2="616" y2="86" stroke="#263544" strokeDasharray="3 4" />
          <circle cx="102" cy="86" r="54" fill="none" stroke="#F59E0B" strokeOpacity="0.38" strokeDasharray="4 4" />
          <circle cx="102" cy="86" r="37" fill="none" stroke="#38BDF8" strokeOpacity="0.7" />
          <circle cx="102" cy="86" r="23" fill="url(#doc-shadow-grad)" stroke="#F43F5E" strokeWidth="1.5" />
          <circle cx="102" cy="86" r="4" fill="#F43F5E" />

          <g fill="#E2E8F0" fontSize="11" fontFamily="JetBrains Mono, monospace">
            <line x1="125" y1="86" x2="180" y2="34" stroke="#F43F5E" strokeOpacity="0.7" />
            <text x="188" y="38" fill="#FDA4AF">r₊ / rₛ · Horizonte de eventos (sin retorno)</text>

            <line x1="139" y1="86" x2="205" y2="66" stroke="#38BDF8" strokeOpacity="0.7" />
            <text x="213" y="70" fill="#BAE6FD">1,50 rₛ · Esfera de fotones (órbitas inestables)</text>

            <line x1="156" y1="86" x2="225" y2="106" stroke="#F59E0B" strokeOpacity="0.7" />
            <text x="233" y="110" fill="#FDE68A">b_c ≈ 2,60 rₛ · Borde aparente de la sombra</text>

            <circle cx="240" cy="86" r="4.5" fill="#34D399" />
            <line x1="240" y1="86" x2="240" y2="144" stroke="#34D399" strokeOpacity="0.65" />
            <text x="252" y="148" fill="#A7F3D0">r_ISCO · Órbita estable interior (0,5–3 rₛ)</text>
          </g>
        </svg>
        <figcaption>Escala radial normalizada a rₛ = 1 (Schwarzschild como referencia).</figcaption>
      </figure>
    )
  }

  if (id === 'lensing') {
    return (
      <figure className="docs-diagram" aria-label="Diagrama de deflexión gravitacional de fotones">
        <svg viewBox="0 0 640 184" role="img" aria-label="Rayos deflectados, anillo crítico y rayos capturados">
          <rect x="0" y="0" width="640" height="184" rx="8" fill="#070B12" stroke="#22303C" />
          <circle cx="388" cy="96" r="24" fill="#05070B" stroke="#F43F5E" strokeWidth="1.5" />
          <circle cx="388" cy="96" r="36" fill="none" stroke="#38BDF8" strokeOpacity="0.45" strokeDasharray="3 3" />
          {/* Rayo deflectado superior */}
          <path d="M 36 42 Q 380 34 606 78" fill="none" stroke="#34D399" strokeWidth="2" />
          {/* Rayo anillo critico */}
          <path
            d="M 36 80 C 260 76, 336 56, 388 60 C 430 64, 434 128, 384 132 C 344 134, 340 66, 404 62 C 470 58, 530 46, 606 42"
            fill="none"
            stroke="#F59E0B"
            strokeWidth="2"
          />
          {/* Rayo capturado */}
          <path d="M 36 122 Q 280 122 370 100" fill="none" stroke="#F43F5E" strokeWidth="2" />
          <g fontSize="11" fontFamily="JetBrains Mono, monospace">
            <text x="36" y="25" fill="#A7F3D0">b &gt; b_c · Fotón deflectado</text>
            <text x="36" y="65" fill="#FDE68A">b ≈ b_c · Anillo de fotones (múltiples vueltas)</text>
            <text x="36" y="156" fill="#FDA4AF">b &lt; b_c · Fotón capturado en r₊</text>
          </g>
        </svg>
        <figcaption>Clasificación de trayectorias según su parámetro de impacto b respecto a b_c.</figcaption>
      </figure>
    )
  }

  if (id === 'tidal') {
    return (
      <figure className="docs-diagram" aria-label="Diagrama de mareas gravitacionales y espaguetificación">
        <svg viewBox="0 0 640 156" role="img" aria-label="Deformación progresiva de la sonda hacia el horizonte">
          <rect x="0" y="0" width="640" height="156" rx="8" fill="#070B12" stroke="#22303C" />
          <path d="M 555 18 C 520 46, 520 110, 555 138 L 620 138 L 620 18 Z" fill="#05070B" stroke="#F43F5E" strokeWidth="1.5" />
          <text x="536" y="82" fill="#FDA4AF" fontSize="11" fontFamily="JetBrains Mono, monospace">r₊</text>

          {/* Sonda lejos */}
          <rect x="78" y="69" width="22" height="14" rx="5" fill="#34D399" fillOpacity="0.28" stroke="#34D399" strokeWidth="1.5" />
          <text x="58" y="106" fill="#A7F3D0" fontSize="10.5" fontFamily="JetBrains Mono, monospace">Lejos: nominal</text>

          {/* Sonda intermedia */}
          <rect x="236" y="71" width="44" height="10" rx="5" fill="#F59E0B" fillOpacity="0.32" stroke="#F59E0B" strokeWidth="1.5" />
          <text x="206" y="106" fill="#FDE68A" fontSize="10.5" fontFamily="JetBrains Mono, monospace">Tensión extrema</text>

          {/* Sonda estirada */}
          <rect x="392" y="73" width="88" height="6" rx="3" fill="#F43F5E" fillOpacity="0.4" stroke="#F43F5E" strokeWidth="1.5" />
          <text x="380" y="106" fill="#FDA4AF" fontSize="10.5" fontFamily="JetBrains Mono, monospace">Espaguetificación · a_marea ∝ 1/r³</text>
        </svg>
        <figcaption>La aceleración diferencial estira radialmente la sonda mientras comprime sus flancos.</figcaption>
      </figure>
    )
  }

  return (
    <figure className="docs-diagram" aria-label="Pipeline de renderizado MRT en WebGL 2">
      <svg viewBox="0 0 640 162" role="img" aria-label="Cuatro etapas del motor híbrido GLSL y Three.js">
        <rect x="0" y="0" width="640" height="162" rx="8" fill="#070B12" stroke="#22303C" />
        <g fontFamily="JetBrains Mono, monospace" fontSize="10.5">
          <rect x="18" y="34" width="132" height="86" rx="6" fill="#0F1722" stroke="#38BDF8" strokeOpacity="0.7" />
          <text x="30" y="56" fill="#7DD3FC" fontWeight="600">1. transferFrag</text>
          <text x="30" y="75" fill="#CBD5E1">Raymarching RK2/4</text>
          <text x="30" y="92" fill="#94A3B8">Solo si cámara o</text>
          <text x="30" y="106" fill="#94A3B8">física cambian</text>

          <path d="M 152 77 L 172 77" stroke="#38BDF8" strokeWidth="1.5" />

          <rect x="174" y="34" width="134" height="86" rx="6" fill="#131B24" stroke="#F59E0B" strokeOpacity="0.7" />
          <text x="186" y="56" fill="#FCD34D" fontWeight="600">2. 4× MRT Buffer</text>
          <text x="186" y="75" fill="#CBD5E1">Disco 1° y 2°</text>
          <text x="186" y="92" fill="#94A3B8">Cielo, jets y</text>
          <text x="186" y="106" fill="#94A3B8">profundidad z</text>

          <path d="M 310 77 L 330 77" stroke="#F59E0B" strokeWidth="1.5" />

          <rect x="332" y="34" width="136" height="86" rx="6" fill="#101B1D" stroke="#34D399" strokeOpacity="0.7" />
          <text x="344" y="56" fill="#6EE7B7" fontWeight="600">3. displayFrag</text>
          <text x="344" y="75" fill="#CBD5E1">Plasma 3D + Planck</text>
          <text x="344" y="92" fill="#94A3B8">Doppler + EHT +</text>
          <text x="344" y="106" fill="#94A3B8">gl_FragDepth</text>

          <path d="M 470 77 L 490 77" stroke="#34D399" strokeWidth="1.5" />

          <rect x="492" y="34" width="130" height="86" rx="6" fill="#18131B" stroke="#E2E8F0" strokeOpacity="0.45" />
          <text x="504" y="56" fill="#F1F5F9" fontWeight="600">4. Composición</text>
          <text x="504" y="75" fill="#CBD5E1">Líneas RK4 / Sonda</text>
          <text x="504" y="92" fill="#94A3B8">Malla de Flamm +</text>
          <text x="504" y="106" fill="#94A3B8">UnrealBloomPass</text>
        </g>
      </svg>
      <figcaption>Un solo contexto WebGL 2 combina trazado geodésico offscreen, animación de plasma y mallas 3D con oclusión por profundidad.</figcaption>
    </figure>
  )
}

export function DocsModal({ open, close, presetName, settings, probeRadius, runDemo }: Props) {
  const [tab, setTab] = useState<DocTabId>('fisica')
  const [selectedTopicId, setSelectedTopicId] = useState<string>(DOC_TOPICS[0].id)
  const [query, setQuery] = useState('')
  const [category, setCategory] = useState<'Todos' | GlossaryCategory>('Todos')
  const closeRef = useRef<HTMLButtonElement>(null)
  const articleRef = useRef<HTMLElement>(null)

  useEffect(() => {
    if (open) {
      closeRef.current?.focus({ preventScroll: true })
    }
  }, [open])

  useEffect(() => {
    articleRef.current?.scrollTo({ top: 0 })
  }, [selectedTopicId, tab])

  const tabTopics = useMemo(
    () => (tab === 'glosario' ? [] : DOC_TOPICS.filter((topic) => topic.tab === tab)),
    [tab],
  )

  const activeTopic = useMemo(() => {
    if (tab === 'glosario') return DOC_TOPICS[0]
    return tabTopics.find((item) => item.id === selectedTopicId) ?? tabTopics[0] ?? DOC_TOPICS[0]
  }, [selectedTopicId, tab, tabTopics])

  const liveSnapshot = useMemo(
    () => buildLiveSnapshot(presetName, settings, probeRadius),
    [presetName, probeRadius, settings],
  )

  const glossaryItems = useMemo(() => filterGlossary(query, category), [category, query])

  if (!open) return null

  const selectTab = (nextTab: DocTabId) => {
    setTab(nextTab)
    if (nextTab !== 'glosario') {
      const first = DOC_TOPICS.find((t) => t.tab === nextTab)
      if (first) setSelectedTopicId(first.id)
    }
  }

  return (
    <div
      className="docs-backdrop"
      role="presentation"
      onClick={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section
        id="docs-modal"
        className="docs-modal glass"
        role="dialog"
        aria-modal="true"
        aria-labelledby="docs-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <header className="docs-header">
          <div className="docs-title-group">
            <span className="docs-kicker">
              <BookOpen size={14} aria-hidden="true" />
              DOCUMENTACIÓN CIENTÍFICA Y ARQUITECTURA 3D
            </span>
            <h2 id="docs-modal-title">Cómo funciona EVENT//HORIZON 3D</h2>
          </div>
          <button
            ref={closeRef}
            type="button"
            className="docs-close"
            onClick={close}
            aria-label="Cerrar documentación"
            title="Cerrar [Esc]"
          >
            <X size={16} />
            <span>Cerrar</span>
            <kbd>Esc</kbd>
          </button>
        </header>

        <div className="docs-live-strip" aria-label="Parámetros relativistas del objeto activo">
          <div className="docs-live-badge">
            <Sparkles size={13} aria-hidden="true" />
            <span>En observación:</span>
            <strong>{liveSnapshot.presetName}</strong>
            <small>
              {liveSnapshot.massLabel} · {liveSnapshot.spinLabel}
            </small>
          </div>
          <dl className="docs-live-metrics">
            <div>
              <dt>rₛ real</dt>
              <dd>{liveSnapshot.schwarzschildKm}</dd>
            </div>
            <div>
              <dt>Horizonte r₊</dt>
              <dd>{liveSnapshot.horizonRatio}</dd>
            </div>
            <div>
              <dt>ISCO</dt>
              <dd>{liveSnapshot.iscoRatio}</dd>
            </div>
            <div>
              <dt>Sombra b_c</dt>
              <dd>{liveSnapshot.criticalImpact}</dd>
            </div>
            <div>
              <dt>Reloj propio</dt>
              <dd>{liveSnapshot.clockRate}</dd>
            </div>
          </dl>
        </div>

        <nav className="docs-tabs" aria-label="Secciones de documentación">
          <button
            type="button"
            className={tab === 'fisica' ? 'active' : undefined}
            aria-pressed={tab === 'fisica'}
            onClick={() => selectTab('fisica')}
          >
            <Atom size={15} aria-hidden="true" />
            <span>Física relativista</span>
            <small>6 temas</small>
          </button>
          <button
            type="button"
            className={tab === 'motor' ? 'active' : undefined}
            aria-pressed={tab === 'motor'}
            onClick={() => selectTab('motor')}
          >
            <Cpu size={15} aria-hidden="true" />
            <span>Motor 3D y GLSL</span>
            <small>4 módulos</small>
          </button>
          <button
            type="button"
            className={tab === 'glosario' ? 'active' : undefined}
            aria-pressed={tab === 'glosario'}
            onClick={() => selectTab('glosario')}
          >
            <BookText size={15} aria-hidden="true" />
            <span>Glosario y atajos</span>
            <small>{glossaryItems.length}</small>
          </button>
        </nav>

        {tab === 'glosario' ? (
          <div className="docs-glossary-view">
            <div className="docs-glossary-controls">
              <label className="docs-search">
                <Search size={15} aria-hidden="true" />
                <input
                  type="search"
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Buscar término, símbolo (ISCO, b_c, MRT, Doppler...)"
                  aria-label="Buscar en el glosario relativista"
                />
              </label>
              <div className="docs-category-filters" role="group" aria-label="Filtrar por categoría">
                {CATEGORIES.map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    aria-pressed={category === cat}
                    onClick={() => setCategory(cat)}
                  >
                    {cat}
                  </button>
                ))}
              </div>
            </div>

            <div className="docs-glossary-scroll">
              <div className="docs-glossary-grid">
                {glossaryItems.length > 0 ? (
                  glossaryItems.map((item) => (
                    <article key={item.id} className="docs-glossary-card">
                      <div className="docs-glossary-top">
                        <span className="docs-glossary-symbol">{item.symbol}</span>
                        <span className="docs-glossary-tag">{item.category}</span>
                      </div>
                      <h3>{item.term}</h3>
                      <p>{item.definition}</p>
                      <small>{item.relation}</small>
                    </article>
                  ))
                ) : (
                  <div className="docs-empty-state">
                    No se encontraron términos para «{query}». Prueba con «horizonte», «Doppler» o «MRT».
                  </div>
                )}
              </div>

              <div className="docs-shortcuts-panel">
                <h3>
                  <Keyboard size={15} aria-hidden="true" />
                  Controles y atajos del observatorio
                </h3>
                <div className="docs-shortcuts-grid">
                  {SHORTCUT_REFERENCE.map((shortcut) => (
                    <div key={shortcut.keys} className="docs-shortcut-item">
                      <kbd>{shortcut.keys}</kbd>
                      <div>
                        <strong>{shortcut.action}</strong>
                        <span>{shortcut.detail}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="docs-split-body">
            <aside className="docs-sidebar" aria-label="Lista de temas">
              {tabTopics.map((topic) => (
                <button
                  key={topic.id}
                  type="button"
                  className={activeTopic.id === topic.id ? 'active' : undefined}
                  aria-current={activeTopic.id === topic.id ? 'true' : undefined}
                  onClick={() => setSelectedTopicId(topic.id)}
                >
                  <small>{topic.kicker}</small>
                  <strong>{topic.title}</strong>
                </button>
              ))}
            </aside>

            <article ref={articleRef} className="docs-article">
              <div className="docs-article-kicker">{activeTopic.kicker}</div>
              <h3>{activeTopic.title}</h3>
              <p className="docs-lead">{activeTopic.summary}</p>

              <div className="docs-formula-box">
                <code>{activeTopic.formula}</code>
                <p>{activeTopic.formulaCaption}</p>
              </div>

              {activeTopic.diagram && <TopicDiagram id={activeTopic.diagram} />}

              <div className="docs-section-block">
                <h4>
                  <Compass size={14} aria-hidden="true" />
                  Cómo se calcula y visualiza aquí
                </h4>
                <ul>
                  {activeTopic.howItWorks.map((point) => (
                    <li key={point}>{point}</li>
                  ))}
                </ul>
              </div>

              <div className="docs-callout">{activeTopic.callout}</div>

              <div className="docs-article-footer">
                <div className="docs-code-files" aria-label="Módulos fuente relacionados">
                  <FileCode2 size={14} aria-hidden="true" />
                  {activeTopic.codeFiles.map((file) => (
                    <code key={file}>{file}</code>
                  ))}
                </div>
                <div className="docs-demo-actions">
                  <button
                    type="button"
                    className="docs-demo-btn primary"
                    onClick={() => runDemo(activeTopic.demo.action)}
                  >
                    <Play size={14} aria-hidden="true" />
                    <span>{activeTopic.demo.label}</span>
                  </button>
                  {activeTopic.secondaryDemo && (
                    <button
                      type="button"
                      className="docs-demo-btn secondary"
                      onClick={() => runDemo(activeTopic.secondaryDemo!.action)}
                    >
                      <Play size={14} aria-hidden="true" />
                      <span>{activeTopic.secondaryDemo.label}</span>
                    </button>
                  )}
                </div>
              </div>
            </article>
          </div>
        )}
      </section>
    </div>
  )
}
