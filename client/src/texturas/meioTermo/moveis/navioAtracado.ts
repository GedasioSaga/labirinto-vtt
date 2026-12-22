/**
 * NAVIO PEQUENO PARA MAPA DE CIDADE (22/12/2026, item 16 do goal; Porto e navio, qualquer época): o navio inteiro em
 * miniatura, para o porto de um mapa em que uma rua mede uma casa. O navio em que se luta é o `navioDeCima.ts`.
 *
 * COMO LÊ A 25%: uma amêndoa de madeira de borda grossa e escura, com um anel de água clara em volta e uma, duas ou três
 * vergas claras atravessadas. Tem poucos detalhes de propósito: ele é visto pequeno.
 *
 * As VERGAS passam da borda, e é das pontas delas que saem os cabos: é essa cruz que diz "navio a vela". A vela enrolada é
 * uma faixa clara de gomos na frente de cada verga.
 *
 * Esticado, o casco ganha comprimento e a boca segue a largura da pegada; as partes engrossam com ela. As versões estão em
 * `versoes/navioAtracadoVersoes.ts`.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../ruido'
import { capsula, elipse, type Forma, type Ponto } from './formas'
import { ruido, type Cena, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import { G, QUARTO, type ContextoDoMovel, type MontarMovel } from './contexto'
import { levada, type Lugar } from './apoioDosCaixotes'
import { luzNaCoisa, tingir } from './apoioDosLivrosEPapeis'
import { deitadoNaPegada, ESCURO_DO_MAR, limitar, liso, madeiraDeMar, paraSombra, pintarNoLugar, porTom, veio, type TonsDaMadeira } from './apoioDoBarcoENavio'
import { frenteDaBeira, medirCasco, porSombraDoCasco, type MedidaDoCasco } from './apoioDoNavioDeCima'

/** A altura dele no mapa de cidade, em casas. */
export const ALTURA_DO_NAVIO_ATRACADO = 0.5

const MEIA_ALTURA_DE_PARTIDA = 0.6 * G
const MEIO_COMPRIMENTO_DE_PARTIDA = 1.5 * G
const AGUA = rgb('#cfe6ea')
const ESPUMA = rgb('#eef4f3')
const CORDA = rgb('#d0bb8c')
/** O pano, do fundo da dobra ao alto dela. */
const DEGRAUS_DO_PANO = [0.56, 0.7, 0.83, 0.95, 1.03, 1.08]

/** O desenho do casco, em px do protótipo na pegada de partida. */
export interface Casco {
  readonly popa: number
  readonly proa: number
  readonly meiaBoca: number
  /** A popa reta, em fração da meia boca. */
  readonly naPopa: number
  /** Onde a proa começa a afinar, de 0 (a popa) a 1, e quanto ela é cheia. */
  readonly afina: number
  readonly cheia: number
}

export interface NavioDeCidade extends Lugar {
  readonly casco: Casco
  readonly k: number
  readonly medida: MedidaDoCasco
  readonly luz: Ponto
  readonly madeira: TonsDaMadeira
  readonly pano: readonly Rgb[]
  /** Leva um x da pegada de partida para o desta. */
  readonly xEm: (x: number) => number
}

export const CASCO_DE_TRES: Casco = { popa: -78, proa: 79, meiaBoca: 25.5, naPopa: 0.72, afina: 0.5, cheia: 2.1 }

const BORDA = 4
const FILETE = 5.3
const TABUA = 5.2

/** A meia largura do casco em `t` (0 = a popa, 1 = a ponta da proa). */
function perfil({ naPopa, afina, cheia }: Casco, t: number): number {
  if (t <= afina) return naPopa + (1 - naPopa) * Math.sin((QUARTO * t) / afina) ** 0.8
  return Math.max(0, 1 - ((t - afina) / (1 - afina)) ** cheia)
}

export function novoNavioDeCidade(c: ContextoDoMovel, doDesenho: Casco): NavioDeCidade {
  const l = deitadoNaPegada(c)
  const k = limitar(l.hh / MEIA_ALTURA_DE_PARTIDA, 0.4, 4)
  const porComprido = l.hw / MEIO_COMPRIMENTO_DE_PARTIDA
  const xEm = (x: number): number => x * porComprido
  const casco: Casco = { ...doDesenho, popa: xEm(doDesenho.popa), proa: xEm(doDesenho.proa), meiaBoca: doDesenho.meiaBoca * k }
  const banda = Array.from({ length: 27 }, (_, i): Ponto => [casco.popa + ((casco.proa - casco.popa) * i) / 26, casco.meiaBoca * perfil(casco, i / 26)])
  const quina = 3 * k
  const cantos: readonly Ponto[] = [[casco.popa, 0], [casco.popa + 0.02, banda[0][1] - quina], [casco.popa + quina * 0.3, banda[0][1] - quina * 0.3], [casco.popa + quina, banda[0][1] + 0.4]]
  const medida = medirCasco([...cantos, ...banda.filter(([x]) => x > casco.popa + quina)], 1.4)
  const [r, g, b] = c.m.pano.rgb
  return { x: l.x, y: l.y, ang: l.ang, casco, k, medida, luz: luzNaCoisa(c.giro, l.ang), madeira: madeiraDeMar(c.m.madeira, 0.1), pano: DEGRAUS_DO_PANO.map((q): Rgb => [r * q, g * q, b * q]), xEm }
}

type Pintor = (x: number, y: number, s: Float32Array, escala: number) => void

/** Põe na cena uma peça desenhada no referencial do navio. */
export function noBarco(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, forma: Forma, mat: MaterialDaPeca, o: OpcoesDaPeca, pintar?: Pintor): void {
  cena.partes.push(c.peca(levada(forma, n), mat, { ...o, textura: pintar === undefined ? undefined : pintarNoLugar(n, pintar) }))
}

// ---------- a água em volta ----------

const ANEL = 3.8

/** O anel de água clara colado no casco. `mais` = a espuma de quem está andando, de 0 a 1 em cada ponto. */
export function porAguaEmVolta(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, mais?: (x: number, y: number, daBeira: number) => number): void {
  const { casco, k, medida } = n
  const anel = ANEL * k
  const b = mais === undefined ? ([casco.popa - anel, -casco.meiaBoca - anel, casco.proa + anel, casco.meiaBoca + anel] as const) : ([n.xEm(-83.5), -0.59 * G * k, n.xEm(83.5), 0.59 * G * k] as const)
  noBarco(c, cena, n, { b, d: () => -9 }, liso(AGUA), { bisel: 0, contorno: 0 }, (x, y, s) => {
    const r = medida.longe(x, y)
    const colado = r < anel ? 0.78 * passoSuave(anel, 0.9 * k, r + 2.2 * k * ruido(x * 0.09 + 5, y * 0.09)) : 0
    if (mais === undefined) {
      s[5] = colado
      return
    }
    const espuma = Math.min(0.94, mais(x, y, r))
    tingir(s, ESPUMA, espuma)
    s[5] = Math.max(0.6 * colado, espuma)
  })
}

// ---------- o casco ----------

/** O casco com o convés: a borda grossa e escura, o filete claro por dentro dela e as tábuas no comprimento. */
export function porCascoDeCidade(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade): void {
  const { casco, k, medida, luz, madeira: { escada } } = n
  const { popa, proa, meiaBoca } = casco
  const larga = TABUA * k
  noBarco(c, cena, n, { b: [popa, -meiaBoca, proa, meiaBoca], d: medida.longe }, liso(escada[2]), { bisel: 1.5, contorno: 0.24 }, (x, y, s) => {
    const v = -medida.longe(x, y) / k
    if (v < FILETE) {
      const frente = frenteDaBeira(medida, luz, x, y)
      const fibra = veio(medida.aoLongo(x, y), v, y < 0 ? 17 : 23)
      porTom(s, escada, v < BORDA ? 1.75 + 0.75 * frente + 0.6 * fibra : 4.5 - 0.5 * frente + 0.4 * fibra)
      return
    }
    const j = Math.floor(y / larga)
    const naTabua = y - j * larga
    const daFresta = Math.min(naTabua, larga - naTabua)
    let t = 3.6 + 0.75 * (hash(j + 40, 3, 3301) - 0.5) + 0.9 * ruido(x * 0.03 + 3, y * 0.05) + 0.5 * ruido(x * 0.06 + j * 5.3, naTabua * 0.4)
    t -= 0.85 * passoSuave(0.95, 0.2, daFresta)
    // A borda do lado da luz faz sombra nas primeiras tábuas.
    t -= 1.05 * passoSuave(1.4, -1.4, -medida.longe(x + luz[0] * 6 * k, y + luz[1] * 6 * k) - FILETE * k)
    porTom(s, escada, t)
  })
}

/** Um convés mais alto que atravessa o navio, entre `de` e `ate` (px da pegada de partida): o da popa ou o da proa. */
export function porConvesAlto(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, de: number, ate: number): void {
  const { casco, k, medida, madeira: { escada } } = n
  const [x0, x1] = [n.xEm(de), n.xEm(ate)]
  const { meiaBoca } = casco
  const forma: Forma = { b: [x0, -meiaBoca, x1, meiaBoca], d: (x, y) => Math.max(medida.longe(x, y) + BORDA * k, x0 - x, x - x1) }
  noBarco(c, cena, n, forma, liso(escada[4]), { bisel: 1.2, contorno: 0.26, semente: 3, projeta: { dist: 4 * k, forca: 0.44, suave: 1.3 } }, (x, y, s) => {
    const larga = TABUA * k
    const v = y - Math.floor(y / larga) * larga
    const daQuina = Math.min(x - x0, x1 - x)
    porTom(s, escada, 4.2 + 0.6 * veio(x, y, 41) - 0.8 * passoSuave(0.95, 0.2, Math.min(v, larga - v)) + 0.35 * passoSuave(3 * k, 1.6 * k, daQuina))
  })
}

// ---------- os mastros ----------

export interface MastroDeCidade {
  /** O lugar no comprimento e a meia verga (px da pegada de partida). */
  readonly x: number
  readonly meia: number
  readonly grosso?: number
}

/** O que está no alto faz sombra longe, no convés e na água: guarda as formas para as duas. */
export type NoAlto = Forma[]

/** A sombra do que está no alto em cima do convés: escura, fraca e macia. Vai antes dos mastros. */
export function porSombraNoConves(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, alto: NoAlto, antes: number): void {
  const { casco, k, medida } = n
  const junta = paraSombra(alto)
  const volta = -(Math.round(c.giro / 90) * Math.PI) / 2
  const [ox, oy] = [6.6 * k, 5.1 * k]
  const [sx, sy] = [ox * Math.cos(volta) - oy * Math.sin(volta), ox * Math.sin(volta) + oy * Math.cos(volta)]
  const doCasco = levada({ b: [casco.popa, -casco.meiaBoca, casco.proa, casco.meiaBoca], d: medida.longe }, n)
  const [x0, y0, x1, y1] = junta.b
  const forma: Forma = { b: [x0 + sx, y0 + sy, x1 + sx, y1 + sy], d: (x, y) => Math.max(junta.d(x - sx, y - sy), doCasco.d(x, y) + 0.8) }
  cena.partes.splice(antes, 0, c.peca(forma, liso([0x2b, 0x21, 0x1a]), { alfa: 0.36, suave: 1.8 * k, bisel: 0, contorno: 0 }))
}

/** Uma linha de cabo, fina e clara. */
export function porCabo(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, a: Ponto, b: Ponto, raio = 0.62): void {
  noBarco(c, cena, n, capsula(a[0], a[1], b[0], b[1], raio * n.k), liso(CORDA), { bisel: 0.4, contorno: 0.16, projeta: { dist: 1.6 * n.k, forca: 0.3, suave: 0.7 } })
}

/** O disco do topo do mastro: o aro escuro e o alto claro. */
export function porDisco(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, x: number, raio: number): void {
  const { madeira: { escada, quebra } } = n
  noBarco(c, cena, n, elipse(x, 0, raio, raio), liso(escada[1]), { bisel: raio * 0.35, contorno: 0.24, projeta: { dist: 2.4 * n.k, forca: 0.44, suave: 1 } }, (px, py, s) => {
    porTom(s, escada, 1.7)
    tingir(s, quebra, 0.95 * passoSuave(0.78, 0.55, Math.hypot(px - x, py) / raio))
  })
}

/** A verga atravessada: a vara escura, com as pontas passando da borda. */
export function porVergaDeCidade(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, x: number, meia: number): Forma {
  const { k, madeira: { escada } } = n
  const forma: Forma = { b: [x - 1.7 * k, -meia, x + 1.7 * k, meia], d: (px, py) => Math.max(Math.abs(px - x) - (1.7 - 0.8 * (py / meia) ** 2) * k, Math.abs(py) - meia) }
  noBarco(c, cena, n, forma, liso(escada[2]), { bisel: 1, contorno: 0.22, projeta: { dist: 1.8 * k, forca: 0.34, suave: 0.8 } }, (px, py, s) => porTom(s, escada, 2.3 + 0.7 * veio(py, px, 61)))
  return levada(forma, n)
}

/** Os cabos que vão das pontas da verga até a borda, um para a popa e um para a proa. */
function porCabosDaVerga(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, x: number, meia: number): void {
  const { casco, k, medida } = n
  for (const lado of [-1, 1]) {
    for (const vao of [-15 * k, 15 * k]) {
      // O cabo acaba no filete da borda, na altura em que o casco está ali.
      let y = casco.meiaBoca
      while (y > 0 && medida.longe(x + vao, y) > -FILETE * 0.6 * k) y -= 0.5
      porCabo(c, cena, n, [x, lado * meia * 0.94], [x + vao, lado * y])
    }
  }
}

/** A vela enrolada na frente da verga: uma faixa clara de gomos. */
function porVelaEnrolada(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, x: number, meia: number, sem: number): Forma {
  const { k, luz, pano } = n
  const larga = 3.1 * k
  const gomo = 8.2 * k
  const cheia = (y: number): number => larga * (1 - 0.42 * Math.abs(y / meia) ** 2) * (0.74 + 0.26 * Math.sqrt(Math.abs(Math.sin((y / gomo) * Math.PI))))
  const forma: Forma = { b: [x - larga, -meia, x + larga, meia], d: (px, py) => Math.max((Math.abs(px - x) - cheia(limitar(py, -meia, meia))) * 0.9, Math.abs(py) - meia) }
  noBarco(c, cena, n, forma, liso(pano[3]), { bisel: 1.1 * k, contorno: 0.16, semente: sem, projeta: { dist: 2.2 * k, forca: 0.36, suave: 0.9 } }, (px, py, s) => {
    const q = (px - x) / cheia(py)
    // Cada gomo é preso por uma tira: o fundo entre dois deles é o risco escuro que se vê de longe.
    const doNo = Math.abs(Math.sin((py / gomo) * Math.PI)) * gomo * 0.32
    // Na beira o chanfro ainda soma luz: sem os degraus a menos o pano estourava em branco.
    porTom(s, pano, Math.min(4, 3.6 + 0.8 * q * Math.sign(luz[0]) + 0.9 * ruido(py * 0.12 + sem, q * 1.3)) - 2 * passoSuave(0.42, 0.95, Math.abs(q)) - 2.2 * passoSuave(1.1 * k, 0.25 * k, doNo))
  })
  return levada(forma, n)
}

/** Um mastro inteiro: a verga, a vela enrolada, os cabos e o topo. */
export function porMastroDeCidade(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, { x: noDesenho, meia: naPartida, grosso = 3.7 }: MastroDeCidade, alto: NoAlto, sem: number): void {
  const { k } = n
  const x = n.xEm(noDesenho)
  const meia = naPartida * k
  porCabosDaVerga(c, cena, n, x, meia)
  alto.push(porVergaDeCidade(c, cena, n, x, meia))
  alto.push(porVelaEnrolada(c, cena, n, x + 3.2 * k, meia - 2.6 * k, sem))
  porDisco(c, cena, n, x - 2.2 * k, grosso * k)
}

/** O pau da proa: sai da ponta do casco, por cima da água. */
export function porPauDaProa(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, de: number, ate: number): Forma {
  const { k, madeira: { escada } } = n
  const forma = capsula(n.xEm(de), 0, n.xEm(ate) - 1.2 * k, 0, 1.2 * k)
  noBarco(c, cena, n, forma, liso(escada[2]), { bisel: 0.9, contorno: 0.22, projeta: { dist: 2 * k, forca: 0.34, suave: 0.8 } }, (x, y, s) => porTom(s, escada, 2.6 + 0.7 * veio(x, y, 67)))
  return levada(forma, n)
}

// ---------- o navio ----------

/** A água, a sombra e o casco: o que todas as versões têm embaixo. */
export function porFundo(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, espuma?: (x: number, y: number, daBeira: number) => number): void {
  const { casco, medida, k } = n
  cena.corDoPiso = ESCURO_DO_MAR
  porAguaEmVolta(c, cena, n, espuma)
  porSombraDoCasco(c, cena, { x: n.x, y: n.y, ang: n.ang, longe: medida.longe, caixa: [casco.popa, -casco.meiaBoca, casco.proa, casco.meiaBoca], cortadoNaPopa: false, cortadoNaProa: false }, ALTURA_DO_NAVIO_ATRACADO * G * k)
  porCascoDeCidade(c, cena, n)
}

export function porMastrosDeCidade(c: ContextoDoMovel, cena: Cena, n: NavioDeCidade, mastros: readonly MastroDeCidade[]): void {
  const alto: NoAlto = []
  const antes = cena.partes.length
  mastros.forEach((m, i) => porMastroDeCidade(c, cena, n, m, alto, 71 + i * 9))
  porSombraNoConves(c, cena, n, alto, antes)
}

export const montarNavioAtracado: MontarMovel = (c, cena) => {
  const n = novoNavioDeCidade(c, CASCO_DE_TRES)
  porFundo(c, cena, n)
  porConvesAlto(c, cena, n, -76, -52)
  porConvesAlto(c, cena, n, 50, 72)
  porMastrosDeCidade(c, cena, n, [{ x: -40, meia: 25 }, { x: 0, meia: 31, grosso: 4.2 }, { x: 40, meia: 25 }])
}
