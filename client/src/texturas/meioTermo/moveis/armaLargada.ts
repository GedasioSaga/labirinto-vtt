/**
 * ARMA LARGADA (22/12/2026, item 16 do goal, 0,9 x 0,4 casa): uma arma só, deitada, vista de cima. Vai no chão da
 * batalha, na mesa, no caixote, no monte de ouro e na mão do esqueleto. Este arquivo é a 1ª versão, a ESPADA RETA; a
 * curva, a adaga, as duas adagas, o machado, o facão, a besta e a cravada no chão moram em `versoes/armaLargadaVersoes.ts`.
 * O desenho de cada arma é de `apoioDasArmas.ts`, o mesmo da bancada de armas.
 *
 * COMO LÊ a 25% de zoom: um risco claro e comprido com uma cruz escura perto de uma ponta. É a cruz que diz espada: sem
 * ela, o risco claro é uma régua.
 *
 * Ela fica deitada e reta na pegada, sem o torto de coisa caída: quem dá o giro é o mestre, e o desenho já torto não
 * deixava pôr a espada rente à parede nem alinhar duas no cavalete. Lugares: `cabo` (a madeira, que também tinge o couro
 * do punho) e `metal` (a guarda, o pomo e os rebites); a lâmina é sempre aço.
 */
import type { MontarMovel } from './contexto'
import type { Ponto } from './formas'
import { madeiraCrua } from './apoioDosCaixotes'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO } from './apoioDasMiudezasDeMesa'
import { ESPADA, espada } from './apoioDasArmas'

/** A medida em que a arma é desenhada (px do protótipo). */
export const PEGADA_DA_ARMA: Ponto = [50.4, 22.4]

export const montarArmaLargada: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DA_ARMA, (alvo) => {
    espada({ c, cena: alvo, metal: c.m.metal, cabo: madeiraCrua(c.m.cabo) }, { x: 0, y: 0, ang: 0, k: 1.03 }, ESPADA, 9601)
  })
}
