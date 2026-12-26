/**
 * O DESAFIO DO PINO DE MINIGAME, de qualquer jogo. Arquivo só de tipos: não
 * importa nada do app, só os contratos de cada jogo, para que `types/map.ts`,
 * a rede e o painel dependam daqui sem ciclo.
 */
import type { MinigameAlquimia } from './alquimia/tipos'
import type { MinigameCassino } from './cassino/tipos'
import type { PecaDoCassino } from '../regras/cassino/maquinas'
import type { EntradaBolha, MinigameBolha } from './bolha/tipos'
import type { MinigameDanca } from './danca/tipos'
import type { MinigameFogo } from './fogo/tipos'
import type { EntradaPesca, MinigamePesca } from './pesca/tipos'
import type { EntradaTiro, MinigameTiro } from './tiro/tipos'
import type { CenaAlavanca, EntradaAlavanca, MinigameAlavanca } from './alavanca/tipos'
import type { MinigamePuzzle } from '../puzzles/tipos'

/** O que fica gravado no pino (`Pin.minigame`): o desafio inteiro do jogo escolhido. */
export type MinigameDoPino = MinigameDanca | MinigamePesca | MinigameTiro | MinigameFogo | MinigameBolha | MinigameAlavanca | MinigameAlquimia | MinigameCassino | MinigamePuzzle

export type JogoDoMinigame = MinigameDoPino['jogo']

/**
 * O pouco do desafio que vai no recorte do JOGADOR (`Pin.minigameVisivel`):
 * o jogo e como ele começa, para o cartão saber se oferece "Pescar" ou
 * "Atirar", ou avisa que o mestre chama. Prêmio, consequência e música nunca
 * vão. A dança sempre começa pelo mestre.
 *
 * O FOGO e a BOLHA são a exceção da fala: o pedido de ajuda do NPC é o que o
 * jogador lê no cartão (pedido do usuário, 09/11/2026). "Apagar o fogo"
 * começa sozinho (`entrada: 'pino'`); a bolha começa sozinha só quando o
 * mestre deixou (`entrada` do pino). A equipe continua vindo do mestre, pelo painel.
 *
 * O PUZZLE sempre começa pelo jogador (`entrada: 'pino'`: encosta no selo e
 * examina). Do puzzle vai só o jogo: nome, regra, encaixes e progresso chegam
 * pela `VistaDoPuzzle` (`puzzles/recorte.ts`), e só a quem entra nele.
 */
export interface MinigameVisivel {
  jogo: JogoDoMinigame
  entrada: EntradaPesca | EntradaTiro | EntradaBolha | EntradaAlavanca
  /** De todo jogo com convite (menos o puzzle), e só com o selo legível: quem chama. */
  npc?: string
  /** De todo jogo com convite (menos o puzzle), e só com o selo legível: a fala de quem chama, no cartão. */
  fala?: string
  /** Só da alavanca: a cena (ponte ou canhão), para o cartão falar da coisa certa. */
  cena?: CenaAlavanca
  /** Só do cassino: a máquina ou o balcão, para o cartão falar da coisa certa. */
  peca?: PecaDoCassino
}
