/**
 * As outras versões do BARCO COMPRIDO COM VELA (22/12/2026, item 16 do goal): a vela aberta em triângulo, a rasgada e o
 * barco sem mastro, carregado de caixotes. O casco, a borda, o leme e o gurupés são os da peça (`barcoComVela.ts`).
 *
 * A VELA ABERTA é latina: a verga corre quase ao comprido do barco, baixa na proa, e o pano cai dela para um lado, com o
 * punho puxado para fora da borda. É o único jeito de um pano armado se ler de cima: a vela a prumo, vista do alto, é um
 * risco. As costuras correm paralelas à beira da popa, e as dobras saem do punho, onde a escota puxa.
 */
import { passoSuave, rgb, type Rgb } from '../../../ruido'
import { poligono, type Caixa, type Forma, type Ponto } from '../formas'
import { ruido, type Cena } from '../motor'
import { QUARTO, type ContextoDoMovel, type MontarMovel } from '../contexto'
import { barrilDeCima, caixoteDeTravessas, caixoteFechado, levada, madeiraCrua, type Lugar } from '../apoioDosCaixotes'
import { luzNaCoisa, tingir } from '../apoioDosLivrosEPapeis'
import { curvaPor, degrauDoPlano, dentro, emGrade, ESCURO_DO_MAR, levarPonto, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, porCorda, porRemo, porTabua, porTom } from '../apoioDoBarcoENavio'
import { materiaisDoMastro, porCinta, porTiraDeCorda, sombraDoAlto } from '../mastroDeCima'
import { porPanoRasgado, porRoloDeCorda, porVara, porVelaEnrolada, sombraNoQueEstaEmbaixo } from '../apoioDoBarcoAVela'
import {
  ALTURA_DA_VERGA,
  BORDA,
  LUGAR_DO_MASTRO,
  LUGARES,
  meiaEm,
  novoBarco,
  porBorda,
  porCasco,
  porGurupes,
  porLeme,
  porMadeirame,
  porMastro,
  porOvens,
  porSombraDoCasco,
  porSombraDoMastro,
  type Barco,
} from '../barcoComVela'
import type { VersoesDesenhadas } from '.'

// ---------- a vela aberta, em triângulo ----------

interface VelaLatina extends Lugar {
  /** Meio comprimento do pano na verga (px); a proa fica em +x. */
  readonly a: number
  /** O punho de escota, no referencial da verga: é ele que puxa o pano para fora da borda. */
  readonly punho: Ponto
  readonly k: number
  readonly sem: number
}

/** De quantos em quantos px uma tira de pano é costurada na outra. */
const LARGURA_DO_PANO = 21
const CORDA_CLARA: Rgb = rgb('#c9b487')
const CORDA_ESCURA: Rgb = rgb('#8a7551')

function porVelaLatina(c: ContextoDoMovel, cena: Cena, pano: readonly Rgb[], q: VelaLatina): void {
  const { a, k, sem, punho } = q
  const [xp, yp] = punho
  const larga = LARGURA_DO_PANO * k
  // Quanto a costura anda para a proa por px que o pano cai: ela corre paralela à beira da popa.
  const anda = (xp + a) / yp
  const n = Math.ceil(2 * a) + 3
  const beiras = Float32Array.from({ length: n }, (_, i) => {
    const x = limitar(i - a - 1, -a, a)
    // As duas beiras cedem um nada para fora, e o punho fica em ponta.
    return Math.max(1, yp * (x < xp ? ((x + a) / (xp + a)) ** 0.88 : ((a - x) / (a - xp)) ** 0.84))
  })
  const beira = (x: number): number => {
    const f = limitar(x + a + 1, 0, n - 1.001)
    const i = f | 0
    return beiras[i] + (beiras[i + 1] - beiras[i]) * (f - i)
  }
  const inclina = (x: number): number => (beira(x + 1) - beira(x - 1)) / 2
  const b: Caixa = [-a, -2.5, a, yp + 1]
  const forma = emGrade(b, 0.75, (x, y) => Math.max(-y - 2, (y - beira(x)) / Math.sqrt(1 + inclina(x) ** 2), Math.abs(x) - a))
  const luz = luzNaCoisa(c.giro, q.ang)
  cena.partes.push(
    c.peca(levada(forma, q), liso(pano[3]), {
      bisel: 1.2,
      contorno: 0.17,
      semente: 6 + sem,
      textura: pintarNoLugar(q, (x, y, s) => {
        const fundo = beira(x)
        const p = limitar(y / fundo, 0, 0.99)
        // A barriga: deitada junto da verga, a pique perto da beira; nas pontas do triângulo o pano fica esticado.
        const cheia = passoSuave(0, 0.62 * yp, fundo)
        const cai = (-0.62 * cheia * p) / Math.sqrt(1.06 - p * p)
        const naVerga = x - y * anda
        const costura = Math.round(naVerga / larga)
        const daCostura = naVerga - costura * larga
        // Cada tira enche entre duas costuras, e o pano franze em leque no laço que a prende na verga.
        const gomo = 0.3 * (daCostura === 0 ? 0 : Math.sign(daCostura) - (2 * daCostura) / larga) * passoSuave(0.02, 0.3, p) * cheia
        const doLaco = Math.hypot(daCostura, y)
        const franze = 0.62 * Math.sin(Math.atan2(daCostura, y + 3) * 6 + costura) * Math.exp(-doLaco / (0.7 * larga)) * passoSuave(0, 4, doLaco)
        // As dobras que saem do punho, onde a escota puxa.
        const [dx, dy] = [x - xp, y - yp]
        const doPunho = Math.hypot(dx, dy)
        const puxa = 0.62 * Math.sin(Math.atan2(dx, -dy) * 9 + 1.4 * ruido(doPunho * 0.03, sem)) * Math.exp(-doPunho / (0.55 * yp)) * passoSuave(1, 7, doPunho)
        const onda = 1 * ruido(x * 0.032 + sem, p * 1.4) + 0.5 * ruido(x * 0.08 + sem, y * 0.03 + 5)
        const crista = 0.5 * passoSuave(0.06, 0.24, p) * passoSuave(0.6, 0.34, p) * cheia
        let t = 3.7 + crista + 0.95 * degrauDoPlano(luz, gomo + franze + puxa + onda - cai * p * inclina(x), cai + 0.4 * ruido(x * 0.024 + sem, p * 4)) + 0.45 * ruido(x * 0.05 + sem, p * 1.6 + 3)
        const aoLado = Math.abs(daCostura + 1.2 * ruido(p * 2.4, sem + costura))
        if (aoLado < 1.6) t += aoLado < 0.75 ? -0.75 : 0.22
        porTom(s, pano, t)
        // A tralha: a corda costurada em volta da beira do pano.
        const ateABeira = (fundo - y) / Math.sqrt(1 + inclina(x) ** 2)
        if (ateABeira < 2.5 * k) {
          const f = (x * 0.3 + y * 0.16 + ateABeira * 0.22) / k
          tingir(s, Math.abs(f - Math.floor(f) - 0.5) < 0.28 ? CORDA_CLARA : CORDA_ESCURA, 0.9)
        }
      }),
    }),
  )
}

/** A verga latina: o meio dela (px, no barco), quanto ela abre para a popa e onde fica o punho. */
const VERGA_LATINA = { x: -11, y: -10.5, ang: -0.28, a: 71, punho: [-30, 70] } as const
/** A altura média do pano, em casas: a verga em cima, o punho embaixo. */
const ALTURA_DO_PANO = 1.1

const montarAberta: MontarMovel = (c, cena) => {
  const b = novoBarco(c, { sem: 5 })
  const { k, m } = b
  cena.corDoPiso = ESCURO_DO_MAR
  porCasco(c, cena, b)
  caixoteFechado(c, cena, { ...dentro(b, -46 * k, -16 * k, 0.1), a: 13 * k, b: 11 * k, topo: 22 * k, degrau: 16 * k, mad: madeiraCrua(c.m.madeira), tom: 0.98, sem: 17, semSombraNoChao: true })
  porRoloDeCorda(c, cena, { ...dentro(b, -48 * k, 13 * k, 0.6), raio: 11 * k, vao: 2.4 * k, fio: 3.6 * k, sem: 7, alto: 0, projeta: { dist: 2.6 * k, forca: 0.4, suave: 1 } })
  porMadeirame(c, cena, b, [LUGARES.travessaDeRe, LUGARES.travessaDeVante])
  porBorda(c, cena, b)
  porLeme(c, cena, b, -0.16)
  porGurupes(c, cena, b)
  const { x, y, ang, a, punho } = VERGA_LATINA
  const verga = dentro(b, x * k, y * k, ang)
  const vela: VelaLatina = { ...verga, a: a * k, punho: [punho[0] * k, punho[1] * k], k, sem: 13 }
  const triangulo = levada(poligono([[-vela.a, 0], [vela.a, 0], vela.punho]), verga)
  sombraNoQueEstaEmbaixo(c, cena, triangulo, ALTURA_DO_PANO * k, 0.32, 3.2)
  porSombraDoMastro(c, cena, b, LUGAR_DO_MASTRO * k)
  porOvens(c, cena, b, LUGAR_DO_MASTRO * k)
  // A escota: do punho até a mão de quem governa.
  porCorda(c, cena, curvaPor([levarPonto(verga, vela.punho[0], vela.punho[1] - 2 * k), levarPonto(b, -62 * k, 47 * k), levarPonto(b, -96 * k, 21 * k)], 6), 1.1 * k, { sem: 51, projeta: { dist: 5 * k, forca: 0.26, suave: 1.2 } })
  porVelaLatina(c, cena, m.pano, vela)
  const raio = (t: number): number => (4.3 - 1.7 * Math.abs(t) ** 1.6) * k
  const comprida = (a + 5) * k
  porVara(c, cena, m.madeira, { ...verga, a: comprida, raio, sem: 11, tom: 3.2, projeta: { dist: 3.4 * k, forca: 0.36, suave: 1.4 } })
  for (const t of [-0.95, 0.95]) porCinta(c, cena, m.ferro, verga, t * comprida, raio(t), 1.6 * k)
  const lacos = Math.floor((a - 8) / LARGURA_DO_PANO)
  for (let i = -lacos; i <= lacos; i += 1) {
    const xi = i * LARGURA_DO_PANO * k
    const r = raio(xi / comprida)
    porCorda(c, cena, [levarPonto(verga, xi - 1, -r - 0.4), levarPonto(verga, xi + 0.6, 0), levarPonto(verga, xi - 0.6, r + 1.6)], 1.05 * k, { sem: 140 + i, projeta: { dist: 1.1, forca: 0.36, suave: 0.6 } })
  }
  porMastro(c, cena, b, LUGAR_DO_MASTRO * k)
  sombraDoAlto(cena, [paraSombra([triangulo])], ALTURA_DO_PANO * k, 0.26)
  porSombraDoCasco(cena, b)
}

// ---------- a vela rasgada ----------

/** O que sobrou do pano solto, em px da verga (a proa em +y): tiras de comprimento e largura bem diferentes. */
const TRAPOS: readonly (readonly Ponto[])[] = [
  [[-9, -1], [15, -1], [13, 11], [17, 25], [11, 37], [13, 49], [5, 58], [3, 43], [-5, 31], [-2, 15]],
  [[20, -1], [35, -1], [33, 15], [37, 29], [31, 44], [34, 63], [26, 53], [24, 36], [27, 20], [19, 10]],
  [[41, -1], [49, -1], [48, 9], [50, 21], [45, 31], [42, 19], [44, 9]],
  [[54, -1], [63, -1], [61, 13], [64, 28], [59, 43], [55, 29], [57, 13]],
]
const FUROS = [[4, 23, 3.6], [30, 27, 2.6]] as const
/** Quanto a verga pende depois que o amantilho de um lado partiu. */
const VERGA_TORTA = 0.2

const montarRasgada: MontarMovel = (c, cena) => {
  const b = novoBarco(c, { sem: 23, m: { ...materiaisDoMastro(c), madeira: madeiraDeMar(c.m.madeira, 0.5) } })
  const { k, m, hh } = b
  cena.corDoPiso = ESCURO_DO_MAR
  porCasco(c, cena, b)
  caixoteDeTravessas(c, cena, { ...dentro(b, -43 * k, 11 * k, 0.62), a: 12.5 * k, b: 11 * k, topo: 20 * k, degrau: 14 * k, mad: madeiraCrua(c.m.madeira), tom: 0.94, sem: 19, semSombraNoChao: true })
  porCorda(c, cena, curvaPor([[-70, -20], [-55, -15], [-47, -23], [-36, -14], [-46, -8], [-30, -3], [-18, -13]].map(([x, y]) => levarPonto(b, x * k, y * k)), 5), 1.7 * k, { sem: 9, projeta: { dist: 1.4, forca: 0.36, suave: 0.8 } })
  porMadeirame(c, cena, b, [LUGARES.travessaDeRe])
  // A travessa de vante partiu no meio, e cada metade caiu para um lado.
  for (const [y, ang, a, quebra] of [[-22, QUARTO + 0.07, 15, [0, 13]], [21, QUARTO - 0.2, 15, [11, 0]]] as const) {
    porTabua(c, cena, m.madeira, { ...dentro(b, LUGARES.travessaDeVante * k, y * k, ang), a: a * k, b: 6.4 * k, sem: 63 + y, tom: 3.9, quebra: [quebra[0] * k, quebra[1] * k], alto: 0, projeta: { dist: 5 * k, forca: 0.4, suave: 1.4 } })
  }
  porBorda(c, cena, b)
  porLeme(c, cena, b, 0.34)
  porGurupes(c, cena, b)
  const x = LUGAR_DO_MASTRO * k
  const verga = dentro(b, x + 10.5 * k, 0, -QUARTO + VERGA_TORTA)
  const a = hh - 3 * k
  const raio = (t: number): number => (4.6 - 1.9 * Math.abs(t) ** 1.6) * k
  const meiaVela: Lugar = dentro(verga, -0.53 * a, 6.4 * k)
  const juntas: Forma[] = [
    levada(poligono([[-a, -3 * k], [a, -3 * k], [a, 4 * k], [0, 15 * k], [-a, 9 * k]]), verga),
    ...TRAPOS.map((t) => levada(poligono(t.map(([px, py]): Ponto => [px * k, py * k])), verga)),
  ]
  const doAlto = paraSombra(juntas)
  sombraNoQueEstaEmbaixo(c, cena, doAlto, ALTURA_DA_VERGA * 0.8 * k, 0.28, 3.2)
  porSombraDoMastro(c, cena, b, x)
  porOvens(c, cena, b, x)
  porPanoRasgado(c, cena, m.pano, { ...verga, trapos: TRAPOS.map((t) => t.map(([px, py]): Ponto => [px * k, py * k])), furos: FUROS.map(([px, py, r]) => [px * k, py * k, r * k] as const), sem: 29, dobra: 8.5 * k, projeta: { dist: 5 * k, forca: 0.24, suave: 1.8 } })
  porVara(c, cena, m.madeira, { ...verga, a, raio, sem: 11, tom: 3.1, projeta: { dist: 3 * k, forca: 0.3, suave: 1.4 } })
  for (const t of [-0.955, 0.955]) porCinta(c, cena, m.ferro, verga, t * a, raio(t), 1.7 * k)
  // A metade de baixo ainda está enrolada, presa por duas tiras.
  const tiras = [-0.52, 0.22].map((t) => t * 0.44 * a)
  porVelaEnrolada(c, cena, m.pano, { ...meiaVela, a: 0.42 * a, larga: 8.8 * k, tiras, sem: 37, projeta: { dist: 3 * k, forca: 0.34, suave: 1.4 } })
  tiras.forEach((t, i) => porTiraDeCorda(c, cena, verga, k * 0.86, t - 0.53 * a, [-5.2 * k, 13 * k], i === 0 ? 9 * k : 0, 31 + i * 7))
  // Os laços que ficaram na verga, sem pano nenhum.
  for (const [px, cai] of [[17.5, 12], [38, 8], [51.5, 15]] as const) porCorda(c, cena, curvaPor([[px - 1, -4.6], [px + 0.5, 0], [px + 1.4, 5], [px - 1, 5 + cai]].map(([u, v]) => levarPonto(verga, u * k, v * k)), 3), 1 * k, { sem: 150 + px, projeta: { dist: 1.6, forca: 0.34, suave: 0.8 } })
  porMastro(c, cena, b, x)
  sombraDoAlto(cena, [doAlto], ALTURA_DA_VERGA * 0.8 * k, 0.24)
  porSombraDoCasco(cena, b)
}

// ---------- sem mastro, carregado ----------

/** Um caixote da carga: lugar e meios lados (px), giro, altura do tampo e degrau até o que está embaixo. */
interface Carga {
  readonly x: number
  readonly y: number
  readonly ang: number
  readonly a: number
  readonly b: number
  readonly topo: number
  readonly degrau: number
  readonly tom: number
  readonly travessas?: boolean
}

/** De ré para vante, em duas camadas: os de baixo largos, os de cima tortos. */
const CARGA: readonly Carga[] = [
  { x: -82, y: -11, ang: 0.13, a: 14, b: 13, topo: 24, degrau: 17, tom: 1.02, travessas: true },
  { x: 65, y: 1, ang: -0.05, a: 15, b: 15.5, topo: 24, degrau: 17, tom: 0.98 },
  { x: 30, y: -14, ang: 0.05, a: 18, b: 16, topo: 26, degrau: 19, tom: 1.02, travessas: true },
  { x: 31, y: 17, ang: -0.07, a: 16.5, b: 13.5, topo: 24, degrau: 17, tom: 0.96 },
  { x: -34, y: 1, ang: 0.03, a: 25, b: 28, topo: 30, degrau: 22, tom: 0.97 },
  { x: -46, y: 9, ang: -0.2, a: 14.5, b: 13, topo: 50, degrau: 19, tom: 1, travessas: true },
  { x: -18, y: -12, ang: 0.34, a: 12.5, b: 11.5, topo: 48, degrau: 18, tom: 0.98 },
]
/** A caixa é de pinho novo, mais clara e mais amarela que o casco: no tom dele, a carga sumia no assoalho. */
const PINHO = rgb('#bd955f')
const QUANTO_DE_PINHO = 0.6

function porCarga(c: ContextoDoMovel, cena: Cena, b: Barco): void {
  const { k } = b
  const crua = madeiraCrua(c.m.madeira)
  const [r, g, a] = crua.rgb.map((v, i) => v + (PINHO[i] - v) * QUANTO_DE_PINHO)
  const mad = { ...crua, rgb: [r, g, a] as const }
  CARGA.forEach(({ x, y, ang, a: meio, b: alto, topo, degrau, tom, travessas }, i) => {
    const q = { ...dentro(b, x * k, y * k, ang), a: meio * k, b: alto * k, topo: topo * k, degrau: degrau * k, mad, tom, sem: 200 + i * 41, semSombraNoChao: true }
    if (travessas === true) caixoteDeTravessas(c, cena, q)
    else caixoteFechado(c, cena, q)
  })
}

const montarCarregado: MontarMovel = (c, cena) => {
  const b = novoBarco(c, { sem: 5, semGurupes: true })
  const { k, m } = b
  cena.corDoPiso = ESCURO_DO_MAR
  porCasco(c, cena, b)
  porMadeirame(c, cena, b, [-98, 90])
  porBorda(c, cena, b)
  barrilDeCima(c, cena, { ...dentro(b, -77 * k, 16.5 * k, 0.8), raio: 12 * k, topo: 0, degrau: 16 * k, mad: madeiraCrua(c.m.madeira), aro: m.ferro, tom: 0.98, sem: 7 })
  porCarga(c, cena, b)
  // As cordas da carga: cada uma sobe no caixote e desce na borda do outro lado.
  for (const [x, torce, sem] of [[-33, 6, 71], [31, -4, 73]] as const) {
    const meia = (meiaEm(b, x * k) - BORDA * 0.4 * k) / k
    porCorda(c, cena, curvaPor([[x - torce, -meia], [x - torce * 0.4, -meia * 0.5], [x + torce * 0.2, 0.5], [x + torce * 0.7, meia * 0.5], [x + torce, meia]].map(([px, py]) => levarPonto(b, px * k, py * k)), 4), 1.5 * k, { sem, projeta: { dist: 2.8 * k, forca: 0.42, suave: 0.9 } })
  }
  // O remo, deitado ao lado da carga.
  porRemo(c, cena, m.madeira, dentro(b, 4 * k, -31 * k, 0.03), 150 * k, 81, 30 * k, { dist: 6 * k, forca: 0.36, suave: 1.6 })
  porLeme(c, cena, b, 0.1)
  // O cabo de amarrar, aduchado no convés da proa.
  porRoloDeCorda(c, cena, { ...dentro(b, b.proa - 24 * k, 0, 0.4), raio: 9.5 * k, vao: 2 * k, fio: 3.3 * k, sem: 11, alto: 0, projeta: { dist: 2.2 * k, forca: 0.4, suave: 1 } })
  porSombraDoCasco(cena, b)
}

export const versoesDoBarcoComVela: VersoesDesenhadas = { aberta: montarAberta, rasgada: montarRasgada, carregado: montarCarregado }
