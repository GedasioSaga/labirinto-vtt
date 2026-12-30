/**
 * AS FORMAS NOVAS DO CANO FINO (29/12/2026, o céu steampunk): a cruz, o registro de alavanca, a junta que vaza vapor e a boca aberta. O tubo,
 * o flange de cada ponta e o desgaste são os de `../cano.ts`, e por isso elas encostam nas quatro formas de antes sem diferença.
 */
import { ACO } from '../apoioDaLoja'
import { naPegada } from '../apoioDaCasaEDoHospital'
import { montarTubo, tracadoReto } from '../cano'
import type { MontarMovel } from '../contexto'
import { barra, caixa, elipse, uniao } from '../formas'
import { AGUA_VIVA, FULIGEM, naCupula, noTubo, porManometro, porRachadura, porRebites, porSombraEmCima, rebitesNaReta, VERMELHO_DO_REGISTRO, type Desenho } from './apoio'

/** O raio do cano fino, na régua de uma casa: o mesmo de `../cano.ts` (0,36 da meia casa). */
const R = 10
const noReto = (porCima: Desenho): MontarMovel => (c, cena) => { montarTubo(c, cena, tracadoReto(c.hw)); naPegada(1, 1, porCima)(c, cena) }

/** CRUZ: as quatro pontas da casa. */
export const montarCanoCruz: MontarMovel = (c, cena) => {
  const { hw, hh } = c
  montarTubo(c, cena, {
    caminhos: [[[-hw, 0], [hw, 0]], [[0, -hh], [0, hh]]],
    pontas: [
      { x: -hw, y: 0, dx: 1, dy: 0, bolsa: true },
      { x: hw, y: 0, dx: -1, dy: 0, bolsa: false },
      { x: 0, y: -hh, dx: 0, dy: 1, bolsa: true },
      { x: 0, y: hh, dx: 0, dy: -1, bolsa: false },
    ],
  })
}

/** REGISTRO: a alavanca atravessada no cano, com o manômetro ao lado. */
export const montarCanoComRegistro: MontarMovel = noReto((o, _a, _b, { m }) => {
  o.bloco(elipse(-6, 0, 7, 8), 14, 24, m.cano, 2, { camada: 3, bisel: 1.6, contorno: 0.46, metal: 0.3, pincel: naCupula(-6, 0, 7, 8) })
  porSombraEmCima(o, barra(-4, 2, 5, 19, 4), 6, 4, 2)
  const q = o.em(-6, 0, 1.05)
  q.bloco(uniao(barra(0, 0, 19, 0, 4), elipse(19, 0, 3.2, 3.2)), 24, 28, VERMELHO_DO_REGISTRO, 6, { camada: 4, bisel: 1.2, contorno: 0.5, metal: 0.2 })
  q.bloco(elipse(0, 0, 3.4, 3.4), 26, 31, ACO, 8, { camada: 5, bisel: 1.4, contorno: 0.46, metal: 0.4 })
  porManometro(o, 12, -2, 7, 26, 10, -0.9)
})

/** JUNTA VAZANDO: a luva rachada no meio do cano, com a água no chão. O vapor sai dela. */
export const montarCanoComJuntaVazando: MontarMovel = noReto((o, _a, _b, { m }) => {
  o.chapa(uniao(elipse(3, 16, 13, 6), elipse(12, 20, 7, 4)), 0.2, AGUA_VIVA, 2, { camada: 1, alfa: 0.42, contorno: 0.2, suave: 1.2 })
  o.bloco(caixa(-8, -R - 3, 8, R + 3, 1.4), 12, 22, m.cano, 4, { camada: 3, bisel: 1, contorno: 0.5, metal: 0.3, pincel: noTubo([[-20, 0], [20, 0]], R + 3) })
  porRebites(o, uniao(rebitesNaReta([-5.4, -9], [-5.4, 9], 3, 1.2), rebitesNaReta([5.4, -9], [5.4, 9], 3, 1.2)), 22, m.cano, 6, 3)
  porRachadura(o, [[-1, -13], [2, -6], [-2, 0], [2, 6], [0, 13]], 22, 8, { camada: 4, r: 1.3 })
})

/** BOCA ABERTA: o cano acaba no meio da casa, com o lábio virado e o escuro lá dentro. */
export const montarCanoDeBocaAberta: MontarMovel = (c, cena) => {
  const { hw } = c
  montarTubo(c, cena, { caminhos: [[[-hw, 0], [hw * 0.18, 0]]], pontas: [{ x: -hw, y: 0, dx: 1, dy: 0, bolsa: true }] })
  naPegada(1, 1, (o, a, _b, { m }) => {
    const x = a * 0.18
    o.sombra(caixa(x, -R - 2, x + 9, R + 2, 2), 14)
    o.chapa(elipse(x + 10, 0, 5, R - 0.6), 10, FULIGEM, 2, { camada: 2, contorno: 0.5 })
    o.bloco(caixa(x, -R - 2.6, x + 7, R + 2.6, 1.6), 0, 21, m.cano, 4, { camada: 3, bisel: 1.2, contorno: 0.5, metal: 0.3, pincel: noTubo([[0, 0], [40, 0]], R + 2.6) })
    o.chapa(uniao(elipse(x + 17, 3, 6, 4), elipse(x + 21, 8, 3, 2.4)), 0.2, FULIGEM, 6, { camada: 1, alfa: 0.34, contorno: 0, suave: 1.6 })
  })(c, cena)
}

