/**
 * CADA UM VÊ UMA PARTE na sessão (24/12/2026): de quem é cada pedaço da pista.
 * O pedaço é do JOGADOR e dura enquanto a sala estiver aberta: quem cai, sai do
 * puzzle ou recarrega volta com o mesmo. Mora aqui, e não no progresso do mapa,
 * porque o mapa é do mestre e vai para o arquivo; quem está na mesa, não.
 *
 * O SEGREDO: a vista de cada um sai só com os véus do pedaço dele
 * (`puzzles/olhares/olhares.ts`, `olharesNaVista`). Prova no fio:
 * `hostSession.olhares.test.ts`.
 */
import { comTrocaDeLado, olharDoJogador, pedacoParaQuemChega } from '../../puzzles/olhares/quemVeOQue'
import type { MapData } from '../../types/map'
import { seloDoPonto } from '../../lib/desafios'
import type { OlharDeQuemVe, OlharesDoPuzzle, PedacosDosOlhares } from '../../puzzles/tipos'
import type { PuzzleAberto } from '../puzzleNoHost'
import { quemEhOBoneco } from '../puzzleNoHost'
import type { PlayerRecord } from './registrosDaSessao'

interface ContextoDosOlhares {
  players: ReadonlyMap<string, Pick<PlayerRecord, 'clientId'>>
  puzzlesAbertos: ReadonlyMap<string, PuzzleAberto>
}

interface PedacosDados {
  /** O mestre mudou em quantos pedaços a pista se divide = nova distribuição. */
  pedacos: PedacosDosOlhares
  donos: Map<string, number>
}

export function criarOlharesNaSessao({ players, puzzlesAbertos }: ContextoDosOlhares) {
  const porPuzzle = new Map<string, PedacosDados>()

  function chaveDe(aberto: Pick<PuzzleAberto, 'cena' | 'desafioId'>): string {
    return `${aberto.cena}|${seloDoPonto(aberto.desafioId).desafioId}`
  }

  /** Quem está com este puzzle aberto e na sala agora, com o nome que os colegas leem na ficha. */
  function presentesEm(aberto: PuzzleAberto, map: Pick<MapData, 'tokens'>): Map<string, string> {
    const chave = chaveDe(aberto)
    const presentes = new Map<string, string>()
    for (const [id, outro] of puzzlesAbertos) {
      if (chaveDe(outro) !== chave || (players.get(id)?.clientId ?? null) === null) continue
      const ficha = map.tokens.find((token) => token.id === outro.tokenId)
      if (ficha !== undefined) presentes.set(id, quemEhOBoneco(ficha).nome)
    }
    return presentes
  }

  function donosDe(aberto: PuzzleAberto, olhares: OlharesDoPuzzle): Map<string, number> {
    const chave = chaveDe(aberto)
    const guardados = porPuzzle.get(chave)
    if (guardados !== undefined && guardados.pedacos === olhares.pedacos) return guardados.donos
    const novos: PedacosDados = { pedacos: olhares.pedacos, donos: new Map() }
    porPuzzle.set(chave, novos)
    return novos.donos
  }

  /** O que `playerId` vê agora. Quem ainda não tem pedaço recebe um aqui, e fica com ele. */
  function olharDe(playerId: string, aberto: PuzzleAberto, olhares: OlharesDoPuzzle, map: Pick<MapData, 'tokens'>): OlharDeQuemVe {
    const donos = donosDe(aberto, olhares)
    const presentes = presentesEm(aberto, map)
    if (!donos.has(playerId)) donos.set(playerId, pedacoParaQuemChega(olhares.pedacos, donos, presentes))
    return olharDoJogador(olhares, donos, presentes, playerId)
  }

  /** Trocar de lado: `false` = o pedaço está com alguém presente, ou a ficha do puzzle não deixa. */
  function trocarDeLado(playerId: string, aberto: PuzzleAberto, olhares: OlharesDoPuzzle, map: Pick<MapData, 'tokens'>, pedaco: number): boolean {
    const donos = donosDe(aberto, olhares)
    const trocados = comTrocaDeLado(olhares, donos, presentesEm(aberto, map), playerId, pedaco)
    if (trocados === null) return false
    porPuzzle.set(chaveDe(aberto), { pedacos: olhares.pedacos, donos: trocados })
    return true
  }

  /** Para o mestre: o pedaço de quem está dentro; `undefined` = o puzzle não é deste tipo. */
  function pedacoDe(playerId: string, aberto: PuzzleAberto): number | undefined {
    return porPuzzle.get(chaveDe(aberto))?.donos.get(playerId)
  }

  return { olharDe, trocarDeLado, pedacoDe }
}
