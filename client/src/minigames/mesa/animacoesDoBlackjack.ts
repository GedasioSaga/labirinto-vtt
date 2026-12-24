import { useCallback, useEffect, useLayoutEffect, useRef, useState, type RefObject } from 'react'
import type { EventoBlackjack, VisaoBlackjack } from '../../lib/jogosDeMesa/blackjack'
import { movimentoReduzido } from '../../lib/primitivosDaTela'
import { EASE_OUT } from './comum'
import { ESCADA_MS, pousar } from './movimentoDasCartas'
import { tocarSomDasCartas } from './somDasCartas'

/**
 * O ritmo da mesa de Blackjack. O host resolve a banca do programa de uma vez
 * só; a tela conta a mesma história uma carta por vez, pelos `eventos`
 * numerados: a banca vira, compra, e só então o resultado aparece. Quem reabre
 * a janela vê tudo pronto. Cada carta sai do monte e pousa em 220 ms; a virada
 * da banca gira. Com movimento reduzido fica o ritmo e sai o movimento.
 */

/** Antes de virar: o tempo de olhar a última carta que saiu. */
const ANTES_DE_VIRAR_MS = 450
const ENTRE_CARTAS_DA_BANCA_MS = 520
const ANTES_DE_PAGAR_MS = 420
const VIRAR_MS = 200

/** Quanto cada evento espera depois do anterior. */
export function esperaDoEvento(evento: EventoBlackjack, antes: EventoBlackjack | undefined): number {
  switch (evento.tipo) {
    case 'virou':
      // Logo depois de dar as cartas, elas ainda estão pousando.
      return antes?.tipo === 'deu' ? ANTES_DE_VIRAR_MS * 2 : ANTES_DE_VIRAR_MS
    case 'bancaPediu':
      return ENTRE_CARTAS_DA_BANCA_MS
    case 'pagou':
      return ANTES_DE_PAGAR_MS
    default:
      return 0
  }
}

const ultimoN = (visao: VisaoBlackjack): number => visao.eventos[visao.eventos.length - 1]?.n ?? 0

/** Até que evento a tela já contou. O que passa disso ainda não aconteceu para quem olha. */
export function useAteOnde(visao: VisaoBlackjack): number {
  const [ate, setAte] = useState(() => ultimoN(visao))
  const vistos = useRef(ate)
  const fila = useRef<{ n: number; em: number }[]>([])
  const relogio = useRef<number | undefined>(undefined)

  const andar = useCallback(() => {
    window.clearTimeout(relogio.current)
    const agora = performance.now()
    const prontos = fila.current.filter((f) => f.em <= agora)
    fila.current = fila.current.filter((f) => f.em > agora)
    const ultimo = prontos[prontos.length - 1]
    if (ultimo !== undefined) setAte(ultimo.n)
    const proximo = fila.current[0]
    if (proximo !== undefined) relogio.current = window.setTimeout(andar, proximo.em - agora)
  }, [])

  useLayoutEffect(() => {
    const novos = visao.eventos.filter((e) => e.n > vistos.current)
    if (novos.length === 0) return
    vistos.current = ultimoN(visao)
    // Cartas novas na mesa: o que ainda faltava contar da rodada passada já não interessa.
    if (novos.some((e) => e.tipo === 'deu')) fila.current = []
    let em = Math.max(performance.now(), fila.current[fila.current.length - 1]?.em ?? 0)
    novos.forEach((e, i) => {
      em += esperaDoEvento(e, novos[i - 1])
      fila.current.push({ n: e.n, em })
    })
    andar()
  }, [visao, andar])

  useEffect(() => {
    andar()
    return () => window.clearTimeout(relogio.current)
  }, [andar])

  return ate
}

export interface PecasDoBlackjack {
  monte: RefObject<HTMLDivElement | null>
  /** Toda carta à vista, pelo texto dela; a virada da banca é `VIRADA`. */
  cartas: RefObject<Map<string, HTMLElement>>
}

export const VIRADA = 'virada'

/** As cartas na ordem em que saem do monte: uma para cada um e uma para a banca, duas vezes. */
function ordemDeDar(visao: VisaoBlackjack): string[] {
  const maos = [...visao.jogadores.map((j) => j.maos[0]?.cartas ?? []), visao.banca.map((c) => c ?? VIRADA)]
  return [0, 1].flatMap((volta) => maos.flatMap((cartas) => cartas[volta] ?? []))
}

/** O que esta tela ganhou na rodada: `null` para quem não jogou. */
function meuGanho(visao: VisaoBlackjack): number | null {
  const maos = visao.lugar === null ? [] : (visao.jogadores[visao.lugar]?.maos ?? [])
  return maos.length === 0 ? null : maos.reduce((soma, m) => soma + (m.resultado?.ganhou ?? 0), 0)
}

function girar(el: HTMLElement): void {
  if (typeof el.animate !== 'function') return
  el.animate(movimentoReduzido() ? [{ opacity: 0 }, { opacity: 1 }] : [{ transform: 'perspective(500px) rotateY(88deg)' }, { transform: 'perspective(500px) rotateY(0deg)' }], { duration: VIRAR_MS, easing: EASE_OUT })
}

export function useMovimentoDoBlackjack(visao: VisaoBlackjack, ate: number, podeJogar: boolean, pecas: PecasDoBlackjack): void {
  const mostrados = useRef(ate)
  const podia = useRef(podeJogar)

  useLayoutEffect(() => {
    const novos = visao.eventos.filter((e) => e.n > mostrados.current && e.n <= ate)
    mostrados.current = Math.max(mostrados.current, ate)
    const monte = pecas.monte.current?.getBoundingClientRect()
    const chegou = (carta: string | undefined, atraso = 0): void => {
      const el = carta === undefined ? undefined : pecas.cartas.current.get(carta)
      if (el !== undefined && monte !== undefined) pousar(el, monte, 1, atraso)
    }
    for (const evento of novos) {
      switch (evento.tipo) {
        case 'apostou':
          tocarSomDasCartas('ficha')
          break
        case 'deu':
          tocarSomDasCartas('dar')
          ordemDeDar(visao).forEach((carta, i) => chegou(carta, i * ESCADA_MS))
          break
        case 'pediu':
        case 'dobrou':
        case 'bancaPediu':
          tocarSomDasCartas('jogar')
          chegou(evento.carta)
          break
        case 'dividiu': {
          tocarSomDasCartas('jogar')
          const { maos } = visao.jogadores[evento.lugar] ?? { maos: [] }
          const mao = evento.mao ?? 0
          ;[maos[mao]?.cartas[1], maos[mao + 1]?.cartas[1]].forEach((carta, i) => chegou(carta, i * ESCADA_MS))
          break
        }
        case 'virou': {
          tocarSomDasCartas('virar')
          const el = evento.carta === undefined ? undefined : pecas.cartas.current.get(evento.carta)
          if (el !== undefined) girar(el)
          break
        }
        case 'pagou':
          if ((meuGanho(visao) ?? 0) > 0) tocarSomDasCartas('bateu')
          break
        default:
          break
      }
    }
    if (podeJogar && !podia.current && !novos.some((e) => e.tipo === 'pagou')) tocarSomDasCartas('suaVez')
    podia.current = podeJogar
  }, [visao, ate, podeJogar, pecas])
}
