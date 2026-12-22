/**
 * PICARETA E PÁ vistas de cima (22/12/2026, família "Mina" do item 16 do goal): as ferramentas de cavar deitadas onde o
 * mineiro largou. Vão no chão da galeria, em cima de uma caixa, ao lado do trilho, do veio de minério e da cova. Até aqui
 * só havia a pá fincada num monte, de lado.
 *
 * Este é o desenho de partida, a PICARETA sozinha: o cabo claro na diagonal e, atravessada na ponta dele, a cabeça de
 * ferro curva, com um bico de um lado e a talhadeira do outro. As pontas são aço claro de bater na pedra, e o resto do
 * ferro é escuro: é esse arco escuro de pontas claras que se lê de longe.
 *
 * A 25% de zoom sobra um risco de madeira com um arco cinza atravessado: "alguém cavou aqui".
 *
 * Material: `cabo` (a madeira dos cabos; a ficha entra crua e clara, para o cabo não sumir no chão). O ferro e o aço são
 * fixos. As outras versões estão em `versoes/picaretaEPaVersoes.ts`.
 */
import type { MontarMovel } from './contexto'
import type { Ponto } from './formas'
import { madeiraCrua } from './apoioDosCaixotes'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO } from './apoioDasMiudezasDeMesa'
import { picareta } from './apoioDaMina'

/** A medida de partida (px do protótipo): 0,9 x 0,7 casa. */
export const PEGADA_DA_PICARETA: Ponto = [50.4, 39.2]

export const montarPicaretaEPa: MontarMovel = (c, cena) => {
  const cabo = madeiraCrua(c.m.cabo)
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DA_PICARETA, (alvo) => {
    picareta(c, alvo, { x: -0.6, y: 1.6, ang: -0.56, k: 1.14 }, cabo, 9110)
  })
}
