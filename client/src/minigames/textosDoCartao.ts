/**
 * OS TEXTOS DO CARTÃO DO SELO, por jogo: os do cartão do jogador
 * (`player/PlayerPinCard.tsx`) e os da prévia "O jogador vê" da ficha do
 * desafio (`components/livro/desafio/PreviaDoJogador.tsx`). Um lugar só, para
 * a prévia nunca dizer outra coisa que o cartão. Só dados, sem React.
 */
import type { JogoDoMinigame, MinigameVisivel } from './tipos'
import { nomeDaPeca } from './cassino/tipos'
import type { PecaDoCassino } from '../regras/cassino/maquinas'

/**
 * O REGISTRO DOS JOGOS no cartão: o que cada um diz quando o mestre não
 * escreveu nada no pino (`vazio`) e quando quem chama é o mestre (`doMestre`).
 * `Record` de todos os jogos: jogo novo sem frase não compila — nenhum cai na
 * frase da dança por engano (bug de 09/11/2026: o Fogo dizia "Desafio de dança").
 */
export const TEXTOS_DO_JOGO: Record<JogoDoMinigame, { titulo: string; vazio: string; doMestre: string }> = {
  danca: { titulo: 'Dança', vazio: 'Um desafio de dança espera por aqui.', doMestre: 'Desafio de dança. O mestre chama quando for a hora.' },
  pesca: { titulo: 'Pesca', vazio: 'Um lugar para pescar.', doMestre: 'Pesca. O mestre chama quando for a hora.' },
  tiro: { titulo: 'Barraca de tiro', vazio: 'Uma barraca de tiro ao alvo.', doMestre: 'Barraca de tiro. O mestre chama quando for a hora.' },
  fogo: { titulo: 'Fogo na Floresta', vazio: 'Fogo na floresta! Alguém precisa de ajuda aqui.', doMestre: 'Fogo na floresta. O mestre chama quando for a hora.' },
  bolha: { titulo: "Bolha d'Água", vazio: 'Fogo! Alguém precisa de ajuda para apagar com bolhas.', doMestre: "Bolha d'Água. O mestre chama quando for a hora." },
  alavanca: { titulo: 'Alavanca da ponte', vazio: 'Uma alavanca diante da ponte levadiça erguida.', doMestre: 'Alavanca da ponte. O mestre chama quando for a hora.' },
  // A mesa de alquimia também começa por quem encosta; o `doMestre` só aparece no cartão que não tem como pedir daqui.
  alquimia: { titulo: 'Mesa de alquimia', vazio: 'Almofariz, frascos e uma chama baixa. Dá para preparar poções aqui.', doMestre: 'Mesa de alquimia. Encoste a ficha e toque em "Usar a mesa".' },
  // O cassino também começa por quem encosta; o título de cada peça sai de `textosDoJogoDoSelo`.
  cassino: { titulo: 'Cassino', vazio: 'As luzes piscam e os rolos esperam uma ficha.', doMestre: 'Cassino. Encoste a ficha na máquina e toque em "Jogar".' },
  // O puzzle começa pelo jogador ("Examinar", na tela do puzzle); o mestre nunca chama. O nome dele não vem no recorte.
  puzzle: { titulo: 'Puzzle', vazio: 'Há algo aqui para examinar de perto.', doMestre: 'Um mecanismo para examinar de perto.' },
}
/**
 * A ALAVANCA NA CENA DO CANHÃO (B6 das NOTAS do editor, 21/11/2026): o mesmo
 * jogo, outra coisa no mapa. Sem cena no recorte (host de antes), a ponte.
 */
const TEXTOS_DA_ALAVANCA_DO_CANHAO = {
  titulo: 'Alavanca do canhão',
  vazio: 'Uma alavanca ao lado das lajes do baluarte.',
  doMestre: 'Alavanca do canhão. O mestre chama quando for a hora.',
}
/** As peças do cassino que não são máquina de rolos. */
const VAZIO_DA_PECA: Readonly<Partial<Record<PecaDoCassino, string>>> = {
  balcao: 'Aqui se pega, se compra e se troca ficha.',
  keno: 'O globo está cheio de bolas, e o painel espera a sua cartela.',
  bingo: 'As cadeiras se enchem e a gaiola de bolas espera a manivela. Pegue a sua cartela.',
  pachinko: 'A bandeja está cheia de bolas de aço. A força da mola é da sua mão.',
}
/** Os textos do jogo deste selo: os do registro do cartão, com a cena da alavanca. */
export function textosDoJogoDoSelo(visivel: MinigameVisivel | undefined): { titulo: string; vazio: string; doMestre: string } {
  const jogo = visivel?.jogo ?? 'danca'
  if (jogo === 'alavanca' && visivel?.cena === 'canhao') return TEXTOS_DA_ALAVANCA_DO_CANHAO
  if (jogo === 'cassino' && visivel?.peca !== undefined) {
    return { ...TEXTOS_DO_JOGO.cassino, titulo: nomeDaPeca({ npc: visivel.npc, peca: visivel.peca }), vazio: VAZIO_DA_PECA[visivel.peca] ?? TEXTOS_DO_JOGO.cassino.vazio }
  }
  return TEXTOS_DO_JOGO[jogo] ?? TEXTOS_DO_JOGO.danca
}
