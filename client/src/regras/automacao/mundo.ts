/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS: o MUNDO que os efeitos mexem (plano `docs/design/mecanicas/automacao-dos-acionaveis/
 * PLANO.md` §3). É o `Mundo` concreto do `AplicadorDeEfeitos<Mundo>` (`aplicador.ts`): as fatias (b) (estado, nível,
 * enchente, comporta, porta, luz) e (c) (vapor, gás, esteira, relógio, aviso, som, versão) leem e devolvem este
 * mesmo tipo, e a (e) o monta antes do toque e grava de volta o que mudou.
 *
 * Puro: um valor, sem store. Quem roda (a sessão do mestre) monta o mundo com o que tem agora e, no fim, leva cada
 * parte ao seu dono: o `mapa` à cena do acionável, os `estados` à aventura, os `cronometros` à mesa, e os `eventos`
 * a quem os executa (a mesa, a rede, o som). O efeito com atraso roda depois sobre um mundo NOVO, montado naquela hora.
 */
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { MapData } from '../../types/map'
import type { Cronometro } from '../cronometro'
import type { EfeitoDoPino } from './doPino'

/**
 * O que a regra pura não aplica sozinha: vai numa lista, na ordem em que os efeitos rodaram, e quem roda o mundo
 * executa. As fatias seguintes acrescentam os delas aqui.
 */
export type EventoDaSessao =
  /**
   * Efeito 1: o estado `estadoId` passou a `valor`. O `mapa` DESTE mundo (a cena do acionável) já está com o estado
   * aplicado, na ordem da lista; falta o que mora fora dele: as outras cenas carregadas e a rotina do NPC (o que o
   * `trocarEstadoDoMundo` da aventura faz além da cena aberta).
   */
  | { tipo: 'estado'; estadoId: string; valor: string }
  /** Efeito 11: a frase a quem tocou, ou a quem está na sala `salaId`; o som de uma vez, opcional. */
  | { tipo: 'avisar'; para: 'quemTocou' | 'sala'; salaId?: string; frase: string; som?: string }
  /** Efeito 9: a esteira da sala `salaId` anda `rodadas` vezes, uma a cada `cadaS` segundos (a primeira na hora). */
  | { tipo: 'esteira'; salaId: string; rodadas: number; cadaS: number }
  /** Efeitos 15 a 21 e 23, os do pino: a sessão os executa (`net/sessao/pinosNaSessao.ts`), na ordem da lista. */
  | { tipo: 'pino'; efeito: EfeitoDoPino }

export interface MundoDaAutomacao {
  /**
   * A cena do acionável (os alvos são da MESMA cena na v1, plano §3): portas, luzes, águas e enchentes, comportas,
   * fichas (o empurrão da comporta), salas (o vapor), gás pintado, esteiras e versões dos objetos.
   */
  mapa: MapData
  /** Os estados da aventura (`Adventure.estados`); vazio sem aventura (mapa solto). */
  estados: readonly EstadoDoMundo[]
  /** Os cronômetros da mesa (o relógio, efeito 10); vazio sem nenhum. */
  cronometros: readonly Cronometro[]
  /** O instante do passo (ms, relógio de parede): a enchente e o relógio contam a partir dele. */
  agoraMs: number
  /** O que fica para quem roda o mundo, na ordem em que aconteceu. */
  eventos: readonly EventoDaSessao[]
}

/** O mundo antes do toque: sem nenhum evento ainda. */
export function novoMundo(
  mapa: MapData,
  agoraMs: number,
  resto: { estados?: readonly EstadoDoMundo[]; cronometros?: readonly Cronometro[] } = {},
): MundoDaAutomacao {
  return { mapa, estados: resto.estados ?? [], cronometros: resto.cronometros ?? [], agoraMs, eventos: [] }
}

/** O mundo com mais um evento no fim da lista. */
export function comEvento(mundo: MundoDaAutomacao, evento: EventoDaSessao): MundoDaAutomacao {
  return { ...mundo, eventos: [...mundo.eventos, evento] }
}

/** O mundo com outro mapa; o MESMO mundo quando o mapa não mudou (nada a gravar). */
export function comMapa(mundo: MundoDaAutomacao, mapa: MapData): MundoDaAutomacao {
  return mapa === mundo.mapa ? mundo : { ...mundo, mapa }
}
