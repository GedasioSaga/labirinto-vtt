import type { Casa } from '../../lib/batalha/blocos'
import type { AutorDaAcao } from '../../lib/batalha/turnos'
import type { BatalhaDBTState } from '../batalhaDBTStore'
import { porCausaDoJogador } from './causaDaLinha'
import type { BatalhaState } from './tipos'

/** As duas batalhas da mesa (a mesma cena nunca está nas duas), lidas na hora de cada passo. */
export interface BatalhasDoPasso {
  batalha: () => Pick<BatalhaState, 'ligada' | 'somarCaminho' | 'arrastarOsAgarrados' | 'recalcularAuras'>
  dbt: () => Pick<BatalhaDBTState, 'somarCaminho'>
}

/**
 * O passo de um jogador no mapa, na batalha da cena: o caminho soma e o agarrado vai junto. É o par de
 * `andarDoMestreNaBatalha` (`arrastoDoMestre.ts`). Na DBT a linha leva quem andou, para o Desfazer dele valer.
 */
export function andarDoJogadorNaBatalha(sceneKey: string, tokenId: string, blocos: number, casas: readonly Casa[], jogador: { playerId: string; nome: string }, batalhas: BatalhasDoPasso): void {
  const autor: AutorDaAcao = { tipo: 'jogador', ...jogador }
  if (!batalhas.batalha().ligada(sceneKey)) {
    batalhas.dbt().somarCaminho(sceneKey, tokenId, blocos, casas, autor)
    return
  }
  porCausaDoJogador(() => batalhas.batalha().somarCaminho(sceneKey, tokenId, blocos, casas))
  // L7d (m): o agarrado vai junto. A sessão chama aqui ANTES de a ponte pôr a ficha no lugar novo (o `applyMove`, na
  // mesma tarefa); a vez seguinte da fila já a lê no lugar novo, e o arrastado anda até colar nela.
  // A armadilha e a zona que testa quem entra rolam já aqui: a ponte do mapa (`ponteDasCondicoes.ts`) também as chama, na
  // vez seguinte, mas não sabe quem andou, e o dano sairia como se o mestre o tivesse dado. Ali não testa outra vez.
  queueMicrotask(() =>
    porCausaDoJogador(() => {
      batalhas.batalha().arrastarOsAgarrados(sceneKey, tokenId, casas.length, autor)
      batalhas.batalha().recalcularAuras(sceneKey)
    }),
  )
}
