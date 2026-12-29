import { useEffect, useRef, type RefObject } from 'react'
import type { Resultado } from '../../lib/jogosDeMesa/index'
import type { VisaoDoDomino } from './MesaDeDomino'
import { tocarSomDoTabuleiro, type SomDoTabuleiro } from './somDoTabuleiro'
import type { VisaoDasDamas } from './TabuleiroDamas'
import type { VisaoDoXadrez } from './TabuleiroXadrez'

/**
 * O que se ouve quando chega uma visão nova: compara a de antes com a de agora
 * e diz os sons e quando cada um toca. A mesma visão de novo (alguém caiu, o
 * mestre ligou uma chave), a janela aberta no meio da partida e a pílula não
 * tocam nada. `soltou` = a peça já pousou, e já soou, quando a pessoa a soltou.
 */

export interface SomNaHora {
  som: SomDoTabuleiro
  /** Quanto espera, em ms, para casar com o movimento na tela. */
  em: number
}

/** A peça que anda sozinha chega à casa perto daqui (`DURACAO_LANCE_MS`, com a curva que freia no fim). */
const POUSO_MS = 150
/** A pedra do dominó aparece no lugar: o som vem quando ela assenta. */
const PEDRA_MS = 60
const XEQUE_MS = 110
const FIM_MS = 260

function doFim(antes: Resultado | null, agora: Resultado | null, lugar: number | null, em: number): SomNaHora[] {
  if (antes !== null || agora === null) return []
  return [{ som: !agora.empate && lugar !== null && agora.vencedores.includes(lugar) ? 'vitoria' : 'fim', em: em + FIM_MS }]
}

export function sonsDoXadrez(antes: VisaoDoXadrez, agora: VisaoDoXadrez, lugar: number | null, soltou: boolean): SomNaHora[] {
  const u = agora.ultimo
  const andou = u !== null && (antes.numeroLance !== agora.numeroLance || antes.vez !== agora.vez)
  const pouso = andou && !soltou ? POUSO_MS : 0
  return [
    ...(andou && !soltou ? [{ som: u.capturada === null ? ('pousar' as const) : ('capturar' as const), em: pouso }] : []),
    // No mate, quem fala é o som do fim.
    ...(andou && u.xeque && agora.fim === null ? [{ som: 'xeque' as const, em: pouso + XEQUE_MS }] : []),
    ...doFim(antes.fim, agora.fim, lugar, pouso),
  ]
}

export function sonsDasDamas(antes: VisaoDasDamas, agora: VisaoDasDamas, lugar: number | null, soltou: boolean): SomNaHora[] {
  const u = agora.ultimo
  const andou = u !== null && antes.lancesFeitos !== agora.lancesFeitos
  const pouso = andou && !soltou ? POUSO_MS : 0
  return [...(andou && !soltou ? [{ som: u.capturadas.length === 0 ? ('pousar' as const) : ('capturar' as const), em: pouso }] : []), ...doFim(antes.fim, agora.fim, lugar, pouso)]
}

export function sonsDoDomino(antes: VisaoDoDomino, agora: VisaoDoDomino, lugar: number | null, soltou: boolean): SomNaHora[] {
  const u = antes.lancesFeitos === agora.lancesFeitos ? null : agora.ultimo
  const jogada: SomNaHora[] =
    u === null || u.tipo === 'passar'
      ? []
      : u.tipo === 'comprar'
        ? [{ som: 'comprar', em: 0 }]
        : soltou
          ? []
          : [{ som: agora.quantidadeNaMao[u.lugar] === 0 ? 'bater' : 'pedra', em: PEDRA_MS }]
  return [...jogada, ...doFim(antes.fim, agora.fim, lugar, 0)]
}

/** Toca os sons de cada visão que chega. `soltou` volta a falso no primeiro lance que chega depois de a peça ser solta. */
export function useSonsDaPartida<Visao>(visao: Visao, lugar: number | null, sonsDe: (antes: Visao, agora: Visao, lugar: number | null, soltou: boolean) => SomNaHora[], soltou: RefObject<boolean>): void {
  const antes = useRef(visao)
  const marcados = useRef<number[]>([])

  useEffect(() => {
    const anterior = antes.current
    if (anterior === visao) return
    antes.current = visao
    const sons = sonsDe(anterior, visao, lugar, soltou.current)
    if (soltou.current) soltou.current = false
    for (const { som, em } of sons) {
      if (em === 0) tocarSomDoTabuleiro(som)
      else marcados.current.push(window.setTimeout(() => tocarSomDoTabuleiro(som), em))
    }
  }, [visao, lugar, sonsDe, soltou])

  // Fechar ou guardar a janela cala o que ainda não tocou.
  useEffect(() => () => marcados.current.splice(0).forEach((relogio) => window.clearTimeout(relogio)), [])
}
