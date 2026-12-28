import type { NoPiso } from './pisos'

/**
 * A MANCHA DE GENTE (Cidade viva, B5, 28/12/2026): as casas da rua, da praça ou do cais que o mestre pintou com o pincel de
 * zona fora de toda Sala. Mora dentro da área de gente (`AreaDeGente.mancha`), que segue a zona como a da sala. Guarda só a
 * caixa pintada, um bit por casa: a rua de 200 x 6 casas são 200 letras, e o mapa de 200 x 200 inteiro, 6.668.
 *
 * Só do mestre: a jogadora recebe as pessoas à vista, nunca as casas, a zona nem quantas pessoas há
 * (`lib/nevoa/genteParaJogador.ts`).
 */
export interface ManchaDeGente extends NoPiso {
  /** O lado da casa quando ela foi pintada, em px: mudar a grade do mapa depois não tira a rua do lugar. */
  casa: number
  /** A primeira coluna e a primeira linha da caixa, em casas do mapa. */
  coluna: number
  linha: number
  colunas: number
  linhas: number
  /** Um bit por casa da caixa (linha × colunas + coluna), em base64. */
  bits: string
  /** Pintada por dentro de um lugar fechado por paredes (o pátio murado): vale só o lugar dela. Ausente = a rua aberta. */
  cercada?: true
}
