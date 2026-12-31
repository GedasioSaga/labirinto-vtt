/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, fatia (e): o TOQUE DO JOGADOR na sessão (plano `docs/design/mecanicas/
 * automacao-dos-acionaveis/PLANO.md` §3, "O disparo pelo jogador"). A sessão é a fonte da verdade: depois das conferências
 * de sempre (jogando, cena sem pausa, o limite de toques, o acionável no recorte DELE), a regra pura decide
 * (`planoDoToque`, origem 'jogador') com os estados da aventura, a mochila de quem tocou, o alcance e a trava.
 *
 * - Segue: a resposta de sempre (`pulled`) e o pedido ao app (`HostResult.automacao`), que roda a lista;
 * - recusa: `unavailable` (só o mestre), `far` (longe, com "só de perto") ou `stuck` (emperrada; a frase só se o mestre
 *   a ligou), só a quem tocou;
 * - trava (o toque dentro dela): `pulled` e mais nada, nem a ligação antiga;
 * - gasta ("puxar de novo: nada") ou sem efeito ligado: a lista não faz nada e a ligação antiga segue como hoje.
 *
 * A hora do último toque que valeu (`ultimoToqueMs`) é da sessão, por acionável, nunca do arquivo: 2 toques no mesmo
 * instante dão 1 mudança. A lista nunca vai ao fio: a jogadora só vê o mundo depois, pelo recorte.
 */
import type { AutomacaoDoAcionavel, Token } from '../../types/map'
import { carriedItemsOf } from '../../lib/items'
import { planoDoToque, type EstadoAgora } from '../../regras/automacao'
import type { HostMessage } from '../protocol'

/** O pedido ao app: só de onde veio e quem tocou. O que muda o app recalcula com o mundo da hora em que roda. */
export interface ToqueDaAutomacao {
  /** `frase`: a do pino novo que roda (`regras/pinos/`); ausente = a lista do acionável. */
  origem: { tipo: 'objeto' | 'pino'; id: string; frase?: string }
  /** "O jogador toca e eu aprovo": o mestre deixa (Pedidos) antes de rodar. */
  aprovar: boolean
  /** Cena de fundo: a cena do acionável (ausente = a aberta no editor). */
  sceneId?: string
  sceneName?: string
  playerId: string
  playerName: string
}

/** O que a lista decide do toque. */
export type ToqueNaLista =
  | { tipo: 'segue'; aprovar: boolean }
  | { tipo: 'recusa'; msg: HostMessage }
  | { tipo: 'trava' }
  | { tipo: 'antigo' }

export interface ContextoDaAutomacao {
  now: () => number
  estadosDoMundo: () => readonly EstadoAgora[]
}

export interface ToqueParaALista {
  /** A chave do acionável na sessão: a cena, o tipo e o id. */
  chave: string
  automacao: AutomacaoDoAcionavel
  /** Uma ficha de quem tocou encosta no acionável (a regra de alcance de hoje). */
  perto: boolean
  /** As fichas de quem tocou nesta cena: a mochila delas é a mochila do toque. */
  fichas: readonly Token[]
}

export function criarAutomacaoNaSessao(ctx: ContextoDaAutomacao) {
  const { now, estadosDoMundo } = ctx
  /** O último toque que valeu em cada acionável (chave → ms). */
  const ultimoToque = new Map<string, number>()

  function tocarNaLista(toque: ToqueParaALista): ToqueNaLista {
    const agoraMs = now()
    const mochila = toque.fichas.flatMap((ficha) => carriedItemsOf(ficha).map((item) => item.nome))
    const ultimo = ultimoToque.get(toque.chave)
    const plano = planoDoToque(toque.automacao, {
      origem: 'jogador',
      estados: estadosDoMundo(),
      mochila,
      perto: toque.perto,
      agoraMs,
      ...(ultimo === undefined ? {} : { ultimoToqueMs: ultimo }),
    })
    if (!('recusa' in plano)) {
      ultimoToque.set(toque.chave, agoraMs)
      return { tipo: 'segue', aprovar: plano.aprovar }
    }
    switch (plano.recusa) {
      case 'soOMestre':
        return { tipo: 'recusa', msg: { type: 'pin.lever.rejected', reason: 'unavailable' } }
      case 'longe':
        return { tipo: 'recusa', msg: { type: 'pin.lever.rejected', reason: 'far' } }
      case 'emperrada':
        return { tipo: 'recusa', msg: { type: 'pin.lever.rejected', reason: 'stuck', ...(plano.frase === undefined ? {} : { frase: plano.frase }) } }
      case 'trava':
        return { tipo: 'trava' }
      case 'gasta':
      case 'semEfeitos':
        return { tipo: 'antigo' }
    }
  }

  return { tocarNaLista }
}
