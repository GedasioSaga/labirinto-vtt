import { lazy } from 'react'
import type { DemonstracaoDoJogo } from './tipos'

/**
 * OS JOGOS COM "VER COMO É" (24/12/2026; as fechaduras têm o delas em `fechaduras/demonstracao/`, e a Alquimia, no guia
 * dela). Cada um monta a tela de verdade, com o motor de verdade, e uma mão que joga certo (`<jogo>/mao.ts`). O Fogo e a
 * Bolha são do Godot: quem joga é o robô do próprio jogo, em sementes que ele vence.
 */
export const DEMONSTRACOES_DOS_JOGOS = {
  pesca: {
    frases: ['Segure para carregar o arremesso e solte com a força alta.', 'Quando a boia afundar, aperte.', 'Segure e solte para a barra ficar em cima do peixe.'],
    Palco: lazy(() => import('./PalcoDaPesca')),
  },
  tiro: {
    frases: ['Mire com o mouse e clique no alvo.', 'Acertos seguidos valem mais pontos.', 'Sem balas, R ou o botão direito recarrega.'],
    Palco: lazy(() => import('./PalcoDoTiro')),
  },
  danca: {
    frases: ['A seta cai: aperte a mesma seta quando ela chegar na linha.', 'Quanto mais perto da linha, mais pontos.'],
    Palco: lazy(() => import('./PalcoDaDanca')),
  },
  alavanca: {
    frases: ['Aperte X sem parar; no toque, aperte Girar.', 'Se a mão para, a catraca solta e a corrente puxa tudo de volta.', 'Chegue ao fim antes de o tempo acabar.'],
    Palco: lazy(() => import('./PalcoDaAlavanca')),
  },
  bolha: {
    frases: ['Mire no fogo e segure o botão esquerdo: a sombra mostra onde a bolha cai.', 'Solte quando a sombra chegar no fogo.', 'Apague todos os focos antes que cresçam.'],
    Palco: lazy(() => import('./PalcoDaBolha')),
  },
  cassino: {
    frases: ['Escolha a aposta e puxe a alavanca, ou aperte Girar.', 'Três iguais na linha pagam o que diz a tabela, da esquerda para a direita.', 'Apertar de novo para os rolos na hora: o resultado já estava decidido.'],
    Palco: lazy(() => import('./PalcoDoCassino')),
  },
  fogo: {
    frases: ['WASD anda, e o mouse olha e mira.', 'Clique, ou Espaço, usa a ferramenta no fogo.', 'Apague os focos antes que cheguem às casas.'],
    Palco: lazy(() => import('./PalcoDoFogo')),
  },
} satisfies Readonly<Record<string, DemonstracaoDoJogo>>

export type JogoComDemonstracao = keyof typeof DEMONSTRACOES_DOS_JOGOS

export function temDemonstracao(jogo: string): jogo is JogoComDemonstracao {
  return Object.hasOwn(DEMONSTRACOES_DOS_JOGOS, jogo)
}
