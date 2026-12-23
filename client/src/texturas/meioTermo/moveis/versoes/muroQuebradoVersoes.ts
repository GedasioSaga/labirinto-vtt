/**
 * As VERSÕES do MURO QUEBRADO (22/12/2026, item 16 do goal): em L, em T, em U, a ponta que se desfaz em blocos, o alicerce
 * baixo, o com hera e o com neve. A versão de partida (o reto) é o `montarMuroQuebrado` de `../muroQuebrado.ts`.
 *
 * O L, o T e o U nascem na pegada do reto (3 x 0,7), porque a versão não muda o tamanho dela, e ali só cabe o braço de
 * cima. Então as pernas descem 1,5 casa para FORA da pegada, como o canto do `guardaCorpoDeMadeira`: espremidas dentro dela
 * viravam tocos, e o U lia como banco de pedra visto de frente. ESTICADOS para 1,2 casa de altura ou mais, eles enchem a
 * pegada. A parede é a do reto nos dois casos, e as pernas correm onde um reto em pé correria: com as beiras alinhadas, uma
 * peça emenda na outra.
 */
import { hash, type Rgb } from '../../../ruido'
import type { ContextoDoMovel } from '../contexto'
import type { Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { ESCURO_DA_PEDRA } from '../apoioDasReferencias'
import { mancha } from '../apoioDosCaixotes'
import { naTela } from '../pilhaDeFatias'
import { quartosDoGiro } from '../pipaDeitada'
import { bloco, paraBaixo, porNeveNaPedra, porPedraCaida, porPedrisco, tonsDaRuina } from '../apoioDaRuinaDePedra'
import {
  caidosDoBraco,
  chaoDoMuro,
  DEGRAU,
  FOLGA,
  INTEIRA,
  levantarMuro,
  medidasDoMuro,
  plantaDeUmBraco,
  porCaido,
  RUINA,
  subidaDo,
  type Braco,
  type Caido,
  type Medidas,
  type MuroNaTela,
  type Ninho,
  type NoVao,
  type Planta,
  type Ponta,
} from '../muroQuebrado'
import { folhasDaHaste, haste, porHaste, porHera, tonsDaHera, VERDE_DA_HERA, type FolhaDeHera } from '../../../../carimbos/pintados/_hera'
import type { ContextoDoCarimbo } from '../../../../carimbos/pintados/pintura'
import type { VersoesDesenhadas } from '.'

// ---------- o L, o T e o U ----------

/** Um braço que desce do deitado: onde (0 = a beira de cá, 1 = a de lá), até onde (fração da altura) e o número dele. */
type Perna = readonly [onde: number, ate: number, sem: number]

/**
 * Até esta altura (px) a pegada só tem lugar para o braço de cima, e as pernas saem dela. A de fábrica (0,7 casa) fica
 * abaixo em toda grade até 100; na de 64, a planta passa a encher a pegada com 1,1 casa de altura.
 */
const PEGADA_BAIXA = 80
/** O comprimento da perna que sai da pegada, em grossuras do muro: 1,5 casa na de fábrica. */
const PERNA_DE_FORA = 3.25
/** O muro mais fino que ainda se lê (px), e o mais que a face tem para cada px de grossura: o do reto. */
const GROSSURA_MINIMA = 9
const FACE_POR_GROSSURA = 0.63
/** A ponta da perna: um degrau só. Quem desce na tela mostra a face de cada degrau, e dois seguidos liam como escada. */
const PONTA_DA_PERNA: Ponta = { degraus: [20], queda: 34 }
/** Quantas grossuras a planta precisa de altura, com a face, e de largura por perna: menos que isso a perna vira toco. */
const NA_ALTURA = 4.2
const NA_LARGURA = 1.1

/**
 * A planta tem a grossura do muro reto, para um emendar no outro. Na pegada que não dá para isso a parede afina, e a perna
 * guarda a proporção: com 2 casas de altura ela já tem a do reto.
 */
function medidasDaPlanta(c: ContextoDoMovel, baixa: boolean, pernas: number): Medidas {
  const reto = medidasDoMuro(c)
  const naLargura = (c.w - 2 * FOLGA) / (NA_LARGURA * (pernas + 1))
  const naAltura = baixa ? Infinity : (c.h - 2 * FOLGA) / NA_ALTURA
  const grossura = Math.max(GROSSURA_MINIMA, Math.min(reto.grossura, naLargura, naAltura))
  return { grossura, face: Math.min(reto.face, grossura * FACE_POR_GROSSURA) }
}

/** A que distância da beira do chão corre o meio de um braço: a do reto posto ao longo dela, para um emendar no outro. */
const daBeira = ({ grossura, face }: Medidas, dePeNaTela: boolean): number => (grossura + (dePeNaTela ? face : 0)) / 2

/** O pedrisco ao pé dos blocos que caíram, um ninho a cada dois: a perna leva os dela para fora da pegada. */
const pedriscoDaPlanta = (caidos: readonly Caido[]): Ninho[] => caidos.flatMap((k, i): Ninho[] => (i % 2 === 0 ? [[k.x, k.y, k.a + 2, 4]] : []))

/** O braço de cima, de lado a lado, e as pernas que descem dele, cada uma com o bloco maior no encontro. */
function plantaComPernas(c: ContextoDoMovel, pernas: readonly Perna[], pontas: Braco['pontas'], sem: number): Planta {
  const baixa = c.h <= PEGADA_BAIXA
  const medidas = medidasDaPlanta(c, baixa, pernas.length)
  const chao = chaoDoMuro(c, medidas.face)
  const t = medidas.grossura
  const tombado = quartosDoGiro(c.giro) % 2 === 1
  // Na pegada baixa o braço de cima é o muro reto, no lugar dele, e as pernas descem para fora.
  const meio = baixa ? (chao.y0 + chao.y1) / 2 : chao.y0 + daBeira(medidas, tombado)
  const fundo = baixa ? meio + t / 2 + PERNA_DE_FORA * t : chao.y1
  const [e, d] = [chao.x0 + daBeira(medidas, !tombado), chao.x1 - daBeira(medidas, !tombado)]
  const deitado: Braco = { deitado: true, de: pontas[0] === INTEIRA ? e - t / 2 : chao.x0, ate: pontas[1] === INTEIRA ? d + t / 2 : chao.x1, meio, pontas, sem }
  const emPe = pernas.map(([onde, ate, s]): Braco => ({ deitado: false, de: meio + t / 2, ate: chao.y0 + (fundo - chao.y0) * ate, meio: e + (d - e) * onde, pontas: [INTEIRA, PONTA_DA_PERNA], sem: s }))
  // O que cai da perna cai fora da pegada, junto com ela; o da segunda perna, espelhado, para as duas não saírem iguais.
  const comAsPernas: ContextoDoMovel = { ...c, hh: c.hh + fundo - chao.y1 }
  const largo = t * 0.7
  const caidos = [...caidosDoBraco(c, deitado, 1, largo), ...emPe.flatMap((b, i) => caidosDoBraco(comAsPernas, b, 1, i === 0 ? largo : -largo))]
  return { medidas, bracos: [deitado, ...emPe], quinas: emPe.map((b): Ponto => [b.meio, meio]), caidos, pedrisco: pedriscoDaPlanta(caidos) }
}

// ---------- a ponta que se desfaz ----------

/** Nove blocos que rareiam por mais de uma casa: o monte ao pé do degrau e os soltos no fim. */
const DESFAZ: readonly NoVao[] = [
  [1.02, 0.6, 0.25, 8.2, 5.4],
  [0.92, -0.62, -0.5, 7.2, 4.8],
  [0.76, 0.3, 1.1, 6.6, 4.6],
  [0.66, -0.75, 0.15, 5.2, 3.8],
  [0.55, 0.78, -0.35, 5.6, 4],
  [0.42, -0.15, 0.75, 4.8, 3.6],
  [0.26, 0.55, 0.1, 4, 3],
  [0.15, -0.5, -0.8, 3.6, 2.7],
  [0.01, 0.12, 0.5, 2.9, 2.2],
]

// ---------- o alicerce ----------

/** A altura das pedras do alicerce (px): uma fiada gasta, quase no chão. */
const ALTO_DO_ALICERCE = 9
/** Quantas pedras das duas fileiras já se foram, por trecho do comprimento (0 = a ponta de cá, 1 = a de lá). */
const faltam = (t: number): number => 0.08 + 0.42 * t * t
const TERRA: Rgb = [0x7d, 0x73, 0x5f]

/** Duas fileiras de pedra gasta com o entulho no meio: o que sobra de uma parede que levaram embora. */
function porAlicerce(c: ContextoDoMovel, cena: Cena): void {
  cena.corDoPiso = ESCURO_DA_PEDRA
  const tons = tonsDaRuina(c.m.pedra)
  const [x0, x1] = [-c.hw + FOLGA + 1, c.hw - FOLGA - 1]
  const b = Math.min(5.2, c.hh * 0.26)
  // A face das pedras desce para o pé da tela: as duas fileiras sobem metade dela para caber na pegada.
  const desce = ALTO_DO_ALICERCE * 0.42
  const linha = Math.min(c.hh - FOLGA - b * 1.2 - 1 - desce / 2, 14)
  const [sobeX, sobeY] = paraBaixo(c.giro).map((v) => (-v * desce) / 2)
  const n = Math.max(6, Math.round((x1 - x0) / 13))
  const beira = Array.from({ length: n }, (_, i) => x0 + 5 + ((x1 - x0 - 10) * i) / (n - 1))
  const onda = (i: number, k: number): number => linha * (0.62 + 0.42 * hash(i, k, 4601)) * Math.min(1, 0.3 + 0.45 * Math.min(i, n - 1 - i))
  const terra = mancha([...beira.map((x, i): Ponto => [x, -onda(i, 1)]), ...beira.map((x, i): Ponto => [x, onda(i, 2)]).reverse()])
  cena.partes.push(
    c.peca(terra, { classe: 'liso', rgb: TERRA }, {
      bisel: 0,
      contorno: 0,
      suave: 2.4,
      alfa: 0.8,
      semente: 5,
      textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.11 + 4, y * 0.11) * 0.2 + ruido(x * 0.8, y * 0.8 + 7) * 0.16 },
    }),
  )
  porPedrisco(c, cena, Array.from({ length: Math.floor((x1 - x0 - 10) / 17) }, (_, i) => [x0 + 10 + i * 17, (hash(i, 3, 4601) - 0.5) * linha * 0.7, 7, 5] as const), tons, 620)
  const pedras: Caido[] = []
  for (const [k, lado] of [[0, -1], [1, 1]] as const) {
    for (let x = x0, i = 0; x < x1 - 9; i += 1) {
      const h = (j: number): number => hash(i, k * 9 + j, 4602)
      const l = Math.min(13 + 15 * h(0), x1 - x)
      if (h(1) > faltam((x - x0) / (x1 - x0))) {
        // Uma em cada cinco já saiu do lugar.
        const saiu = h(2) < 0.22 ? 1 : 0
        pedras.push({ x: x + l / 2 + sobeX, y: lado * (linha - saiu * 2.4 * h(3)) + (h(4) - 0.5) * 1.2 + sobeY, ang: (h(5) - 0.5) * (0.1 + 0.5 * saiu), a: l / 2 - 0.9, b: b * (0.84 + 0.3 * h(6)), alto: ALTO_DO_ALICERCE })
      }
      x += l
    }
  }
  pedras.forEach((p, i) =>
    porPedraCaida(c, cena, { ...p, pontos: bloco(p.a, p.b, 640 + i * 3, 1.2), tons, mat: c.m.pedra, sem: 640 + i * 3, tom: 0.9 + 0.13 * hash(i, 8, 4602), chanfro: 2, canto: 2, roida: 0.9, lascas: i % 3 === 0 ? [{ x: p.a * 0.94, y: -p.b * 0.94, rumo: -0.8, meia: 3.4, fundo: 2.4 }] : [] }),
  )
  porCaido(c, cena, { x: x1 - 16, y: 0, ang: 0.5, a: 5, b: 3.6, alto: 6 }, tons)
}

// ---------- a hera ----------

/** As touceiras no muro: onde (fração da meia largura), meio comprimento da crista (px), quantas hastes e folhas de cima. */
const TOUCEIRAS: readonly (readonly [number, number, number, number])[] = [[0.4, 21, 11, 20], [-0.22, 8, 5, 7]]
/** O comprimento da folha no monte e na ponta da haste (px). */
const FOLHA_DA_HERA: readonly [number, number] = [6.8, 4.3]

/** A hera que tomou o alto do muro e cai pela face: hastes que saem da crista, e as folhas claras por cima. */
function porHeraNoMuro(c: ContextoDoMovel, cena: Cena, muro: MuroNaTela): void {
  const { q, medidas } = muro
  const carimbo: ContextoDoCarimbo = { giro: 0, semente: 3, peca: c.peca, g: c.g }
  const deitado = q % 2 === 0
  const comprido = deitado ? c.hw : c.hh
  // No referencial da tela: ao longo do muro e de través, com o alto já levantado pela face.
  const alto = (muro.trechos[muro.trechos.length - 1].y0 + muro.trechos[muro.trechos.length - 1].y1) / 2 - medidas.face
  const naCrista = (ao: number, detraves: number): Ponto => {
    const [x, y] = naTela(ao, 0, q)
    return deitado ? [x, alto + detraves] : [x + detraves, y - medidas.face]
  }
  const rumoDoMuro = deitado ? 0 : Math.PI / 2
  const pilha: { folha: FolhaDeHera; tom: number; nova: number }[] = []
  TOUCEIRAS.forEach(([onde, meia, hastes, deCima], j) => {
    const h = (i: number, k: number): number => hash(i + j * 50, k, 4611)
    const meio = onde * comprido
    const fundo = Array.from({ length: 12 }, (_, i): Ponto => {
      const a = (i / 12) * Math.PI * 2
      return naCrista(meio + Math.cos(a) * meia * 0.94, Math.sin(a) * medidas.grossura * (0.3 + 0.08 * h(i, 9)))
    })
    cena.partes.push(c.peca(mancha(fundo), { classe: 'folha', rgb: VERDE_DA_HERA.escada[0] }, { bisel: 0, contorno: 0, suave: 1, semente: 2, projeta: { dist: 3, forca: 0.36, suave: 2 } }))
    for (let i = 0; i < hastes * 2; i += 1) {
      const lado = i % 2 === 0 ? 1 : -1
      const t = ((Math.floor(i / 2) + 0.5 + (h(i, 1) - 0.5) * 0.8) / hastes) * 2 - 1
      const [x, y] = naCrista(meio + t * meia, lado * 2)
      const rumo = rumoDoMuro + (lado * Math.PI) / 2 - lado * t * 0.8 + (h(i, 2) - 0.5) * 0.6
      // Para o pé da tela ela desce a face; para trás do muro só cobre a beira.
      const cai = deitado ? (lado > 0 ? 8 + 15 * h(i, 3) : 2 + 3 * h(i, 3)) : 6 + 6 * h(i, 3)
      const ramo = haste({ x, y, rumo, comprimento: cai * (1 - 0.3 * t * t), vira: (h(i, 4) - 0.5) * 0.9, treme: 0.6, numero: i + j * 40 })
      porHaste(carimbo, cena, ramo, VERDE_DA_HERA.haste, 0.6, 5 + i)
      for (const { folha, ponta } of folhasDaHaste(ramo, { feitio: 'tres', vao: [3.6, 4.8], tamanho: FOLHA_DA_HERA, abre: 0.95, semente: i + j * 40 })) {
        pilha.push({ folha, tom: 3 - 1.9 * ponta + 1.4 * ruido(folha.x * 0.09, folha.y * 0.09), nova: ponta > 0.8 ? 0.4 : 0 })
      }
    }
    for (let i = 0; i < deCima; i += 1) {
      const t = ((i + h(i, 5)) / deCima) * 2 - 1
      const [x, y] = naCrista(meio + t * meia * 0.95, (h(i, 6) - 0.4) * medidas.grossura * 0.56)
      pilha.push({ folha: { feitio: 'tres', x, y, rumo: Math.PI * 2 * h(i, 7), comprimento: FOLHA_DA_HERA[0] * (0.86 + 0.4 * h(i, 8)), semente: 9000 + i + j * 30 }, tom: 3.6 + 1.6 * h(i, 9) + 1.6 * ruido(x * 0.08, y * 0.08), nova: 0 })
    }
  })
  pilha.sort((a, b) => a.tom - b.tom)
  for (const { folha, tom, nova } of pilha) porHera(carimbo, cena, folha, tonsDaHera(VERDE_DA_HERA, Math.round(tom * 2) / 2, nova), { fio: 0.5, alto: 0 })
}

// ---------- a neve ----------

/**
 * As placas de neve, em fração do pedaço que cobrem: encostam em cima e à esquerda e são comidas do lado de baixo. A
 * placa sorteada em volta do retângulo saía com quina e lia como pano estendido.
 */
const PLACAS: readonly (readonly Ponto[])[] = [
  [
    [-0.97, -0.8], [-0.7, -0.98], [-0.34, -0.88], [0.04, -0.97], [0.42, -0.86], [0.74, -0.96], [0.96, -0.72], [0.9, -0.26], [0.98, 0.1], [0.84, 0.46], [0.62, 0.36],
    [0.42, 0.66], [0.2, 0.9], [-0.06, 0.78], [-0.24, 0.46], [-0.46, 0.54], [-0.66, 0.86], [-0.88, 0.74], [-0.99, 0.3], [-0.92, -0.2],
  ],
  [
    [-0.94, -0.66], [-0.62, -0.94], [-0.2, -0.86], [0.16, -0.99], [0.56, -0.9], [0.88, -0.95], [1, -0.5], [0.88, -0.04], [0.95, 0.4], [0.7, 0.82], [0.38, 0.72], [0.12, 0.38],
    [-0.16, 0.5], [-0.4, 0.86], [-0.7, 0.66], [-0.86, 0.24], [-1, -0.16],
  ],
  [[-0.9, -0.76], [-0.3, -0.98], [0.36, -0.86], [0.9, -0.9], [0.97, -0.2], [0.78, 0.3], [0.86, 0.68], [0.3, 0.88], [-0.16, 0.62], [-0.6, 0.84], [-0.95, 0.42], [-0.84, -0.18]],
]

/** A neve no alto de cada trecho, em placas que deixam a pedra aparecer entre elas, e nos blocos caídos. */
function porNeveNoMuro(c: ContextoDoMovel, cena: Cena, muro: MuroNaTela): void {
  for (const t of muro.trechos) {
    const sobe = subidaDo(t, muro.medidas.face)
    const [de, ate] = t.deitado ? [t.x0, t.x1] : [t.y0, t.y1]
    const curto = ate - de < 34
    const cortes: readonly (readonly [number, number, number])[] = curto ? [[0.06, 0.9, 2]] : [[0.02, 0.54, 0], [0.62, 0.97, 1]]
    for (const [a, b, qual] of cortes) {
      const [p0, p1] = [de + (ate - de) * a, de + (ate - de) * b]
      const [x0, y0, x1, y1] = t.deitado ? [p0, t.y0 - sobe + 0.8, p1, t.y1 - sobe - 0.8] : [t.x0 + 0.8, p0 - sobe, t.x1 - 0.8, p1 - sobe]
      const [mx, my, a2, b2] = [(x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2, (y1 - y0) / 2]
      // De pé, a placa deita: o lado comido vira o da direita, que também é o da sombra.
      porNeveNaPedra(c, cena, mancha(PLACAS[qual].map(([x, y]): Ponto => (t.deitado ? [mx + x * a2, my + y * b2] : [mx + y * a2, my + x * b2]))), 2.3, 71 + qual * 4)
    }
  }
  for (const k of muro.caidos) {
    const [co, si] = [Math.cos(k.ang), Math.sin(k.ang)]
    porNeveNaPedra(c, cena, mancha(PLACAS[2].map(([x, y]): Ponto => { const [px, py] = [(x - 0.06) * k.a * 0.86, (y - 0.08) * k.b * 0.82]; return [k.x + px * co - py * si, k.y + px * si + py * co] })), Math.min(1.6, k.b * 0.36), 90)
  }
}

export const versoesDoMuroQuebrado: VersoesDesenhadas = {
  emL: (c, cena) => levantarMuro(c, cena, plantaComPernas(c, [[0, 1, 1140]], [INTEIRA, RUINA], 1100)),
  emT: (c, cena) => levantarMuro(c, cena, plantaComPernas(c, [[0.5, 1, 1240]], [DEGRAU, RUINA], 1200)),
  emU: (c, cena) => levantarMuro(c, cena, plantaComPernas(c, [[0, 1, 1340], [1, 0.86, 1370]], [INTEIRA, INTEIRA], 1300)),
  ponta: (c, cena) => levantarMuro(c, cena, plantaDeUmBraco(c, [INTEIRA, { degraus: [21, 17], queda: 78 }], 1400, DESFAZ)),
  alicerce: porAlicerce,
  // A ruína de cada uma fica num lugar: com a planta do reto, três muros lado a lado liam como o mesmo carimbo.
  comHera: (c, cena) => levantarMuro(c, cena, plantaDeUmBraco(c, [RUINA, DEGRAU], 1500), porHeraNoMuro),
  comNeve: (c, cena) => levantarMuro(c, cena, plantaDeUmBraco(c, [DEGRAU, { degraus: [17], queda: 24 }], 1600), porNeveNoMuro),
}
