import type { MapData } from '../types/map'
import { cleanPlayerName } from './chat'
import { tokenAsSeenByPlayer } from './tokenPublicName'

/** O nome do personagem no chat tem o teto do nome de quem entra na sala (`NAME_MAX_LENGTH`): maior, a mesa recusaria a fala. */
export const NOME_DO_PERSONAGEM_MAX = 32

/**
 * FALAR COMO UM PERSONAGEM (22/12/2026, item 41): os nomes que a tela do mestre sugere, das fichas da cena aberta que
 * ninguém joga e que os jogadores podem ver. É o nome PÚBLICO: o vilão disfarçado de "Mercador" aparece como Mercador, e
 * a ficha sem rótulo ou oculta não aparece. Sugerir o nome de trabalho entregaria o segredo num clique.
 */
export function nomesParaFalar(map: MapData, donos: ReadonlySet<string>): string[] {
  const nomes = map.tokens
    .filter((token) => token.hidden !== true && !donos.has(token.id))
    .map((token) => cleanPlayerName(tokenAsSeenByPlayer(token, false).name).slice(0, NOME_DO_PERSONAGEM_MAX).trim())
    .filter((nome) => nome !== '')
  return [...new Set(nomes)].sort((a, b) => a.localeCompare(b, 'pt-BR'))
}
