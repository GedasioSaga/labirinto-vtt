import { useLayoutEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent as ToqueNoReact, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import type { Caixa, Ponto } from '../../regras/cidade/contas'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { noMundo, useCamera, useCanvasDoMapa } from '../sobreOMapa'
import './barrinha.css'

/**
 * A BARRINHA AO LADO DO QUE ESTÁ ESCOLHIDO NO MAPA (31/12/2026): uma só para o Relevo e a Caverna. Quem usa diz onde está a forma e põe os botões;
 * aqui moram o lugar dela na tela, o botão que se pega e se arrasta e os desenhos. É tela por cima do mapa: não entra na imagem exportada nem no
 * que a jogadora recebe.
 */

/** Longe o bastante da forma para não cobrir os cantos dela nem a bolinha do giro. */
const LONGE_PX = 48
const BEIRA_PX = 8
export const PASSO_DO_GIRO = Math.PI / 12
/** A Legenda da gente mora no canto de baixo à esquerda, na frente do mapa. */
const LEGENDA = '.lb-legenda-da-gente'
interface Retangulo {
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
}
/** O lugar da barrinha fora da Legenda: ao lado dela, na mesma altura; sem largura para isso, em cima. */
function foraDaLegenda(barra: Retangulo, legenda: Retangulo | null, largo: number): { readonly x: number; readonly y: number } {
  const { x, y, largura, altura } = barra
  if (legenda === null || x >= legenda.x + legenda.largura + BEIRA_PX || x + largura + BEIRA_PX <= legenda.x || y >= legenda.y + legenda.altura + BEIRA_PX || y + altura + BEIRA_PX <= legenda.y) return { x, y }
  const aoLado = legenda.x + legenda.largura + BEIRA_PX
  return aoLado + largura + BEIRA_PX <= largo ? { x: aoLado, y } : { x, y: Math.max(BEIRA_PX, legenda.y - altura - BEIRA_PX) }
}
const SETAS: Readonly<Record<string, Ponto>> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

export type NoPonteiro = { readonly clientX: number; readonly clientY: number }

export function BarrinhaNoMapa({ rotulo, caixa: [x0, y0, x1, y1], grade, andou, some, children }: {
  readonly rotulo: string
  /** Onde está a forma, em quadrados. */
  readonly caixa: Caixa
  readonly grade: number
  /** Quanto ela já andou no arrasto do próprio botão, em quadrados. `null` = parada, ou girando. */
  readonly andou: Ponto | null
  /** A mão está puxando a forma no mapa: a barrinha sai da frente. */
  readonly some: boolean
  /** Os botões. `onde` leva o ponteiro para o lugar dele no mapa, em quadrados. */
  readonly children: (onde: (evento: NoPonteiro) => Ponto | null) => ReactNode
}) {
  const alvo = useCanvasDoMapa()
  const camera = useCamera(alvo)
  const barra = useRef<HTMLDivElement>(null)
  const [tamanho, setTamanho] = useState({ largura: 0, altura: 0 })
  /** O mapa que os painéis, o nome da cena e a barra de baixo deixam à vista, em px do mapa. */
  const [vista, setVista] = useState({ x: 0, y: 0, largura: 0, altura: 0 })
  const [legenda, setLegenda] = useState<Retangulo | null>(null)
  useLayoutEffect(() => {
    const dela = barra.current
    const area = dela?.parentElement ?? null
    if (dela === null || area === null) return undefined
    const daLegenda = document.querySelector(LEGENDA)
    const medir = (): void => {
      setTamanho({ largura: dela.offsetWidth, altura: dela.offsetHeight })
      setVista({ x: area.offsetLeft, y: area.offsetTop, largura: area.clientWidth, altura: area.clientHeight })
      if (daLegenda === null) return
      const [l, a] = [daLegenda.getBoundingClientRect(), area.getBoundingClientRect()]
      setLegenda({ x: l.left - a.left, y: l.top - a.top, largura: l.width, altura: l.height })
    }
    medir()
    if (typeof ResizeObserver === 'undefined') return undefined
    // O painel que abre ou se recolhe muda o que sobra do mapa.
    const vigia = new ResizeObserver(medir)
    vigia.observe(area)
    vigia.observe(dela)
    // A legenda abre, fecha e sobe quando a dica da ferramenta aparece embaixo dela.
    if (daLegenda !== null) {
      vigia.observe(daLegenda)
      daLegenda.addEventListener('transitionend', medir)
    }
    return () => {
      vigia.disconnect()
      daLegenda?.removeEventListener('transitionend', medir)
    }
  }, [camera !== null])
  if (alvo === null || alvo.parentElement === null || camera === null) return null

  const [dx, dy] = andou ?? [0, 0]
  const naTela = ([x, y]: Ponto): Ponto => [camera.x + (x + dx) * grade * camera.escala - vista.x, camera.y + (y + dy) * grade * camera.escala - vista.y]
  const { largura: largo, altura: alto } = vista
  const [cx, emCima] = naTela([(x0 + x1) / 2, y0])
  const embaixo = naTela([x0, y1])[1]
  const cabe = (v: number, lado: number, dela: number): number => (lado === 0 ? v : Math.max(BEIRA_PX, Math.min(v, lado - dela - BEIRA_PX)))
  // Em cima dela; sem lugar, embaixo; e quando a forma cobre a tela inteira, na beira de cima.
  const y = emCima - LONGE_PX - tamanho.altura >= BEIRA_PX || alto === 0 ? emCima - LONGE_PX - tamanho.altura : embaixo + LONGE_PX
  const lugar = foraDaLegenda({ x: cabe(cx - tamanho.largura / 2, largo, tamanho.largura), y: cabe(y, alto, tamanho.altura), ...tamanho }, legenda, largo)
  const emQuadrados = (evento: NoPonteiro): Ponto | null => {
    const p = noMundo(alvo, evento)
    return p === null ? null : [p.x / grade, p.y / grade]
  }
  return createPortal(
    <div className="lb-forma" data-some={some || undefined}>
      <div ref={barra} className="lb-forma__barra" role="toolbar" aria-label={rotulo} data-na-metade-de-baixo={lugar.y > alto / 2 || undefined} style={{ transform: `translate(${lugar.x}px, ${lugar.y}px)` }}>
        {children(emQuadrados)}
      </div>
    </div>,
    alvo.parentElement,
  )
}

/** Abre o painel no cartão de quem está escolhido. */
export function irParaOCartao(id: string): void {
  useLivroDoMestreStore.getState().abrirPagina('ficha')
  // A página abre no quadro seguinte: só então o cartão existe.
  requestAnimationFrame(() => requestAnimationFrame(() => {
    const cartao = document.getElementById(id)
    cartao?.scrollIntoView({ block: 'start' })
    cartao?.focus({ preventScroll: true })
  }))
}

const Desenho = ({ traco }: { readonly traco: string }): ReactNode => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={traco} />
  </svg>
)

function Botao({ nome, dica, traco, ligado, apagado, aoClicar }: { readonly nome: string; readonly dica: string; readonly traco: string; readonly ligado?: boolean; readonly apagado?: true; readonly aoClicar: () => void }) {
  return (
    <button type="button" className="lb-forma__botao" title={dica} aria-pressed={ligado} aria-disabled={apagado} onClick={aoClicar}>
      <Desenho traco={traco} />
      {nome}
    </button>
  )
}

/** Os que são um clique, iguais em toda forma. */
export const Maior = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Maior" dica="Aumenta um pouco a cada clique" traco="M12 5v14M5 12h14" aoClicar={aoClicar} />
export const Menor = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Menor" dica="Diminui um pouco a cada clique" traco="M5 12h14" aoClicar={aoClicar} />
/** `porqueNao` = o botão fica apagado, e a dica e o clique dizem por quê. */
export const Virar = ({ aoClicar, nome = 'Virar', porqueNao }: { readonly aoClicar: () => void; readonly nome?: string; readonly porqueNao?: string }) => <Botao nome={nome} apagado={porqueNao === undefined ? undefined : true} dica={porqueNao ?? 'Um quarto de volta a cada clique'} traco="M5 20V9a4 4 0 0 1 4-4h10M15.5 1.5 19 5l-3.5 3.5" aoClicar={aoClicar} />
export const Copiar = ({ dica = 'Ctrl+D', aoClicar }: { readonly dica?: string; readonly aoClicar: () => void }) => <Botao nome="Copiar" dica={dica} traco="M9 9h11v11H9zM5 15H4V4h11v1" aoClicar={aoClicar} />
/** `aberto`: as escolhas dele estão abertas ao lado da barrinha. */
export const Trocar = ({ aoClicar, dica = 'Põe outra do mesmo tipo no lugar, a cada clique', aberto }: { readonly aoClicar: () => void; readonly dica?: string; readonly aberto?: boolean }) => <Botao nome="Trocar" dica={dica} ligado={aberto} traco="M4 8h14M14.5 4.5 18 8l-3.5 3.5M20 16H6M9.5 12.5 6 16l3.5 3.5" aoClicar={aoClicar} />
export const Apagar = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Apagar" dica="Delete" traco="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" aoClicar={aoClicar} />
export const MaisFraca = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Mais fraca" dica="Deixa ver mais o que está por baixo, a cada clique" traco="M12 3.5S5.5 11 5.5 15a6.5 6.5 0 0 0 13 0c0-4-6.5-11.5-6.5-11.5z" aoClicar={aoClicar} />
export const MaisForte = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Mais forte" dica="Cobre mais o que está por baixo, a cada clique" traco="M12 3.5S5.5 11 5.5 15a6.5 6.5 0 0 0 13 0c0-4-6.5-11.5-6.5-11.5zM6.3 12.5h11.4M5.6 15.5h12.8M6.9 18.5h10.2" aoClicar={aoClicar} />
export const MaisEscolhas = ({ dica, aoClicar }: { readonly dica: string; readonly aoClicar: () => void }) => <Botao nome="Mais escolhas" dica={dica} traco="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" aoClicar={aoClicar} />
export const Trancar = ({ trancada, nome = trancada ? 'Destrancar' : 'Trancar', dica = 'Nada muda esta forma até destrancar', aoClicar }: { readonly trancada: boolean; readonly nome?: string; readonly dica?: string; readonly aoClicar: () => void }) => (
  <Botao nome={nome} dica={trancada ? 'Volta a deixar mexer' : dica} traco={trancada ? 'M5 10.5h14v10H5zM8 10.5V7.5a4 4 0 0 1 8 0v3' : 'M5 10.5h14v10H5zM8 10.5V7.5a4 4 0 0 1 7.6-1.7'} ligado={trancada} aoClicar={aoClicar} />
)

/** Os do lugar inteiro, além do Mover e do Copiar. */
export const Tirar = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Tirar" dica="Tira o lugar inteiro do mapa (Delete)" traco="M4 7h16M9.5 7V4h5v3M6.5 7l1 13h9l1-13M10 11v5.5M14 11v5.5" aoClicar={aoClicar} />
export const Mudar = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Mudar" dica="Abre as escolhas dele no painel" traco="M4 7h9M17 7h3M4 17h3M11 17h9M15 4.5v5M9 14.5v5" aoClicar={aoClicar} />
export const SoltarAsPecas = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Soltar as peças" dica="Ele sai da lista de lugares e vira mapa comum, peça por peça" traco="M4 4h6v6H4zM14 14h6v6h-6zM14.5 4.5l5 5M19.5 4.5l-5 5M7 14v6M4 17h6" aoClicar={aoClicar} />
export const Largar = ({ aoClicar }: { readonly aoClicar: () => void }) => <Botao nome="Largar" dica="Deixa de pegar o lugar inteiro (Esc)" traco="M6 6l12 12M18 6L6 18" aoClicar={aoClicar} />

interface DoPuxador {
  readonly onde: (evento: NoPonteiro) => Ponto | null
  /** Trancada: o botão continua ali e diz por quê. */
  readonly parado: boolean
  readonly aoPegar?: (pegou: boolean) => void
  /** Mostra como ficaria e devolve o que gravar se ele soltar agora. */
  readonly levar: (de: Ponto, ate: Ponto, igual: boolean) => () => void
  /** O arrasto acabou: some o que ele mostrava. */
  readonly largar: () => void
  readonly pelaSeta: (seta: Ponto) => void
}

/** O botão que se pega e se arrasta. O mapa só muda ao soltar; Esc no meio devolve a forma. */
function Puxador({ nome, dica, traco, onde, parado, aoPegar, levar, largar, pelaSeta, canto }: DoPuxador & { readonly nome: string; readonly dica: string; readonly traco: string; readonly canto?: CSSProperties }) {
  const arrasto = useRef<{ readonly dedo: number; readonly de: Ponto; gravar: (() => void) | null } | null>(null)
  const acabar = (): void => {
    arrasto.current = null
    largar()
    aoPegar?.(false)
  }
  const apertar = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    if (evento.button !== 0 || arrasto.current !== null || parado) return
    const de = onde(evento)
    if (de === null) return
    evento.currentTarget.setPointerCapture(evento.pointerId)
    arrasto.current = { dedo: evento.pointerId, de, gravar: null }
    aoPegar?.(true)
  }
  const mover = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    const { current: a } = arrasto
    const ate = a === null || a.dedo !== evento.pointerId ? null : onde(evento)
    if (a !== null && ate !== null) a.gravar = levar(a.de, ate, evento.shiftKey)
  }
  const soltar = (evento: ToqueNoReact<HTMLButtonElement>): void => {
    const { current: a } = arrasto
    if (a === null || a.dedo !== evento.pointerId) return
    acabar()
    a.gravar?.()
  }
  const teclar = (evento: KeyboardEvent<HTMLButtonElement>): void => {
    if (evento.key === 'Escape' && arrasto.current !== null) {
      evento.stopPropagation()
      acabar()
      return
    }
    const seta = SETAS[evento.key]
    if (seta === undefined || arrasto.current !== null) return
    // A seta no mapa anda com a ficha escolhida: aqui ela é do botão.
    evento.preventDefault()
    evento.stopPropagation()
    pelaSeta(seta)
  }
  // O canto do conjunto: o mesmo arrasto, num quadradinho em cima do contorno.
  if (canto !== undefined) return <button type="button" className="lb-conjunto__canto" style={canto} title={dica} aria-label={nome} onPointerDown={apertar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={acabar} onKeyDown={teclar} />
  return (
    <button type="button" className="lb-forma__botao lb-forma__botao--puxa" aria-disabled={parado || undefined} title={parado ? 'Trancada: destranque para mudar' : dica} onPointerDown={apertar} onPointerMove={mover} onPointerUp={soltar} onPointerCancel={acabar} onKeyDown={teclar}>
      <Desenho traco={traco} />
      {nome}
    </button>
  )
}

export function Mover({ mover, dica = 'Pegue e arraste. As setas andam um quadrado.', ...resto }: Omit<DoPuxador, 'levar'> & { readonly mover: (passo: Ponto) => () => void; readonly dica?: string }) {
  return <Puxador {...resto} nome="Mover" dica={dica} traco="M12 3v18M3 12h18M12 3 9.5 5.5M12 3l2.5 2.5M12 21l-2.5-2.5M12 21l2.5-2.5M3 12l2.5-2.5M3 12l2.5 2.5M21 12l-2.5-2.5M21 12l-2.5 2.5" levar={(de, ate) => mover([ate[0] - de[0], ate[1] - de[1]])} />
}

/** O quadradinho de um canto do contorno, fora da barrinha. */
export function Canto({ estilo, ...resto }: DoPuxador & { readonly nome: string; readonly estilo: CSSProperties }) {
  return <Puxador {...resto} canto={estilo} dica="Puxe para aumentar ou diminuir tudo junto. Com Shift, sem encaixar na grade." traco="" />
}

/** `girar` em radianos, em volta do meio. */
export function Girar({ meio, girar, ...resto }: Omit<DoPuxador, 'levar' | 'pelaSeta'> & { readonly meio: Ponto; readonly girar: (angulo: number) => { readonly mostrar: () => void; readonly gravar: () => void } }) {
  return (
    <Puxador
      {...resto}
      nome="Girar"
      dica="Pegue e arraste em volta da forma. Com Shift, de 15 em 15 graus."
      traco="M19.5 12a7.5 7.5 0 1 1-2.4-5.5M17.5 2.5v4.3h-4.3"
      levar={(de, ate, igual) => {
        const livre = Math.atan2(ate[1] - meio[1], ate[0] - meio[0]) - Math.atan2(de[1] - meio[1], de[0] - meio[0])
        const { mostrar, gravar } = girar(igual ? Math.round(livre / PASSO_DO_GIRO) * PASSO_DO_GIRO : livre)
        mostrar()
        return gravar
      }}
      pelaSeta={([sx, sy]) => girar((sx + sy) * PASSO_DO_GIRO).gravar()}
    />
  )
}
