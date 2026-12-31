/** AS PESSOAS DA MESA nas telas de pinos: cada ficha de jogadora da aventura, com o nome e a cor da peça dela no mapa aberto. */
import { useMemo } from 'react'
import { corDoPino as corDaPecaDela } from '../../lib/marcadorDeContinente'
import { useAdventureStore } from '../../stores/adventureStore'
import { personagensAtivos } from '../../stores/donoDasFichas'
import { useMapStore } from '../../stores/mapStore'

const SEM_PECA = '#8a6a4a'

export interface PessoaDaMesa {
  ficha: string
  nome: string
  cor: string
}

export function usePessoasDaMesa(): { pessoas: readonly PessoaDaMesa[]; nomeDe: (ficha: string) => string } {
  const personagens = useAdventureStore(personagensAtivos)
  const tokens = useMapStore((s) => s.map.tokens)
  return useMemo(() => {
    const pessoas = personagens.map(({ id, nome }): PessoaDaMesa => {
      const peca = tokens.find(({ characterId }) => characterId === id)
      return { ficha: id, nome: nome.trim() || 'Sem nome', cor: peca === undefined ? SEM_PECA : corDaPecaDela(peca, null) }
    })
    const nomes = new Map(pessoas.map(({ ficha, nome }) => [ficha, nome]))
    return { pessoas, nomeDe: (ficha: string) => nomes.get(ficha) ?? 'alguém' }
  }, [personagens, tokens])
}
