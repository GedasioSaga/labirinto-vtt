/**
 * CAPIM SECO (22/12/2026): o punhado em estrela e o leque em cor de palha, para terra, areia, pedra e campo morto. Como lê a
 * 25% de zoom: um tufinho claro e arrepiado, cor de palha no chão escuro e parda no claro.
 *
 * São poucas lâminas marcadas, tortas, duas ou três partidas no meio, por cima de um punhado de fiapos finos quase da cor do
 * chão. São os fiapos que fazem dele um capim. O dobrado é o mesmo punhado pisado, e o queimado são só fiapos cinza-escuros,
 * para o chão que pegou fogo e para a neve. O leque tem lado certo: sem giro, abre para a direita. É rente ao chão: a
 * sombrinha é pintada aqui, o programa não faz outra.
 *
 * O que não serviu: poucas lâminas grossas sem fiapo (garra de bicho), o pé do leque num ponto só (chifre), o vinco escuro
 * nos dois pedaços da lâmina partida (junta de osso) e o cinza quase preto (a 64 px era uma aranha no chão).
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { elipse } from '../../texturas/meioTermo/moveis/formas'
import { type Cena } from '../../texturas/meioTermo/moveis/motor'
import { ateABeira } from './_capimETufos'
import { partido, porFio, type Fio, type TintaDoFio } from './_capimSecoEAlto'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo } from './pintura'

const PX = 56
const CASAS = 0.6
/** O meio lado do quadro, em px. */
const QUADRO = (CASAS * PX) / 2

interface Cores {
  readonly escada: readonly Rgb[]
  readonly fio: Rgb
  readonly fundo: Rgb
  readonly ponta: Rgb
  /** A cor da sombrinha no pé: a da folha verde manchava o seco de verde-escuro. */
  readonly piso: Rgb
}

const PALHA: Cores = { escada: ['#6f5537', '#8a6e45', '#a58c57', '#bca969', '#d0c080', '#e0d39a'].map(rgb), fio: rgb('#efe6ba'), fundo: rgb('#5f4930'), ponta: rgb('#e2d6a0'), piso: rgb('#3a2e22') }
const CINZA: Cores = { escada: ['#46433f', '#524f4a', '#5f5b55', '#6c6861', '#7e7972', '#928d84'].map(rgb), fio: rgb('#aaa59b'), fundo: rgb('#403d39'), ponta: rgb('#aca69c'), piso: rgb('#2b2928') }

/** Um pé do desenho: o lugar é fração do meio lado do quadro, antes do giro. */
interface Pe {
  readonly x: number
  readonly y: number
  /** Para onde olha o meio da abertura (a partir do giro) e a abertura inteira, em radianos. */
  readonly vira: number
  readonly abre: number
  readonly laminas: number
  /** O comprimento da maior, na mesma fração. */
  readonly comprimento: number
  /** Quantas estão partidas no meio. */
  readonly partidas: number
}

interface Jeito {
  readonly cores: Cores
  readonly largura: number
  readonly arco: number
  readonly gancho: number
  readonly fita: number
  /** Quanto uma lâmina é mais curta que a outra. */
  readonly desigual: number
  /** O tamanho (px) do lugar de onde o punhado em roda nasce. */
  readonly espalha: number
  /** Quantos fiapos por lâmina. */
  readonly fiapos: number
  /** Quanto a ponta clareia (0 a 1) e quantos pedaços partidos ficam no chão em volta. */
  readonly ponta: number
  readonly soltos: number
}

const RODA = VOLTA
/** Daqui para cima o punhado nasce de um meio; daqui para baixo, de uma beira. */
const MEIA_RODA = 3.4
const ESTRELAS: readonly (readonly Pe[])[] = [
  [{ x: 0, y: 0, vira: 0, abre: RODA, laminas: 12, comprimento: 0.98, partidas: 2 }],
  [{ x: -0.1, y: 0.05, vira: 0.3, abre: 4.7, laminas: 9, comprimento: 1, partidas: 2 }],
  [{ x: -0.2, y: -0.08, vira: 2.8, abre: RODA, laminas: 9, comprimento: 0.8, partidas: 2 }, { x: 0.45, y: 0.3, vira: 0.4, abre: 4.4, laminas: 5, comprimento: 0.5, partidas: 0 }],
  [{ x: 0, y: 0, vira: 0, abre: RODA, laminas: 14, comprimento: 0.9, partidas: 3 }],
  [{ x: -0.24, y: 0, vira: 0, abre: 3.7, laminas: 10, comprimento: 1.15, partidas: 2 }],
  [{ x: 0.06, y: -0.06, vira: 1.4, abre: RODA, laminas: 10, comprimento: 0.96, partidas: 3 }],
  [{ x: -0.3, y: 0.16, vira: 3, abre: 5, laminas: 7, comprimento: 0.68, partidas: 1 }, { x: 0.3, y: -0.14, vira: 0, abre: 5, laminas: 7, comprimento: 0.7, partidas: 1 }],
  [{ x: 0, y: 0, vira: 0, abre: RODA, laminas: 11, comprimento: 1, partidas: 2 }],
]
/** O punhado pisado: mais da metade das lâminas partida. */
const DOBRADOS: readonly (readonly Pe[])[] = [
  [{ x: 0, y: 0, vira: 0, abre: RODA, laminas: 10, comprimento: 1, partidas: 6 }],
  [{ x: -0.16, y: 0, vira: 0.2, abre: 4.8, laminas: 9, comprimento: 1.08, partidas: 6 }],
  [{ x: 0.04, y: 0.04, vira: 0, abre: RODA, laminas: 12, comprimento: 0.94, partidas: 7 }],
  [{ x: -0.24, y: -0.12, vira: 2.7, abre: 5.2, laminas: 7, comprimento: 0.8, partidas: 4 }, { x: 0.32, y: 0.2, vira: 0.2, abre: 4.8, laminas: 6, comprimento: 0.7, partidas: 3 }],
  [{ x: 0, y: 0, vira: 0, abre: RODA, laminas: 9, comprimento: 1, partidas: 5 }],
  [{ x: -0.3, y: 0, vira: 0, abre: 3.6, laminas: 10, comprimento: 1.2, partidas: 6 }],
  [{ x: 0, y: 0.05, vira: 1.2, abre: RODA, laminas: 11, comprimento: 0.98, partidas: 6 }],
  [{ x: 0.24, y: 0, vira: 3.1, abre: 4, laminas: 10, comprimento: 1.14, partidas: 7 }],
]
const LEQUES: readonly (readonly Pe[])[] = [
  [{ x: -0.68, y: 0, vira: 0, abre: 2.1, laminas: 11, comprimento: 1.55, partidas: 2 }],
  [{ x: -0.62, y: 0.1, vira: -0.12, abre: 2.6, laminas: 13, comprimento: 1.5, partidas: 3 }],
  [{ x: -0.6, y: -0.24, vira: -0.1, abre: 1.9, laminas: 8, comprimento: 1.45, partidas: 2 }, { x: -0.66, y: 0.4, vira: 0.2, abre: 1.7, laminas: 5, comprimento: 0.95, partidas: 0 }],
  [{ x: -0.7, y: 0.05, vira: 0.05, abre: 1.6, laminas: 9, comprimento: 1.6, partidas: 2 }],
  [{ x: -0.56, y: 0, vira: 0.1, abre: 2.9, laminas: 14, comprimento: 1.3, partidas: 3 }],
  [{ x: -0.66, y: 0.3, vira: 0.05, abre: 1.9, laminas: 8, comprimento: 1.4, partidas: 1 }, { x: -0.56, y: -0.36, vira: -0.3, abre: 1.8, laminas: 6, comprimento: 1.05, partidas: 1 }],
  [{ x: -0.68, y: -0.05, vira: -0.05, abre: 2.3, laminas: 8, comprimento: 1.5, partidas: 2 }],
  [{ x: -0.6, y: 0, vira: 0, abre: 2.4, laminas: 12, comprimento: 1.4, partidas: 4 }],
]

interface PeNoChao {
  readonly pe: Pe
  readonly numero: number
  readonly cx: number
  readonly cy: number
  readonly roda: boolean
  /** Para onde olha o meio da abertura, já com o giro. */
  readonly olha: number
  /** O comprimento da maior lâmina, em px. */
  readonly cheia: number
  /** De onde sai o fio que vai para `lugar` (-0,5 a 0,5 da abertura), com dois sorteios. */
  readonly nascer: (lugar: number, a: number, b: number) => readonly [number, number]
}

/** Na roda o punhado nasce em volta do meio; no leque, numa beira curta atravessada, cada fio no lado para onde vai. */
function noChao(giro: number, jeito: Jeito, pe: Pe, numero: number): PeNoChao {
  const cx = (pe.x * Math.cos(giro) - pe.y * Math.sin(giro)) * QUADRO
  const cy = (pe.x * Math.sin(giro) + pe.y * Math.cos(giro)) * QUADRO
  const roda = pe.abre > MEIA_RODA
  const olha = giro + pe.vira
  const nascer = (lugar: number, a: number, b: number): readonly [number, number] => {
    const aoLongo = (a - 0.5) * (roda ? jeito.espalha : 5)
    const deLado = roda ? (b - 0.5) * jeito.espalha : lugar * 8 + (b - 0.5) * 3
    return [cx + Math.cos(olha) * aoLongo - Math.sin(olha) * deLado, cy + Math.sin(olha) * aoLongo + Math.cos(olha) * deLado]
  }
  return { pe, numero, cx, cy, roda, olha, cheia: QUADRO * pe.comprimento, nascer }
}

/** Até onde um fio pode ir sem a ponta sair do quadro. */
function tetoDe(x: number, y: number, rumo: number, gancho: number): number {
  return ateABeira(x, y, rumo + Math.atan(gancho), QUADRO * 0.96) / Math.hypot(1, gancho)
}

/** Os fiapos de baixo, quase da cor do chão: são eles que fecham o punhado. */
function porFiapos(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, { pe, numero, olha, cheia, nascer }: PeNoChao): void {
  const sorte = sorteioDaPeca(c.semente, 7300 + numero * 41)
  for (let i = 0; i < Math.round(jeito.fiapos * pe.laminas); i += 1) {
    const lugar = sorte(i, 31) - 0.5
    const rumo = olha + lugar * pe.abre * 1.1
    const [x, y] = nascer(lugar, sorte(i, 32), sorte(i, 33))
    const gancho = (sorte(i, 35) - 0.5) * jeito.gancho * 1.4
    const f: Fio = { x, y, rumo, comprimento: Math.min(cheia * (0.5 + 0.5 * sorte(i, 34)), tetoDe(x, y, rumo, gancho)), largura: jeito.largura * 0.62, arco: (sorte(i, 36) - 0.5) * jeito.arco * 1.4, gancho, pe: 0.8, fita: 0.8 }
    porFio(c, cena, f, tintaDe(jeito, 0.6 + 2.2 * sorte(i, 37), 0.2), { semente: numero * 100 + i + 60, sombra: 0.12, alto: 0.6, solta: 0.5, contorno: 0, bisel: 0.2, projeta: 0.16, alfa: 0.82 })
  }
}

/** As lâminas marcadas, de baixo para cima: as inteiras, as partidas e as curtas. */
function porLaminas(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito, { pe, numero, roda, olha, cheia, nascer }: PeNoChao): void {
  const sorte = sorteioDaPeca(c.semente, 7300 + numero * 41)
  const lugares = Array.from({ length: pe.laminas }, (_, i) => i)
  const ordem = lugares.map((i) => ({ i, k: sorte(i, 21) })).sort((a, b) => a.k - b.k)
  const partidas = new Set(ordem.slice(0, pe.partidas).map((o) => o.i))
  const curtas = new Set(ordem.slice(pe.partidas, pe.partidas + Math.floor(pe.laminas * 0.4)).map((o) => o.i))
  const altura = (i: number): number => (partidas.has(i) ? 1 : curtas.has(i) ? 2 : 0)
  for (const i of [...lugares].sort((a, b) => altura(a) - altura(b))) {
    const lugar = (i + 0.5 + 0.8 * (sorte(i, 1) - 0.5)) / pe.laminas - 0.5
    const rumo = olha + lugar * pe.abre
    const andar = altura(i)
    const tamanho = (andar === 2 ? 0.66 : 1) * (1.04 - jeito.desigual * sorte(i, 3))
    const gancho = (sorte(i, 5) - 0.5) * jeito.gancho
    const [px, py] = nascer(lugar, sorte(i, 6), sorte(i, 7))
    const recuo = roda ? 1.6 : 0
    const x = px - Math.cos(rumo) * recuo
    const y = py - Math.sin(rumo) * recuo
    const f: Fio = { x, y, rumo, comprimento: Math.min(cheia * tamanho, tetoDe(x, y, rumo, gancho)), largura: jeito.largura * (andar === 2 ? 0.8 : 1) * (0.84 + 0.4 * sorte(i, 4)), arco: (sorte(i, 8) - 0.5) * jeito.arco, gancho, pe: 0.7, fita: jeito.fita }
    const virada = Math.cos(rumo) * LUZ_X + Math.sin(rumo) * LUZ_Y
    const tom = [1.9, 2.9, 3.6][andar] + 0.8 * virada + (sorte(i, 9) - 0.5) * 2.4
    const tinta = tintaDe(jeito, tom, roda && jeito.espalha < 6 ? 0 : 0.16)
    const pose = { semente: numero * 100 + i * 3 + 1, sombra: 0.24, alto: 1.4, solta: 1.2, contorno: 0.05, bisel: 0.3, projeta: 0.3 }
    if (andar !== 1) {
      porFio(c, cena, f, tinta, pose)
      continue
    }
    const em = 0.52 + 0.22 * sorte(i, 10)
    const vira = (sorte(i, 11) < 0.5 ? -1 : 1) * (0.7 + 0.9 * sorte(i, 12))
    const [dentro, fora] = partido(f, em, vira)
    porFio(c, cena, dentro, { ...tinta, vinco: em }, pose)
    porFio(c, cena, fora, { ...tintaDe(jeito, tom + 0.7), pe: 0 }, { ...pose, contorno: 0, semente: pose.semente + 1 })
  }
}

/** Os pedaços que se partiram de vez: deitados em volta, com o pé cortado. */
function porSoltos(c: ContextoDoCarimbo, cena: Cena, jeito: Jeito): void {
  const sorte = sorteioDaPeca(c.semente, 7900)
  for (let i = 0; i < jeito.soltos; i += 1) {
    const lado = c.giro + ((i + sorte(i, 1)) / jeito.soltos) * VOLTA
    const comprimento = QUADRO * (0.4 + 0.24 * sorte(i, 2))
    const rumo = lado + Math.PI / 2 + (sorte(i, 3) - 0.5) * 1.6
    const longe = QUADRO * (0.62 + 0.16 * sorte(i, 4))
    const x = Math.cos(lado) * longe - Math.cos(rumo) * comprimento * 0.6
    const y = Math.sin(lado) * longe - Math.sin(rumo) * comprimento * 0.6
    porFio(c, cena, { x, y, rumo, comprimento, largura: jeito.largura, arco: (sorte(i, 5) - 0.5) * 0.3, gancho: (sorte(i, 6) - 0.5) * 0.3, pe: 1, fita: 0.8, de: 0.24 }, { ...tintaDe(jeito, 2 + 2 * sorte(i, 7)), pe: 0 }, { semente: 900 + i, sombra: 0.2, alto: 0.5, solta: 0.5, contorno: 0.04, bisel: 0.25, projeta: 0.2 })
  }
}

function tintaDe({ cores, ponta }: Jeito, tom: number, nasce = 0): TintaDoFio {
  const cor = tomDaEscada(cores.escada, tom)
  return { cor, fio: misturar(cor, cores.fio, 0.5), forcaDoFio: 0.45, dobra: 0.12, fundo: cores.fundo, nasce, pe: 0.8, peCheio: 0.06, peFim: 0.42, ponta: { cor: cores.ponta, desde: 0.5, forca: ponta } }
}

function capimSeco(id: string, nome: string, jeito: Jeito, desenhos: readonly (readonly Pe[])[]): CarimboPintado {
  return carimboPintado({
    id,
    nome,
    casas: CASAS,
    altura: 0,
    sombra: 'nenhuma',
    montar: (c, cena) => {
      cena.corDoPiso = jeito.cores.piso
      porSoltos(c, cena, jeito)
      desenhos[c.semente % desenhos.length].forEach((pe, numero) => {
        const aqui = noChao(c.giro, jeito, pe, numero)
        if (aqui.roda) cena.sombras.push({ forma: elipse(aqui.cx + 0.5, aqui.cy + 0.5, 2.6, 2.6), z: 2, suave: 1.4, forca: 0.18 })
        porFiapos(c, cena, jeito, aqui)
        porLaminas(c, cena, jeito, aqui)
      })
    },
  })
}

const SECO: Jeito = { cores: PALHA, largura: 1.8, arco: 0.26, gancho: 0.5, fita: 0.8, desigual: 0.4, espalha: 4, fiapos: 1.4, ponta: 0.35, soltos: 0 }

export const carimbo = capimSeco('capim-seco', 'Capim seco', SECO, ESTRELAS)
/** O leque, para o pé da pedra e do muro. */
export const leque = capimSeco('capim-seco-leque', 'Leque de capim seco', SECO, LEQUES)
/** O punhado pisado, para a trilha e o acampamento. */
export const dobrado = capimSeco('capim-seco-dobrado', 'Capim seco dobrado', { ...SECO, largura: 1.9, soltos: 2 }, DOBRADOS)
/** Fiapos cinza-escuros, para o chão queimado e para a neve. */
export const queimado = capimSeco('capim-seco-queimado', 'Fiapos de capim queimado', { ...SECO, cores: CINZA, largura: 1.25, gancho: 0.9, arco: 0.4, desigual: 0.5, espalha: 11, fiapos: 1.6, ponta: 0.8 }, ESTRELAS)

export const paleta: readonly Rgb[] = [PALHA, CINZA].flatMap((t) => [...t.escada, t.fio, t.ponta])
