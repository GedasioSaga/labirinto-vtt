import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { EventoBuraco, VisaoBuraco } from '../../lib/jogosDeMesa/buraco'
import { ESCADA_MS, ESCALA_NO_LUGAR, pousar, voar, VOOS, type PecasDoVoo } from './movimentoDasCartas'
import { tocarSomDasCartas } from './somDasCartas'

/**
 * O movimento da mesa de Buraco, contado pelos `eventos` numerados da visão, uma vez cada: a comprada sai do monte, o
 * lixo vai inteiro para quem o levou, e a baixada pousa no jogo vinda da mão ou da placa de quem jogou. Quando muita
 * carta chega junto (o lixo cheio, o morto), a escada não passa de `ESCADA_MAX_MS`: a mão tem de estar pronta logo.
 */

export interface PecasDoBuraco extends PecasDoVoo {
  monte: RefObject<HTMLElement | null>
  mortos: RefObject<HTMLElement | null>
  lixo: RefObject<HTMLElement | null>
  mao: RefObject<HTMLDivElement | null>
  lugares: RefObject<Map<number, HTMLElement>>
  /** As cartas da minha mão. */
  cartas: RefObject<Map<string, HTMLElement>>
  /** As cartas à vista nos jogos e no lixo. */
  naMesa: RefObject<Map<string, HTMLElement>>
  /** Onde estava cada carta que esta tela acabou de pôr na mesa (o fim do arrasto, ou a mão). */
  sairamDe: RefObject<Map<string, DOMRect>>
}

const ESCADA_MAX_MS = 260

const maiorN = (visao: VisaoBuraco): number => visao.eventos[visao.eventos.length - 1]?.n ?? 0

function somDo(e: EventoBuraco): Parameters<typeof tocarSomDasCartas>[0] | null {
  if (e.tipo === 'baixou' || e.tipo === 'completou') return e.canastra === undefined ? 'jogar' : 'grito'
  if (e.tipo === 'descartou') return 'jogar'
  if (e.tipo === 'comprou') return 'comprar'
  if (e.tipo === 'morto') return 'virar'
  return e.tipo === 'mao' || e.tipo === 'lixo' || e.tipo === 'mortoNoMonte' ? 'dar' : null
}

export function useMovimentoDoBuraco(visao: VisaoBuraco, pecas: PecasDoBuraco): void {
  const mostrados = useRef(maiorN(visao))
  const antes = useRef(visao)

  useLayoutEffect(() => {
    const anterior = antes.current
    if (anterior === visao) return
    antes.current = visao
    const novos = visao.eventos.filter((e) => e.n > mostrados.current)
    mostrados.current = Math.max(mostrados.current, maiorN(visao))

    const caixaDe = (el: HTMLElement | null | undefined): DOMRect | undefined => el?.getBoundingClientRect()
    const lugarNaTela = (lugar: number): DOMRect | undefined => caixaDe(lugar === visao.lugar ? pecas.mao.current : pecas.lugares.current.get(lugar))
    const deOnde = { comprou: pecas.monte.current, lixo: pecas.lixo.current, morto: pecas.mortos.current, mao: pecas.monte.current }
    let chegamDe: DOMRect | undefined

    for (const evento of novos) {
      const som = somDo(evento)
      if (som !== null) tocarSomDasCartas(som)
      if (evento.tipo === 'comprou' || evento.tipo === 'lixo' || evento.tipo === 'morto' || evento.tipo === 'mao') {
        const de = caixaDe(deOnde[evento.tipo])
        const para = lugarNaTela(evento.lugar)
        if (evento.lugar === visao.lugar || evento.tipo === 'mao') chegamDe = de
        else if (de !== undefined && para !== undefined) voar(pecas, de, para, evento.tipo === 'comprou' ? 1 : VOOS, 0)
        continue
      }
      evento.cartas?.forEach((carta, i) => {
        const el = pecas.naMesa.current.get(carta)
        if (el === undefined) return
        const minha = pecas.sairamDe.current.get(carta)
        const de = minha ?? lugarNaTela(evento.lugar)
        if (de !== undefined) pousar(el, de, minha === undefined ? ESCALA_NO_LUGAR : 1, i * ESCADA_MS)
      })
    }

    const tinha = new Set(anterior.minhaMao ?? [])
    const chegaram = (visao.minhaMao ?? []).filter((c) => !tinha.has(c))
    const degrau = Math.min(ESCADA_MS, ESCADA_MAX_MS / Math.max(1, chegaram.length))
    const partida = chegamDe
    if (partida !== undefined) {
      chegaram.forEach((carta, i) => {
        const el = pecas.cartas.current.get(carta)
        if (el !== undefined) pousar(el, partida, 1, i * degrau)
      })
    }

    if (visao.fimDaMao !== null && anterior.fimDaMao === null) tocarSomDasCartas('bateu')
    else if (visao.lugar !== null && visao.vez === visao.lugar && anterior.vez !== visao.lugar) tocarSomDasCartas('suaVez')
  }, [visao, pecas])
}
