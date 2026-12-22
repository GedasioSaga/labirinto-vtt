/**
 * As VERSÕES da corda esticada (22/12/2026, item 16): a 1ª, simples, entre duas argolas, é o desenho de
 * `../cordaEsticada.ts`.
 *
 * - DUPLA: duas cordas da mesma argola, que abrem num olho e se fecham numa amarração de fio escuro. Um olho a cada
 *   casa e três quartos, mais ou menos: a peça de 4 casas abre, fecha no meio e abre de novo.
 * - POSTES: a corda dá volta e meia em dois postes de tora e sai de um lado de cada um, então atravessa enviesada.
 * - ARREBENTADA: os dois pedaços que sobraram, caindo da argola até o chão, com as pontas desfiadas e fiapos no vão. É a
 *   sombra, colada na ponta e longe na argola, que diz que eles caem.
 */
import { hash, type Rgb } from '../../../ruido'
import { contato, ruido, type Cena, type MaterialDaPeca, type Textura } from '../motor'
import { amarrar, criarCorda, desfiar, fio, macio, porCordaNoAr, preso, type PontoDaCorda } from '../apoioDasCordas'
import { luzNaCoisa } from '../apoioDosLivrosEPapeis'
import { ALTURA_DA_CORDA_ESTICADA, alturaNoVao, cordaDoVao, meioDoVao, porAro, porChapa, porVoltaEMeia, vaoDaCorda, type VaoDaCorda } from '../cordaEsticada'
import { G, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { elipse, type Ponto } from '../formas'
import type { VersoesDesenhadas } from '.'

const VOLTA = Math.PI * 2
const LADOS = [-1, 1] as const

// ---------- dupla ----------

/** O raio de cada corda do par, onde elas se juntam (px da ponta), o comprimento de um olho e o quanto ele abre. */
const RAIO_DO_PAR = 2
const JUNTAS_EM = 24
const COMPRIMENTO_DO_OLHO = 1.7 * G
const ABERTURA_DO_OLHO = 5.9
const PONTOS_POR_OLHO = 8
/** O comprimento de cada amarração, em px: quatro voltas do fio. */
const COMPRIMENTO_DA_AMARRACAO = 6.8

const dupla: MontarMovel = (c, cena) => {
  const v = vaoDaCorda(c)
  for (const lado of LADOS) porChapa(c, cena, v, lado)
  const miolo = 2 * (v.meia - JUNTAS_EM * v.k)
  const olhos = Math.max(1, Math.round(miolo / (COMPRIMENTO_DO_OLHO * v.k)))
  const folga = (JUNTAS_EM * v.k) / (2 * v.meia)
  const juntas = RAIO_DO_PAR + 0.1
  const passos = olhos * PONTOS_POR_OLHO
  /** Uma das duas cordas: `qual` = -1 (a de cima) ou 1. */
  const caminho = (qual: -1 | 1): PontoDaCorda[] => [
    v.daPonta(-1, 9.8, qual * 1.9),
    v.daPonta(-1, 16, qual * 2.2),
    ...Array.from({ length: passos + 1 }, (_, i): PontoDaCorda => {
      const parte = i / passos
      const abre = Math.sin(Math.PI * olhos * parte) ** 2
      const deste = 0.86 + 0.28 * hash(Math.min(olhos - 1, Math.floor(parte * olhos)), qual, 71)
      return v.doVao(folga + (1 - 2 * folga) * parte, qual * (juntas + (ABERTURA_DO_OLHO - juntas) * Math.min(1, abre * deste)))
    }),
    v.daPonta(1, 16, -qual * 2.2),
    v.daPonta(1, 9.8, -qual * 1.9),
  ]
  const [deCima, deBaixo] = [cordaDoVao(c, v, caminho(-1), 41, false, RAIO_DO_PAR), cordaDoVao(c, v, caminho(1), 43, false, RAIO_DO_PAR)]
  // Em cada argola uma corda entra por cima do aro e a outra por baixo: é uma corda só, que dá a volta nele.
  porCordaNoAr(c, cena, deBaixo, alturaNoVao)
  for (const lado of LADOS) porAro(c, cena, v, lado)
  porCordaNoAr(c, cena, deCima, alturaNoVao)
  // As amarrações: uma em cada ponta e uma onde os olhos se encontram.
  const rumo: Ponto = c.w >= c.h ? [1, 0] : [0, 1]
  for (let i = 0; i <= olhos; i += 1) {
    const [x, y] = v.doVao(folga + ((1 - 2 * folga) * i) / olhos, 0)
    amarrar(c, cena, [x, y], rumo, (2 * RAIO_DO_PAR + 0.5) * v.k, COMPRIMENTO_DA_AMARRACAO * v.k, 50 + i)
  }
}

// ---------- entre dois postes ----------

/** O poste: o meio (px da ponta), o raio do topo, o da casca e o da volta da corda, e a altura em casas. */
const POSTE = { d: 8.4, topo: 5, casca: 5.9, volta: 6.35, altura: 0.72 } as const
const RAIO_NOS_POSTES = 2
const CERNE: Rgb = [0xb8, 0x96, 0x68]
const ANEL_ESCURO: Rgb = [0x8a, 0x69, 0x47]
const CASCA: MaterialDaPeca = { classe: 'casca', rgb: [0x74, 0x5a, 0x44], casca: 'fendida' }
const ANEIS = 3.2

/** O topo serrado: os anéis em volta de um miolo fora do meio e uma racha. */
function texDoTopoSerrado([x0, y0]: Ponto, raio: number, luz: Ponto, semente: number): Textura {
  const rumo = hash(1, 3, semente) * VOLTA
  const [mx, my] = [x0 + Math.cos(rumo) * raio * 0.16, y0 + Math.sin(rumo) * raio * 0.16]
  const racha = hash(2, 3, semente) * VOLTA
  return (_u, _v, x, y, _p, s) => {
    const longe = Math.hypot(x - mx, y - my) / raio
    const teta = Math.atan2(y - my, x - mx)
    const q = longe * ANEIS + ruido(Math.cos(teta) * 1.4 + semente, Math.sin(teta) * 1.4) * 0.9
    const anel = 0.5 - 0.5 * Math.cos(q * VOLTA)
    let giro = teta - racha - ruido(longe * 3, semente) * 0.5
    giro -= Math.round(giro / VOLTA) * VOLTA
    const naRacha = macio(1 - Math.abs(giro) * longe * raio * 1.5) * macio((longe - 0.2) * 4)
    const escuro = preso(0.55 * anel * anel + 0.75 * naRacha, 0, 1)
    for (let c = 0; c < 3; c += 1) s[c] = CERNE[c] + (ANEL_ESCURO[c] - CERNE[c]) * escuro
    s[3] = 0.09 * (((x - x0) * luz[0] + (y - y0) * luz[1]) / raio) + ruido(x * 0.6, y * 0.6 + semente) * 0.06
  }
}

function porPoste(c: ContextoDoMovel, cena: Cena, v: VaoDaCorda, lado: -1 | 1): void {
  const [x, y] = v.daPonta(lado, POSTE.d, 0)
  const casca = elipse(x, y, POSTE.casca * v.k, POSTE.casca * v.k)
  const topo = elipse(x, y, POSTE.topo * v.k, POSTE.topo * v.k)
  cena.sombras.push(contato(casca, 0.32), { forma: casca, z: POSTE.altura * c.g })
  cena.partes.push(c.peca(casca, CASCA, { bisel: 1.2 * v.k, contorno: 0.24, semente: 60 + lado, projeta: { dist: 1.7 * v.k, forca: 0.45, suave: 1.2 * v.k } }))
  cena.partes.push(c.peca(topo, { classe: 'liso', rgb: CERNE }, { bisel: 0.7 * v.k, contorno: 0.14, textura: texDoTopoSerrado([x, y], POSTE.topo * v.k, luzNaCoisa(c.giro, 0), 64 + lado) }))
}

/** A volta e meia no poste, da ponta solta até a corda do vão: ângulos com 0 para o meio do vão. */
function voltaNoPoste(v: VaoDaCorda, lado: -1 | 1): PontoDaCorda[] {
  const passos = 14
  const roda = Array.from({ length: passos + 1 }, (_, i): PontoDaCorda => {
    const a = Math.PI / 2 + (i / passos) * Math.PI * 3
    const r = POSTE.volta - 0.25 + (0.35 * i) / passos
    return v.daPonta(lado, POSTE.d + Math.cos(a) * r, Math.sin(a) * r, i / passos)
  })
  return [v.daPonta(lado, POSTE.d + 17.5, 5.6), v.daPonta(lado, POSTE.d + 11, 6.3), v.daPonta(lado, POSTE.d + 5, 6.4), ...roda, v.daPonta(lado, POSTE.d + 9, -6, 0.6), v.daPonta(lado, POSTE.d + 19, -4.2)]
}

const postes: MontarMovel = (c, cena) => {
  const v = vaoDaCorda(c)
  const r = RAIO_NOS_POSTES * v.k
  const [ida, volta] = [voltaNoPoste(v, -1), voltaNoPoste(v, 1).reverse()]
  const pontos = [...ida, ...meioDoVao(v, POSTE.d + 28, 0, 27), ...volta]
  const corda = criarCorda(pontos, { raio: r, espaco: 4 * v.k, semente: 27, giro: c.giro, falcacas: [[r * 0.8, r * 3], [-r * 3, -r * 0.8]] })
  porCordaNoAr(c, cena, corda, alturaNoVao)
  for (const lado of LADOS) porPoste(c, cena, v, lado)
}

// ---------- arrebentada ----------

/** O quanto cada pedaço sobrou, em partes do vão, e o vazio que fica entre os dois mesmo na peça curta (px). */
const PEDACOS = { esquerda: 0.46, direita: 0.36 } as const
const VAZIO_MINIMO = 36
/** Abaixo disto (px de cada ponta até o meio) não cabe a volta e meia: o pedaço só passa na argola. */
const CABE_A_VOLTA = 76
/** Os pontos do pedaço, de dentro da argola até a ponta: a parte do caminho e o quanto ele entorta de través (px). */
const TORTO: readonly (readonly [number, number])[] = [[0.12, -0.6], [0.4, 2.6], [0.62, -3], [0.82, -1], [1, 1.6]]

/** Um pedaço que cai da argola: a altura some antes do fim, e dali em diante ele corre no chão, torto. */
function porPedaco(c: ContextoDoMovel, cena: Cena, v: VaoDaCorda, lado: -1 | 1, comprido: number, semente: number): void {
  const [de, ate] = [15, comprido]
  const quanto = Math.min(1, (ate - de) / 60)
  const corda = cordaDoVao(c, v, [
    v.daPonta(lado, 9.6, -1.7),
    v.daPonta(lado, de, -1.7),
    ...TORTO.map(([parte, t], i) => v.daPonta(lado, de + (ate - de) * parte, (t + (hash(i, 9, semente) - 0.5) * 1.6) * quanto)),
  ], semente)
  const { ponto, rumo } = corda.no(corda.comprimento)
  desfiar(c, cena, ponto, rumo, corda.raio, semente + 3, 1.2)
  porCordaNoAr(c, cena, corda, (parte) => ALTURA_DA_CORDA_ESTICADA * (1 - macio(parte / 0.62)))
}

const arrebentada: MontarMovel = (c, cena) => {
  const v = vaoDaCorda(c)
  for (const lado of LADOS) porChapa(c, cena, v, lado)
  const vao = (2 * v.meia) / v.k
  const sobrou = Math.min(1, (vao - VAZIO_MINIMO) / (vao * (PEDACOS.esquerda + PEDACOS.direita)))
  const [esquerda, direita] = [PEDACOS.esquerda * sobrou, PEDACOS.direita * sobrou]
  porPedaco(c, cena, v, -1, esquerda * vao, 33)
  porPedaco(c, cena, v, 1, direita * vao, 36)
  for (const lado of LADOS) porAro(c, cena, v, lado)
  if (vao / 2 > CABE_A_VOLTA) for (const lado of LADOS) porVoltaEMeia(c, cena, v, lado)
  // Os fiapos que ficaram no vão, no chão.
  for (let i = 0; i < 4; i += 1) {
    const parte = esquerda + (1 - esquerda - direita) * (0.36 + 0.09 * i)
    const [x, y] = v.doVao(parte, (hash(i, 1, 91) - 0.5) * 9)
    const a = hash(i, 2, 91) * VOLTA
    const l = (1.6 + 1.5 * hash(i, 3, 91)) * v.k
    const dobra = 0.5 + hash(i, 4, 91)
    const forma = fio([[x - Math.cos(a) * l, y - Math.sin(a) * l], [x, y], [x + Math.cos(a + dobra) * l, y + Math.sin(a + dobra) * l]], 0.42 * v.k, 0.32 * v.k)
    cena.sombras.push(contato(forma, 0.2))
    cena.partes.push(c.peca(forma, { classe: 'liso', rgb: i % 2 === 0 ? [0xb8, 0xa1, 0x73] : [0x93, 0x7a, 0x57] }, { bisel: 0.5 * v.k, contorno: 0 }))
  }
}

export const versoesDaCordaEsticada: VersoesDesenhadas = { dupla, postes, arrebentada }
