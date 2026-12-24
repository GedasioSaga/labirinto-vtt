import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { EventoUno, VisaoUno } from '../../lib/jogosDeMesa/uno'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import { EASE_OUT } from './comum'
import { tocarSomDasCartas } from './somDasCartas'

/**
 * O movimento da mesa de Uno. A visão traz os `eventos` numerados: a tela
 * mostra os que ainda não mostrou, uma vez cada. A carta jogada sai de onde
 * estava (a mão desta tela ou o lugar de quem jogou) e pousa no descarte; a
 * comprada vai de costas do monte ao lugar de quem comprou. Só `transform` e
 * `opacity`, até 220 ms. Com movimento reduzido, só opacidade.
 */

const POUSO_MS = 220
const VOO_MS = 200
const ESCADA_MS = 45
/** No +2, quem compra só recebe as cartas quando a jogada já está pousando: a causa antes do efeito. */
const DEPOIS_DA_JOGADA_MS = 120
/** Cartas de costas que voam ao mesmo tempo; comprar 8 mostra 4. */
export const VOOS = 4
/** A carta no lugar dos outros é pequena: o voo começa e termina nesse tamanho. */
const ESCALA_NO_LUGAR = 0.45

export interface PecasDaMesa {
  mesa: RefObject<HTMLDivElement | null>
  monte: RefObject<HTMLElement | null>
  topo: RefObject<HTMLDivElement | null>
  mao: RefObject<HTMLDivElement | null>
  lugares: RefObject<Map<number, HTMLElement>>
  cartas: RefObject<Map<string, HTMLElement>>
  voos: RefObject<(HTMLDivElement | null)[]>
  /** Onde estava a carta que esta tela acabou de jogar (o fim do arrasto, ou a mão). */
  saiuDe: RefObject<DOMRect | null>
}

const maiorN = (visao: VisaoUno): number => visao.eventos[visao.eventos.length - 1]?.n ?? 0
const meioDe = (r: DOMRect): { x: number; y: number } => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 })

/** `el` parte de cima de `de` e vai para o próprio lugar; com `atraso`, espera em `de`. */
function pousar(el: HTMLElement, de: DOMRect, escala: number, atraso = 0): void {
  if (typeof el.animate !== 'function') return
  const tempo: KeyframeAnimationOptions = { duration: POUSO_MS, delay: atraso, fill: 'backwards', easing: EASE_OUT }
  if (movimentoReduzido()) {
    el.animate([{ opacity: 0 }, { opacity: 1 }], tempo)
    return
  }
  const la = meioDe(de)
  const ca = meioDe(el.getBoundingClientRect())
  // O posto da carta no leque é um transform: o caminho entra na frente dele, nos dois quadros, para ele valer até o fim.
  const quadro = (x: number, y: number, tamanho: number): Keyframe => ({ transform: `translate(${x}px, ${y}px) ${el.style.transform} scale(${tamanho})` })
  el.animate([quadro(la.x - ca.x, la.y - ca.y, escala), quadro(0, 0, 1)], tempo)
}

function voar(pecas: PecasDaMesa, de: DOMRect, para: DOMRect, quantas: number, atraso: number): void {
  const mesa = pecas.mesa.current
  if (mesa === null || movimentoReduzido()) return
  const base = mesa.getBoundingClientRect()
  const [a, b] = [meioDe(de), meioDe(para)]
  const ponto = (p: { x: number; y: number }, escala: number): string => `translate(${p.x - base.left}px, ${p.y - base.top}px) translate(-50%, -50%) scale(${escala})`
  for (let i = 0; i < Math.min(quantas, VOOS); i += 1) {
    const el = pecas.voos.current[i]
    if (!el || typeof el.animate !== 'function') continue
    el.animate(
      [
        { opacity: 1, transform: ponto(a, 1) },
        { opacity: 1, transform: ponto(b, ESCALA_NO_LUGAR), offset: 0.85 },
        { opacity: 0, transform: ponto(b, ESCALA_NO_LUGAR) },
      ],
      { duration: VOO_MS, delay: atraso + i * ESCADA_MS, easing: EASE_OUT },
    )
  }
}

function somDo(evento: EventoUno): Parameters<typeof tocarSomDasCartas>[0] | null {
  if (evento.tipo === 'jogou') return 'jogar'
  if (evento.tipo === 'comprou' || evento.tipo === 'acusou') return 'comprar'
  if (evento.tipo === 'rodada' || evento.tipo === 'girou' || evento.tipo === 'trocou') return 'dar'
  return evento.tipo === 'gritou' ? 'grito' : null
}

export function useMovimentoDoUno(visao: VisaoUno, pecas: PecasDaMesa): void {
  const mostrados = useRef(maiorN(visao))
  const antes = useRef(visao)

  useLayoutEffect(() => {
    const anterior = antes.current
    if (anterior === visao) return
    antes.current = visao
    const novos = visao.eventos.filter((e) => e.n > mostrados.current)
    mostrados.current = Math.max(mostrados.current, maiorN(visao))

    const lugarNaTela = (lugar: number): DOMRect | undefined => (lugar === visao.lugar ? pecas.mao.current : pecas.lugares.current.get(lugar))?.getBoundingClientRect()
    const monte = pecas.monte.current?.getBoundingClientRect()
    const topo = pecas.topo.current

    let atraso = 0
    for (const evento of novos) {
      const som = somDo(evento)
      if (som !== null) tocarSomDasCartas(som)
      if (evento.tipo === 'jogou' && topo !== null) {
        const minha = evento.lugar === visao.lugar ? pecas.saiuDe.current : null
        const de = minha ?? lugarNaTela(evento.lugar)
        if (de !== undefined) pousar(topo, de, minha === null ? ESCALA_NO_LUGAR : 1)
        pecas.saiuDe.current = null
        atraso = DEPOIS_DA_JOGADA_MS
      }
      const comprou = evento.tipo === 'comprou' ? evento.lugar : evento.tipo === 'acusou' ? evento.com : undefined
      const para = comprou === undefined || comprou === visao.lugar ? undefined : lugarNaTela(comprou)
      if (monte !== undefined && para !== undefined) voar(pecas, monte, para, evento.quantas ?? 1, atraso)
      const [um, outro] = evento.tipo === 'trocou' && evento.com !== undefined ? [lugarNaTela(evento.lugar), lugarNaTela(evento.com)] : []
      if (um !== undefined && outro !== undefined) voar(pecas, um, outro, VOOS, atraso)
    }

    // A carta que entrou na minha mão vem do monte até o lugar dela no leque.
    const tinha = new Set(anterior.minhaMao ?? [])
    const chegaram = (visao.minhaMao ?? []).filter((c) => !tinha.has(c))
    if (monte !== undefined && novos.length > 0 && chegaram.length <= VOOS) {
      chegaram.forEach((carta, i) => {
        const el = pecas.cartas.current.get(carta)
        if (el !== undefined) pousar(el, monte, 1, atraso + i * ESCADA_MS)
      })
    }

    if (visao.fimDaRodada !== null && anterior.fimDaRodada === null) tocarSomDasCartas('bateu')
    else if (visao.lugar !== null && visao.vez === visao.lugar && anterior.vez !== visao.lugar) tocarSomDasCartas('suaVez')
  }, [visao, pecas])
}
