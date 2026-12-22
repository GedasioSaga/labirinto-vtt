/**
 * FACHO DE LUZ (22/12/2026): a luz que passou por uma fresta, vista no chão. O sol entre dois muros, a luz que desce pelo
 * buraco da gruta, o luar que fura a mata. Passa por cima de pedra, copa e piso sem apagar o desenho deles. O Clarão de
 * janela é outra coisa: um quadro âmbar com o caixilho desenhado dentro.
 *
 * Como lê a 25% de zoom: uma tira clara e dourada, forte numa ponta, que some na outra. No giro zero ela nasce à esquerda e
 * some à direita, com a beira seca em cima. As irmãs: em duas tiras, em três, em cunha, em leque e a de luar, azul e com a
 * sombra das folhas dentro.
 *
 * Uma tira só, de força igual, lê como fita colada no mapa. Por isso cada uma são quatro pinceladas de luz, uma por cima da
 * outra: a larga e fraca, o miolo, o fio quente rente à beira seca e um risco solto no meio, e cada uma acende e some num
 * lugar. Em volta, um halo dourado bem fraco; do lado seco, a penumbra do muro, larga e quase nada, que é o que acende a luz
 * num chão que já é claro. Tentado e largado: a penumbra forte e estreita, que virava a tira em tábua em relevo.
 */
import { misturar, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { elipseGirada, type Forma } from '../../texturas/meioTermo/moveis/formas'
import type { Cena } from '../../texturas/meioTermo/moveis/motor'
import { vai, type Campo } from './_chaoSujo'
import { sorteioDaPeca } from './_folha'
import { penumbra, porVeu, PX, quadroNoGiro, type Espalho } from './_luzESombra'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

/** A luz de uma hora: a cor onde ela é forte, no corpo e onde se desfaz. */
interface Luz {
  readonly forte: Rgb
  readonly corpo: Rgb
  readonly fraca: Rgb
}

const DE_SOL: Luz = { forte: rgb('#f3e8c0'), corpo: rgb('#eedb98'), fraca: rgb('#e7c070') }
const DE_LUAR: Luz = { forte: rgb('#dcebf0'), corpo: rgb('#bcd8e6'), fraca: rgb('#8fb6d6') }
const MURO = rgb('#1f2a3c')

/**
 * Uma tira, em casas: a beira seca fica em `seca` (de lado; negativo = em cima, no giro zero) e a luz se espalha para o
 * outro lado por `larga`. Nasce em `de` e some em `ate`. `vira` = quanto a beira seca anda de lado até a ponta; `abre` =
 * quantas larguras a mais ela tem lá. No leque, `seca` e `larga` são ângulos, e `de` e `ate`, a distância até o ponto.
 */
interface Tira {
  readonly seca: number
  readonly larga: number
  readonly de: number
  readonly ate: number
  readonly vira?: number
  readonly abre?: number
  readonly forca?: number
}

/** Uma pincelada da tira: onde começa de lado e a largura (em larguras dela), quanto demora a nascer e a acender (casas), até onde vai (em comprimentos) e a força. */
interface Pincelada {
  readonly lado: number
  readonly larga: number
  readonly nasce: number
  readonly acende: number
  readonly some: number
  readonly mole: number
  readonly forca: number
}

type Sorte = ReturnType<typeof sorteioDaPeca>

function pinceladasDa(sorte: Sorte, i: number): Pincelada[] {
  return [
    { lado: 0, larga: 1, nasce: 0, acende: 0.55, some: 1, mole: 0.19, forca: 0.19 },
    { lado: 0, larga: 0.42 + 0.2 * sorte(i, 1), nasce: 0.05 + 0.25 * sorte(i, 2), acende: 0.45, some: 0.84 + 0.12 * sorte(i, 3), mole: 0.08, forca: 0.17 },
    { lado: 0, larga: 0.1, nasce: 0.15 + 0.2 * sorte(i, 9), acende: 0.5, some: 0.7 + 0.2 * sorte(i, 4), mole: 0.05, forca: 0.11 },
    { lado: 0.68 + 0.12 * sorte(i, 5), larga: 0.1 + 0.08 * sorte(i, 6), nasce: 0.1 + 0.5 * sorte(i, 7), acende: 0.6, some: 0.55 + 0.25 * sorte(i, 8), mole: 0.05, forca: 0.085 },
  ]
}

/** O que a tira é no ponto: o andado, de 0 a 1 e em casas, a distância da beira seca e a largura ali, em casas. */
interface Medida {
  p: number
  andado: number
  lado: number
  larga: number
}

/** O clarão em volta da tira e a penumbra do muro: a força, e até onde vão, em casas. */
const HALO = { forca: 0.05, longe: 0.95, noLeque: 0.45 } as const
const PENUMBRA = { forca: 0.075, longe: 1.1 } as const
/**
 * A sombra do que separa uma tira da seguinte (a tábua, o galho): sem ela, num chão claro, as tiras se juntam numa só. É mais
 * funda no meio do vão e some antes de encostar na luz: encostada, virava as tiras em ripas em relevo.
 */
const NO_VAO = 0.08
/** Onde a luz começa a cair, no comprimento. */
const CHEIA = 0.42
/** O corte da nascente: a luz encosta primeiro do lado seco (casas ao longo por casa de lado). */
const CORTE = 0.5

/** Longe da fresta toda beira amolece (casas). */
function maciaEm(p: number): number {
  return 0.02 + 0.1 * p
}

/** Quanto a beira de dentro de cada pincelada treme, em larguras da tira: riscada a régua, ela lia como degradê de tela. */
const TREMOR = 0.05

function naPincelada(k: Pincelada, m: Medida, treme: number): number {
  const x = m.andado - k.nasce
  const p = m.p / k.some
  if (x <= 0 || p >= 1) return 0
  const lado = m.lado - k.lado * m.larga
  const mole = k.mole * (0.6 + 0.8 * m.p) * m.larga
  const seca = k.lado === 0 ? maciaEm(m.p) : mole
  const fim = k.larga * m.larga + treme
  if (lado <= -seca || lado >= fim + mole) return 0
  return k.forca * passoSuave(-seca, seca, lado) * passoSuave(fim + mole, fim - mole, lado) * passoSuave(0, k.acende, x) * passoSuave(1, CHEIA, p)
}

/** Quanto a tira está acesa ali, no comprimento: o halo e a penumbra nascem e somem com ela. */
function acesaEm(m: Medida): number {
  return passoSuave(0, 0.8, m.andado) * passoSuave(1, CHEIA, m.p)
}

/** Tiras lado a lado, todas no mesmo rumo: `a` ao longo, `l` de lado. */
function emParalelo(t: Tira, a: number, l: number, m: Medida): void {
  m.p = (a - t.de) / (t.ate - t.de)
  m.lado = l - t.seca - (t.vira ?? 0) * m.p
  m.larga = t.larga * (1 + (t.abre ?? 0) * m.p)
  m.andado = a - t.de - CORTE * Math.max(0, m.lado)
}

/** Tiras que saem de um ponto: `a` é a distância até ele e `l` o ângulo. */
function emLeque(t: Tira, a: number, l: number, m: Medida): void {
  m.andado = a - t.de
  m.p = m.andado / (t.ate - t.de)
  m.lado = (l - t.seca) * a
  m.larga = t.larga * a
}

/** Onde fica o ponto do leque, em casas ao longo. */
const PONTO_DO_LEQUE = -2.45
/** A força em que a cor já é a mais clara. */
const FORTE = 0.42
const DEGRAUS = 40

interface Feixe {
  readonly tiras: readonly Tira[]
  readonly luz: Luz
  /** Meia altura do quadro, em casas. */
  readonly alto: number
  readonly leque?: boolean
  /** As folhas na frente da luz, de 0 a 1. */
  readonly folhas?: Campo
}

function acender(c: ContextoDoCarimbo, cena: Cena, { tiras, luz, alto, leque = false, folhas }: Feixe): void {
  const co = Math.cos(c.giro) / PX
  const si = Math.sin(c.giro) / PX
  const sorte = sorteioDaPeca(c.semente, 7300)
  // Do lado seco da primeira tira fica o muro; do lado seco das outras, o vão até a anterior.
  const feixe = tiras.map((t, i) => {
    const vao = i === 0 ? PENUMBRA.longe : t.seca - tiras[i - 1].seca - tiras[i - 1].larga
    return { t, pinceladas: pinceladasDa(sorte, i), forca: t.forca ?? 1, onde: 40 * sorte(i, 11), vao }
  })
  const tons = Array.from({ length: DEGRAUS + 1 }, (_, i) => {
    const k = i / DEGRAUS
    return k < 0.5 ? misturar(luz.fraca, luz.corpo, k * 2) : misturar(luz.corpo, luz.forte, k * 2 - 1)
  })
  const medir = leque ? emLeque : emParalelo
  const longeDoHalo = leque ? HALO.noLeque : HALO.longe
  const alcance = leque ? HALO.noLeque : PENUMBRA.longe
  // Uma medida só, reescrita a cada tira: são mais de cem mil pontos por desenho.
  const m: Medida = { p: 0, andado: 0, lado: 0, larga: 1 }
  // A luz do ponto fica guardada entre a força e a cor: o pintor pede uma logo depois da outra.
  let acesa = 0
  const forca: Campo = (x, y) => {
    let a = x * co + y * si
    let l = y * co - x * si
    if (leque) {
      const longe = a - PONTO_DO_LEQUE
      a = Math.sqrt(longe * longe + l * l)
      l = Math.atan2(l, longe)
    }
    let resta = 1
    let halo = 0
    let muro = 0
    for (let i = 0; i < feixe.length; i += 1) {
      const f = feixe[i]
      medir(f.t, a, l, m)
      if (m.p <= 0 || m.p >= 1) continue
      const fora = Math.max(0, -m.lado, m.lado - m.larga * 0.7)
      if (fora >= alcance) continue
      const acende = acesaEm(m)
      if (fora < longeDoHalo) halo = Math.max(halo, HALO.forca * f.forca * passoSuave(longeDoHalo, 0, fora) * acende)
      const macia = maciaEm(m.p)
      if (m.lado < 0 && i > 0) {
        const vao = leque ? f.vao * a : f.vao
        muro = Math.max(muro, NO_VAO * passoSuave(0, -vao * 0.55, m.lado) * passoSuave(-vao, -vao * 0.45, m.lado) * acende)
      } else if (m.lado < macia && !leque) muro = PENUMBRA.forca * passoSuave(macia, -macia, m.lado) * passoSuave(f.vao, 0, -m.lado) * acende
      if (m.lado > -macia && m.lado < m.larga * 1.4) {
        const treme = TREMOR * m.larga * vai(m.andado, i * 7, 0.7, f.onde)
        for (const k of f.pinceladas) resta *= 1 - naPincelada(k, m, k.lado === 0 && k.larga < 0.2 ? 0 : treme) * f.forca
      }
    }
    acesa = 1 - resta * (1 - halo)
    if (folhas !== undefined && acesa > 0) acesa *= 1 - folhas(x, y)
    return acesa + muro * (1 - acesa)
  }
  const cor = (f: number): Rgb => {
    const tom = tons[Math.min(DEGRAUS, Math.round((acesa / FORTE) * DEGRAUS))]
    return f - acesa < 0.002 ? tom : misturar(MURO, tom, acesa / f)
  }
  const quadro = quadroNoGiro(c.giro, [-2.5, -alto, 2.5, alto])
  // O leque só ocupa um triângulo do quadro: o resto o pintor nem pergunta.
  const triangulo: Forma = { b: quadro.b, d: (x, y) => Math.max(quadro.d(x, y), (Math.abs(y * co - x * si) - (x * co + y * si - PONTO_DO_LEQUE) * 0.95 - 0.3) * PX) }
  porVeu(c, cena, leque ? triangulo : quadro, luz.corpo, forca, cor)
}

// ---------- o luar entre as folhas ----------

const RAMOS = 3
const NA_MATA: Espalho = { passo: 2, firme: 1, solta: 2 }
/** A folha do ramo (o meio comprimento e a meia largura), o vão até a seguinte do mesmo lado e a meia grossura do galho, em casas. */
const FOLHA = { comprida: 0.17, larga: 0.078, vao: 0.27, galho: 0.03 } as const

/**
 * Os ramos que o luar atravessou: entram pelos dois lados da tira e deixam a sombra do galho e das folhas dentro dela. Na
 * mata não há muro, e a tira de beira reta e inteira ali lia como vidro no chão; com manchas redondas no lugar das folhas,
 * como sujeira.
 */
function folhasDoLuar(c: ContextoDoCarimbo, t: Tira): Campo {
  const sorte = sorteioDaPeca(c.semente, 7390)
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  const cheias: Forma[] = []
  const por = (x: number, y: number, comprida: number, larga: number, rumo: number): void => {
    cheias.push(elipseGirada((x * co - y * si) * PX, (x * si + y * co) * PX, comprida * PX, larga * PX, rumo + c.giro))
  }
  for (let i = 0; i < RAMOS; i += 1) {
    const doSeco = (i + c.semente) % 2 === 0
    // Cada ramo vem de fora da tira, inclinado para a ponta dela.
    const rumo = (doSeco ? 1 : -1) * (0.4 + 0.5 * sorte(i, 1))
    let x = t.de + (t.ate - t.de) * (0.06 + (0.6 * (i + 0.6 * sorte(i, 2))) / RAMOS)
    let y = doSeco ? t.seca - 0.1 : t.seca + t.larga * 1.02
    const folhas = 6 + Math.floor(4 * sorte(i, 3))
    for (let k = 0; k < folhas; k += 1) {
      // As folhas nascem uma de cada lado, e a última segue o galho.
      const n = i * 16 + k
      const dobra = rumo + 0.25 * (sorte(n, 4) - 0.5) - (doSeco ? 1 : -1) * 0.05 * k
      const cresce = 1 - 0.05 * k
      const passo = FOLHA.vao / 2
      por(x + Math.cos(dobra) * passo * 0.5, y + Math.sin(dobra) * passo * 0.5, passo * 0.75, FOLHA.galho * cresce, dobra)
      x += Math.cos(dobra) * passo
      y += Math.sin(dobra) * passo
      const aponta = k === folhas - 1 ? dobra : dobra + (k % 2 === 0 ? 1 : -1) * (0.75 + 0.35 * sorte(n, 5))
      const comprida = FOLHA.comprida * cresce * (0.85 + 0.35 * sorte(n, 6))
      por(x + Math.cos(aponta) * comprida * 1.1, y + Math.sin(aponta) * comprida * 1.1, comprida, FOLHA.larga * cresce, aponta)
    }
  }
  return penumbra({ caixa: quadroNoGiro(c.giro, [-2.5, -1.6, 2.5, 1.6]).b, cheias }, NA_MATA, (x, y) => passoSuave(-1.5, 2.4, (x * co + y * si) / PX)).forca
}

// ---------- os desenhos ----------

const T = (seca: number, larga: number, de = -2.5, ate = 2.5, mais: Partial<Tira> = {}): Tira => ({ seca, larga, de, ate, ...mais })

const UMA: readonly (readonly Tira[])[] = [
  [T(-0.6, 1.25)],
  [T(-0.55, 1.05), T(0.86, 0.13, -1.9, 1.2, { forca: 0.6 })],
  [T(-0.72, 1.45, -2.5, 2.2)],
  [T(-0.45, 0.8, -2.5, 2.5, { vira: -0.1, abre: 0.45 })],
  [T(-0.65, 1.3), T(0.95, 0.1, -2.1, 0.4, { forca: 0.55 })],
  [T(-0.55, 1.1, -2.5, 1.8)],
  [T(-0.6, 1.2, -2.5, 2.5, { vira: -0.18, abre: 0.3 })],
  [T(-0.5, 1), T(0.8, 0.18, -2.2, 0.9, { forca: 0.6 })],
]
const DUAS: readonly (readonly Tira[])[] = [
  [T(-0.95, 1), T(0.42, 0.42, -2.4, 1.6)],
  [T(-0.85, 0.42, -2.4, 1.5), T(-0.1, 1.05)],
  [T(-1, 1.15), T(0.55, 0.3, -2.35, 1)],
  [T(-0.9, 0.85), T(0.25, 0.55, -2.45, 2)],
  [T(-0.9, 0.3, -2.3, 0.9), T(-0.25, 1.15)],
  [T(-0.95, 0.95, -2.5, 2.3), T(0.45, 0.38, -2.4, 2.45)],
  [T(-0.85, 0.55, -2.45, 1.8), T(0.05, 0.9)],
  [T(-1, 1.05), T(0.5, 0.4, -2.45, 1.3)],
]
const TRES: readonly (readonly Tira[])[] = [
  [T(-1.05, 0.5, -2.45, 1.9), T(-0.28, 0.55), T(0.55, 0.42, -2.4, 1.6)],
  [T(-1, 0.42, -2.4, 1.5), T(-0.32, 0.5, -2.45, 2.1), T(0.42, 0.58)],
  [T(-1.05, 0.6), T(-0.22, 0.42, -2.4, 1.8), T(0.45, 0.48, -2.45, 2.2)],
  [T(-1, 0.45, -2.4, 2.2), T(-0.35, 0.6), T(0.5, 0.35, -2.3, 1.2)],
  [T(-1.05, 0.5, -2.45, 1.7), T(-0.3, 0.45, -2.45, 2.4), T(0.4, 0.5, -2.45, 2)],
  [T(-1, 0.55), T(-0.18, 0.5, -2.4, 1.7), T(0.55, 0.42, -2.45, 2.3)],
  [T(-1.05, 0.38, -2.35, 1.3), T(-0.42, 0.55, -2.45, 2.3), T(0.4, 0.55)],
  [T(-1, 0.5, -2.45, 2.3), T(-0.25, 0.4, -2.4, 1.6), T(0.4, 0.55, -2.45, 2.1)],
]
/** A cunha, com quanto a beira seca anda de lado (`vira`) e quantas larguras a mais ela tem na ponta (`abre`). */
const C = (seca: number, larga: number, vira: number, abre: number, mais: Partial<Tira> = {}): Tira => T(seca, larga, -2.5, 2.5, { vira, abre, ...mais })
const CUNHA: readonly (readonly Tira[])[] = [
  [C(-0.17, 0.34, -0.75, 4)],
  [C(-0.4, 0.28, -0.2, 4.2)],
  [C(-0.2, 0.42, -0.9, 2.4), C(0.32, 0.1, 0.42, 1.5, { de: -2.1, ate: 1.3, forca: 0.6 })],
  [C(-0.1, 0.2, -0.55, 5)],
  [C(-0.45, 0.6, -0.55, 1.8)],
  [C(-0.3, 0.26, -0.8, 2.2, { ate: 2.4 }), C(0.06, 0.24, 0.15, 2.4, { ate: 2.1 })],
  [C(-0.15, 0.4, -1, 3.2)],
  [C(-0.3, 0.36, 0.1, 2.8)],
]
const GRAU = Math.PI / 180
const L = (rumo: number, abre: number, de: number, ate: number, forca = 1): Tira => ({ seca: rumo * GRAU, larga: abre * GRAU, de, ate, forca })
const LEQUE: readonly (readonly Tira[])[] = [
  [L(-34, 9, 0.5, 4), L(-20, 13, 0.4, 4.9), L(-3, 7, 0.5, 4.4), L(9, 14, 0.4, 5), L(27, 7, 0.5, 3.8)],
  [L(-31, 14, 0.4, 4.4), L(-11, 9, 0.5, 5), L(4, 16, 0.4, 4.8), L(26, 8, 0.5, 4)],
  [L(-38, 7, 0.5, 3.8), L(-27, 10, 0.45, 4.6), L(-12, 6, 0.55, 4.2), L(-2, 12, 0.4, 5), L(14, 8, 0.5, 4.6), L(27, 10, 0.45, 4)],
  [L(-37, 12, 0.4, 4.2), L(-20, 6, 0.55, 4.5), L(-9, 15, 0.4, 5), L(11, 7, 0.5, 4.4), L(23, 13, 0.4, 4.2)],
  [L(-35, 8, 0.5, 3.9), L(-22, 17, 0.4, 4.9), L(1, 10, 0.45, 5), L(16, 19, 0.4, 4.4)],
  [L(-37, 9, 0.45, 4), L(-24, 6, 0.55, 4.3), L(-13, 11, 0.4, 5), L(3, 6, 0.55, 4.5), L(13, 12, 0.4, 4.7), L(30, 7, 0.5, 3.9)],
  [L(-34, 15, 0.4, 4.3), L(-13, 8, 0.5, 4.8), L(0, 6, 0.55, 4.4), L(10, 15, 0.4, 4.9), L(30, 8, 0.5, 3.9)],
  [L(-37, 11, 0.45, 4), L(-20, 20, 0.4, 5), L(5, 8, 0.5, 4.7), L(18, 19, 0.4, 4.4)],
]

type Montar = (c: ContextoDoCarimbo, cena: Cena) => void

function facho(id: string, nome: string, montar: Montar): CarimboPintado {
  return carimboPintado({ id, nome, casas: 5, altura: 0, sombra: 'nenhuma', montar })
}
const deTiras = (desenhos: readonly (readonly Tira[])[], alto: number, leque = false): Montar => (c, cena) =>
  acender(c, cena, { tiras: desenhos[c.semente % desenhos.length], luz: DE_SOL, alto, leque })
const enluarada: Montar = (c, cena) => {
  const tiras = UMA[(c.semente + 3) % UMA.length]
  acender(c, cena, { tiras, luz: DE_LUAR, alto: 1.6, folhas: folhasDoLuar(c, tiras[0]) })
}

export const carimbo = facho('facho-de-luz', 'Facho de luz', deTiras(UMA, 1.6))
export const duas = facho('facho-de-luz-duas', 'Facho de luz em duas tiras', deTiras(DUAS, 1.75))
export const tres = facho('facho-de-luz-tres', 'Facho de luz em três tiras', deTiras(TRES, 1.8))
export const cunha = facho('facho-de-luz-cunha', 'Facho de luz em cunha', deTiras(CUNHA, 1.7))
export const leque = facho('facho-de-luz-leque', 'Leque de luz', deTiras(LEQUE, 2.5, true))
export const luar = facho('facho-de-luz-luar', 'Facho de luar', enluarada)

export const paleta: readonly Rgb[] = [DE_SOL, DE_LUAR].flatMap((l) => [l.forte, l.corpo, l.fraca]).concat([MURO])
