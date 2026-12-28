/**
 * FOOD TRUCK visto de cima (lote M8 da Cidade viva, 28/12/2026): o furgão-cozinha com a janela aberta do lado direito de quem
 * dirige, o toldo listrado por cima do balcão, a chapa dos molhos e a lousa do cardápio na calçada, só com riscos.
 *
 * Como lê de longe: um furgão com um toldo de listras do lado. A frente é a direita. O freguês fica embaixo do toldo, então a peça
 * não barra a passagem de fábrica. Material: `pintura`. A versão fechada mora em `versoes/foodTruckVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { CINZA_DO_TETO } from './ambulancia'
import { lisa } from './apoioDasReferencias'
import { levada } from './apoioDosCaixotes'
import type { MontarMovel } from './contexto'
import { caixaNoTeto, carro, corLisa, noTeto, pintar, PLASTICO, VAN, type Ganchos, type Modelo, type NoVeiculo } from './daCarroceria/carroceria'
import { caixa, capsula, elipse, type Ponto } from './formas'
import { alturas } from './pilhaDeFatias'

const VERMELHO_DO_TOLDO: Rgb = [0xb0, 0x5a, 0x4c]
const CREME_DO_TOLDO: Rgb = [0xe2, 0xd8, 0xc2]
const ACO: Rgb = [0xb0, 0xb4, 0xb4]

/** As coisas do teto da cozinha: o exaustor redondo, o ar-condicionado e a claraboia. */
export const DA_COZINHA: Ganchos = {
  lado: ({ doChao }, s) => {
    if (doChao > 10 && doChao < 13) pintar(s, VERMELHO_DO_TOLDO)
  },
  teto: ({ daBeira, fx }, s) => {
    if (fx < 0.42 && daBeira > 2.4 && daBeira < 6.4) pintar(s, VERMELHO_DO_TOLDO)
  },
  porCima: (v) => {
    const { f, k, L, zTeto: zt } = v
    const [x, y] = [-0.66 * L, -13 * k]
    noTeto(f, elipse(x, y, 11 * k, 11 * k), zt + 0.4 * k, zt + 6 * k, k, () => corLisa(ACO), 8130)
    noTeto(f, elipse(x, y, 7.6 * k, 7.6 * k), zt + 6 * k, zt + 8 * k, k, () => (_u, _v, px, py, _p, s) => {
      pintar(s, ACO)
      // As pás do exaustor.
      if (((Math.atan2(py - y, px - x) / (Math.PI / 4)) % 1 + 1) % 1 < 0.42) s[3] -= 0.2
    }, 8132)
    noTeto(f, elipse(x, y, 2.4 * k, 2.4 * k), zt + 8 * k, zt + 9.4 * k, k, () => corLisa(PLASTICO), 8134)
    caixaNoTeto(v, [-0.4 * L, -17 * k, -0.1 * L, 9 * k], 6, CINZA_DO_TETO, 8136, 4.6)
    caixaNoTeto(v, [0.06 * L, -11 * k, 0.26 * L, 11 * k], 2.4, [0x8e, 0xa2, 0xa8], 8140)
  },
}

/** 4 x 1,8 casas, fechado. */
export const COZINHA: Modelo = {
  ...VAN,
  pegada: [112, 50.4],
  meiaLataria: 41,
  raioDaRoda: 0.24,
  rodas: [-0.58, 0.62],
  cintura: 0.68,
  porta: 0.68,
  nariz: 0.6,
  teto: 1.56,
  cabineBase: [-0.96, 0.74],
  cabineTopo: [-0.955, 0.58],
  recuoDaCabine: 0.6,
  ombro: 2.4,
  colunas: [0.5],
  vidroDoLado: [0.52, 0.74],
  portas: [0.72, 0.5],
  macanetas: [0.53],
  passo: 2,
  passoDaCabine: 2,
  reto: true,
  ganchos: DA_COZINHA,
}

/** O vão de atendimento: de onde a onde, em fração do meio comprimento. */
const JANELA: Ponto = [-0.6, 0.28]

/** O balcão com os molhos, o toldo de listras inclinado, a franja em ondas e os dois braços. */
function toldoEBalcao(v: NoVeiculo): void {
  const { f, k, L, W } = v
  const g = 56 * k
  const [x0, x1] = [JANELA[0] * L, JANELA[1] * L]
  // O balcão passa do toldo de um lado: é ali que os molhos aparecem de cima.
  const balcao = caixa(x0 - 4 * k, W - 1 * k, x1 + 19 * k, W + 12 * k, 1.4 * k)
  for (const z of alturas(0.6 * g, 0.66 * g, 1.4 * k)) f.fatia(1, z, balcao, { classe: 'liso', rgb: ACO }, z >= 0.66 * g - 1e-6 ? { tabua: 0, bisel: 1.2 * k, contorno: 0.32, metal: 0.4, semente: 8150 } : lisa(0.86, undefined, 8151))
  for (const [i, cor] of ([[0xb4, 0x56, 0x48], [0xd2, 0xaa, 0x54], [0xe0, 0xda, 0xcc]] as const).entries()) {
    const x = x1 + (6 + i * 4.8) * k
    for (const z of alturas(0.68 * g, 0.82 * g, 1.4 * k)) f.fatia(1, z, elipse(x, W + 6 * k, 1.9 * k, 1.9 * k), { classe: 'liso', rgb: cor }, z >= 0.82 * g - 1e-6 ? { tabua: 0, bisel: 1 * k, contorno: 0.36, semente: 8153 + i } : lisa(0.9, undefined, 8156))
  }
  const fundo = 26 * k
  const passo = (x1 - x0) / 9
  const listras = (_u: number, _v: number, x: number, _y: number, _p: unknown, s: Float32Array): void => pintar(s, Math.floor((x - x0) / passo) % 2 === 0 ? VERMELHO_DO_TOLDO : CREME_DO_TOLDO)
  // O toldo desce da lataria para a rua: cada fatia, uma tira mais para fora e mais baixa.
  const tiras = 13
  for (let i = 0; i < tiras; i += 1) {
    const [y0, y1] = [W + (i * fundo) / tiras, W + ((i + 1) * fundo) / tiras + 0.4 * k]
    const z = 1.3 * g - (i / tiras) * 0.24 * g
    f.fatia(2, z, caixa(x0, y0, x1, y1), { classe: 'liso', rgb: CREME_DO_TOLDO }, { tabua: 0, bisel: 0, contorno: 0, textura: listras, luz: 0.04 - i * 0.006, semente: 8160 })
  }
  const pontas = W + fundo
  for (let i = 0; i < 9; i += 1) f.fatia(2, 1.05 * g, elipse(x0 + (i + 0.5) * passo, pontas, passo / 2, 3.4 * k), { classe: 'liso', rgb: i % 2 === 0 ? VERMELHO_DO_TOLDO : CREME_DO_TOLDO }, { tabua: 0, bisel: 0.7 * k, contorno: 0.24, tom: 0.92, semente: 8162 })
  for (const x of [x0, x1]) f.fatia(2, 1.31 * g, capsula(x, W, x, pontas, 0.9 * k), { classe: 'liso', rgb: PLASTICO }, { tabua: 0, bisel: 0.5 * k, contorno: 0.24, semente: 8164 })
}

/** A lousa do cardápio, aberta na calçada, e a lixeira. */
function naCalcada({ f, k, L, W }: NoVeiculo): void {
  const lousa = { x: 0.62 * L, y: W + 22 * k, ang: 0.22 }
  const riscos = (_u: number, _v: number, x: number, y: number, _p: unknown, s: Float32Array): void => {
    const [dx, dy] = [(x - lousa.x) / k, (y - lousa.y) / k]
    const [px, py] = [dx * Math.cos(lousa.ang) + dy * Math.sin(lousa.ang), dy * Math.cos(lousa.ang) - dx * Math.sin(lousa.ang)]
    if (Math.abs(px) < 8 && Math.abs(((py + 9) % 4.2) - 2.1) < 0.6 && px < 6 - ((Math.floor((py + 9) / 4.2) * 5) % 7)) pintar(s, [0xd2, 0xce, 0xc0])
  }
  for (const z of alturas(2 * k, 16 * k, 2 * k)) f.fatia(1, z, levada(caixa(-10.6 * k, -9 * k, 10.6 * k, 9 * k, 0.8 * k), lousa), { classe: 'madeira', rgb: [0x9a, 0x74, 0x4e] }, z > 15.9 * k ? { tabua: 0, bisel: 1 * k, contorno: 0.32, semente: 8170 } : lisa(0.9, undefined, 8171))
  f.fatia(1, 16.4 * k, levada(caixa(-8.6 * k, -7 * k, 8.6 * k, 7 * k, 0.4 * k), lousa), { classe: 'liso', rgb: [0x56, 0x60, 0x5a] }, { tabua: 0, bisel: 0.4 * k, contorno: 0.24, textura: riscos, semente: 8172 })
  const lixeira = elipse(-0.84 * L, W + 13 * k, 7.6 * k, 7.6 * k)
  for (const z of alturas(1 * k, 22 * k, 2 * k)) f.fatia(1, z, lixeira, { classe: 'liso', rgb: [0x7a, 0x86, 0x7c] }, z > 21.9 * k ? { tabua: 0, bisel: 1.6 * k, contorno: 0.32, semente: 8174 } : lisa(0.92, undefined, 8175))
  f.fatia(1, 22.6 * k, elipse(-0.84 * L, W + 13 * k, 4.6 * k, 4.6 * k), { classe: 'liso', rgb: PLASTICO }, { tabua: 0, bisel: 0.6 * k, contorno: 0.2, semente: 8176 })
}

/** 4 x 2,4 casas: o furgão encostado em cima, o toldo e a calçada embaixo. */
export const montarFoodTruck: MontarMovel = (c, cena) =>
  carro(c, cena, {
    ...COZINHA,
    ganchos: {
      ...DA_COZINHA,
      emVolta: (v) => {
        toldoEBalcao(v)
        naCalcada(v)
      },
    },
  }, { pegada: [112, 67.2], meio: [0, -21] })
