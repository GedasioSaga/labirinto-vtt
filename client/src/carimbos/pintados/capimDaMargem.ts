/**
 * CAPIM DA MARGEM E JUNCO (22/12/2026): o capim de beira de água visto de cima, em dois jeitos. Na beira, o leque de
 * lâminas finas que saem de um pé reto e escondido na terra e se dobram para dentro da água; no raso, o grupinho que nasce
 * debaixo dela e se inclina todo para o mesmo lado. Como lê a 25% de zoom: um cílio verde-escuro na beira do lago, e uns
 * riscos na água, com a espiga parda do junco.
 *
 * TEM LADO CERTO: sem giro, a terra fica no alto do quadro e a água embaixo, com a beira no meio (o mesmo da pedra de
 * margem). O que nasce no raso e o junco avulso vão inteiros na água, a uns 0,4 casa da beira.
 *
 * O que está debaixo da água não tem cor de folha: é um vulto escuro a meia força, que deixa passar a cor da água. Foi
 * visto no azul de rio, no de mar fundo e em dois verdes de pântano; na água de esgoto, tão escura quanto ele, tende a sumir.
 * É rente: a sombra é pintada aqui. A do programa, pela silhueta, dava uma segunda lâmina para cada uma afundada.
 *
 * O que não serviu: o leque de vinte lâminas grossas (cílio postiço; o que enche são os fiapos por baixo), a ondinha justa em
 * volta da lâmina (nó de bambu) e a espiga trançada (corda).
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { anel, capsula } from '../../texturas/meioTermo/moveis/formas'
import { PISO_DA_FOLHA, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { ateABeira } from './_capimETufos'
import { formaDoFio, partido, porFio, type Fio, type PoseDoFio, type TintaDoFio } from './_capimSecoEAlto'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 1.1
/** Até onde a ponta de uma lâmina vai a partir do meio, em px. */
const LONGE = 0.545 * PX

interface Cores {
  readonly escada: readonly Rgb[]
  readonly fio: Rgb
  readonly fundo: Rgb
  readonly ponta: Rgb
}

const JUNCO: Cores = { escada: ['#1f4d40', '#285e4c', '#37725b', '#4b8564', '#64976d', '#86ae80'].map(rgb), fio: rgb('#bcd6a6'), fundo: rgb('#1d4438'), ponta: rgb('#a6c088') }
const SECO: Cores = { escada: ['#5e4a31', '#795e3c', '#92774e', '#aa8f62', '#c3aa7b', '#d7c497'].map(rgb), fio: rgb('#ebdfb8'), fundo: rgb('#4c3b28'), ponta: rgb('#dfcfa0') }
/** O vulto do que está debaixo da água, e o fio claro onde a lâmina fura a água. */
const AFUNDADO = rgb('#1f4a56')
const FORCA_DO_AFUNDADO = 0.5
const FIO_DA_AGUA = rgb('#d3e2de')
const ESPIGA = rgb('#685339')

/** Uma moita: em casas, no desenho sem giro. `u` corre pela beira, `v` cai na água, e a beira é `v = 0`. */
interface Moita {
  readonly u: number
  readonly v: number
  /** A largura do pé, em casas. */
  readonly pe: number
  readonly laminas: number
  /** Até onde a mais comprida vai, em casas. */
  readonly alcance: number
  /** Quanto o leque abre e para onde pende, em radianos. */
  readonly abre: number
  readonly pende: number
}

interface Jeito {
  readonly cores: Cores
  readonly largura: number
  /** O leque da beira com a ponta debaixo da água. */
  readonly afunda?: true
  /** O junco: uma ou outra lâmina partida, e a espiga. */
  readonly espigas?: true
}

/** Do desenho sem giro para a cena. */
function virado(giro: number, u: number, v: number): readonly [number, number] {
  const co = Math.cos(giro)
  const si = Math.sin(giro)
  return [u * co - v * si, u * si + v * co]
}

/** Como o pedaço debaixo da água se apaga: o pé some no fundo; a ponta, que boia rente, fica mais larga e some menos. */
const SOME = { pe: { largura: 1.05, quanto: 0.88 }, ponta: { largura: 1.45, quanto: 0.45 } } as const

/** O pedaço de baixo da água: só o vulto, sem contorno, apagando para onde afunda. */
function porAfundado(c: ContextoDoCarimbo, cena: Cena, f: Fio, semente: number, some: keyof typeof SOME): void {
  const de = f.de ?? 0
  const ate = f.ate ?? 1
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const t = ((x - f.x) * co + (y - f.y) * si) / f.comprimento
    const q = Math.min(1, Math.max(0, (t - de) / (ate - de)))
    s[5] = 1 - SOME[some].quanto * (some === 'ponta' ? q : 1 - q)
  }
  cena.partes.push(c.peca(formaDoFio({ ...f, largura: f.largura * SOME[some].largura }), { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 0.5, alfa: FORCA_DO_AFUNDADO, semente, textura }))
}

/** O ponto do fio a `t` do comprimento. */
function pontoDoFio(f: Fio, t: number): readonly [number, number] {
  const v = f.comprimento * (4 * f.arco * t * (1 - t) + f.gancho * t * t * t)
  const u = t * f.comprimento
  return [f.x + u * Math.cos(f.rumo) - v * Math.sin(f.rumo), f.y + u * Math.sin(f.rumo) + v * Math.cos(f.rumo)]
}

/** A ondinha em volta de onde a lâmina fura a água: larga e quase apagada (justa na lâmina, lia como nó de bambu). */
function porOnda(c: ContextoDoCarimbo, cena: Cena, f: Fio, em: number, semente: number): void {
  const [x, y] = pontoDoFio(f, em)
  cena.partes.push(c.peca(anel(x, y, 3.6, 3, 3, 2.4), { classe: 'liso', rgb: FIO_DA_AGUA }, { bisel: 0, contorno: 0, suave: 0.5, alfa: 0.22, semente }))
}

function tintaDe(cores: Cores, tom: number, pe: number, nasce: number): TintaDoFio {
  const cor = tomDaEscada(cores.escada, tom)
  return { cor, fio: misturar(cor, cores.fio, 0.45), forcaDoFio: 0.42, dobra: 0.1, fundo: cores.fundo, pe, peCheio: 0.06, peFim: 0.4, nasce, ponta: { cor: cores.ponta, desde: 0.55, forca: 0.3 } }
}

interface Desenho {
  readonly beira?: readonly Moita[]
  readonly raso?: readonly Moita[]
}

/** De baixo para cima. `vezes` = quantos fios por lâmina da moita: os de baixo são fiapos, que enchem o leque. */
const ANDARES = [
  { vezes: 0.9, comprimento: 0.94, tom: 1.1, largura: 0.72 },
  { vezes: 0.4, comprimento: 1, tom: 1.9, largura: 1 },
  { vezes: 0.35, comprimento: 0.9, tom: 3, largura: 1 },
  { vezes: 0.25, comprimento: 0.7, tom: 4.1, largura: 0.9 },
] as const

/** O leque da beira: o pé reto na terra, a ponta dobrada para dentro da água. */
function porLeque(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, moitas: readonly Moita[]): void {
  ANDARES.forEach((andar, k) => {
    moitas.forEach((moita, numero) => {
      const sorte = sorteioDaPeca(c.semente, 8300 + numero * 37 + k * 11)
      const quantas = Math.round(moita.laminas * andar.vezes)
      for (let i = 0; i < quantas; i += 1) {
        const lugar = (i + 0.5 + 0.9 * (sorte(i, 1) - 0.5)) / quantas - 0.5
        const u = (moita.u + lugar * moita.pe) * PX
        const v = (moita.v + 0.05 * (sorte(i, 2) - 0.5)) * PX
        const [x, y] = virado(c.giro, u, v)
        const rumo = Math.PI / 2 - lugar * moita.abre + moita.pende + (sorte(i, 3) - 0.5) * 0.3 + c.giro
        const gancho = -lugar * 0.3 + (sorte(i, 4) - 0.5) * 0.8
        const teto = ateABeira(x, y, rumo + Math.atan(gancho), LONGE) / Math.hypot(1, gancho)
        const comprimento = Math.min(teto, moita.alcance * PX * andar.comprimento * (1 - 0.8 * lugar * lugar) * (0.62 + 0.42 * sorte(i, 5)))
        const f: Fio = { x, y, rumo, comprimento, largura: jeito.largura * andar.largura * (0.85 + 0.35 * sorte(i, 6)), arco: (sorte(i, 7) - 0.5) * 0.24, gancho, pe: 0.8, fita: 0.8 }
        const virada = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
        const tinta = tintaDe(jeito.cores, andar.tom + 0.7 * virada + (sorte(i, 8) - 0.5) * 1.6, 0.4, 0.24)
        const pose: PoseDoFio = { semente: numero * 200 + k * 60 + i + 2, sombra: k === 1 ? 0.2 : 0, alto: 2, solta: 4, contorno: 0.05, bisel: 0.35, projeta: 0.3 }
        if (jeito.afunda !== true) {
          porFio(c, cena, f, tinta, pose)
          continue
        }
        // A água cobre a lâmina daqui para fora.
        const agua = (0.13 + 0.06 * sorte(i, 9)) * PX
        const em = (agua - v) / (comprimento * Math.max(0.35, Math.sin(rumo - c.giro)))
        if (em > 0.94) {
          porFio(c, cena, f, tinta, pose)
          continue
        }
        porFio(c, cena, { ...f, ate: em }, tinta, { ...pose, sombra: 0 })
        // A água começa um pouco antes do corte e tinge o fim da lâmina: sem isso o corte aparecia reto.
        porAfundado(c, cena, { ...f, de: em - 0.1 }, pose.semente + 40, 'ponta')
        if (k > 0 && i % 4 === 0) porOnda(c, cena, f, em, pose.semente + 80)
      }
    })
  })
}

/** Quanto do comprimento a lâmina leva para sair da água: ela nasce do vulto, sem corte. */
const NASCE_DA_AGUA = 0.12

/** Os que nascem no raso: o pé afundado e a lâmina inclinada para o lado da moita. */
function porNoRaso(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, moitas: readonly Moita[]): void {
  moitas.forEach((moita, numero) => {
    const sorte = sorteioDaPeca(c.semente, 8800 + numero * 37)
    const fios = Array.from({ length: moita.laminas }, (_, i) => {
      const lugar = moita.laminas === 1 ? 0 : (i + 0.7 * (sorte(i, 1) - 0.5)) / (moita.laminas - 1) - 0.5
      const [x, y] = virado(c.giro, (moita.u + lugar * moita.pe) * PX, (moita.v + (sorte(i, 2) - 0.5) * moita.pe * 0.6) * PX)
      const rumo = Math.PI / 2 + moita.pende - lugar * moita.abre + (sorte(i, 3) - 0.5) * 0.3 + c.giro
      const gancho = (sorte(i, 4) - 0.5) * 0.5 - lugar * moita.abre * 0.3
      const teto = ateABeira(x, y, rumo + Math.atan(gancho), LONGE) / Math.hypot(1, gancho)
      const f: Fio = { x, y, rumo, comprimento: Math.min(teto, moita.alcance * PX * (0.6 + 0.44 * sorte(i, 5))), largura: jeito.largura * (0.85 + 0.45 * sorte(i, 6)), arco: (sorte(i, 7) - 0.5) * 0.2, gancho, pe: 0.9, fita: 0.6 }
      return { i, f, em: 0.26 + 0.16 * sorte(i, 9) }
    })
    // No junco, um desenho sim e outro não tem UMA lâmina partida.
    const partida = jeito.espigas ? Math.floor(sorte(0, 10) * moita.laminas * 2) : -1
    // Primeiro o que está debaixo da água, de todos; depois as ondinhas; depois as lâminas.
    for (const { i, f, em } of fios) {
      const [ax, ay] = pontoDoFio(f, em)
      const [bx, by] = pontoDoFio(f, 0.96)
      porAfundado(c, cena, { ...f, ate: em + NASCE_DA_AGUA }, 100 * numero + i * 4 + 2, 'pe')
      cena.partes.push(c.peca(capsula(ax, ay, bx - LUZ_X * 5, by - LUZ_Y * 5, 0.8), { classe: 'liso', rgb: AFUNDADO }, { bisel: 0, contorno: 0, suave: 0.8, alfa: 0.22, semente: 100 * numero + i * 4 + 3 }))
    }
    for (const { i, f, em } of fios) if (i % 2 === 0) porOnda(c, cena, f, em, 100 * numero + i * 4 + 4)
    for (const { i, f, em } of fios) {
      const virada = Math.cos(f.rumo) * LUZ_X + Math.sin(f.rumo) * LUZ_Y
      const tinta = tintaDe(jeito.cores, 3.1 + 0.8 * virada + (sorte(i, 8) - 0.5) * 2.2, 0, em + NASCE_DA_AGUA)
      const pose: PoseDoFio = { semente: 100 * numero + i * 4 + 5, sombra: 0, contorno: 0.05, bisel: 0.35, projeta: 0.26 }
      if (i === partida) {
        const [dentro, fora] = partido(f, 0.68, (sorte(i, 11) < 0.5 ? -1 : 1) * (0.5 + 0.5 * sorte(i, 12)))
        porFio(c, cena, { ...dentro, de: em }, { ...tinta, vinco: 0.68 }, pose)
        porFio(c, cena, fora, tinta, { ...pose, contorno: 0 })
        continue
      }
      porFio(c, cena, { ...f, de: em }, tinta, pose)
      if (jeito.espigas && sorte(i, 13) < 0.34 && f.comprimento > 0.34 * PX) porEspiga(c, cena, f, 100 * numero + i * 4 + 60)
    }
  })
}

/** A espiga do junco, fina e parda, deitada antes da ponta. */
function porEspiga(c: ContextoDoCarimbo, cena: Cena, f: Fio, semente: number): void {
  const [ax, ay] = pontoDoFio(f, 0.62)
  const [bx, by] = pontoDoFio(f, 0.84)
  cena.partes.push(c.peca(capsula(ax, ay, bx, by, 1.15), { classe: 'liso', rgb: ESPIGA }, { bisel: 0.9, contorno: 0.08, semente, projeta: { dist: 1.2, forca: 0.3, suave: 0.9 } }))
}

function margem(id: string, nome: string, jeito: Jeito, desenhos: readonly Desenho[]): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = PISO_DA_FOLHA
      const { beira = [], raso = [] } = desenhos[c.semente % desenhos.length]
      porNoRaso(c, cena, jeito, raso)
      porLeque(c, cena, jeito, beira)
    },
  })
}

const NA_BEIRA: readonly Desenho[] = [
  { beira: [{ u: 0, v: -0.16, pe: 0.42, laminas: 22, alcance: 0.6, abre: 1.8, pende: 0 }] },
  { beira: [{ u: -0.2, v: -0.16, pe: 0.34, laminas: 17, alcance: 0.54, abre: 1.6, pende: 0.1 }], raso: [{ u: 0.3, v: 0.04, pe: 0.08, laminas: 4, alcance: 0.42, abre: 0.6, pende: 0.1 }] },
  { beira: [{ u: 0.04, v: -0.18, pe: 0.54, laminas: 24, alcance: 0.56, abre: 1.4, pende: -0.3 }] },
  { beira: [{ u: -0.28, v: -0.14, pe: 0.2, laminas: 10, alcance: 0.4, abre: 1.6, pende: 0.3 }, { u: 0.1, v: -0.17, pe: 0.36, laminas: 18, alcance: 0.6, abre: 1.7, pende: -0.05 }] },
  { beira: [{ u: 0.12, v: -0.16, pe: 0.36, laminas: 18, alcance: 0.6, abre: 2, pende: 0.1 }], raso: [{ u: -0.3, v: 0.06, pe: 0.1, laminas: 5, alcance: 0.4, abre: 0.7, pende: 0.2 }] },
  { beira: [{ u: -0.26, v: -0.15, pe: 0.26, laminas: 12, alcance: 0.5, abre: 1.5, pende: 0.2 }, { u: 0.06, v: -0.17, pe: 0.22, laminas: 10, alcance: 0.56, abre: 1.3, pende: 0 }, { u: 0.32, v: -0.13, pe: 0.18, laminas: 8, alcance: 0.38, abre: 1.5, pende: -0.3 }] },
  { beira: [{ u: -0.04, v: -0.18, pe: 0.5, laminas: 21, alcance: 0.56, abre: 1.3, pende: 0.35 }] },
  { beira: [{ u: 0.2, v: -0.16, pe: 0.3, laminas: 16, alcance: 0.56, abre: 1.7, pende: -0.1 }, { u: -0.28, v: -0.13, pe: 0.16, laminas: 8, alcance: 0.36, abre: 1.7, pende: 0.2 }], raso: [{ u: -0.12, v: 0.12, pe: 0.06, laminas: 3, alcance: 0.34, abre: 0.5, pende: 0 }] },
]
const NO_RASO: readonly Desenho[] = [
  { raso: [{ u: -0.1, v: -0.12, pe: 0.13, laminas: 7, alcance: 0.66, abre: 0.9, pende: -0.35 }, { u: 0.28, v: 0.02, pe: 0.07, laminas: 3, alcance: 0.42, abre: 0.6, pende: -0.3 }] },
  { raso: [{ u: 0.1, v: -0.14, pe: 0.14, laminas: 6, alcance: 0.7, abre: 0.8, pende: 0.4 }] },
  { raso: [{ u: -0.22, v: -0.06, pe: 0.08, laminas: 4, alcance: 0.5, abre: 0.6, pende: -0.5 }, { u: 0.12, v: -0.16, pe: 0.1, laminas: 5, alcance: 0.6, abre: 0.7, pende: -0.4 }] },
  { raso: [{ u: 0.06, v: -0.12, pe: 0.14, laminas: 7, alcance: 0.6, abre: 1.4, pende: 0 }, { u: -0.32, v: 0.06, pe: 0.04, laminas: 2, alcance: 0.36, abre: 0.4, pende: 0.2 }] },
  { raso: [{ u: -0.18, v: -0.14, pe: 0.11, laminas: 6, alcance: 0.7, abre: 0.7, pende: -0.6 }, { u: 0.2, v: 0.12, pe: 0.06, laminas: 3, alcance: 0.34, abre: 0.6, pende: -0.6 }] },
  { raso: [{ u: 0.26, v: -0.12, pe: 0.1, laminas: 5, alcance: 0.6, abre: 0.7, pende: 0.6 }, { u: -0.1, v: 0.02, pe: 0.08, laminas: 4, alcance: 0.46, abre: 0.6, pende: 0.55 }] },
  { raso: [{ u: 0, v: -0.14, pe: 0.16, laminas: 7, alcance: 0.6, abre: 1, pende: 0.1 }] },
  { raso: [{ u: -0.28, v: -0.02, pe: 0.06, laminas: 3, alcance: 0.46, abre: 0.6, pende: 0.1 }, { u: 0.04, v: -0.14, pe: 0.09, laminas: 5, alcance: 0.62, abre: 0.7, pende: 0.05 }, { u: 0.32, v: 0, pe: 0.06, laminas: 3, alcance: 0.4, abre: 0.6, pende: 0 }] },
]
const AVULSAS: readonly Desenho[] = [
  { raso: [{ u: 0, v: -0.14, pe: 0.56, laminas: 5, alcance: 0.72, abre: 0.7, pende: -0.25 }] },
  { raso: [{ u: 0, v: -0.16, pe: 0.5, laminas: 4, alcance: 0.76, abre: 0.3, pende: 0.35 }] },
  { raso: [{ u: 0, v: -0.1, pe: 0.6, laminas: 6, alcance: 0.6, abre: 1.1, pende: 0 }] },
  { raso: [{ u: -0.16, v: -0.16, pe: 0.4, laminas: 3, alcance: 0.8, abre: 0.5, pende: -0.5 }] },
  { raso: [{ u: 0, v: -0.14, pe: 0.6, laminas: 5, alcance: 0.66, abre: 1.4, pende: 0.15 }] },
  { raso: [{ u: 0.14, v: -0.16, pe: 0.44, laminas: 4, alcance: 0.76, abre: 0.8, pende: 0.5 }] },
  { raso: [{ u: 0, v: -0.12, pe: 0.66, laminas: 7, alcance: 0.6, abre: 0.6, pende: -0.35 }] },
  { raso: [{ u: 0, v: -0.16, pe: 0.5, laminas: 5, alcance: 0.72, abre: 0.4, pende: 0 }] },
]

export const carimbo = margem('capim-da-margem', 'Capim da margem', { cores: JUNCO, largura: 1.8 }, NA_BEIRA)
/** O grupinho que nasce debaixo da água: vai inteiro no raso. */
export const noRaso = margem('capim-da-margem-no-raso', 'Capim no raso', { cores: JUNCO, largura: 2.1 }, NO_RASO)
/** O leque da beira com a ponta debaixo da água. */
export const afundado = margem('capim-da-margem-afundado', 'Capim meio afundado', { cores: JUNCO, largura: 1.8, afunda: true }, NA_BEIRA)
/** Lâminas soltas de junco, com a espiga: vai inteiro no raso. */
export const junco = margem('capim-da-margem-junco', 'Junco avulso', { cores: JUNCO, largura: 2.2, espigas: true }, AVULSAS)
/** O leque da beira no fim da estação. */
export const seco = margem('capim-da-margem-seco', 'Capim da margem seco', { cores: SECO, largura: 1.8 }, NA_BEIRA)

export const paleta: readonly Rgb[] = [...[JUNCO, SECO].flatMap((t) => [...t.escada, t.fio, t.ponta]), AFUNDADO, FIO_DA_AGUA, ESPIGA]
