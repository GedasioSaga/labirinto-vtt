/**
 * CARRO MODERNO (lote L11 do plano de arte por tema, 28/11/2026, `docs/design/arte-temas/PLANO.md`; tema Cidade
 * moderna): o carro de rua de hoje, de nenhuma marca e sem placa. A lataria pega a Cor do móvel (o lugar `pintura`);
 * o vidro fumê, a borracha, as rodas de liga, os faróis, as lanternas e o plástico preto são fixos. O capô aponta para
 * a direita da pegada (x positivo). As versões:
 *
 * - SEDÃ (a 1ª, `montarCarroModerno`): os três volumes, o capô que desce para o nariz, a cabine com o para-brisa
 *   deitado e o vidro de trás, o porta-malas;
 * - HATCH (`montarCarroModernoHatch`): mais curto, a cabine vai até a traseira e o vidro de trás fica quase de pé;
 * - TÁXI (`montarCarroModernoTaxi`): o sedã com o luminoso no teto (a caixa clara acesa, a faixa escura do letreiro
 *   na frente e atrás; nenhum texto);
 * - VIATURA (`montarCarroModernoViatura`) e AMBULÂNCIA (`montarCarroModernoAmbulancia`): aposentadas em 28/12/2026, quando
 *   viraram peças próprias (`viaturaDePolicia.ts`, `ambulancia.ts`). O desenho fica para o mapa que já as usa.
 *
 * O desenho em si mora em `daCarroceria/carroceria.ts`, dividido com os outros veículos de hoje. Pegada de partida: 3 x 1,5
 * casa; o desenho escala por inteiro com o menor dos dois lados. Perfil da 3/4: `{ modo: 'derivado', espessura: 0 }`.
 * Material: `pintura` (vale o rgb do material escolhido, pintado liso com o brilho do verniz no alto).
 */
import type { Rgb } from '../../ruido'
import { caixa } from './formas'
import type { MontarMovel } from './contexto'
import { barraDeLuz, carro, corLisa, FAIXA_ESCURA, FAIXA_VERMELHA, HATCH, LUZ_AZUL, LUZ_CLARA, LUZ_VERMELHA, noTeto, pintar, PLASTICO, SEDA, VAN, type Ganchos, type NoVeiculo } from './daCarroceria/carroceria'

const LUMINOSO: Rgb = [0xd8, 0xd2, 0xbe]

const entre = (v: number, a: number, b: number): boolean => v > a && v < b

function luminosoDoTaxi({ f, k, zTeto: zt, teto }: NoVeiculo): void {
  const xm = (teto.x0 + teto.x1) / 2
  const [mx, my] = [5 * k, 8 * k]
  noTeto(f, caixa(xm - mx, -my, xm + mx, my, 1.6 * k), zt + 0.7 * k, zt + 4.4 * k, k, (z) => (_u, _v, x, y, _p, s) => {
    if (z < zt + 1.4 * k) {
      pintar(s, PLASTICO)
      return
    }
    pintar(s, LUMINOSO)
    s[4] = 0.25
    if (Math.abs(x - xm) > mx - 0.8 * k && Math.abs(z - (zt + 2.8 * k)) < 0.55 * k && Math.abs(y) < 5.5 * k) {
      pintar(s, PLASTICO)
      s[4] = 0
    }
  }, 7940)
}

const DA_VIATURA: Ganchos = {
  lado: ({ doChao }, s) => {
    if (entre(doChao, 9, 15)) pintar(s, FAIXA_ESCURA)
  },
  porCima: (v) => barraDeLuz(v, v.teto.x1 - 6.5 * v.k, v.teto.w - 2 * v.k, (y) => (Math.abs(y) < 1.6 ? null : y < 0 ? LUZ_VERMELHA : LUZ_AZUL), 7945),
}

const DA_AMBULANCIA: Ganchos = {
  lado: ({ doChao }, s) => {
    if (entre(doChao, 10, 15)) pintar(s, FAIXA_VERMELHA)
  },
  ladoDaCabine: ({ daCintura }, s) => {
    if (entre(daCintura, 3, 9) || entre(daCintura, 10.5, 12)) pintar(s, FAIXA_VERMELHA)
  },
  porCima: (v) => {
    const { f, k, zTeto: zt, teto } = v
    barraDeLuz(v, teto.x1 - 5.5 * k, teto.w - 1.5 * k, (y) => (Math.floor((y + 60) / 6) % 2 === 0 ? LUZ_VERMELHA : LUZ_CLARA), 7950)
    for (const sy of [-1, 1]) {
      const [y0, y1] = sy > 0 ? [teto.w - 5 * k, teto.w - 1.5 * k] : [-teto.w + 1.5 * k, -teto.w + 5 * k]
      noTeto(f, caixa(teto.x0 + 1 * k, y0, teto.x0 + 3.6 * k, y1, 0.8 * k), zt + 0.6 * k, zt + 2.2 * k, k, () => corLisa(LUZ_VERMELHA, 0.2), 7955)
    }
  },
}

/** SEDÃ (a 1ª). */
export const montarCarroModerno: MontarMovel = (c, cena) => carro(c, cena, SEDA)
/** HATCH: mais curto, sem porta-malas. */
export const montarCarroModernoHatch: MontarMovel = (c, cena) => carro(c, cena, HATCH)
/** TÁXI: o sedã com o luminoso no teto. */
export const montarCarroModernoTaxi: MontarMovel = (c, cena) => carro(c, cena, { ...SEDA, ganchos: { porCima: luminosoDoTaxi } })
/** VIATURA: o sedã com a barra de luz e a faixa nas portas. */
export const montarCarroModernoViatura: MontarMovel = (c, cena) => carro(c, cena, { ...SEDA, ganchos: DA_VIATURA })
/** AMBULÂNCIA: a van de teto alto com a barra de luz e as faixas. */
export const montarCarroModernoAmbulancia: MontarMovel = (c, cena) => carro(c, cena, { ...VAN, ganchos: DA_AMBULANCIA })
