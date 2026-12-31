/**
 * VEIO DE LAVA (30/12/2026, `docs/planos/vulcoes/LISTA.md`): a racha do chão com a lava viva dentro. O chão pintado não se mexe, então é
 * este carimbo, por cima da crosta ou da cinza, que faz a brasa subir e descer (`brasa` na tabela).
 *
 * É peça de LINHA, como o cordão de hera (`lib/tracoDoFio.ts`): quatro desenhos que se alternam, as duas pontas no eixo e na mesma
 * largura, e um nó que cobre as quinas. De baixo para cima: a pedra chamuscada, o calor nela, a beira que estufou (com a luz de cima à
 * esquerda, que não gira) e a racha, escura na beira e clara no miolo.
 */
import { ruido } from '../../regras/caverna/ruido'
import { entre, sorte, type Ponto } from '../../regras/cidade/contas'
import { QUADRO_CENTRADO } from './definicao'
import type { CarimboDePixels } from './pintura'
import { VEIO, VEIO_LARGO } from './daTabela/tipos'

type Cor = readonly [number, number, number]
const CHAMUSCO: Cor = [30, 24, 23]
const CALOR_NA_PEDRA: Cor = [186, 70, 30]
const BEIRA_NA_LUZ: Cor = [122, 106, 97]
const BEIRA_NA_SOMBRA: Cor = [24, 18, 18]
const FUNDO: Cor = [70, 22, 16]
/** Mais fundas que a lava acesa: o brilho que pulsa soma por cima, e com elas claras o miolo virava branco e parava de pulsar. */
const LAVA: Cor = [196, 72, 26]
const MIOLO: Cor = [232, 138, 54]
const LUZ: Ponto = [-0.6, -0.8]

/** Em casas: até onde da racha vão o chamuscado, o calor e a beira estufada. */
const LONGE = { chamusco: 0.17, calor: 0.12, beira: 0.05 } as const
const CASAS = 1.5
const CASAS_DO_NO = 1
/** Do meio do módulo a cada ponta: o mesmo `fio.meia` da tabela. */
const MEIA = 0.39
const PONTOS = 15
/** Quanto a racha foge do eixo, e quanto a beira dela treme, em casas. */
const FOGE = 0.24
const TREME = 0.034

/** Um pedaço da racha, em casas: de um ponto ao outro, com a meia largura em cada um. */
interface Trecho {
  readonly a: Ponto
  readonly b: Ponto
  readonly ra: number
  readonly rb: number
}

const trechosDe = (pontos: readonly Ponto[], meia: (parte: number) => number): Trecho[] =>
  pontos.slice(1).map((b, k) => ({ a: pontos[k], b, ra: meia(k / (pontos.length - 1)), rb: meia((k + 1) / (pontos.length - 1)) }))

/** Um raminho que larga a racha em `de` e afina até sumir. */
function raminho(de: Ponto, rumo: number, comprimento: number, meia: number, grao: number): Trecho[] {
  const pontos = Array.from({ length: 6 }, (_, k): Ponto => {
    const s = (k / 5) * comprimento
    const torto = ruido(s * 7 + grao * 3.7, grao) * 0.34 * s
    return [de[0] + Math.cos(rumo) * s - Math.sin(rumo) * torto, de[1] + Math.sin(rumo) * s + Math.cos(rumo) * torto]
  })
  return trechosDe(pontos, (parte) => meia * (1 - parte))
}

/** Um dos quatro desenhos do módulo. As pontas ficam no eixo e sem sorteio: é ali que o vizinho emenda. */
function corrido(desenho: number, meia: number): Trecho[] {
  const solto = (t: number): number => (1 - t * t) ** 0.8
  const eixo = Array.from({ length: PONTOS }, (_, i): Ponto => {
    const t = (i / (PONTOS - 1)) * 2 - 1
    return [t * MEIA * CASAS, (ruido(t * 1.5 + desenho * 13 + 4, 2.5) + ruido(t * 4.2 + desenho * 7, 9.5) * 0.4) * FOGE * solto(t)]
  })
  const largura = (parte: number): number => meia * (1 + ruido(parte * 6 + desenho * 11, 21.5) * 1.1 * solto(parte * 2 - 1))
  const ramos = Array.from({ length: 2 + (desenho % 2) }, (_, k) => {
    const acaso = (n: number): number => sorte(desenho, k, n, 83)
    const de = 2 + Math.floor(((k + acaso(1)) / 3) * (PONTOS - 5))
    const lado = (k + desenho) % 2 === 0 ? 1 : -1
    const paraTras = acaso(2) < 0.4 ? Math.PI : 0
    return raminho(eixo[de], paraTras + lado * (paraTras === 0 ? 1 : -1) * (0.35 + acaso(3) * 0.45), 0.2 + acaso(4) * 0.16, meia * 0.5, desenho * 10 + k)
  })
  // O eixo passa um pouco das pontas: ali o desenho some aos poucos (`somem`), e o vizinho entra por baixo sem emenda.
  const alem = (lado: 1 | -1): Trecho => ({ a: [lado * MEIA * CASAS, 0], b: [lado * (MEIA * CASAS + 0.2), 0], ra: meia, rb: meia })
  return [...trechosDe(eixo, largura), alem(1), alem(-1), ...ramos.flat()]
}

/** O nó: onde as rachas se encontram, uma pocinha com raminhos em volta. */
function no(desenho: number): Trecho[] {
  const quantos = 4 + (desenho % 2)
  const vira = sorte(desenho, 5) * Math.PI
  const ramos = Array.from({ length: quantos }, (_, k) => {
    const acaso = (n: number): number => sorte(desenho, k, n, 89)
    return raminho([0, 0], vira + ((k + acaso(1) * 0.6) / quantos) * Math.PI * 2, 0.2 + acaso(2) * 0.14, 0.055, 40 + desenho * 10 + k)
  })
  return [{ a: [-0.03, 0.01], b: [0.03, -0.01], ra: 0.075, rb: 0.065 }, ...ramos.flat()]
}

interface NaRacha {
  /** A distância até a beira, em casas: negativa dentro da racha. */
  readonly d: number
  /** A meia largura da racha ali. */
  readonly meia: number
  /** Da racha para fora, no chão do desenho. */
  readonly fora: Ponto
}

function maisPerto(x: number, y: number, trechos: readonly Trecho[]): NaRacha {
  let perto: NaRacha = { d: 9, meia: 1, fora: [0, 0] }
  for (const { a, b, ra, rb } of trechos) {
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
    const t = entre(((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy), 0, 1)
    const [fx, fy] = [x - a[0] - dx * t, y - a[1] - dy * t]
    const longe = Math.sqrt(fx * fx + fy * fy)
    const meia = ra + (rb - ra) * t
    if (longe - meia < perto.d) perto = { d: longe - meia, meia, fora: longe < 1e-5 ? [0, 0] : [fx / longe, fy / longe] }
  }
  return perto
}

const suave = (de: number, ate: number, v: number): number => {
  const t = entre((v - de) / (ate - de), 0, 1)
  return t * t * (3 - 2 * t)
}
const misturar = (a: Cor, b: Cor, t: number): Cor => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]

interface Feitio {
  readonly trechos: readonly Trecho[]
  readonly casas: number
  readonly giro: number
  readonly grao: number
  /** Ao longo do eixo, em casas: onde o desenho começa a sumir e onde já sumiu. Ausente = acaba na própria racha. */
  readonly somem?: readonly [number, number]
}

/** Pinta a racha num quadrado de `lado` texels. A cada linha cede a vez, como todo pintado. */
function* pintar({ trechos, casas, giro, grao, somem }: Feitio, lado: number): Generator<void, Uint8ClampedArray, void> {
  const pixels = new Uint8ClampedArray(lado * lado * 4)
  const texel = (QUADRO_CENTRADO.lado * casas) / lado
  const [c, s] = [Math.cos(giro), Math.sin(giro)]
  for (let j = 0; j < lado; j += 1) {
    for (let i = 0; i < lado; i += 1) {
      const [px, py] = [(i + 0.5 - lado / 2) * texel, (j + 0.5 - lado / 2) * texel]
      const [x, y] = [px * c + py * s, py * c - px * s]
      const inteiro = somem === undefined ? 1 : 1 - suave(somem[0], somem[1], Math.abs(x))
      if (inteiro === 0) continue
      const { d: liso, meia, fora } = maisPerto(x, y, trechos)
      if (liso > LONGE.chamusco + TREME) continue
      const d = liso + (ruido(x * 9 + grao * 5, y * 9 + 3) + ruido(x * 23, y * 23 + grao) * 0.5) * TREME
      let [cor, alfa]: [Cor, number] = [CHAMUSCO, 0]
      const por = (nova: Cor, forca: number): void => {
        if (forca <= 0) return
        const total = forca + alfa * (1 - forca)
        cor = misturar(cor, nova, forca / total)
        alfa = total
      }
      por(CHAMUSCO, 0.55 * (1 - suave(0, LONGE.chamusco, d)))
      por(CALOR_NA_PEDRA, 0.34 * (1 - suave(0, LONGE.calor, d)))
      const naLuz = (fora[0] * c - fora[1] * s) * LUZ[0] + (fora[0] * s + fora[1] * c) * LUZ[1]
      const quebrada = entre(0.75 + ruido(x * 13 + 7, y * 13 + grao) * 1.3, 0, 1)
      por(misturar(BEIRA_NA_SOMBRA, BEIRA_NA_LUZ, entre(0.45 + naLuz * 0.6, 0, 1)), 0.8 * quebrada * (1 - suave(LONGE.beira * 0.45, LONGE.beira, d)))
      // Os caquinhos de crosta que boiam só aparecem na racha larga, e longe das pontas: na emenda sairiam cortados.
      const naPonta = somem === undefined ? 0 : suave(somem[0] - 0.14, somem[0] - 0.02, Math.abs(x))
      const caco = suave(0.12, 0.2, ruido(x * 11 + grao, y * 11 + 17)) * suave(0.05, 0.08, meia) * (1 - naPonta)
      const quente = entre(-d / Math.max(0.012, meia * 0.8), 0, 1) * (1 - caco * 0.75)
      por(quente < 0.5 ? misturar(FUNDO, LAVA, suave(0, 0.5, quente)) : misturar(LAVA, MIOLO, suave(0.5, 1, quente)), entre(0.5 - d / texel, 0, 1))
      pixels.set([cor[0], cor[1], cor[2], alfa * inteiro * 255], (j * lado + i) * 4)
    }
    yield
  }
  return pixels
}

const DO_CHAO = { altura: 0, sombra: 'nenhuma' } as const
const veio = (id: string, nome: string, meia: number, traco: CarimboDePixels['traco']): CarimboDePixels => ({
  id, nome, casas: CASAS, ...DO_CHAO, traco,
  pixels(variante, lado) {
    const desenho = Math.floor(variante / 8)
    return pintar({ trechos: corrido(desenho, meia), casas: CASAS, giro: (variante * Math.PI) / 4, grao: desenho, somem: [MEIA * CASAS - 0.02, MEIA * CASAS + meia * 0.9] }, lado)
  },
})

export const carimbo = veio('veio-de-lava', 'Veio de lava', 0.04, VEIO)
export const largo = veio('veio-de-lava-largo', 'Veio de lava largo', 0.09, VEIO_LARGO)
export const doNo: CarimboDePixels = {
  id: 'veio-de-lava-no', nome: 'Nó do veio de lava', casas: CASAS_DO_NO, ...DO_CHAO,
  pixels: (variante, lado) => pintar({ trechos: no(variante % 4), casas: CASAS_DO_NO, giro: (variante * Math.PI) / 4, grao: 30 + (variante % 4) }, lado),
}
