import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ToqueNoReact, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { cameraDoCanvas } from '../../lib/canhao/cameraDoMapa'
import type { Camera } from '../../lib/canhao/desenhoDoTiro'
import { caixaDaForma, CANTOS_DA_AREA, type CantoDaArea, comFormaEsticada, comFormaMovida, formaDoArrasto } from '../../regras/atmosfera/raiosNaArea'
import { useMapStore } from '../../stores/mapStore'
import { useRaiosNaAreaStore } from '../../stores/raiosNaAreaStore'
import type { RegionPoint } from '../../types/map'
import type { AreaDeRaios, FormaDaArea } from '../../types/mapa/raiosNaArea'
import { IconeDeRaio } from './IconeDeRaio'
import './raiosNaArea.css'

const MAPA_DO_MESTRE = '.lb-editor__canvas canvas[data-camera]'
const NOME_DO_CANTO: Readonly<Record<string, string>> = { '0,0': 'de cima à esquerda', '1,0': 'de cima à direita', '1,1': 'de baixo à direita', '0,1': 'de baixo à esquerda' }
const SETAS: Readonly<Record<string, readonly [number, number]>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

/** O que uma alça faz com a forma: levar a área inteira, ou puxar um canto. */
type Puxada = (forma: FormaDaArea, de: RegionPoint, ate: RegionPoint) => FormaDaArea

/**
 * AS ÁREAS DE RAIOS NO MAPA DO MESTRE (31/12/2026): o contorno de cada uma, a etiqueta com o Parar e, na escolhida, os cantos que mudam o tamanho.
 * É tela por cima do mapa, presa à câmera que ele publica: não entra na imagem exportada, no conta-gotas nem em nada que a jogadora recebe.
 */
export function AreasDeRaiosNoMapa() {
  const tem = useMapStore((s) => (s.map.areasDeRaios?.length ?? 0) > 0)
  const naMao = useRaiosNaAreaStore((s) => s.naMao !== null)
  return tem || naMao ? <PorCimaDoMapa /> : null
}

/** O canvas do mapa. A cena que abre já com áreas monta esta tela antes de ele existir: procura a cada quadro até achar. */
function useCanvasDoMapa(): HTMLElement | null {
  const [alvo, setAlvo] = useState<HTMLElement | null>(null)
  useEffect(() => {
    let quadro = 0
    const procurar = (): void => {
      const achado = document.querySelector<HTMLElement>(MAPA_DO_MESTRE)
      if (achado === null) quadro = requestAnimationFrame(procurar)
      else setAlvo(achado)
    }
    procurar()
    return () => cancelAnimationFrame(quadro)
  }, [])
  return alvo
}

/** A câmera de agora. Cada mudança dela refaz só estas poucas peças. */
function useCamera(alvo: HTMLElement | null): Camera | null {
  const [camera, setCamera] = useState<Camera | null>(null)
  useEffect(() => {
    if (alvo === null) return undefined
    const seguir = (): void => setCamera(cameraDoCanvas(alvo))
    seguir()
    const vigia = new MutationObserver(seguir)
    vigia.observe(alvo, { attributes: true, attributeFilter: ['data-camera'] })
    return () => vigia.disconnect()
  }, [alvo])
  return camera
}

/** Da tela para o mundo, pela câmera do instante: a roda do mouse pode aproximar o mapa no meio do arrasto. */
function noMundo(alvo: HTMLElement, evento: { readonly clientX: number; readonly clientY: number }): RegionPoint | null {
  const camera = cameraDoCanvas(alvo)
  if (camera === null) return null
  const { left, top } = alvo.getBoundingClientRect()
  return { x: (evento.clientX - left - camera.x) / camera.escala, y: (evento.clientY - top - camera.y) / camera.escala }
}

function PorCimaDoMapa() {
  const alvo = useCanvasDoMapa()
  const camera = useCamera(alvo)
  const areas = useMapStore((s) => s.map.areasDeRaios)
  const piso = useMapStore((s) => s.pisoAtivo)
  useTracoNoMapa(alvo)
  if (alvo === null || alvo.parentElement === null || camera === null) return null
  return createPortal(
    <div className="lb-area-raios">
      {(areas ?? []).map((area, i) => ((area.piso ?? 0) === piso ? <Area key={area.id} area={area} nome={`Área ${i + 1}`} alvo={alvo} camera={camera} /> : null))}
      <Traco camera={camera} />
    </div>,
    alvo.parentElement,
  )
}

/**
 * O traço da área nova: quem o começa é o aperto no mapa (`pixi/raioGesture.ts`, que já deixa o espaço e o botão do meio andarem com a vista);
 * daqui ele segue o ponteiro até soltar, mesmo fora do mapa. Esc desiste.
 */
function useTracoNoMapa(alvo: HTMLElement | null): void {
  const tracando = useRaiosNaAreaStore((s) => s.traco !== null)
  const naMao = useRaiosNaAreaStore((s) => s.naMao !== null)
  useEffect(() => {
    if (alvo === null || !tracando) return undefined
    const { seguirTraco, soltarTraco } = useRaiosNaAreaStore.getState()
    const mover = (evento: PointerEvent): void => {
      const ponto = noMundo(alvo, evento)
      if (ponto !== null) seguirTraco(ponto)
    }
    const soltar = (evento: PointerEvent): void => {
      mover(evento)
      soltarTraco()
    }
    window.addEventListener('pointermove', mover)
    window.addEventListener('pointerup', soltar)
    return () => {
      window.removeEventListener('pointermove', mover)
      window.removeEventListener('pointerup', soltar)
    }
  }, [alvo, tracando])
  useEffect(() => {
    if (alvo === null || !naMao) return undefined
    const mapa = alvo.parentElement
    if (mapa !== null) mapa.dataset.raioNaMao = 'sim'
    const desistir = (evento: globalThis.KeyboardEvent): void => {
      if (evento.key === 'Escape') useRaiosNaAreaStore.getState().largarTraco()
    }
    window.addEventListener('keydown', desistir)
    return () => {
      window.removeEventListener('keydown', desistir)
      delete mapa?.dataset.raioNaMao
    }
  }, [alvo, naMao])
}

function Traco({ camera }: { camera: Camera }) {
  const traco = useRaiosNaAreaStore((s) => s.traco)
  const naMao = useRaiosNaAreaStore((s) => s.naMao)
  if (traco === null || naMao === null || traco.length < 2) return null
  return <Contorno forma={formaDoArrasto(naMao, traco)} camera={camera} estado="nova" />
}

function Contorno({ forma, camera: { x, y, escala }, estado }: { forma: FormaDaArea; camera: Camera; estado: 'nova' | 'parada' | 'chovendo' }) {
  const props = { className: 'lb-area-raios__contorno', 'data-estado': estado } as const
  return (
    <svg className="lb-area-raios__desenho" aria-hidden="true" focusable="false">
      {forma.tipo === 'circulo' ? (
        <circle {...props} cx={x + forma.x * escala} cy={y + forma.y * escala} r={forma.raio * escala} />
      ) : forma.tipo === 'mao' ? (
        <polygon {...props} points={forma.pontos.map((p) => `${x + p.x * escala},${y + p.y * escala}`).join(' ')} />
      ) : (
        <rect {...props} x={x + forma.x * escala} y={y + forma.y * escala} width={forma.largura * escala} height={forma.altura * escala} />
      )}
    </svg>
  )
}

function Area({ area, nome, alvo, camera }: { area: AreaDeRaios; nome: string; alvo: HTMLElement; camera: Camera }) {
  const mapId = useMapStore((s) => s.map.id)
  const grid = useMapStore((s) => s.map.grid)
  const chovendo = useRaiosNaAreaStore((s) => s.chovendo.some((c) => c.mapId === mapId && c.areaId === area.id))
  const escolhida = useRaiosNaAreaStore((s) => s.escolhida === area.id)
  const { escolher, comecar, parar } = useRaiosNaAreaStore.getState()
  /** A forma durante o arrasto: o mapa só muda ao soltar, num passo do Ctrl+Z. */
  const [naMao, setNaMao] = useState<FormaDaArea | null>(null)
  const forma = naMao ?? area.forma
  const caixa = caixaDaForma(forma)
  const gravar = (nova: FormaDaArea): void => useMapStore.getState().mudarAreasDeRaios((antes) => antes.map((a) => (a.id === area.id ? { ...a, forma: nova } : a)))
  const comum = { alvo, forma: area.forma, grid, mostrar: setNaMao, gravar, pegar: () => escolher(area.id) }
  const mover: Puxada = (f, de, ate) => comFormaMovida(f, ate.x - de.x, ate.y - de.y)
  return (
    <>
      <Contorno forma={forma} camera={camera} estado={chovendo ? 'chovendo' : 'parada'} />
      <div className="lb-area-raios__etiqueta" data-chovendo={chovendo || undefined} style={{ transform: `translate(${camera.x + (caixa.x + caixa.largura / 2) * camera.escala}px, ${camera.y + caixa.y * camera.escala}px) translate(-50%, calc(-100% - 8px))` }}>
        <Alca {...comum} className="lb-area-raios__mover" nome={`Mover a ${nome}`} puxar={mover} onde={() => ({ x: caixa.x, y: caixa.y })}>
          <svg width="10" height="14" viewBox="0 0 10 14" aria-hidden="true" focusable="false"><path d="M2 2h2v2H2zm4 0h2v2H6zM2 6h2v2H2zm4 0h2v2H6zM2 10h2v2H2zm4 0h2v2H6z" fill="currentColor" /></svg>
          <span>{nome}</span>
        </Alca>
        <button type="button" className="lb-area-raios__liga" aria-label={chovendo ? `Parar os raios da ${nome}` : `Começar os raios da ${nome}`} onClick={() => (chovendo ? parar(mapId, area.id) : comecar(mapId, area))}>
          {chovendo ? <span className="lb-area-raios__quadrado" aria-hidden="true" /> : <IconeDeRaio />}
          {chovendo ? 'Parar' : 'Começar'}
        </button>
      </div>
      {escolhida &&
        CANTOS_DA_AREA.map((canto) => {
          const ponto = { x: caixa.x + canto[0] * caixa.largura, y: caixa.y + canto[1] * caixa.altura }
          return (
            <Alca
              key={canto.join()}
              {...comum}
              className="lb-area-raios__canto"
              cursor={canto[0] === canto[1] ? 'nwse-resize' : 'nesw-resize'}
              nome={`Mudar o tamanho da ${nome}, canto ${NOME_DO_CANTO[canto.join()]}`}
              puxar={peloCanto(canto, grid)}
              onde={() => ponto}
              em={{ x: camera.x + ponto.x * camera.escala, y: camera.y + ponto.y * camera.escala }}
            />
          )
        })}
    </>
  )
}

const peloCanto = (canto: CantoDaArea, grid: number): Puxada => (forma, _de, ate) => comFormaEsticada(forma, canto, ate, grid)

interface AlcaProps {
  readonly alvo: HTMLElement
  readonly forma: FormaDaArea
  readonly grid: number
  readonly className: string
  readonly nome: string
  readonly cursor?: string
  readonly puxar: Puxada
  /** De onde as setas partem, em px de mundo. */
  readonly onde: () => RegionPoint
  /** Onde ela fica na tela; ausente = onde o CSS a põe. */
  readonly em?: RegionPoint
  readonly mostrar: (forma: FormaDaArea | null) => void
  readonly gravar: (forma: FormaDaArea) => void
  readonly pegar: () => void
  readonly children?: ReactNode
}

/** Uma alça: arrasta com o ponteiro, anda uma casa por seta, e Esc no meio do arrasto devolve a forma. */
function Alca({ alvo, forma, grid, className, nome, cursor, puxar, onde, em, mostrar, gravar, pegar, children }: AlcaProps) {
  const arrasto = useRef<{ readonly dedo: number; readonly de: RegionPoint; ultima: FormaDaArea | null } | null>(null)
  const largar = (): void => {
    arrasto.current = null
    mostrar(null)
  }
  const apertar = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    if (evento.button !== 0 || arrasto.current !== null) return
    const de = noMundo(alvo, evento)
    pegar()
    if (de === null) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arrasto.current = { dedo: evento.pointerId, de, ultima: null }
  }
  const mover = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    const { current: a } = arrasto
    const ate = a === null || a.dedo !== evento.pointerId ? null : noMundo(alvo, evento)
    if (a === null || ate === null) return
    a.ultima = puxar(forma, a.de, ate)
    mostrar(a.ultima)
  }
  const soltar = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    const { current: a } = arrasto
    if (a === null || a.dedo !== evento.pointerId) return
    if (a.ultima !== null) gravar(a.ultima)
    largar()
  }
  const teclar = (evento: KeyboardEvent<HTMLButtonElement>): void => {
    if (evento.key === 'Escape' && arrasto.current !== null) {
      evento.stopPropagation()
      largar()
      return
    }
    const seta = SETAS[evento.key]
    if (seta === undefined) return
    // A seta no mapa anda com a ficha escolhida: aqui ela é da alça.
    evento.preventDefault()
    evento.stopPropagation()
    const de = onde()
    gravar(puxar(forma, de, { x: de.x + seta[0] * grid, y: de.y + seta[1] * grid }))
  }
  return (
    <button
      type="button"
      className={className}
      aria-label={nome}
      style={{ cursor, ...(em === undefined ? {} : { transform: `translate(${em.x}px, ${em.y}px) translate(-50%, -50%)` }) }}
      onPointerDown={apertar}
      onPointerMove={mover}
      onPointerUp={soltar}
      onPointerCancel={largar}
      onClick={pegar}
      onKeyDown={teclar}
    >
      {children}
    </button>
  )
}
