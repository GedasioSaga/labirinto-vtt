/**
 * ÔNIBUS visto de cima (lote M8 da Cidade viva, 28/12/2026): o urbano de paredes a prumo, com o ar-condicionado grande no meio do
 * teto, os dois alçapões de saída e a faixa de cor nas beiras. Sem linha, sem número e sem palavra: o visor do itinerário só tem
 * o risco aceso.
 *
 * Como lê de longe: o carro mais comprido da rua, com caixas no teto. A frente é a direita. Material: `pintura`. A versão escolar
 * mora em `versoes/onibusVersoes.ts`. Como as paredes são retas, as fatias são mais espaçadas (`reto`).
 */
import type { Rgb } from '../../ruido'
import { CINZA_DO_TETO } from './ambulancia'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixaNoTeto, carro, pintar, PLASTICO, VAN, type Ganchos, type Modelo } from './daCarroceria/carroceria'
import type { Ponto } from './formas'

/** 7,6 x 2 casas. */
export const PEGADA_DO_ONIBUS: Ponto = [212.8, 56]
const BRANCO_DO_TETO: Rgb = [0xce, 0xcc, 0xc2]
const JANELAS = [-0.76, -0.59, -0.42, -0.25, -0.08, 0.09, 0.26, 0.43, 0.6, 0.77] as const

export const ONIBUS: Modelo = {
  ...VAN,
  pegada: PEGADA_DO_ONIBUS,
  meiaLataria: 45,
  traseira: -0.975,
  frente: 0.975,
  rodas: [-0.5, 0.64],
  raioDaRoda: 0.27,
  nariz: 0.78,
  cintura: 0.8,
  porta: 0.8,
  teto: 1.72,
  cabineBase: [-0.975, 0.965],
  cabineTopo: [-0.97, 0.86],
  recuoDaCabine: 0.6,
  ombro: 2.4,
  colunas: JANELAS,
  vidroDoLado: [-0.93, 0.95],
  alturaDoVidro: 0.62,
  alturaDoParaBrisa: 1,
  portas: [0.9, 0.76, 0.08, -0.08],
  macanetas: [],
  passo: 2,
  passoDaCabine: 2,
  reto: true,
}

/** O teto claro com as duas beiras na cor da lataria; o ar-condicionado, os alçapões e o visor da frente. */
export function doUrbano(c: ContextoDoMovel): Ganchos {
  const cor = c.m.pintura.rgb
  return {
    lado: ({ doChao }, s) => {
      if (doChao > 24 && doChao < 30) pintar(s, BRANCO_DO_TETO)
    },
    teto: ({ daBeira, fx, x }, s) => {
      if (daBeira > 9 && fx < 0.77) pintar(s, BRANCO_DO_TETO)
      else pintar(s, cor)
      if (daBeira > 9.4 && Math.abs((((x / 26) % 1) + 1) % 1) < 0.05) s[3] -= 0.07
    },
    porCima: (v) => {
      const { k, L, teto } = v
      caixaNoTeto(v, [-0.3 * L, -20 * k, 0.04 * L, 20 * k], 8, CINZA_DO_TETO, 8020, 5.4)
      for (const x of [-0.62, 0.42]) caixaNoTeto(v, [(x - 0.045) * L, -9 * k, (x + 0.045) * L, 9 * k], 3, CINZA_DO_TETO, 8024)
      caixaNoTeto(v, [-0.9 * L, -16 * k, -0.76 * L, 16 * k], 4, PLASTICO, 8028, 4)
      caixaNoTeto(v, [teto.x1 - 8 * k, -24 * k, teto.x1 - 2 * k, 24 * k], 3.4, PLASTICO, 8030)
    },
  }
}

export const montarOnibus: MontarMovel = (c, cena) => carro(c, cena, { ...ONIBUS, ganchos: doUrbano(c) })
