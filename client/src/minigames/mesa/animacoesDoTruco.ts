import { useLayoutEffect, useRef, type RefObject } from 'react'
import type { EventoTruco, VisaoTruco } from '../../lib/jogosDeMesa/truco'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import { EASE_OUT } from './comum'
import { ESCADA_MS, ESCALA_NO_LUGAR, pousar, voar, type PecasDoVoo } from './movimentoDasCartas'
import { tocarSomDasCartas } from './somDasCartas'

/**
 * O movimento da mesa de Truco, contado pelos `eventos` numerados, uma vez cada:
 * a carta sai de onde estava e pousa na mesa; o pedido cai como um tapa (a faixa
 * assenta em 200 ms e a mesa dá um tranco de 3 px); as cartas da mão nova saem
 * do monte. Nada pulsa enquanto se espera a resposta.
 */

export interface PecasDoTruco extends PecasDoVoo {
  monte: RefObject<HTMLDivElement | null>
  mao: RefObject<HTMLDivElement | null>
  faixa: RefObject<HTMLDivElement | null>
  lugares: RefObject<Map<number, HTMLElement>>
  /** A carta de cada lugar na vaza que está à vista. */
  naMesa: RefObject<Map<number, HTMLElement>>
  cartas: RefObject<Map<string, HTMLElement>>
  /** Onde estava a carta que esta tela acabou de jogar. */
  saiuDe: RefObject<DOMRect | null>
}

const TAPA_MS = 200
const TRANCO_MS = 160

const maiorN = (visao: VisaoTruco): number => visao.eventos[visao.eventos.length - 1]?.n ?? 0

/** A faixa cai de cima da mesa, um pouco maior, e a mesa sente. */
function baterNaMesa(pecas: PecasDoTruco): void {
  const faixa = pecas.faixa.current
  if (faixa === null || typeof faixa.animate !== 'function') return
  if (movimentoReduzido()) {
    faixa.animate([{ opacity: 0 }, { opacity: 1 }], { duration: TAPA_MS, easing: EASE_OUT })
    return
  }
  faixa.animate(
    [
      { opacity: 0, transform: 'translateX(-50%) scale(1.22)' },
      { opacity: 1, transform: 'translateX(-50%) scale(1)' },
    ],
    { duration: TAPA_MS, easing: EASE_OUT },
  )
  pecas.mesa.current?.animate([{ transform: 'translateY(0)' }, { transform: 'translateY(3px)', offset: 0.3 }, { transform: 'translateY(-1px)', offset: 0.65 }, { transform: 'translateY(0)' }], {
    duration: TRANCO_MS,
    delay: 50,
    easing: 'linear',
  })
}

function somDo(evento: EventoTruco): Parameters<typeof tocarSomDasCartas>[0] | null {
  switch (evento.tipo) {
    case 'mao':
      return 'dar'
    case 'jogou':
    case 'cobriu':
      return 'jogar'
    case 'pediu':
    case 'aumentou':
      return 'truco'
    case 'aceitou':
      return 'aceito'
    case 'correu':
      return 'comprar'
    default:
      return null
  }
}

export function useMovimentoDoTruco(visao: VisaoTruco, pecas: PecasDoTruco): void {
  const mostrados = useRef(maiorN(visao))
  const antes = useRef(visao)

  useLayoutEffect(() => {
    const anterior = antes.current
    if (anterior === visao) return
    antes.current = visao
    const novos = visao.eventos.filter((e) => e.n > mostrados.current)
    mostrados.current = Math.max(mostrados.current, maiorN(visao))
    const monte = pecas.monte.current?.getBoundingClientRect()

    for (const evento of novos) {
      const som = somDo(evento)
      if (som !== null) tocarSomDasCartas(som)
      if (evento.tipo === 'jogou' || evento.tipo === 'cobriu') {
        const carta = pecas.naMesa.current.get(evento.lugar)
        const minha = evento.lugar === visao.lugar
        const de = (minha ? pecas.saiuDe.current : null) ?? (minha ? pecas.mao.current : pecas.lugares.current.get(evento.lugar))?.getBoundingClientRect()
        if (carta !== undefined && de !== undefined) pousar(carta, de, minha ? 1 : ESCALA_NO_LUGAR)
        if (minha) pecas.saiuDe.current = null
      }
      if (evento.tipo === 'pediu' || evento.tipo === 'aumentou') baterNaMesa(pecas)
      if (evento.tipo === 'mao' && monte !== undefined) {
        let voo = 0
        for (const [lugar, el] of pecas.lugares.current) {
          if (lugar === visao.lugar) continue
          voar(pecas, monte, el.getBoundingClientRect(), 1, voo * ESCADA_MS, voo)
          voo += 1
        }
        ;[...pecas.cartas.current.values()].forEach((el, i) => pousar(el, monte, 1, i * ESCADA_MS))
      }
    }

    if (visao.fimDaMao !== null && anterior.fimDaMao === null) {
      if (visao.fimDaMao.venceu !== null) tocarSomDasCartas('bateu')
    } else if (visao.lugar !== null && visao.vez === visao.lugar && anterior.vez !== visao.lugar && visao.pedido === null) tocarSomDasCartas('suaVez')
  }, [visao, pecas])
}
