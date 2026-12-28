import { useCallback, useLayoutEffect, useRef, type CSSProperties, type JSX, type ReactNode } from 'react'
import { maquinaVazia } from '../../../regras/cassino/pachinko/maquina'
import { ALTURA as ALTURA_DA_MESA, LARGURA as LARGURA_DA_MESA } from '../../../regras/cassino/pachinko/mesa'
import { escolhasDoPachinko } from '../../../regras/cassino/pachinko/opcoes'
import { ALTURA, Degrades, LARGURA, Lampadas, naReta, type LugarDaFesta } from '../tela/corpos'
import { ANTES_DO_PRIMEIRO_GIRO } from './cena'
import { pintarMesaParada } from './desenhoDaMesa'
import { criarPintura, pontosPorUnidade } from './pintura'

/**
 * O CORPO DO PACHINKO: a máquina do mapa (`maquinaDePachinko`) vista de perto, com a caixa de aço, as luzes douradas dos lados, o
 * vidro azul no meio, a bandeja de bolas e a base de madeira. A mesa são dois canvas dentro do vidro: a parada, daqui, e a que se
 * mexe, que vem por `children`.
 */

/** Onde o vidro fica no corpo: uma unidade da mesa é uma do desenho. */
const MESA = { x: 140, y: 46 } as const
export const MEDIDAS_DO_PACHINKO: LugarDaFesta = {
  vidro: { x: MESA.x, y: MESA.y, w: LARGURA_DA_MESA, h: ALTURA_DA_MESA },
  bandeja: { x: 318, y: 694, w: 330 },
}
/** Onde a manopla fica, no canto de baixo, como na máquina de verdade. */
export const LUGAR_DA_MANOPLA = { x: 606, y: 659, r: 50 } as const

/** Um lugar do desenho em por cento, para o que não é SVG. */
export const emPorCento = (x: number, y: number, w: number, h: number): CSSProperties => ({ left: `${(x / LARGURA) * 100}%`, top: `${(y / ALTURA) * 100}%`, width: `${(w / LARGURA) * 100}%`, height: `${(h / ALTURA) * 100}%` })
const NO_VIDRO = emPorCento(MESA.x, MESA.y, LARGURA_DA_MESA, ALTURA_DA_MESA)

const TRACO = '#4a5157'
const LUZES = [...naReta(119, 96, 119, 580, 8), ...naReta(641, 580, 641, 96, 8)]
/** As bolas na bandeja, sempre as mesmas: três fileiras que não se alinham. */
const NA_BANDEJA = Array.from({ length: 41 }, (_, i) => ({ x: 164 + ((i * 7.6) % 308), y: 664 + (i % 3) * 11 + ((i * 5) % 4) }))
const DPR_MAX = 2

function Caixa({ semNome }: { semNome: boolean }): JSX.Element {
  return (
    <svg className="cas-corpo" viewBox={`0 0 ${LARGURA} ${ALTURA}`}>
      <Degrades />
      <defs>
        <radialGradient id="pk-aco" cx="0.34" cy="0.28" r="0.8"><stop offset="0" stopColor="#ffffff" /><stop offset="0.35" stopColor="#c9d0d7" /><stop offset="1" stopColor="#5a646e" /></radialGradient>
      </defs>
      <path d="M96 690h568l14 26H82Z" fill="url(#cas-madeira)" stroke="#3a1d12" strokeWidth="3" strokeLinejoin="round" />
      <path d="M100 700V60C100 26 126 4 160 4h440c34 0 60 22 60 56v640Z" fill="url(#cas-metal)" stroke={TRACO} strokeWidth="3" strokeLinejoin="round" />
      <path d="M108 60c0-28 22-47 52-47h440c30 0 52 19 52 47" fill="none" stroke="#f4f6f8" strokeWidth="2.5" strokeLinecap="round" opacity="0.8" />
      {!semNome && <text x="380" y="35" fontSize="25" letterSpacing="9" fontWeight="800" textAnchor="middle" fill="#7d1a45" fontFamily="Rockwell, 'Roboto Slab', Georgia, serif">PACHINKO</text>}
      {/* O rebaixo do vidro: a mesa fica atrás dele. */}
      <path d="M136 614V291C136 150 244 42 380 42s244 108 244 249v323Z" fill="#33383d" />
      <Lampadas cor="ouro" r={7} pontos={LUZES} />
      <path d="M100 618h560" stroke={TRACO} strokeWidth="2.5" opacity="0.7" />
      <path d="M100 621h560" stroke="#eef1f3" strokeWidth="2" opacity="0.7" />
      {/* A bandeja das bolas. */}
      <path d="M140 640h356l-12 54H152Z" fill="#2c3136" stroke={TRACO} strokeWidth="3" strokeLinejoin="round" />
      {NA_BANDEJA.map(({ x, y }, i) => <circle key={i} cx={x} cy={y} r="6.5" fill="url(#pk-aco)" />)}
      <path d="M140 640h356" stroke="#eef1f3" strokeWidth="2.5" strokeLinecap="round" />
      <path d="M149 682h338l-3 12H152Z" fill="url(#cas-metal)" />
      {/* O berço da manopla. */}
      <circle cx={LUGAR_DA_MANOPLA.x} cy={LUGAR_DA_MANOPLA.y} r={LUGAR_DA_MANOPLA.r + 3} fill="#7b8288" stroke={TRACO} strokeWidth="2.5" />
    </svg>
  )
}

type PintarParado = (c: CanvasRenderingContext2D, k: number) => void

/** Um canvas que só se redesenha quando o tamanho muda, ou o que se pinta nele. */
function MesaParada({ pintar }: { pintar: PintarParado }): JSX.Element {
  const tela = useRef<HTMLCanvasElement>(null)
  useLayoutEffect(() => {
    const [canvas, c] = [tela.current, tela.current?.getContext('2d') ?? null]
    if (canvas === null || c === null) return undefined
    const repintar = (): void => {
      const k = caberNoVidro(canvas)
      if (k > 0) pintar(c, k)
    }
    repintar()
    const medida = new ResizeObserver(repintar)
    medida.observe(canvas)
    return () => medida.disconnect()
  }, [pintar])
  return <canvas ref={tela} className="pk-mesa" style={NO_VIDRO} aria-hidden="true" />
}

const pintarOConvite: PintarParado = (c, k) =>
  criarPintura().desenhar({
    c, k, agora: 0, estado: maquinaVazia(escolhasDoPachinko(), 1, 0), numeros: { parados: ANTES_DO_PRIMEIRO_GIRO, passo: null },
    efeitos: { rastro: 0, faisca: 0, tique: 0, suspense: 0 }, calmo: true,
  })
/** No convite ainda não há cena: os três números e o portão aparecem parados, como ela vai achar a máquina. */
export const MesaDoConvite = (): JSX.Element => <MesaParada pintar={pintarOConvite} />

/** Ajusta o canvas ao tamanho em que ele aparece. Devolve os pontos por unidade da mesa; 0 = ainda não está na tela. */
export function caberNoVidro(canvas: HTMLCanvasElement): number {
  const k = pontosPorUnidade(canvas.clientWidth, Math.min(DPR_MAX, window.devicePixelRatio || 1))
  const [largura, altura] = [Math.round(LARGURA_DA_MESA * k), Math.round(ALTURA_DA_MESA * k)]
  if (largura > 0 && canvas.width !== largura) [canvas.width, canvas.height] = [largura, altura]
  return k
}

/** `semNome` = a placa do prêmio está em cima do nome. */
export function CorpoDoPachinko({ folga, semNome = false, children }: { folga: number; semNome?: boolean; children?: ReactNode }): JSX.Element {
  const pintar = useCallback<PintarParado>((c, k) => pintarMesaParada(c, k, folga), [folga])
  return (
    <>
      <Caixa semNome={semNome} />
      <MesaParada pintar={pintar} />
      {children}
    </>
  )
}

export const estiloDoVidro = NO_VIDRO
