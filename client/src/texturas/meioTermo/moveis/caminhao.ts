/**
 * CAMINHÃO visto de cima (lote M8 da Cidade viva, 28/12/2026): a cabine de cara chata, o vão com o chassi à mostra e o baú claro
 * com as nervuras de través. A frente é a direita. Sem marca e sem letreiro no baú.
 *
 * Como lê de longe: duas caixas, a pequena com o para-brisa e a comprida atrás. Material: `pintura` (a cabine e a cinta do baú).
 * As outras versões (carroceria aberta, com carga) moram em `versoes/caminhaoVersoes.ts`.
 */
import type { Rgb } from '../../ruido'
import { lisa } from './apoioDasReferencias'
import type { ContextoDoMovel, MontarMovel } from './contexto'
import { caixaNoTeto, LANTERNA, pintar, PLASTICO, porCaixaAlta, porVeiculo, rodas, SEDA, type Modelo } from './daCarroceria/carroceria'
import { caixa, elipse, type Ponto } from './formas'
import { contato, type Cena } from './motor'
import { alturas, novoFatiador, type Fatiador } from './pilhaDeFatias'
import { sombraVarrida } from './apoioDasReferencias'

/** 4,8 x 1,8 casas. */
const PEGADA: Ponto = [134.4, 50.4]
/** Onde começa e onde acaba a carga, a meia largura dela e a altura do piso (px antes da escala). */
export const CARGA = { x0: -129, x1: 58, w: 43, piso: 28 } as const
const BRANCO_DO_BAU: Rgb = [0xcc, 0xca, 0xc0]
const CHASSI: Rgb = [0x50, 0x52, 0x54]

/** A cabine de cara chata, sozinha: a traseira dela é a parede de trás. */
const CABINE: Modelo = {
  ...SEDA,
  pegada: PEGADA,
  meiaLataria: 41,
  traseira: 0.53,
  frente: 0.965,
  rodas: [0.76],
  raioDaRoda: 0.27,
  nariz: 0.66,
  cintura: 0.68,
  porta: 0.68,
  teto: 1.32,
  cabineBase: [0.53, 0.955],
  cabineTopo: [0.55, 0.82],
  recuoDaCabine: 0.8,
  ombro: 3.4,
  colunas: [],
  vidroDoLado: [0.64, 0.95],
  alturaDoVidro: 0.44,
  alturaDoParaBrisa: 0.6,
  degrauAtras: false,
  portas: [0.9, 0.62],
  macanetas: [0.65],
  ganchos: {
    porCima: (v) => {
      // O defletor de ar e as duas buzinas.
      caixaNoTeto(v, [v.teto.x0 + 5 * v.k, -24 * v.k, v.teto.x0 + 15 * v.k, 24 * v.k], 6, PLASTICO, 8050, 5)
      for (const lado of [-1, 1]) caixaNoTeto(v, [v.teto.x0 + 20 * v.k, lado * 10 * v.k - 1.4 * v.k, v.teto.x0 + 28 * v.k, lado * 10 * v.k + 1.4 * v.k], 2.6, [0xba, 0xba, 0xb4], 8054)
    },
  },
}

/** O caminhão sem a carga: a cabine, o chassi, as rodas de trás e as sombras. `carga` põe o que vai em cima do chassi. */
export function caminhao(c: ContextoDoMovel, cena: Cena, alto: number, carga: (f: Fatiador, k: number) => void): void {
  const k = Math.min(c.hw / PEGADA[0], c.hh / PEGADA[1])
  const f = novoFatiador(c.peca, cena, c.giro)
  const sombras = porVeiculo(c, f, k, CABINE, c.m.pintura)
  const [x0, x1, w] = [CARGA.x0 * k, CARGA.x1 * k, CARGA.w * k]
  rodas(f, [-96 * k, -64 * k], 38.5 * k, 0.27 * c.g * k, 7.4 * k, k)
  for (const lado of [-1, 1]) for (const z of alturas(15 * k, 21 * k, 2 * k)) f.fatia(1, z, caixa(x0 + 4 * k, lado * 14 * k - 3 * k, 80 * k, lado * 14 * k + 3 * k, 0.8 * k), { classe: 'liso', rgb: CHASSI }, z >= 21 * k - 1e-6 ? { tabua: 0, bisel: 0.8 * k, contorno: 0.24, semente: 8056 } : lisa(0.9, undefined, 8057))
  // O tanque e a caixa de ferramentas, no vão.
  for (const lado of [-1, 1]) for (const z of alturas(8 * k, 22 * k, 2 * k)) f.fatia(1, z, caixa(-34 * k, lado * 30 * k - 8 * k, -4 * k, lado * 30 * k + 8 * k, 3 * k), { classe: 'liso', rgb: lado < 0 ? [0x9c, 0xa0, 0xa2] : PLASTICO }, lisa(0.95, undefined, 8058))
  carga(f, k)
  f.fechar()
  cena.sombras.push(...sombras, sombraVarrida(x0 + 2 * k, -w, x1, w, alto * k * 0.6, f.q, 0.2, 3), contato(elipse((x0 + x1) / 2, 0, (x1 - x0) * 0.48, w * 0.9), 0.3))
}

export const montarCaminhao: MontarMovel = (c, cena) => {
  const cor = c.m.pintura.rgb
  caminhao(c, cena, 96, (f, k) => {
    const { x0, x1, w, piso } = CARGA
    porCaixaAlta(f, {
      x0: x0 * k, x1: x1 * k, w: w * k, z0: (piso - 5) * k, z1: 98 * k, k, mat: { classe: 'liso', rgb: BRANCO_DO_BAU }, canto: 1.6, semente: 8060,
      pintar: (face, x, y, z, s) => {
        const [px, pz] = [x / k, z / k]
        if (face === 'alto') {
          // As nervuras de través, a cantoneira em volta e a cinta na cor da cabine.
          const beira = Math.min(px - x0, x1 - px, w - Math.abs(y / k))
          if (beira < 3.4) pintar(s, [0xa4, 0xa8, 0xa8])
          else if (px > x1 - 17 && px < x1 - 9) pintar(s, cor)
          const n = (((px - x0) / 13.4) % 1 + 1) % 1
          if (beira >= 3.4 && n < 0.09) s[3] -= 0.1
          else if (beira >= 3.4 && n < 0.18) s[3] += 0.05
          return
        }
        if (pz < piso + 1 || pz > 94) pintar(s, [0x92, 0x96, 0x98])
        else if (face === 'lado' && pz > 44 && pz < 54) pintar(s, cor)
        else if (face === 'tras') {
          if (Math.abs(y / k) < 0.6 || Math.abs(Math.abs(y / k) - 12) < 0.7) s[3] -= 0.18
          if (pz < piso + 7 && Math.abs(y / k) > w - 8) pintar(s, LANTERNA)
        }
      },
    })
  })
}
