/**
 * AMBULÂNCIA vista de cima (lote M8 da Cidade viva, 28/12/2026): o furgão claro de teto alto com a faixa vermelha em volta, a
 * barra de luz atrás do para-brisa, os dois faroletes de trás e, no teto, o ar-condicionado e o alçapão. SEM cruz vermelha e sem
 * estrela da vida: são símbolos protegidos. Quem diz "ambulância" é a faixa, a luz e, na outra versão, a maca.
 *
 * As luzes que piscam são `lib/mobilia/luzesDosModernos.ts`. A frente é a direita. Material: `pintura`. A versão de portas abertas
 * mora em `versoes/ambulanciaVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import type { MontarMovel } from './contexto'
import { barraDeLuz, caixaNoTeto, carro, corLisa, LUZ_CLARA, LUZ_VERMELHA, noTeto, pintar, VAN, type Ganchos, type Modelo } from './daCarroceria/carroceria'
import { caixa, type Ponto } from './formas'

/** 3,8 x 1,7 casas. */
export const PEGADA_DA_AMBULANCIA: Ponto = [106.4, 47.6]
const VERMELHO_DA_FAIXA: Rgb = [0xae, 0x5c, 0x4c]
export const CINZA_DO_TETO: Rgb = [0xb4, 0xb6, 0xb2]

export const DA_AMBULANCIA: Ganchos = {
  lado: ({ doChao }, s) => {
    if (doChao > 10 && doChao < 16) pintar(s, VERMELHO_DA_FAIXA)
  },
  ladoDaCabine: ({ daCintura }, s) => {
    if ((daCintura > 3 && daCintura < 10) || (daCintura > 11.5 && daCintura < 13)) pintar(s, VERMELHO_DA_FAIXA)
  },
  capo: ({ daBeira }, s) => {
    if (daBeira > 2 && daBeira < 8) pintar(s, VERMELHO_DA_FAIXA)
  },
  // A faixa dá a volta no teto: dos lados, e de través antes das portas de trás.
  teto: ({ daBeira, fx }, s) => {
    if ((daBeira > 3 && daBeira < 7.4 && fx < 0.24) || (fx > -0.86 && fx < -0.82 && daBeira > 3)) pintar(s, VERMELHO_DA_FAIXA)
  },
  porCima: (v) => {
    const { f, k, zTeto: zt, teto } = v
    barraDeLuz(v, teto.x1 - 7 * k, teto.w - 1.4 * k, (y) => (Math.abs(Math.abs(y) - 7.4) < 0.7 ? null : Math.abs(y) < 7 ? LUZ_CLARA : LUZ_VERMELHA), 7950, 7)
    for (const lado of [-1, 1]) {
      const y = lado * (teto.w - 4.6 * k)
      noTeto(f, caixa(teto.x0 + 1.4 * k, y - 3.2 * k, teto.x0 + 6 * k, y + 3.2 * k, 1.4 * k), zt + 0.6 * k, zt + 2.8 * k, k, () => corLisa(LUZ_VERMELHA, 0.3), 7955)
    }
    caixaNoTeto(v, [-0.46 * v.L, -13 * k, -0.14 * v.L, 13 * k], 5, CINZA_DO_TETO, 7980, 4.4)
    caixaNoTeto(v, [-0.72 * v.L, -8 * k, -0.57 * v.L, 8 * k], 2.4, CINZA_DO_TETO, 7984)
  },
}

export const AMBULANCIA: Modelo = { ...VAN, pegada: PEGADA_DA_AMBULANCIA, meiaLataria: 36.5, raioDaRoda: 0.24, teto: 1.46, passoDaCabine: 1, ganchos: DA_AMBULANCIA }

export const montarAmbulancia: MontarMovel = (c, cena) => carro(c, cena, AMBULANCIA)
