/**
 * AS VERSÕES do SOBRADO DE TELHADO DE ARDÓSIA (14/12/2026). A casa é a mesma (`erguerSobrado` de `../sobradoDeArdosia.ts`):
 *
 * - `apagado`: ninguém mora mais ali. Nenhuma luz, uma janela pregada com tábuas e outra de vidro quebrado, uma mansarda
 *   sem vidro, mais pedra faltando no telhado e metade das lanças do gradil no chão.
 * - `comTorreta`: a casa continua acesa, mas a guarnição tirou a chaminé e o remate da direita e pôs no lugar uma torreta
 *   dupla de domo, com os canos para cima à direita.
 */
import type { MontarMovel } from '../contexto'
import { torreta } from '../doSobrado/torreta'
import { ACESO, erguerSobrado } from '../sobradoDeArdosia'
import type { VersoesDesenhadas } from '.'

const apagado: MontarMovel = (c, cena) =>
  erguerSobrado(c, cena, {
    ...ACESO,
    aceso: false,
    pregada: 2,
    quebrada: 0,
    buracos: [[1.72, 0.7, 0.2], [-0.5, 0.74, 0.26], [0.5, 0.2, 0.18], [-1.62, 0.36, 0.12]],
    gradil: { ate: 1, quebrado: 0.45 },
    mansardaQuebrada: 1,
  })

const comTorreta: MontarMovel = (c, cena) =>
  erguerSobrado(c, cena, { ...ACESO, gradil: { ate: 0.8, quebrado: 0.2 }, noAlto: torreta, comRemateDireito: false })

export const versoesDoSobradoDeArdosia: VersoesDesenhadas = { apagado, comTorreta }
