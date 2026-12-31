/**
 * AS PESSOAS DA MESA nas telas de pinos: cada FICHA de jogadora desta cena, com o nome do personagem e a cor da peça. O pino guarda o id da
 * ficha, que é o que a sessão e o recorte conferem; o do personagem é outro, e escolher por ele deixaria o pino sem dona.
 */
import { useMemo } from 'react'
import { corDoPino as corDaPecaDela } from '../../lib/marcadorDeContinente'
import type { Personagem } from '../../lib/personagem'
import { useAdventureStore } from '../../stores/adventureStore'
import { personagensAtivos } from '../../stores/donoDasFichas'
import { useMapStore } from '../../stores/mapStore'
import { useVidaStore } from '../../stores/vidaStore'
import type { Token } from '../../types/map'

export interface PessoaDaMesa {
  ficha: string
  nome: string
  cor: string
}

/** De jogadora: a marcada assim, a ligada a um personagem de jogador ou a que alguém da sala controla. */
export function pessoasDasFichas(tokens: readonly Token[], personagens: readonly Pick<Personagem, 'id' | 'nome' | 'tipo'>[], naSala: ReadonlySet<string>): PessoaDaMesa[] {
  const doPersonagem = new Map(personagens.map((um) => [um.id, um]))
  return tokens.flatMap((ficha): PessoaDaMesa[] => {
    const dono = typeof ficha.characterId === 'string' ? doPersonagem.get(ficha.characterId) : undefined
    if (ficha.playerCharacter !== true && dono?.tipo !== 'jogador' && !naSala.has(ficha.id)) return []
    return [{ ficha: ficha.id, nome: dono?.nome.trim() || ficha.name.trim() || 'Sem nome', cor: corDaPecaDela(ficha, null) }]
  })
}

export function usePessoasDaMesa(): { pessoas: readonly PessoaDaMesa[]; nomeDe: (ficha: string) => string } {
  const personagens = useAdventureStore(personagensAtivos)
  const tokens = useMapStore((s) => s.map.tokens)
  const naSala = useVidaStore((s) => s.fichasDosJogadores)
  return useMemo(() => {
    const pessoas = pessoasDasFichas(tokens, personagens, naSala)
    const nomes = new Map(pessoas.map(({ ficha, nome }) => [ficha, nome]))
    // A ficha que já foi para outra cena segue na conta do pino, pelo nome que se sabe dela.
    return { pessoas, nomeDe: (ficha: string) => nomes.get(ficha) ?? 'alguém de outra cena' }
  }, [personagens, tokens, naSala])
}
