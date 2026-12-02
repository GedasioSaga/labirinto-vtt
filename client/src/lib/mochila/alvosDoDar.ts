import type { Personagem } from '../personagem'
import type { Token } from '../../types/map'

/**
 * Quem pode receber no "Dar a…" do mestre (N1 da troca com NPC, 02/12; docs/design/itens-rework/PLANO.md,
 * "Troca com NPC e fim do Caderno"). A lista separa Jogadores e NPCs. O NPC deste mapa aparece pelo nome do
 * token ("Hector 2", a cópia que está ali); o `modelo` é a ficha de NPC que não é cópia e não está neste mapa:
 * dar a ela só vale para as cópias postas depois (o "dei ao Hector e não apareceu" do dono).
 */
export interface AlvoDoDar {
  id: string
  nome: string
  grupo: 'jogador' | 'npc'
  modelo?: true
}

/** Os jogadores, depois os NPCs deste mapa (pelo nome do token), depois os outros NPCs; sem quem dá. */
export function alvosDoDar(personagens: readonly Personagem[], deId: string, tokensDoMapa: readonly Pick<Token, 'characterId' | 'name'>[]): AlvoDoDar[] {
  const nomeNoMapa = new Map<string, string>()
  for (const token of tokensDoMapa) {
    if (token.characterId !== null && !nomeNoMapa.has(token.characterId)) nomeNoMapa.set(token.characterId, token.name.trim())
  }
  const jogadores: AlvoDoDar[] = []
  const noMapa: AlvoDoDar[] = []
  const foraDoMapa: AlvoDoDar[] = []
  for (const candidato of personagens) {
    if (candidato.id === deId) continue
    const doMapa = nomeNoMapa.get(candidato.id)
    const nome = doMapa || candidato.nome.trim() || 'Sem nome'
    if (candidato.tipo === 'jogador') jogadores.push({ id: candidato.id, nome, grupo: 'jogador' })
    else if (doMapa !== undefined) noMapa.push({ id: candidato.id, nome, grupo: 'npc' })
    else if (candidato.combate?.modeloId !== undefined) foraDoMapa.push({ id: candidato.id, nome, grupo: 'npc' })
    else foraDoMapa.push({ id: candidato.id, nome, grupo: 'npc', modelo: true })
  }
  return [...jogadores, ...noMapa, ...foraDoMapa]
}
