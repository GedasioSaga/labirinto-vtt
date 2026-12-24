import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { EventoUno, VisaoUno } from '../../lib/jogosDeMesa/uno'
import { DEPOIS_DA_JOGADA_MS, ESCADA_MS, ESCALA_NO_LUGAR, pousar, voar, VOOS, type PecasDoVoo } from './movimentoDasCartas'
import { tocarSomDasCartas } from './somDasCartas'

/**
 * O movimento da mesa de Uno. A visão traz os `eventos` numerados: a tela
 * mostra os que ainda não mostrou, uma vez cada. A carta jogada sai de onde
 * estava (a mão desta tela ou o lugar de quem jogou) e pousa no descarte; a
 * comprada vai de costas do monte ao lugar de quem comprou. No +2, quem compra
 * só recebe as cartas quando a jogada já está pousando.
 */

export interface PecasDaMesa extends PecasDoVoo {
  monte: RefObject<HTMLElement | null>
  topo: RefObject<HTMLDivElement | null>
  mao: RefObject<HTMLDivElement | null>
  lugares: RefObject<Map<number, HTMLElement>>
  cartas: RefObject<Map<string, HTMLElement>>
  /** Onde estava a carta que esta tela acabou de jogar (o fim do arrasto, ou a mão). */
  saiuDe: RefObject<DOMRect | null>
}

const maiorN = (visao: VisaoUno): number => visao.eventos[visao.eventos.length - 1]?.n ?? 0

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
