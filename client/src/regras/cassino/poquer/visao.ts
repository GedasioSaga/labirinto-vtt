/**
 * O que um lugar vê da partida de pôquer. É a única saída do segredo: a mão dos outros só vai depois de aberta, e o
 * monte, as cartas queimadas e o sorteio não vão nunca, nem como quantidade. O mestre que joga recebe a visão do lugar
 * dele, igual a todos.
 */

import type { Carta } from '../../../lib/jogosDeMesa/cartas.ts'
import type { OpcoesDaPartida, Resultado } from '../../../lib/jogosDeMesa/contrato.ts'
import { maosAteSubir, type Cegas } from './cegas.ts'
import { poteDaMao, segue, type EstadoPoquer, type EventoPoquer, type FasePoquer, type HistoricoPoquer, type NestaMao, type PotePago, type SituacaoPoquer } from './estado.ts'
import { forcaDaMao, numeroDaCarta, postoDoNumero, type NomeDaMao } from './maos.ts'
import { potesDe, type Pote } from './potes.ts'

export interface JogadorVisto {
  fichas: number
  naRua: number
  situacao: SituacaoPoquer
  /** Recebeu cartas nesta mão. */
  temCartas: boolean
  /** As duas cartas, só depois de abertas. */
  cartas: Carta[] | null
  /** O nome da mão aberta, com o que há na mesa. */
  nomeDaMao: NomeDaMao | null
  pronto: boolean
  colocacao: number | null
  historico: HistoricoPoquer
  nestaMao: NestaMao
}

export interface VisaoPoquer {
  lugares: number
  /** As regras do convite, que a mesa inteira leu. */
  opcoes: OpcoesDaPartida
  /** `null` = só assiste. */
  meuLugar: number | null
  minhaMao: Carta[]
  /** O que eu tenho agora e as cartas que contam. */
  minhaForca: { nome: NomeDaMao; cartas: Carta[] } | null
  jogadores: JogadorVisto[]
  mesa: Carta[]
  fase: FasePoquer
  vezDe: number
  jogada: number
  botao: number
  mao: number
  cegas: Cegas
  /** Em quantas mãos as cegas sobem, contando esta. */
  sobemEm: number
  aposta: number
  minimo: number
  /** Tudo o que está em jogo na mão, com as apostas da rua. */
  pote: number
  /** O que já foi recolhido para o meio, por pote. */
  potes: Pote[]
  /** Quem levou cada pote, no fim da mão. */
  pagos: PotePago[]
  eventos: EventoPoquer[]
  fim: Resultado | null
}

function forcaCom(cartas: readonly Carta[], mesa: readonly Carta[]): { nome: NomeDaMao; cartas: Carta[] } | null {
  if (cartas.length === 0) return null
  if (cartas.length + mesa.length >= 5) {
    const { nome, cartas: melhores } = forcaDaMao([...cartas, ...mesa])
    return { nome, cartas: melhores }
  }
  const [uma, outra] = cartas.map((c) => postoDoNumero(numeroDaCarta(c)))
  return uma === outra ? { nome: 'Um par', cartas: [...cartas] } : { nome: 'Carta alta', cartas: [] }
}

/**
 * As cartas que ganharam o pote principal, para a mesa acender: as cinco de CADA um que o levou, porque no empate as mãos
 * são iguais e as cartas não. Sai das mãos já abertas; `null` = a mão não acabou, ou ninguém precisou mostrar.
 */
export function cartasQueValem({ fase, mesa, jogadores, pagos }: Pick<VisaoPoquer, 'fase' | 'mesa' | 'jogadores' | 'pagos'>): ReadonlySet<Carta> | null {
  const principal = fase === 'fimDaMao' ? pagos[0] : undefined
  if (principal === undefined || principal.cartas === null) return null
  const abertas = principal.vencedores.map((lugar) => jogadores[lugar]?.cartas ?? null)
  return new Set([...principal.cartas, ...abertas.flatMap((cartas) => (cartas === null ? [] : (forcaCom(cartas, mesa)?.cartas ?? [])))])
}

export function visaoDoLugar(e: EstadoPoquer, lugar: number | null): VisaoPoquer {
  const eu = lugar === null ? undefined : e.jogadores[lugar]
  return {
    lugares: e.lugares,
    opcoes: e.opcoes,
    meuLugar: eu === undefined ? null : lugar,
    minhaMao: eu === undefined ? [] : [...eu.cartas],
    minhaForca: eu === undefined ? null : forcaCom(eu.cartas, e.mesa),
    jogadores: e.jogadores.map((j) => ({
      fichas: j.fichas,
      naRua: j.naRua,
      situacao: j.situacao,
      temCartas: j.cartas.length > 0,
      cartas: j.aberta ? [...j.cartas] : null,
      nomeDaMao: j.aberta ? (forcaCom(j.cartas, e.mesa)?.nome ?? null) : null,
      pronto: j.pronto,
      colocacao: j.colocacao,
      historico: { ...j.historico },
      nestaMao: { ...j.nestaMao },
    })),
    mesa: [...e.mesa],
    fase: e.fase,
    vezDe: e.vezDe,
    jogada: e.jogada,
    botao: e.botao,
    mao: e.mao,
    cegas: { ...e.cegas },
    sobemEm: maosAteSubir(e.mao, e.opcoes),
    aposta: e.aposta,
    minimo: e.minimo,
    pote: e.fase === 'fimDaMao' ? 0 : poteDaMao(e),
    potes: e.fase === 'fimDaMao' ? [] : potesDe(e.jogadores.map((j) => j.naMao - j.naRua), e.jogadores.map(segue)).potes,
    pagos: e.pagos.map((p) => ({ ...p })),
    eventos: e.eventos,
    fim: e.fim,
  }
}
