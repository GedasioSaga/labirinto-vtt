/**
 * TAPETE DE MUSGO (22/12/2026): a mancha de musgo rente à pedra, vista de cima. Diz que ali é úmido e que ninguém passa há
 * tempo. Como lê a 25% de zoom: uma mancha verde-amarela torta, de braços, com a beira recortada e a pedra aparecendo nos
 * furos.
 *
 * Fica no topo da pedra, nunca na lateral. Os oito desenhos são oito manchas diferentes, do mesmo tamanho.
 *
 * O que não serviu: grão em grade no miolo, que lia como caviar; braços em roda, que faziam estrela-do-mar ou boneco; e
 * almofada alta, que lia como brócolis ou moita. A forma sai torta por ruído e as sementes foram escolhidas uma a uma,
 * olhando.
 */
import { passoSuave, type Rgb } from '../../texturas/ruido'
import { ruido } from '../../texturas/meioTermo/moveis/motor'
import { sorteioDaPeca, VOLTA } from './_folha'
import { mancha, type Lobulo } from './_matoRasteiro'
import { ESCURO_DO_MUSGO, porAlmofada, porMusgo, PX_DA_CASA, SECO_DO_MUSGO, VERDE_DO_MUSGO, type JeitoDoMusgo } from './_musgo'
import { carimboPintado, type CarimboPintado, type ContextoDoCarimbo, type MontarCarimbo } from './pintura'

interface Jeito extends JeitoDoMusgo {
  /** Meia largura e meia altura até onde a mancha chega (px), sem giro. */
  readonly meia: readonly [number, number]
  readonly linguas: number
  readonly furos: number
}

type Montagem = (c: ContextoDoCarimbo, j: Jeito) => Lobulo[]

/** A mancha: uma fila torta de poças de tamanhos diferentes e umas línguas que saem para qualquer lado. */
const derramada: Montagem = (c, j) => {
  const sorte = sorteioDaPeca(c.semente, 15100)
  const [mx, my] = j.meia
  const pocas = 4
  const inclina = (sorte(0, 9) - 0.5) * 1.3
  const lobulos: Lobulo[] = []
  for (let i = 0; i < pocas; i += 1) {
    const t = (i / (pocas - 1)) * 2 - 1
    lobulos.push({ x: t * mx * 0.54 + (sorte(i, 1) - 0.5) * 9, y: my * (inclina * t * 0.5 + (sorte(i, 2) - 0.5) * 0.6), raio: (9 + 8 * sorte(i, 3)) * (1 - 0.2 * Math.abs(t)) })
  }
  for (let b = 0; b < j.linguas; b += 1) {
    const n = 10 + b * 6
    let { x, y } = lobulos[Math.floor(sorte(n, 1) * pocas)]
    let rumo = sorte(n, 2) * VOLTA
    for (let k = 0; k < 4; k += 1) {
      rumo += (sorte(n + k, 4) - 0.5) * 1.4
      x = Math.max(-mx * 0.86, Math.min(mx * 0.86, x + Math.cos(rumo) * 8.5))
      y = Math.max(-my * 0.86, Math.min(my * 0.86, y + Math.sin(rumo) * 8.5))
      lobulos.push({ x, y, raio: (7.4 - 1.3 * k) * (0.7 + 0.5 * sorte(n + k, 3)) })
    }
  }
  return lobulos
}

/** A fita: um fio de lóbulos que ondula, engrossa numa poça e quase se parte, com escorridos para os lados. */
const emFita: Montagem = (c, j) => {
  const sorte = sorteioDaPeca(c.semente, 15200)
  const [mx, my] = j.meia
  const passo = 6
  const quantos = Math.round((2 * mx) / passo)
  const fase = sorte(0, 1) * VOLTA
  const lobulos: Lobulo[] = []
  for (let i = 0; i <= quantos; i += 1) {
    const t = i / quantos
    const x = -mx + t * 2 * mx
    const y = my * (0.4 * Math.sin(fase + t * 5.4) + 0.22 * Math.sin(fase * 2 + t * 12))
    const cheia = passoSuave(-0.22, 0.34, ruido(t * 6.5 + c.semente * 2.7, 4.4))
    lobulos.push({ x, y, raio: (2.6 + 9.5 * cheia) * Math.min(1, 0.3 + 4 * Math.min(t, 1 - t)) })
    if (sorte(i, 2) > 0.3 || t < 0.1 || t > 0.9) continue
    let rumo = (sorte(i, 3) < 0.5 ? 1 : -1) * Math.PI * (0.3 + 0.4 * sorte(i, 4))
    let [ex, ey] = [x, y]
    for (let k = 0; k < 4; k += 1) {
      ex += Math.cos(rumo) * 5.5
      ey += Math.sin(rumo) * 5.5
      rumo += (sorte(i + k, 5) - 0.5) * 1.2
      lobulos.push({ x: ex, y: ey, raio: 4.8 - 0.8 * k })
    }
  }
  return lobulos
}

function furos(c: ContextoDoCarimbo, j: Jeito): Lobulo[] {
  const sorte = sorteioDaPeca(c.semente, 15300)
  return Array.from({ length: j.furos }, (_, i): Lobulo => {
    const a = sorte(i, 1) * VOLTA
    const r = Math.sqrt(sorte(i, 2)) * 0.78
    return { x: Math.cos(a) * r * j.meia[0], y: Math.sin(a) * r * j.meia[1], raio: 2 + 3.6 * sorte(i, 3) * sorte(i, 4) }
  })
}

const girar = (c: ContextoDoCarimbo, lobulos: readonly Lobulo[]): Lobulo[] => {
  const co = Math.cos(c.giro)
  const si = Math.sin(c.giro)
  return lobulos.map((l) => ({ x: l.x * co - l.y * si, y: l.x * si + l.y * co, raio: l.raio }))
}

/** Do lóbulo à beira do quadro (px): é onde moram o recorte do ruído e as folhinhas. */
const RECORTE = 15
/** Põe a mancha no meio do quadro e a encolhe até caber: girada, a língua comprida saía dele. */
const enquadrar = (lobulos: readonly Lobulo[], casas: number): ((l: Lobulo) => Lobulo) => {
  const vao = (eixo: 'x' | 'y'): { meio: number; largo: number } => {
    const de = Math.min(...lobulos.map((l) => l[eixo] - l.raio))
    const ate = Math.max(...lobulos.map((l) => l[eixo] + l.raio))
    return { meio: (de + ate) / 2, largo: ate - de }
  }
  const [x, y] = [vao('x'), vao('y')]
  const escala = Math.min(1, (casas * PX_DA_CASA - 2 * RECORTE) / Math.max(x.largo, y.largo))
  return (l) => ({ x: (l.x - x.meio) * escala, y: (l.y - y.meio) * escala, raio: l.raio * escala })
}

/** A beira vem do ruído, e não dos lóbulos: com lóbulo e braço à vista, a mancha lia como estrela-do-mar. */
const BEIRA = { liga: 9, torta: 13, onda: 13 } as const

/** As sementes dos oito desenhos, escolhidas entre cinquenta pelo contorno: cada uma lê como outra mancha. */
const DA_MANCHA = [49, 2, 24, 23, 37, 40, 22, 28]
const DA_FITA = [16, 8, 15, 5, 24, 14, 27, 10]
const DA_ALMOFADA = [13, 4, 31, 2, 20, 37, 34, 14]
const semear = (c: ContextoDoCarimbo, sementes: readonly number[]): ContextoDoCarimbo => ({ ...c, semente: sementes[c.semente % sementes.length] })

function rente(montagem: Montagem, sementes: readonly number[], j: Jeito): MontarCarimbo {
  return (sorteado, cena) => {
    const c = semear(sorteado, sementes)
    cena.corDoPiso = j.cores.escada[1]
    const lobulos = girar(c, montagem(c, j))
    const noQuadro = enquadrar(lobulos, j.casas)
    const m = mancha(lobulos.map(noQuadro), girar(c, furos(c, j)).map(noQuadro), { ...BEIRA, semente: 15000 + c.semente })
    cena.sombras.push({ forma: m, z: 2, suave: 1.6, forca: 0.3 })
    porMusgo(c, cena, m, 0, j)
  }
}

/** O raio da cúpula, da mancha que a cerca: sobra tapete rente em volta. Encostadas na beira, as cúpulas faziam contorno de moita. */
const CUPULA = 0.78

/** As almofadas: duas ou três cúpulas baixas, que sobem de um tapetinho rente. */
function almofadas(j: Jeito): MontarCarimbo {
  return (sorteado, cena) => {
    const c = semear(sorteado, DA_ALMOFADA)
    cena.corDoPiso = j.cores.escada[1]
    const sorte = sorteioDaPeca(c.semente, 15400)
    const quantas = c.semente % 3 === 0 ? 2 : 3
    const vira = sorte(0, 5) * VOLTA
    const cupulas = girar(c, Array.from({ length: quantas }, (_, i): Lobulo => {
      const a = ((i + 0.35 * sorte(i, 1)) / quantas) * VOLTA + vira
      return { x: Math.cos(a) * j.meia[0] * 0.44, y: Math.sin(a) * j.meia[1] * 0.44, raio: 8.5 + 6 * sorte(i, 2) }
    }))
    const chao = mancha(cupulas.map((l) => ({ ...l, raio: l.raio + 5 })), girar(c, furos(c, j)), { ...BEIRA, semente: 15500 + c.semente })
    cena.sombras.push({ forma: chao, z: 2, suave: 1.6, forca: 0.3 })
    porMusgo(c, cena, chao, 0, j)
    cupulas.forEach((l, i) => porAlmofada(c, cena, { ...l, raio: l.raio * CUPULA }, i, j))
  }
}

function tapete(id: string, nome: string, j: Jeito, montar: MontarCarimbo): CarimboPintado {
  return carimboPintado({ id, nome, casas: j.casas, altura: 0, sombra: 'nenhuma', montar })
}

const MANCHA: Jeito = { casas: 2, meia: [48, 36], cores: VERDE_DO_MUSGO, folha: [4.6, 3.2], vao: 2.7, miudas: 11, soltas: 9, linguas: 3, furos: 6 }
const RALO: Jeito = { ...MANCHA, furos: 24, linguas: 4, soltas: 14 }
const FITA: Jeito = { ...MANCHA, casas: 3, meia: [68, 24], furos: 4, soltas: 14 }
const ALMOFADA: Jeito = { ...MANCHA, casas: 1.5, meia: [30, 27], soltas: 6, furos: 2 }
/** Felpudo: a folhinha vira fio, e a beira, pelo. */
const ESCURO: Jeito = { ...MANCHA, cores: ESCURO_DO_MUSGO, folha: [6, 2.1], vao: 2, miudas: 5 }
const SECO: Jeito = { ...MANCHA, cores: SECO_DO_MUSGO }

export const carimbo = tapete('tapete-de-musgo', 'Tapete de musgo', MANCHA, rente(derramada, DA_MANCHA, MANCHA))
export const fita = tapete('tapete-de-musgo-fita', 'Fita de musgo', FITA, rente(emFita, DA_FITA, FITA))
export const almofada = tapete('tapete-de-musgo-almofada', 'Almofada de musgo', ALMOFADA, almofadas(ALMOFADA))
export const ralo = tapete('tapete-de-musgo-ralo', 'Musgo ralo', RALO, rente(derramada, DA_MANCHA, RALO))
export const escuro = tapete('tapete-de-musgo-escuro', 'Musgo escuro', ESCURO, rente(derramada, DA_MANCHA, ESCURO))
export const seco = tapete('tapete-de-musgo-seco', 'Musgo seco', SECO, rente(derramada, DA_MANCHA, SECO))

export const paleta: readonly Rgb[] = [VERDE_DO_MUSGO, ESCURO_DO_MUSGO, SECO_DO_MUSGO].flatMap((c) => c.escada)
