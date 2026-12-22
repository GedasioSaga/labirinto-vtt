/**
 * As VERSÕES do sarcófago de ouro (22/12/2026, item 16, família Lápides e túmulos): a 1ª, fechado, é o desenho de
 * `../sarcofagoDeOuro.ts`.
 *
 * - `aberto`: a tampa ao lado da caixa, de cabeça para baixo. Uma afina onde a outra alarga: assim as duas cabem inteiras na
 *   mesma base, e dentro da caixa se vê a múmia nas faixas.
 * - `aceso`: a joia do peito, os olhos e os sinais da coluna acesos, com o clarão no ouro em volta.
 * - `pintado`: o parente pobre, de madeira pintada: o ocre, o barro e o azul desbotados, a tinta saltando e a tábua rachada.
 */
import { rgb, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import { elipse, poligono, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { claridade, inclinacaoDoRolo, liso, tingir, traco } from '../apoioDosLivrosEPapeis'
import { mancha } from '../apoioDosCaixotes'
import { coisaEm, type Coisa } from '../apoioDasMiudezasDeMesa'
import { conter } from '../apoioDoTesouro'
import { ALTURA_DO_SARCOFAGO, contornoDeGente, DE_OURO, meiaLargura, naPegadaDoSarcofago, porFechado, porTampaDeGente, type Paleta } from '../sarcofagoDeOuro'
import type { VersoesDesenhadas } from '.'

const LINHO: Rgb = rgb('#c4b08a')
const VAO: Rgb = rgb('#3a3029')

// ---------- com a tampa ao lado ----------

/** O tamanho da caixa e da tampa nesta versão, contra o do sarcófago fechado: uma ao lado da outra na mesma base. */
const LADO_A_LADO = 0.76

/** A múmia nas faixas de linho, no fundo da caixa. */
function porMumia(coisa: Coisa): void {
  const { por, luz, pintada } = coisa
  const lado: readonly Ponto[] = [[7, -30.6], [13.4, -28], [15.2, -20], [14, -4], [11.6, 14], [9.2, 32], [7.8, 46], [8.4, 54], [5.4, 57.4]]
  const corpo = mancha([[0, -31.6], ...lado, [0, 58], ...[...lado].reverse().map(([x, y]): Ponto => [-x, y])])
  /** A faixa de linho: tiras de través, tortas, que trocam de rumo a cada tanto. */
  const enfaixar = (meia: (y: number) => number) => pintada((px, py, s, escala) => {
    const volta = Math.floor((py + 70) / 13)
    const rumo = volta % 2 === 0 ? 0.42 : -0.36
    const v = (py + rumo * px + 0.8 * ruido(px * 0.2, py * 0.2)) / 3.4
    const f = (v - Math.floor(v)) * 3.4
    s[3] += claridade(luz, inclinacaoDoRolo(px / (meia(py) + 1.4)) * 0.66, 0) * 0.95 - 0.1 + 0.1 * ruido(px * 0.5, Math.floor(v) * 3.1)
    tingir(s, [0x6e, 0x5a, 0x3e], 0.62 * traco(f - 0.4, 0.42, escala))
    s[3] += 0.08 * traco(f - 1.3, 0.5, escala)
    conter(s, 196)
  })
  const daMumia = (y: number): number => meiaLargura(y) * 0.68
  por(corpo, liso(LINHO), { tabua: 0, bisel: 0.9, contorno: 0.2, semente: 351, projeta: { dist: 2.4, forca: 0.5, suave: 1.2 }, textura: enfaixar(daMumia) })
  por(elipse(0, -42.4, 7.8, 10.2), liso(LINHO), { tabua: 0, bisel: 1, contorno: 0.2, tom: 1.06, semente: 352, projeta: { dist: 2, forca: 0.44, suave: 1 }, textura: enfaixar(() => 7.8) })
  // As faixas cruzadas no rosto deixam dois vãos.
  for (const q of [-1, 1]) por(elipse(q * 2.9, -43.4, 1.5, 0.9), liso(VAO), { tabua: 0, bisel: 0, contorno: 0, alfa: 0.8, semente: 353 })
}

/** A caixa sem a tampa: o rebordo de ouro, a parede de dentro na luz e a múmia no fundo. */
function porCaixaDeGente(coisa: Coisa): void {
  const { por, luz, pintada } = coisa
  const l = Math.hypot(luz[0], luz[1])
  por(contornoDeGente(1.4), liso(DE_OURO.ouro[2]), {
    tabua: 0,
    bisel: 0.9,
    contorno: 0.18,
    semente: 341,
    projeta: { dist: 6.4, forca: 0.46, suave: 2.2 },
    textura: pintada((px, py, s) => { s[3] += claridade(luz, inclinacaoDoRolo(px / (meiaLargura(py) + 2)) * 0.4, 0) + 0.12 * ruido(px * 0.3, py * 0.3); conter(s, 178) }),
  })
  // A parede de dentro: do lado da luz ela está na sombra; do outro, a luz bate nela.
  const boca = contornoDeGente(-2.2)
  por(boca, liso(DE_OURO.ouro[0]), {
    tabua: 0,
    bisel: 0,
    contorno: 0.2,
    semente: 342,
    textura: pintada((px, py, s) => {
      const q = (px * luz[0]) / l / (meiaLargura(py) + 1)
      s[3] += -0.42 * q - 0.22 + 0.16 * ruido(px * 0.3, py * 0.3)
    }),
  })
  por(contornoDeGente(-5.4), liso(VAO), { tabua: 0, bisel: 0, contorno: 0.1, semente: 343, recesso: { k: 3, forca: 0.3 }, textura: pintada((px, py, s) => { s[3] += 0.3 * ruido(px * 0.2, py * 0.2) + 0.1 }) })
}

const aberto = naPegadaDoSarcofago((c, cena) => {
  const k = LADO_A_LADO
  const caixaAberta = coisaEm(c, cena, { x: -9, y: -15, ang: 0, k })
  cena.sombras.push({ forma: contornoNoLugar(-9, -15, 0, k), z: ALTURA_DO_SARCOFAGO * 0.7 })
  porCaixaDeGente(caixaAberta)
  porMumia(caixaAberta)
  const lugar = { x: 8.6, y: 15.6, ang: Math.PI, k }
  cena.sombras.push({ forma: contornoNoLugar(lugar.x, lugar.y, lugar.ang, k), z: 12 })
  porTampaDeGente(coisaEm(c, cena, lugar), { paleta: DE_OURO }, 360)
})

/** O contorno de gente levado para o lugar, para a sombra no chão. */
function contornoNoLugar(x: number, y: number, ang: number, k: number): ReturnType<typeof contornoDeGente> {
  const f = contornoDeGente(1.9)
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const [meiaL, meiaA] = [(Math.abs(co) * f.b[2] + Math.abs(si) * f.b[3]) * k + 1, (Math.abs(si) * f.b[2] + Math.abs(co) * f.b[3]) * k + 1]
  return { b: [x - meiaL, y - meiaA, x + meiaL, y + meiaA], d: (px, py) => f.d(((px - x) * co + (py - y) * si) / k, ((py - y) * co - (px - x) * si) / k) * k }
}

// ---------- aceso ----------

const aceso = naPegadaDoSarcofago((c, cena) => porFechado(c, cena, { paleta: DE_OURO, aceso: true }))

// ---------- de madeira pintada, gasto ----------

const PINTADO: Paleta = {
  ouro: [rgb('#6b4d30'), rgb('#94703f'), rgb('#bb965a'), rgb('#d2b57e'), rgb('#e2cfa6')],
  marrom: rgb('#8a4c36'),
  azul: rgb('#587984'),
  risca: rgb('#4f6a74'),
  barro: rgb('#9a5a40'),
  traco: rgb('#463528'),
  sinais: rgb('#ddc894'),
}

/** As rachas da tábua, no rumo do veio (px do sarcófago). */
const RACHAS: readonly (readonly Ponto[])[] = [
  [[9.4, -24], [10.4, -10], [9, 4], [10.2, 20], [8.6, 34]],
  [[-13.6, 6], [-12.2, 20], [-12.8, 32], [-10.6, 44]],
  [[-4.4, -61], [-5.2, -54], [-3.8, -50]],
]

const pintado = naPegadaDoSarcofago((c: ContextoDoMovel, cena: Cena) => {
  porFechado(c, cena, { paleta: PINTADO, desgaste: { madeira: rgb('#8a6b49'), sem: 17, parte: 0.36 }, rachas: RACHAS })
  // As lascas de tinta que caíram na base.
  const cascas: readonly (readonly [number, number, number, Rgb])[] = [[19.6, 26, 1.5, PINTADO.ouro[3]], [22, 31, 1.1, PINTADO.marrom], [-20.4, 41, 1.4, PINTADO.azul], [-17.4, 47, 1, PINTADO.ouro[3]], [18.8, 45, 1.2, PINTADO.ouro[2]]]
  cascas.forEach(([x, y, r, cor], i) => {
    const caco = poligono([[x - r, y - r * 0.4], [x + r * 0.3, y - r * 0.8], [x + r, y + r * 0.2], [x - r * 0.2, y + r * 0.7]])
    cena.partes.push(c.peca(caco, liso(cor), { bisel: 0.3, contorno: 0.16, semente: 380 + i, projeta: { dist: 0.8, forca: 0.36, suave: 0.5 } }))
  })
})

export const versoesDoSarcofagoDeOuro: VersoesDesenhadas = { aberto, aceso, pintado }
