/**
 * ESPELHOS E FEIXE DE LUZ NO QUADRO DO PUZZLE (28/11): a base fixa (a parede e a
 * grade lavrada, `BaseDosEspelhos`) e o que se mexe (`PainelDosEspelhos`): o
 * feixe, as peças, os olhos e a caixa de controles.
 *
 * Cada peça móvel é um botão. Tocar gira 45 graus no sentido horário e escolhe
 * a peça para a caixa; com `mover`, arrastar leva a peça para outra casa:
 * durante o gesto a casa sob o dedo acende (de bronze se cabe, de vermelho se
 * não) e o feixe já mostra para onde iria; soltar fora devolve. Com o foco,
 * Enter, Espaço ou R giram (Shift+R para trás); as setas giram ou, com `mover`,
 * andam uma casa. Esc desiste do arrasto. O teclado não anima.
 *
 * A tela prevê o lance (`preverNaVista`) e o feixe já vai; o pedido sai uma vez
 * por rajada (o último estado de cada peça, depois de uma pausa curta) e o host
 * confirma pela vista. O que cada outra pessoa mexeu por último fica aceso, com
 * o nome. Sem `onMexer` (o editor, Meus puzzles), tudo é só para ver.
 *
 * O espelho que falta (29/11): com ele fora da grade, a casa dele é um encaixe
 * redondo e tracejado (`data-alvo="encaixe"`); o feixe passa reto por ela. O
 * espelho vem da mochila como nos outros encaixes (tocar nele e depois na casa,
 * ou arrastar até lá) e assenta de vez, girando como os outros.
 */
import { useEffect, useId, useLayoutEffect, useMemo, useRef, useState, type CSSProperties, type KeyboardEvent as EventoDeTecla, type PointerEvent as EventoDePonteiro, type RefObject } from 'react'
import { classes } from '../../lib/primitivosDaTela'
import type { TecladoDoControle } from '../ControlesDaCombinacao'
import type { EncaixeNaVista, EspelhosNaVista, MaterialDosEspelhos, PecaDeLuzNaVista } from '../tipos'
import { ALTURA_DO_QUADRO, CORES_DA_LUZ_NA_TELA, CORES_DO_METAL, GRADE, LARGURA_DO_QUADRO, MOLDURA_DA_GRADE, urlDaBaseDosEspelhos } from './arte'
import { feixeDaVista, foraDaVista, giravel, NOME_DA_PECA_DE_LUZ, NOME_DO_GIRO, preverNaVista } from './espelhos'
import { tocarSomDosEspelhos } from './somDosEspelhos'
import './espelhos.css'

/** O lance previsto volta se a vista não mudar neste tempo (a recusa não muda a vista). */
const ESPERA_DA_VISTA_MS = 1200
/** Os giros de uma rajada viram um pedido só: o último estado da peça, depois desta pausa. */
const RAJADA_MS = 140
const TREMOR_MS = 260
/** Até aqui o gesto é um toque, não um arrasto (px). */
const FOLGA_DO_TOQUE = 6
/** O espelho que faltava assenta: o tempo da entrada (a classe sai depois). */
const ASSENTAR_MS = 420

function px(valor: number): string {
  return `${((valor / LARGURA_DO_QUADRO) * 100).toFixed(3)}%`
}
function py(valor: number): string {
  return `${((valor / ALTURA_DO_QUADRO) * 100).toFixed(3)}%`
}

/** A caixa de uma casa da grade, em % do quadro. */
function lugarDaCasa(casa: number, lado: number): CSSProperties {
  const passo = GRADE.lado / lado
  return { left: px(GRADE.x + (casa % lado) * passo), top: py(GRADE.y + Math.floor(casa / lado) * passo), width: px(passo), height: py(passo) }
}

/** O nome de uma peça para quem lê: "Espelho 2". */
export function nomeDaPecaDeLuz(peca: Pick<PecaDeLuzNaVista, 'tipo' | 'movel' | 'divide'>): string {
  const nome = peca.tipo === 'prisma' && !peca.divide ? 'Vidro de cor' : NOME_DA_PECA_DE_LUZ[peca.tipo]
  return peca.movel === null ? nome : `${nome} ${peca.movel + 1}`
}

/** O estado da peça para o leitor de tela. */
function textoDaPeca(peca: PecaDeLuzNaVista, lado: number): string {
  const onde = `linha ${Math.floor(peca.casa / lado) + 1}, coluna ${(peca.casa % lado) + 1}`
  return giravel(peca) ? `${NOME_DO_GIRO[peca.giro] ?? ''}, ${onde}` : onde
}

/** Os gradientes das peças, uma vez por painel (as peças os usam pelo id). */
function Gradientes({ id, material }: { id: string; material: MaterialDosEspelhos }) {
  const metal = CORES_DO_METAL[material]
  const face = material === 'bronze' ? ['#fff3d2', '#c99a52', '#ffe6b0'] : ['#ffffff', '#a9b2bc', '#eef3f8']
  return (
    <svg className="qpz-ep__defs" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}-metal`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={metal.claro} />
          <stop offset="0.55" stopColor={metal.meio} />
          <stop offset="1" stopColor={metal.escuro} />
        </linearGradient>
        <linearGradient id={`${id}-face`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={face[0]} />
          <stop offset="0.55" stopColor={face[1]} />
          <stop offset="1" stopColor={face[2]} />
        </linearGradient>
        <linearGradient id={`${id}-pedra`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor="#7a6f63" />
          <stop offset="0.5" stopColor="#4f463e" />
          <stop offset="1" stopColor="#2c2622" />
        </linearGradient>
        <radialGradient id={`${id}-lente`} cx="0.5" cy="0.35" r="0.65">
          <stop offset="0" stopColor="#fffbe9" />
          <stop offset="0.5" stopColor="#ffd27a" />
          <stop offset="1" stopColor="#c27a1f" />
        </radialGradient>
      </defs>
    </svg>
  )
}

/** O desenho de uma peça numa caixa de 100 x 100, de pé (o giro é da tela). */
function DesenhoDaPeca({ peca, id, cores, material, aceso }: { peca: PecaDeLuzNaVista; id: string; cores: boolean; material: MaterialDosEspelhos; aceso: boolean }) {
  const metal = CORES_DO_METAL[material]
  const tinta = cores && peca.cor !== 'branca' ? CORES_DA_LUZ_NA_TELA[peca.cor].halo : null
  if (peca.tipo === 'espelho') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="50" r="23" fill={`url(#${id}-metal)`} stroke={metal.escuro} strokeWidth="2.5" />
        <circle cx="50" cy="50" r="8" fill={metal.escuro} />
        <rect x="6" y="41" width="88" height="18" rx="4" fill={`url(#${id}-metal)`} stroke={metal.escuro} strokeWidth="2" />
        <rect x="10" y="44.5" width="80" height="11" rx="2.5" fill={`url(#${id}-face)`} />
        <path d="M14 47H62" stroke="#fff" strokeWidth="1.8" strokeLinecap="round" opacity="0.85" />
      </svg>
    )
  }
  if (peca.tipo === 'prisma' && peca.divide) {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points="6,50 19,36 81,36 94,50 81,64 19,64" fill={tinta ?? '#cfe6ff'} fillOpacity={tinta === null ? 0.32 : 0.5} stroke="#e9f4ff" strokeWidth="2" strokeOpacity="0.8" />
        <path d="M19 36L32 50L19 64M81 36L68 50L81 64M32 50H68" fill="none" stroke="#ffffff" strokeWidth="1.4" opacity="0.55" />
        <path d="M10 50H90" stroke="#ffffff" strokeWidth="2.2" strokeDasharray="5 3" opacity="0.8" />
        <circle cx="50" cy="50" r="7" fill={`url(#${id}-metal)`} stroke={metal.escuro} strokeWidth="1.5" />
      </svg>
    )
  }
  if (peca.tipo === 'prisma') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <rect x="17" y="17" width="66" height="66" rx="6" fill={tinta ?? '#cfe6ff'} fillOpacity={tinta === null ? 0.25 : 0.55} stroke={`url(#${id}-metal)`} strokeWidth="6" />
        <path d="M27 40L40 27M27 58L58 27" stroke="#ffffff" strokeWidth="2.4" strokeLinecap="round" opacity="0.6" />
      </svg>
    )
  }
  if (peca.tipo === 'pedra') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <polygon points="14,24 30,10 70,13 88,27 90,71 74,89 29,88 10,70" fill={`url(#${id}-pedra)`} stroke="#15120f" strokeWidth="3" />
        <path d="M30 13L24 40M70 14L62 34L74 52M30 88L40 66L58 70" fill="none" stroke="#1d1915" strokeWidth="2.2" opacity="0.7" />
        <path d="M16 26L31 13L69 15" fill="none" stroke="#a29483" strokeWidth="2" opacity="0.5" />
      </svg>
    )
  }
  if (peca.tipo === 'lampiao') {
    return (
      <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
        <circle cx="50" cy="60" r="27" fill={`url(#${id}-metal)`} stroke={metal.escuro} strokeWidth="2.5" />
        <circle cx="50" cy="60" r="17" fill="none" stroke={metal.escuro} strokeWidth="2" opacity="0.6" />
        <path d="M33 42L27 10H73L67 42Z" fill={`url(#${id}-lente)`} stroke={metal.escuro} strokeWidth="2.5" strokeLinejoin="round" />
        <path d="M33 16H67" stroke="#fffbe9" strokeWidth="2" opacity="0.9" />
        <circle cx="50" cy="60" r="6" fill="#fff4cf" />
      </svg>
    )
  }
  // O olho de cristal: o engaste, a íris (acesa da cor da luz que chegou) e, com cores, a gema da cor que ele pede.
  const luz = aceso ? CORES_DA_LUZ_NA_TELA[cores ? peca.cor : 'branca'] : null
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <path d="M6 52Q50 12 94 52Q50 92 6 52Z" fill={`url(#${id}-metal)`} stroke={metal.escuro} strokeWidth="2.5" />
      <path d="M17 52Q50 24 83 52Q50 80 17 52Z" fill="#14171c" />
      <circle cx="50" cy="52" r="15" fill={luz?.halo ?? '#2c3846'} />
      <circle cx="50" cy="52" r="6.5" fill={luz?.miolo ?? '#090b0e'} />
      <circle cx="44" cy="46" r="3.5" fill="#ffffff" opacity={aceso ? 0.9 : 0.45} />
      {tinta !== null && <circle cx="50" cy="13" r="7.5" fill={tinta} stroke={metal.escuro} strokeWidth="2" />}
    </svg>
  )
}

export function BaseDosEspelhos({ espelhos }: { espelhos: EspelhosNaVista }) {
  return (
    <div className="qpz__arte qpz-ep-base">
      <img src={urlDaBaseDosEspelhos(espelhos.lado, espelhos.material)} alt="" draggable={false} />
    </div>
  )
}

interface Arrasto {
  ponteiro: number
  peca: number
  x0: number
  y0: number
  cx: number
  cy: number
  ativo: boolean
  alvo: number | null
}

export interface PropsDoPainelDosEspelhos {
  espelhos: EspelhosNaVista
  resolvido: boolean
  /** Ausente = só para ver (o editor e Meus puzzles). */
  onMexer?: (peca: number, casa: number | undefined, giro: number | undefined) => void
  /** O nome de quem olha: o que ele mesmo mexeu não leva o nome. */
  eu?: string
  /** Onde a tela do jogador pendura o teclado do tabuleiro; ausente = as peças ouvem as teclas elas mesmas. */
  teclado?: RefObject<TecladoDoControle | null>
  /** O espelho que falta fora da grade: o encaixe dele (a casa tracejada). `null` = a vista não o trouxe. */
  pecaQueFalta?: EncaixeNaVista | null
  /** O item da mão pode ir para a casa tracejada (o tracejado de bronze, como nos outros encaixes). */
  alvoDaPeca?: boolean
  /** Tocar na casa tracejada: pôr o item da mão (o mesmo dos outros encaixes). Ausente = só para ver. */
  onTocarEncaixe?: (encaixeId: string, botao: HTMLButtonElement) => void
}

/**
 * A casa do espelho que falta: o rebaixo redondo na pedra, o eixo de bronze sem
 * espelho e o contorno tracejado que acende quando o item da mão cabe. É o
 * botão do encaixe (`data-alvo`, `data-enc`): o arrasto da mochila o acha.
 */
function CasaDoEspelhoQueFalta({ casa, lado, encaixe, alvo, resolvido, onTocar }: { casa: number; lado: number; encaixe: EncaixeNaVista | null; alvo: boolean; resolvido: boolean; onTocar: PropsDoPainelDosEspelhos['onTocarEncaixe'] }) {
  const desenho = (
    <svg viewBox="0 0 100 100" aria-hidden="true" focusable="false">
      <circle cx="50" cy="50" r="31" className="qpz-ep__rebaixo" />
      <circle cx="50" cy="50" r="31" className="qpz-ep__contorno" />
      <circle cx="50" cy="50" r="7.5" className="qpz-ep__eixo" />
      <circle cx="48" cy="48" r="2.4" fill="#fff" opacity="0.35" />
    </svg>
  )
  const className = classes('qpz-ep__falta', alvo && !resolvido && 'is-pode')
  if (encaixe === null || onTocar === undefined) {
    return (
      <span className={className} style={lugarDaCasa(casa, lado)} aria-hidden="true">
        {desenho}
      </span>
    )
  }
  return (
    <button
      type="button"
      className={className}
      style={lugarDaCasa(casa, lado)}
      data-alvo="encaixe"
      data-enc={encaixe.id}
      aria-label={`A casa do espelho que falta, ${`linha ${Math.floor(casa / lado) + 1}, coluna ${(casa % lado) + 1}`}${alvo ? ': ponha o espelho da mão' : ': ache o espelho e encaixe aqui'}`}
      aria-disabled={resolvido || undefined}
      onClick={(evento) => onTocar(encaixe.id, evento.currentTarget)}
    >
      {desenho}
    </button>
  )
}

export function PainelDosEspelhos({ espelhos, resolvido, onMexer, eu, teclado, pecaQueFalta = null, alvoDaPeca = false, onTocarEncaixe }: PropsDoPainelDosEspelhos) {
  const id = `ep${useId().replace(/[^a-zA-Z0-9_-]/g, '')}`
  const interativo = onMexer !== undefined && !resolvido
  const raiz = useRef<HTMLDivElement>(null)
  const fantasma = useRef<HTMLDivElement>(null)
  const material = espelhos.material
  const lado = espelhos.lado

  // O lance previsto (o feixe já vai); cai sozinho quando a vista muda ou quando a espera acaba.
  const [previsto, setPrevisto] = useState<{ base: EspelhosNaVista; vista: EspelhosNaVista } | null>(null)
  const vista = previsto !== null && previsto.base === espelhos ? previsto.vista : espelhos
  useEffect(() => {
    if (previsto === null || previsto.base !== espelhos) return
    const espera = window.setTimeout(() => setPrevisto(null), ESPERA_DA_VISTA_MS)
    return () => window.clearTimeout(espera)
  }, [previsto, espelhos])

  const [escolhida, setEscolhida] = useState(0)
  const [instantaneo, setInstantaneo] = useState(false)
  const [tremendo, setTremendo] = useState<number | null>(null)
  const [arrastando, setArrastando] = useState<{ peca: number; alvo: number | null; cabe: boolean } | null>(null)
  const arrasto = useRef<Arrasto | null>(null)
  useEffect(() => {
    if (tremendo === null) return
    const fim = window.setTimeout(() => setTremendo(null), TREMOR_MS)
    return () => window.clearTimeout(fim)
  }, [tremendo])

  // Os pedidos esperando a rajada acabar: o último estado de cada peça.
  const pendentes = useRef(new Map<number, { casa?: number; giro?: number }>())
  const rajada = useRef<number | null>(null)
  const enviarAgora = useRef(() => {})
  useEffect(() => {
    enviarAgora.current = () => {
      rajada.current = null
      const lista = [...pendentes.current]
      pendentes.current.clear()
      for (const [peca, pedido] of lista) onMexer?.(peca, pedido.casa, pedido.giro)
    }
  })
  useEffect(
    () => () => {
      if (rajada.current === null) return
      window.clearTimeout(rajada.current)
      enviarAgora.current()
    },
    [],
  )

  // O feixe de agora e, no arrasto que cabe, o de onde a peça iria.
  const vistaDoFeixe = arrastando?.cabe === true && arrastando.alvo !== null ? (preverNaVista(vista, arrastando.peca, arrastando.alvo, undefined) ?? vista) : vista
  const feixe = useMemo(() => feixeDaVista(vistaDoFeixe), [vistaDoFeixe])
  const acesos = new Set(feixe.acesos)
  const olhos = vista.pecas.filter((peca) => peca.tipo === 'olho').length
  const acesosAgora = feixe.acesos.length

  // O giro na tela anda sempre pelo lado mais curto (do "/" para o "—" é um passo, não três para trás).
  const angulos = useRef(new Map<number, { giro: number; angulo: number }>())
  const anguloDe = (indice: number, peca: PecaDeLuzNaVista): number => {
    const passos = peca.tipo === 'lampiao' ? 90 : 45
    const antes = angulos.current.get(indice)
    if (antes === undefined) {
      angulos.current.set(indice, { giro: peca.giro, angulo: peca.giro * passos })
      return peca.giro * passos
    }
    if (antes.giro === peca.giro) return antes.angulo
    const delta = ((peca.giro - antes.giro + 6) % 4) - 2
    const angulo = antes.angulo + (delta === -2 ? 2 : delta) * passos
    angulos.current.set(indice, { giro: peca.giro, angulo })
    return angulo
  }

  // O espelho que falta não é escolhido nem girado: a casa dele é o encaixe.
  const fora = foraDaVista(vista)
  const moveis = vista.pecas.filter((peca, indice) => peca.movel !== null && indice !== fora)
  const atual = moveis.find((peca) => peca.movel === escolhida) ?? moveis[0]
  const pecaDe = (movel: number) => vista.pecas.find((peca) => peca.movel === movel)

  const mexer = (peca: number, casa: number | undefined, giro: number | undefined, doTeclado: boolean): void => {
    if (!interativo) return
    const nova = preverNaVista(vista, peca, casa, giro)
    if (nova === null) {
      setTremendo(peca)
      tocarSomDosEspelhos('preso', material)
      return
    }
    if (nova === vista) return
    setInstantaneo(doTeclado)
    setPrevisto({ base: espelhos, vista: nova })
    tocarSomDosEspelhos(casa !== undefined ? 'move' : 'gira', material)
    if (feixeDaVista(nova).acesos.length > acesosAgora) window.setTimeout(() => tocarSomDosEspelhos('acende', material), 90)
    const antes = pendentes.current.get(peca) ?? {}
    pendentes.current.set(peca, { ...antes, ...(casa !== undefined ? { casa } : {}), ...(giro !== undefined ? { giro } : {}) })
    if (rajada.current !== null) window.clearTimeout(rajada.current)
    rajada.current = window.setTimeout(() => enviarAgora.current(), RAJADA_MS)
  }
  const girar = (movel: number, passo: number, doTeclado: boolean) => {
    const peca = pecaDe(movel)
    if (peca === undefined) return
    if (!giravel(peca)) {
      setTremendo(movel)
      tocarSomDosEspelhos('preso', material)
      return
    }
    mexer(movel, undefined, (peca.giro + passo + 4) % 4, doTeclado)
  }
  const andar = (movel: number, dx: number, dy: number, doTeclado: boolean) => {
    const peca = pecaDe(movel)
    if (peca === undefined) return
    const x = (peca.casa % lado) + dx
    const y = Math.floor(peca.casa / lado) + dy
    if (x < 0 || y < 0 || x >= lado || y >= lado) {
      setTremendo(movel)
      tocarSomDosEspelhos('preso', material)
      return
    }
    mexer(movel, y * lado + x, undefined, doTeclado)
  }

  const cancelarArrasto = () => {
    arrasto.current = null
    setArrastando(null)
  }

  /** As teclas valem para a peça escolhida (o foco escolhe). Devolve se a tecla era do tabuleiro. */
  const tecla = (evento: KeyboardEvent): boolean => {
    if (arrasto.current?.ativo === true && evento.key === 'Escape') {
      cancelarArrasto()
      evento.preventDefault()
      return true
    }
    if (!interativo || atual?.movel == null || evento.ctrlKey || evento.metaKey || evento.altKey) return false
    const alvo = evento.target instanceof Element ? evento.target : null
    if (alvo !== null && alvo !== document.body && raiz.current !== null && !raiz.current.contains(alvo)) return false
    // Enter e Espaço num botão da caixa são do botão.
    const naPeca = alvo === null || alvo === document.body || alvo.closest('.qpz-ep__peca') !== null
    const movel = atual.movel
    const k = evento.key
    if ((k === 'Enter' || k === ' ' || k === 'r') && naPeca) girar(movel, 1, true)
    else if (k === 'R' && naPeca) girar(movel, -1, true)
    else if (vista.mover && (k === 'ArrowLeft' || k === 'ArrowRight' || k === 'ArrowUp' || k === 'ArrowDown')) andar(movel, k === 'ArrowLeft' ? -1 : k === 'ArrowRight' ? 1 : 0, k === 'ArrowUp' ? -1 : k === 'ArrowDown' ? 1 : 0, true)
    else if (k === 'ArrowRight' || k === 'ArrowUp') girar(movel, 1, true)
    else if (k === 'ArrowLeft' || k === 'ArrowDown') girar(movel, -1, true)
    else return false
    evento.preventDefault()
    return true
  }
  const teclaAgora = useRef(tecla)
  useEffect(() => {
    teclaAgora.current = tecla
  })
  useEffect(() => {
    if (teclado === undefined) return
    teclado.current = (evento) => teclaAgora.current(evento)
    return () => {
      teclado.current = null
    }
  }, [teclado])

  /** A casa da grade sob o ponteiro; `null` = fora da grade. */
  const casaNoPonto = (clienteX: number, clienteY: number): number | null => {
    const quadro = raiz.current?.getBoundingClientRect()
    if (quadro === undefined || quadro.width === 0) return null
    const passo = GRADE.lado / lado
    const coluna = Math.floor((((clienteX - quadro.left) / quadro.width) * LARGURA_DO_QUADRO - GRADE.x) / passo)
    const linha = Math.floor((((clienteY - quadro.top) / quadro.height) * ALTURA_DO_QUADRO - GRADE.y) / passo)
    return coluna < 0 || linha < 0 || coluna >= lado || linha >= lado ? null : linha * lado + coluna
  }
  /** O fantasma segue o ponteiro sem passar pelo React. */
  const porFantasma = () => {
    const gesto = arrasto.current
    const el = fantasma.current
    // Só mede com o fantasma na tela: medir ao montar forçaria o primeiro layout da página dentro do commit.
    if (gesto === null || el === null) return
    const quadro = raiz.current?.getBoundingClientRect()
    if (quadro === undefined) return
    el.style.transform = `translate3d(${(gesto.cx - quadro.left - el.offsetWidth / 2).toFixed(1)}px, ${(gesto.cy - quadro.top - el.offsetHeight / 2).toFixed(1)}px, 0)`
  }
  useLayoutEffect(porFantasma, [arrastando?.peca])

  const apertar = (evento: EventoDePonteiro<HTMLElement>, movel: number) => {
    if (!interativo || arrasto.current !== null || evento.button !== 0) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    setEscolhida(movel)
    arrasto.current = { ponteiro: evento.pointerId, peca: movel, x0: evento.clientX, y0: evento.clientY, cx: evento.clientX, cy: evento.clientY, ativo: false, alvo: null }
  }
  const moverPonteiro = (evento: EventoDePonteiro<HTMLElement>) => {
    const gesto = arrasto.current
    if (gesto === null || gesto.ponteiro !== evento.pointerId) return
    gesto.cx = evento.clientX
    gesto.cy = evento.clientY
    if (!gesto.ativo) {
      if (!vista.mover || Math.hypot(evento.clientX - gesto.x0, evento.clientY - gesto.y0) < FOLGA_DO_TOQUE) return
      gesto.ativo = true
    }
    porFantasma()
    const alvo = casaNoPonto(evento.clientX, evento.clientY)
    if (alvo === gesto.alvo && arrastando !== null) return
    gesto.alvo = alvo
    const daPeca = pecaDe(gesto.peca)
    const cabe = alvo !== null && (alvo === daPeca?.casa || preverNaVista(vista, gesto.peca, alvo, undefined) !== null)
    setArrastando({ peca: gesto.peca, alvo, cabe })
  }
  const soltar = (evento: EventoDePonteiro<HTMLElement>, cancelou: boolean) => {
    const gesto = arrasto.current
    if (gesto === null || gesto.ponteiro !== evento.pointerId) return
    cancelarArrasto()
    if (cancelou) return
    if (!gesto.ativo) {
      girar(gesto.peca, 1, false)
      return
    }
    if (gesto.alvo !== null && gesto.alvo !== pecaDe(gesto.peca)?.casa) mexer(gesto.peca, gesto.alvo, undefined, false)
  }

  // O espelho que faltava acaba de assentar (a vista do host trouxe-o encaixado): entra com um assento curto e o raspar da pedra.
  const foraAntes = useRef(fora)
  const [assentando, setAssentando] = useState<number | null>(null)
  useEffect(() => {
    const antes = foraAntes.current
    foraAntes.current = fora
    if (antes === null || fora !== null) return
    setAssentando(antes)
    tocarSomDosEspelhos('move', material)
    const fim = window.setTimeout(() => setAssentando(null), ASSENTAR_MS)
    return () => window.clearTimeout(fim)
  }, [fora, material])

  const deOutros = new Map(vista.ultimas.filter((ultima) => ultima.por !== '' && ultima.por !== eu).map((ultima) => [ultima.peca, ultima.por]))
  const ultima = espelhos.ultimas.at(-1)
  const daUltima = ultima === undefined ? undefined : pecaDe(ultima.peca)
  const contagem = `${acesosAgora} de ${olhos} ${olhos === 1 ? 'olho aceso' : 'olhos acesos'}`
  const leitor = resolvido ? 'Todos os olhos acenderam.' : ultima === undefined || daUltima === undefined ? contagem : `${ultima.por === eu ? 'Você mexeu' : `${ultima.por} mexeu`} em ${nomeDaPecaDeLuz(daUltima).toLowerCase()}. ${contagem}.`
  const passo = GRADE.lado / lado
  const grossura = { halo: 0.042 * lado, brilho: 0.014 * lado, miolo: 0.0055 * lado }

  return (
    <div
      ref={raiz}
      className={classes('qpz-ep', resolvido && 'is-resolvido', !interativo && 'is-parado', arrastando !== null && 'is-arrastando')}
      data-material={material}
      data-instantaneo={instantaneo || undefined}
      role="group"
      aria-label={interativo ? `Grade de ${lado} por ${lado} com ${moveis.length} ${moveis.length === 1 ? 'peça' : 'peças'} para girar${vista.mover ? ' e mudar de casa' : ''}: leve o feixe do lampião a todos os olhos de cristal${fora !== null ? '. Falta um espelho: ache-o e encaixe na casa tracejada' : ''}` : 'Grade dos espelhos'}
    >
      <Gradientes id={id} material={material} />
      {/* A moldura que acende quando todos os olhos acendem. */}
      <div className="qpz-ep__moldura" style={{ left: px(GRADE.x - MOLDURA_DA_GRADE), top: py(GRADE.y - MOLDURA_DA_GRADE), width: px(GRADE.lado + MOLDURA_DA_GRADE * 2), height: py(GRADE.lado + MOLDURA_DA_GRADE * 2) }} aria-hidden="true" />

      {/* O feixe, por baixo das peças: o halo borrado, o brilho e o miolo. */}
      <svg className="qpz-ep__feixe" style={{ left: px(GRADE.x), top: py(GRADE.y), width: px(GRADE.lado), height: py(GRADE.lado) }} viewBox={`0 0 ${lado} ${lado}`} preserveAspectRatio="none" aria-hidden="true" focusable="false">
        <defs>
          <filter id={`${id}-halo`} filterUnits="userSpaceOnUse" x="0" y="0" width={lado} height={lado}>
            <feGaussianBlur stdDeviation={0.012 * lado} />
          </filter>
        </defs>
        <g className="qpz-ep__halo" filter={`url(#${id}-halo)`}>
          {feixe.trechos.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={CORES_DA_LUZ_NA_TELA[t.cor].halo} strokeWidth={grossura.halo} strokeLinecap="round" />
          ))}
        </g>
        <g className="qpz-ep__brilho">
          {feixe.trechos.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={CORES_DA_LUZ_NA_TELA[t.cor].halo} strokeWidth={grossura.brilho} strokeLinecap="round" />
          ))}
        </g>
        <g>
          {feixe.trechos.map((t, i) => (
            <line key={i} x1={t.x1} y1={t.y1} x2={t.x2} y2={t.y2} stroke={CORES_DA_LUZ_NA_TELA[t.cor].miolo} strokeWidth={grossura.miolo} strokeLinecap="round" />
          ))}
        </g>
      </svg>

      {/* A casa sob o dedo, no arrasto: de bronze se cabe, de vermelho se não. */}
      {arrastando !== null && arrastando.alvo !== null && <div className={classes('qpz-ep__alvo', !arrastando.cabe && 'is-nao-cabe')} style={lugarDaCasa(arrastando.alvo, lado)} aria-hidden="true" />}

      {/* As peças, na ordem do tabuleiro: as móveis são botões. */}
      {vistaDoFeixe.pecas.map((peca, indice) => {
        if (indice === fora) return <CasaDoEspelhoQueFalta key={indice} casa={peca.casa} lado={lado} encaixe={pecaQueFalta} alvo={alvoDaPeca} resolvido={resolvido} onTocar={onTocarEncaixe} />
        const aceso = acesos.has(indice)
        const movel = peca.movel
        const angulo = peca.tipo === 'espelho' || peca.tipo === 'lampiao' || (peca.tipo === 'prisma' && peca.divide) ? anguloDe(indice, peca) : 0
        const corDaLuz = CORES_DA_LUZ_NA_TELA[espelhos.cores && peca.tipo === 'olho' ? peca.cor : 'branca']
        const corpo = (
          <>
            {peca.tipo === 'olho' && <span className="qpz-ep__aura" style={{ '--ep-aura': corDaLuz.halo } as CSSProperties} aria-hidden="true" />}
            <span className="qpz-ep__giro" style={{ transform: `rotate(${angulo}deg)` }} aria-hidden="true">
              <DesenhoDaPeca peca={peca} id={id} cores={espelhos.cores} material={material} aceso={aceso} />
            </span>
          </>
        )
        // Fixa, ou só para ver (o editor, Meus puzzles): um desenho, nunca um botão que não faz nada.
        if (movel === null || onMexer === undefined) {
          return (
            <span key={indice} className={classes('qpz-ep__peca', movel === null ? 'is-fixa' : 'is-movel', `is-${peca.tipo}`, aceso && 'is-aceso')} style={lugarDaCasa(peca.casa, lado)} data-tipo={peca.tipo} aria-hidden="true">
              {corpo}
            </span>
          )
        }
        const deOutro = deOutros.get(movel)
        const nome = nomeDaPecaDeLuz(peca)
        return (
          <button
            key={indice}
            type="button"
            className={classes('qpz-ep__peca', 'is-movel', `is-${peca.tipo}`, atual?.movel === movel && interativo && 'is-escolhida', tremendo === movel && 'is-presa', deOutro !== undefined && 'is-de-outro', arrastando?.peca === movel && 'is-levantada', assentando === indice && 'is-assentando')}
            style={lugarDaCasa(peca.casa, lado)}
            data-peca={movel}
            tabIndex={onMexer !== undefined ? 0 : -1}
            aria-label={`${nome}, ${textoDaPeca(peca, lado)}`}
            aria-disabled={!interativo || undefined}
            onFocus={() => setEscolhida(movel)}
            onPointerDown={(evento) => apertar(evento, movel)}
            onPointerMove={moverPonteiro}
            onPointerUp={(evento) => soltar(evento, false)}
            onPointerCancel={(evento) => soltar(evento, true)}
            onLostPointerCapture={(evento) => soltar(evento, true)}
            onClick={(evento) => {
              // O clique do leitor de tela (sem ponteiro) gira; o toque já girou no soltar.
              if (evento.detail === 0 && interativo) girar(movel, 1, true)
            }}
            onKeyDown={teclado === undefined ? (evento: EventoDeTecla<HTMLButtonElement>) => void tecla(evento.nativeEvent) : undefined}
          >
            {corpo}
            {deOutro !== undefined && !resolvido && (
              <span className="qpz-ep__quem" aria-hidden="true">
                {deOutro}
              </span>
            )}
          </button>
        )
      })}

      {/* O fantasma da peça no arrasto. */}
      {arrastando !== null && pecaDe(arrastando.peca) !== undefined && (
        <div ref={fantasma} className="qpz-ep__fantasma" style={{ width: px(passo), height: py(passo) }} aria-hidden="true">
          <span className="qpz-ep__giro" style={{ transform: `rotate(${(pecaDe(arrastando.peca)?.giro ?? 0) * 45}deg)` }}>
            <DesenhoDaPeca peca={pecaDe(arrastando.peca) as PecaDeLuzNaVista} id={id} cores={espelhos.cores} material={material} aceso={false} />
          </span>
        </div>
      )}

      {/* A caixa da peça escolhida: girar e, com mover, andar; botões de 44 px. */}
      {onMexer !== undefined && (
        <div className="qpz-ep__controles" style={{ left: px(GRADE.x + GRADE.lado + MOLDURA_DA_GRADE + 46), top: py(GRADE.y + 10), width: px(300) }}>
          {resolvido || atual === undefined ? (
            <p className="qpz-ep__titulo">{resolvido ? 'Todos os olhos acenderam.' : 'Nada para girar aqui.'}</p>
          ) : (
            <>
              <p className="qpz-ep__titulo">{nomeDaPecaDeLuz(atual)}</p>
              <p className="qpz-ep__estado">{giravel(atual) ? NOME_DO_GIRO[atual.giro] : 'Não gira: só tinge a luz.'}</p>
              <div className="qpz-ep__botoes">
                <button type="button" className="qpz-ep__botao" aria-label={`Girar ${nomeDaPecaDeLuz(atual).toLowerCase()} para a esquerda`} disabled={!giravel(atual)} onClick={(evento) => atual.movel !== null && girar(atual.movel, -1, evento.detail === 0)}>
                  <span aria-hidden="true">↺</span>
                </button>
                <button type="button" className="qpz-ep__botao" aria-label={`Girar ${nomeDaPecaDeLuz(atual).toLowerCase()} para a direita`} disabled={!giravel(atual)} onClick={(evento) => atual.movel !== null && girar(atual.movel, 1, evento.detail === 0)}>
                  <span aria-hidden="true">↻</span>
                </button>
              </div>
              {vista.mover && (
                <div className="qpz-ep__cruz">
                  {([
                    ['cima', 0, -1, '▲'],
                    ['esquerda', -1, 0, '◀'],
                    ['direita', 1, 0, '▶'],
                    ['baixo', 0, 1, '▼'],
                  ] as const).map(([lado_, dx, dy, seta]) => (
                    <button key={lado_} type="button" className={`qpz-ep__botao qpz-ep__seta--${lado_}`} aria-label={`Mover ${nomeDaPecaDeLuz(atual).toLowerCase()} para ${lado_ === 'cima' || lado_ === 'baixo' ? '' : 'a '}${lado_}`} onClick={(evento) => atual.movel !== null && andar(atual.movel, dx, dy, evento.detail === 0)}>
                      <span aria-hidden="true">{seta}</span>
                    </button>
                  ))}
                </div>
              )}
              <p className="qpz-ep__contagem">{contagem}</p>
              <p className="qpz-ep__dica">{vista.mover ? 'Toque numa peça para girá-la; arraste para outra casa.' : 'Toque num espelho para girá-lo 45 graus.'}</p>
              {espelhos.cores && <p className="qpz-ep__dica">Cada olho pede a cor da gema acima dele; o vidro de cor tinge a luz.</p>}
            </>
          )}
        </div>
      )}
      <span className="qpz-ep__leitor" aria-live="polite">
        {leitor}
      </span>
    </div>
  )
}
