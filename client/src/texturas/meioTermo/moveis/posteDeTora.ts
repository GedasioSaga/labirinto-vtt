/**
 * POSTE DE TORA (22/12/2026, item 16 do goal, família "Cais de madeira"): a tora em pé na beira do cais, no canto da
 * ponte, na ponta do toldo e onde se amarra o barco, vista bem de cima. A 25% de zoom sobra um botão claro com aro escuro
 * e a sombra comprida de coisa alta: é a sombra que o separa de um prato no chão.
 *
 * O topo é o das estacas do cais (`apoioDoCais.ts`). O raio sai do menor lado da pegada; o vão da espiral é fixo, então o
 * poste mais grosso tem mais voltas. Lê `c.variante` (o jeito que sai do id do objeto): numa fila deles, um não é cópia do
 * outro. Material: `lenha` (a casca). As versões estão em `versoes/posteDeToraVersoes.ts`.
 */
import type { MontarMovel } from './contexto'
import { doJeito, ESCURO_DO_CAIS, porTora } from './apoioDoCais'

/** A altura do poste, em casas, e o raio dele em fração do menor meio lado. */
export const ALTURA_DO_POSTE = 0.8
const RAIO = 0.9

export const montarPosteDeTora: MontarMovel = (c, cena) => {
  cena.corDoPiso = ESCURO_DO_CAIS
  porTora(c, cena, { x: 0, y: 0, raio: Math.min(c.hw, c.hh) * RAIO, altura: c.g * ALTURA_DO_POSTE, casca: c.m.lenha, sem: doJeito(c, 21) })
}
