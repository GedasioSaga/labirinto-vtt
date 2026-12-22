/**
 * ESCUDO LARGADO (22/12/2026, item 16 do goal, 0,75 x 0,75 casa): um escudo só, deitado, visto de cima. Vai no chão da
 * batalha, encostado no caixote ou em cima do ouro. Este arquivo é a 1ª versão, o REDONDO DE TÁBUAS com a faixa pintada;
 * o de gomos, o de aço de costas, o de ponta e o quebrado moram em `versoes/escudoAvulsoVersoes.ts`. A madeira, o aro e a
 * bossa são de `apoioDosEscudos.ts`, os mesmos do escudo da bancada de armas.
 *
 * COMO LÊ a 25% de zoom: um disco de madeira com beira escura e um botão de metal no meio, claro de um lado e fundo do
 * outro. A faixa pintada de través é o que o separa da tampa de barril.
 *
 * Fica um pouco torto: o disco não mostra o giro, quem o mostra são as tábuas e a faixa. Lugares: `pintura` (a tinta da
 * faixa, dos gomos, do campo e a almofada de quem o largou de costas) e `metal` (o aro, a bossa e os rebites).
 */
import type { MontarMovel } from './contexto'
import type { Ponto } from './formas'
import { noTamanho } from './apoioDosLivrosEPapeis'
import { ESCURO_DO_FERRO } from './apoioDasMiudezasDeMesa'
import { escudoRedondo, faixa } from './apoioDosEscudos'

/** A medida em que o escudo é desenhado (px do protótipo). */
export const PEGADA_DO_ESCUDO: Ponto = [42, 42]
/** O raio do escudo redondo (px). */
export const RAIO_DO_ESCUDO = 20.2

export const montarEscudoAvulso: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_FERRO
  noTamanho(c, cena, PEGADA_DO_ESCUDO, (alvo) => {
    escudoRedondo({ c, cena: alvo }, { x: 0, y: 0, ang: -0.24 }, { R: RAIO_DO_ESCUDO, quantas: 6, pintura: faixa(c.m.pintura.rgb, 4.9), metal: c.m.metal, sem: 9700 })
  })
}
