/**
 * A VIDA NA TELA DO EDITOR (rotina de NPC, R3): a ponte entre a sala (quem joga, o ruído do mestre) e o relógio da vida
 * (`stores/vidaStore.ts`), sem desenho.
 *
 * - `VigiaDosJogadoresDaVida`: diz ao relógio quais fichas são de jogadores da sala. Só elas enchem a suspeita dos
 *   guardas (R3.2); uma ficha do mestre andando à frente do guarda não é ninguém para ele.
 */
import { useEffect } from 'react'
import { useVidaStore } from '../stores/vidaStore'

export interface VigiaDosJogadoresDaVidaProps {
  /** As fichas de cada jogador da sala (`PlayerInfo.tokenIds`). */
  jogadores: ReadonlyArray<{ readonly tokenIds: readonly string[] }>
}

export function VigiaDosJogadoresDaVida({ jogadores }: VigiaDosJogadoresDaVidaProps) {
  const chave = jogadores.flatMap((j) => j.tokenIds).sort().join('|')
  useEffect(() => {
    useVidaStore.getState().definirFichasDosJogadores(new Set(chave === '' ? [] : chave.split('|')))
  }, [chave])
  return null
}
