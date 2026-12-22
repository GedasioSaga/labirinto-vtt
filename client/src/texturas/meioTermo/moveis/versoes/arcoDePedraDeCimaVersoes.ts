/**
 * As VERSÕES do ARCO DE PEDRA VISTO DE CIMA (22/12/2026, item 16 do goal): de verga reta sobre dois blocos, partido no meio,
 * com hera e com neve. A de partida, de blocos em cunha, é o `montarArcoDePedraDeCima` de `../arcoDePedraDeCima.ts`.
 */
import { hash } from '../../../ruido'
import { poligono, type Forma, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import type { ContextoDoMovel } from '../contexto'
import { liso, luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { mancha } from '../apoioDosCaixotes'
import { bloco, porNeveNaPedra, porPedraCaida, porPedraTalhada, porPedrisco, racha } from '../apoioDaRuinaDePedra'
import { gastoDaPedra, musgo } from '../apoioDosArcosDePedra'
import {
  CUNHAS,
  giroNaTela,
  ladosDoPe,
  MEIA_VIGA,
  meioDoPe,
  MUSGO_DO_ARCO,
  naTelaDoArco,
  noAlto,
  noChao,
  porArcoInteiro,
  porPe,
  porSombraDaViga,
  porSombraDoPe,
  porViga,
  type ArcoNaTela,
} from '../arcoDePedraDeCima'
import { folhasDaHaste, haste, porHaste, porHera, tonsDaHera, VERDE_DA_HERA, type FolhaDeHera } from '../../../../carimbos/pintados/_hera'
import type { ContextoDoCarimbo } from '../../../../carimbos/pintados/pintura'
import type { VersoesDesenhadas } from '.'

type NaTela = (arco: ArcoNaTela, tela: Cena) => void
const montarNaTela = (montar: NaTela) => (c: ContextoDoMovel, cena: Cena): void => naTelaDoArco(c, cena, montar)

// ---------- a verga reta ----------

/** O bloco bruto que serve de pé, em fração dos meios lados: só dois lados ainda são retos. */
const BLOCO_BRUTO: readonly Ponto[] = [[-1, -0.66], [-0.66, -1], [0.2, -0.93], [0.9, -0.99], [1, -0.3], [0.93, 0.62], [0.56, 1], [-0.4, 0.94], [-0.94, 0.72]]
/** A verga: uma pedra só, comprida, com a beira que o ponteiro deixou. */
const VERGA: readonly Ponto[] = [[-1, -0.5], [-0.94, -0.96], [-0.5, -1.04], [-0.1, -0.92], [0.34, -1.06], [0.8, -0.98], [0.97, -0.66], [1, 0.34], [0.95, 0.92], [0.52, 1.02], [0.06, 0.9], [-0.42, 1.06], [-0.92, 0.95], [-0.99, 0.4]]
/** Meio comprimento da verga (px da pegada escrita): os blocos sobram para fora dela. */
const MEIA_VERGA = 79
const ALTO_DO_BLOCO = 17
const FACE_DA_VERGA = 9.5

const porVerga: NaTela = (arco, tela) => {
  const { c, deitado, tons, m } = arco
  const luz = luzNaCoisa(0, 0)
  for (const lado of [-1, 1]) porSombraDoPe(arco, tela, lado)
  porSombraDaViga(arco, tela, -MEIA_VERGA, MEIA_VERGA, 0.5)
  for (const lado of [-1, 1]) {
    const desce = ALTO_DO_BLOCO * 0.42 * m.k
    const [x, y] = meioDoPe(arco, lado)
    const [a, b0] = ladosDoPe(arco)
    const b = b0 + (m.faceDoPe - desce) / 2
    const sem = 3420 + lado
    const gasto = gastoDaPedra(a, b, sem, luz, tons, 2)
    porPedraCaida(c, tela, {
      x, y: y + (m.faceDoPe - desce) / 2, ang: 0, pontos: BLOCO_BRUTO.map(([u, v]): Ponto => [u * a * lado, v * b]), tons, mat: c.m.pedra, sem,
      alto: ALTO_DO_BLOCO * m.k, tom: 0.97, luz: 0.06, chanfro: 3.6 * m.k, canto: 1.6, roida: 1,
      lascas: gasto.lascas,
      riscos: [...gasto.riscos, musgo(lado * a * 0.86, b * 0.5, 8 * m.k, 12 + lado)],
    })
  }
  const ang = giroNaTela(arco)
  const [x, y] = noAlto(arco, 0, 0)
  // De pé, a verga sobe na tela o que a face dela ocupa.
  const [cx, cy] = deitado ? [x, y] : [x, -FACE_DA_VERGA * m.k * 0.5]
  const pontos = VERGA.map(([u, v]): Ponto => [u * (MEIA_VERGA * m.ex - (deitado ? 0 : FACE_DA_VERGA * m.k * 0.5)), v * m.b])
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const noLugar = poligono(pontos.map(([px, py]): Ponto => [cx + px * co - py * si, cy + px * si + py * co]))
  // A face da verga é reta: a mesma beira, descida. A sombra dela cai nos blocos.
  const desce = FACE_DA_VERGA * m.k
  const face: Forma = { b: [noLugar.b[0], noLugar.b[1], noLugar.b[2], noLugar.b[3] + desce], d: (px, py) => Math.min(noLugar.d(px, py), noLugar.d(px, py - desce / 2), noLugar.d(px, py - desce)) }
  tela.partes.push(
    c.peca(face, liso(tons[0]), {
      bisel: 0,
      contorno: 0.2,
      semente: 5,
      projeta: { dist: 7 * m.k, forca: 0.44, suave: 2.6 },
      textura: (_u, _v, px, py, _p, s) => {
        const k = 0.9 + 0.24 * ruido(px * 0.1, py * 0.3) + 0.2 * ruido(px * 0.45, py * 0.45)
        for (let q = 0; q < 3; q += 1) s[q] = tons[0][q] * k
      },
    }),
  )
  const luzDela = luzNaCoisa(0, ang)
  const e = m.ex
  porPedraTalhada(c, tela, {
    x: cx,
    y: cy,
    ang,
    pontos,
    tons,
    mat: c.m.pedra,
    sem: 3440,
    tom: 1.01,
    luz: 0.18,
    chanfro: 3.4 * m.k,
    canto: 1.4,
    roida: 1,
    lascas: [{ x: -34 * e, y: -m.b, rumo: -Math.PI / 2, meia: 6, fundo: 4 }, { x: 40 * e, y: m.b, rumo: Math.PI / 2, meia: 7.5, fundo: 4.4 }, { x: 62 * e, y: -m.b, rumo: -Math.PI / 2, meia: 4.6, fundo: 3 }, { x: -62 * e, y: m.b, rumo: Math.PI / 2, meia: 5, fundo: 3 }],
    riscos: [
      racha([[6 * e, -m.b], [2 * e, -m.b * 0.5], [7 * e, -m.b * 0.1], [3 * e, m.b * 0.45], [8 * e, m.b]], luzDela, tons, 0.95),
      racha([[3 * e, m.b * 0.45], [-9 * e, m.b * 0.62], [-20 * e, m.b * 0.5]], luzDela, tons, 0.5),
      racha([[-56 * e, -m.b], [-53 * e, -m.b * 0.4], [-58 * e, 0.1 * m.b]], luzDela, tons, 0.55),
      racha([[56 * e, m.b], [59 * e, m.b * 0.3], [53 * e, -m.b * 0.2]], luzDela, tons, 0.5),
      musgo(-70 * e, -m.b * 0.5, 11 * m.k, 21),
      musgo(24 * e, -m.b * 0.8, 9 * m.k, 23),
      musgo(73 * e, m.b * 0.6, 8 * m.k, 27),
    ],
  })
}

// ---------- o partido ----------

/** As pedras do meio do arco, no chão (px da pegada escrita, no objeto): x, y, giro, meios lados e altura. */
const NO_CHAO: readonly (readonly [number, number, number, number, number, number])[] = [
  [-22, -16, 0.8, 6.4, 4.8, 6],
  [40, -14, -0.3, 8, 6, 8],
  [16, -7, -0.5, 11.5, 9, 11],
  [-12, 6, 0.35, 12.5, 10, 13],
  [37, 10, 1, 10.5, 8, 10],
  [12, 18, 0.1, 7, 5.4, 7],
  [-32, 18, -0.6, 4.6, 3.6, 4],
]

const porPartido: NaTela = (arco, tela) => {
  const { c, tons, m } = arco
  for (const lado of [-1, 1]) porSombraDoPe(arco, tela, lado, lado < 0 ? 1.7 : 1.4)
  porSombraDaViga(arco, tela, -MEIA_VIGA, -40, 0.36)
  porSombraDaViga(arco, tela, 62, MEIA_VIGA, 0)
  for (const lado of [-1, 1]) porPe(arco, tela, lado, 3580 + lado)
  porPedrisco(c, tela, ([[-26, 2, 13, 8], [4, 4, 18, 10], [28, 2, 16, 9], [46, 18, 8, 5]] as const).map(([x, y, espalha, n]) => { const [px, py] = noChao(arco, x * m.ex, y * m.k); return [px, py, espalha * m.k, n] as const }), tons, 3560)
  porViga(arco, tela, { pedras: CUNHAS, sem: 3500, tramos: [[0, 2], [6, 7]], riscos: MUSGO_DO_ARCO })
  NO_CHAO.map(([x, y, ang, a, b, alto], i) => ({ onde: noChao(arco, x * m.ex, y * m.k), ang: ang + giroNaTela(arco), a: a * m.k, b: b * m.k, alto: alto * m.k, sem: 3520 + i * 9 }))
    .sort((p, q) => p.onde[1] - q.onde[1])
    .forEach(({ onde: [x, y], ang, a, b, alto, sem }) => {
      const gasto = gastoDaPedra(a, b, sem, luzNaCoisa(0, ang), tons, 1.6)
      const pontos = bloco(a, b, sem, 1).map(([px, py]): Ponto => [py > 0 ? px * 0.8 : px, py])
      porPedraCaida(c, tela, { x, y, ang, pontos, tons, mat: c.m.pedra, sem, alto, tom: 0.94 + 0.1 * hash(sem, 1, 4771), luz: 0.04, chanfro: Math.min(2.4, b * 0.28), canto: 1, roida: 0.6, ...gasto })
    })
}

// ---------- a hera ----------

/**
 * As touceiras, do pé por onde a hera subiu à ponta dela: onde (px da pegada escrita), a meia largura da crista, quantas
 * hastes de cada lado, até onde as compridas pendem (px) e quantas folhas de cima.
 */
const TOUCEIRAS: readonly (readonly [number, number, number, number, number])[] = [[74, 15.5, 8, 10, 18], [43, 21, 10, 21, 28], [10, 13, 6, 13, 12], [-58, 9, 4, 9, 9]]
const FOLHA_DA_HERA: readonly [number, number] = [6.6, 3.8]

/** A hera que subiu por um pé, tomou metade do alto do arco e pende por cima da passagem. */
const porHeraNoArco: NaTela = (arco, tela) => {
  const { c, deitado, sentido, m } = arco
  const carimbo: ContextoDoCarimbo = { giro: 0, semente: 3, peca: c.peca, g: c.g }
  const pilha: { folha: FolhaDeHera; tom: number; nova: number }[] = []
  TOUCEIRAS.forEach(([meio, meia, hastes, pende, deCima], j) => {
    const h = (i: number, k: number): number => hash(i + j * 50, k, 4781)
    const fundo = Array.from({ length: 12 }, (_, i): Ponto => {
      const a = (i / 12) * Math.PI * 2
      return noAlto(arco, meio + (Math.cos(a) * meia * 0.74) / m.ex, Math.sin(a) * m.b * (0.42 + 0.2 * h(i, 9)))
    })
    tela.partes.push(c.peca(mancha(fundo), { classe: 'folha', rgb: VERDE_DA_HERA.escada[0] }, { bisel: 0, contorno: 0, suave: 1, semente: 2, projeta: { dist: 3, forca: 0.36, suave: 2 } }))
    for (let i = 0; i < hastes * 2; i += 1) {
      const lado = i % 2 === 0 ? 1 : -1
      const t = ((Math.floor(i / 2) + 0.5 + (h(i, 1) - 0.5) * 0.9) / hastes) * 2 - 1
      const ao = meio + (t * meia) / m.ex
      const [x, y] = noAlto(arco, ao, lado * m.b * 0.4)
      // Para o pé da tela ela pende: umas hastes compridas entre muitas curtas. Do mesmo tamanho, a touceira saía quadrada.
      const comprida = h(i, 3) ** 2.2
      const cai = deitado ? (lado > 0 ? 6 + pende * comprida : 4 + 5 * comprida) : 5 + 9 * comprida
      const rumo = (deitado ? 0 : Math.PI / 2) + (lado * Math.PI) / (deitado ? 2 : -2) - lado * (deitado ? 1 : -1) * sentido * t * 0.8 + (h(i, 2) - 0.5) * 0.7
      const ramo = haste({ x, y, rumo, comprimento: cai * m.k, vira: (h(i, 4) - 0.5) * 0.9, treme: 0.6, numero: i + j * 40 })
      porHaste(carimbo, tela, ramo, VERDE_DA_HERA.haste, 0.6, 5 + i)
      for (const { folha, ponta } of folhasDaHaste(ramo, { feitio: 'tres', vao: [3.6, 4.6], tamanho: FOLHA_DA_HERA, abre: 0.95, semente: i + j * 40 })) {
        pilha.push({ folha, tom: 2.8 - 1.8 * ponta + 1.4 * ruido(folha.x * 0.09, folha.y * 0.09), nova: ponta > 0.8 ? 0.4 : 0 })
      }
    }
    for (let i = 0; i < deCima; i += 1) {
      const t = ((i + h(i, 5)) / deCima) * 2 - 1
      const [x, y] = noAlto(arco, meio + (t * meia * 0.95) / m.ex, (h(i, 6) - 0.5) * m.b * 1.3 * (1 - 0.4 * t * t))
      pilha.push({ folha: { feitio: 'tres', x, y, rumo: Math.PI * 2 * h(i, 7), comprimento: FOLHA_DA_HERA[0] * (0.8 + 0.4 * h(i, 8)), semente: 9000 + i + j * 30 }, tom: 3.4 + 1.6 * h(i, 9) + 1.6 * ruido(x * 0.08, y * 0.08), nova: 0 })
    }
  })
  // Um ramo solto corre pela viga entre as touceiras: é ele que as liga.
  const solto = Array.from({ length: 12 }, (_, i): Ponto => noAlto(arco, 2 - i * 5, m.b * (0.1 + 0.55 * ruido(i * 0.5, 4.4))))
  const rumos = solto.map(([x, y], i) => { const [a, b] = i < solto.length - 1 ? [solto[i + 1][0] - x, solto[i + 1][1] - y] : [x - solto[i - 1][0], y - solto[i - 1][1]]; return Math.atan2(b, a) })
  porHaste(carimbo, tela, { pontos: solto, rumos }, VERDE_DA_HERA.haste, 0.7, 90)
  for (const { folha } of folhasDaHaste({ pontos: solto, rumos }, { feitio: 'tres', vao: [2.6, 3], tamanho: [5.4, 5], abre: 1.1, semente: 400 })) pilha.push({ folha, tom: 3.2 + 1.4 * ruido(folha.x * 0.2, folha.y * 0.2), nova: 0.15 })
  pilha.sort((a, b) => a.tom - b.tom)
  for (const { folha, tom, nova } of pilha) porHera(carimbo, tela, folha, tonsDaHera(VERDE_DA_HERA, Math.round(tom * 2) / 2, nova), { fio: 0.5, alto: 0 })
}

// ---------- a neve ----------

/**
 * Os mantos de neve no alto da viga: ao longo do arco (px da pegada escrita) e de través (em meias larguras, -1 = a beira de
 * trás). A neve fica do lado de trás e derrete para o pé da tela, em línguas de tamanhos diferentes.
 */
const MANTOS: readonly (readonly Ponto[])[] = [
  [
    [-80.5, -0.3], [-77, -0.84], [-66, -0.99], [-50, -0.9], [-33, -1], [-14, -0.95], [0, -1.12], [14, -0.98], [26, -0.93], [34, -0.58], [35, -0.1], [28, 0.1], [21, 0.18],
    [15, 0.6], [7, 0.86], [0, 0.6], [-7, 0.28], [-16, 0.2], [-24, 0.5], [-33, 0.88], [-42, 0.72], [-49, 0.28], [-58, 0.18], [-66, 0.46], [-74, 0.6], [-80, 0.26],
  ],
  [[46, -0.44], [51, -0.84], [62, -0.97], [73, -0.9], [80, -0.58], [81, -0.06], [77, 0.34], [70, 0.56], [63, 0.3], [56, 0], [49, -0.02]],
]
/** A neve na sobra de cada pé, para fora da viga: no canto de trás, onde o vento a junta (px da pegada escrita, no objeto). */
const NOS_PES: readonly (readonly Ponto[])[] = [
  [[-95, -21], [-91, -24.6], [-84, -24], [-82.6, -16], [-83.4, -7], [-86.2, -3.6], [-88.6, -7.6], [-91.4, -1.6], [-94.4, -4.6], [-95.4, -12]],
  [[83.8, -24], [90, -24.8], [94.8, -22], [95.4, -13], [93.8, -6.4], [91, -9], [88.2, -4.8], [84.8, -8.4], [83.4, -16]],
]

const porNeveNoArco: NaTela = (arco, tela) => {
  const { c, m } = arco
  NOS_PES.forEach((pontos, i) => porNeveNaPedra(c, tela, mancha(pontos.map(([x, y]) => noChao(arco, x * m.ex, y * m.k))), 1.9 * m.k, 88 + i))
  MANTOS.forEach((pontos, i) => porNeveNaPedra(c, tela, mancha(pontos.map(([ao, v]) => noAlto(arco, ao, v * m.b * 0.96))), 2.6 * m.k, 81 + i))
}

export const versoesDoArcoDePedraDeCima: VersoesDesenhadas = {
  verga: montarNaTela(porVerga),
  partido: montarNaTela(porPartido),
  comHera: montarNaTela((arco, tela) => {
    porArcoInteiro(arco, tela, { pedras: CUNHAS, sem: 3600 })
    porHeraNoArco(arco, tela)
  }),
  comNeve: montarNaTela((arco, tela) => {
    porArcoInteiro(arco, tela, { pedras: CUNHAS, sem: 3700 })
    porNeveNoArco(arco, tela)
  }),
}
