/**
 * O MUSGO visto de cima (não é carimbo): uma mancha rente, de miolo quase liso em dois tons e beira toda recortada em
 * folhinhas. Serve ao tapete (`tapeteDeMusgo.ts`) e ao dorso da raiz (`raizComprida.ts`).
 *
 * O que separa o musgo do capim e da moita a 64 px por casa é a escala: o miolo é veludo, sem folha que se conte, e só a
 * beira tem recorte miúdo. Com folha grande e pontuda no miolo inteiro ele lia como manjericão num vaso.
 */
import { hash, passoSuave, rgb, type Rgb } from '../../texturas/ruido'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada } from './_folha'
import { mancha, naBeira, noMiolo, porRente, type Lobulo, type Lugar, type Mancha, type TonsDaLamina } from './_matoRasteiro'
import type { ContextoDoCarimbo } from './pintura'

/** Quantos px da pintura cabem numa casa. */
export const PX_DA_CASA = 56

export interface CoresDoMusgo {
  /** Do fundo entre as folhinhas à ponta que pega sol: cinco tons. */
  readonly escada: readonly Rgb[]
}

export const VERDE_DO_MUSGO: CoresDoMusgo = { escada: ['#32522e', '#466832', '#587c3a', '#809a4c', '#a6b66a'].map(rgb) }
export const ESCURO_DO_MUSGO: CoresDoMusgo = { escada: ['#1f3527', '#2b4631', '#3a5a3b', '#54774a', '#769560'].map(rgb) }
export const SECO_DO_MUSGO: CoresDoMusgo = { escada: ['#5a4c2a', '#766434', '#8c7d48', '#a7985e', '#c5b785'].map(rgb) }

export interface JeitoDoMusgo {
  readonly cores: CoresDoMusgo
  /** Comprimento e largura da folhinha da beira (px). */
  readonly folha: readonly [number, number]
  /** Px entre duas folhinhas da beira, e entre dois tufinhos do miolo (0 = miolo sem tufinho). */
  readonly vao: number
  readonly miudas: number
  /** Quantas folhinhas soltas em volta. */
  readonly soltas: number
  /** Lado do carimbo, em casas: a folhinha solta que sairia do quadro não nasce. */
  readonly casas: number
}

/** Os tons de uma folhinha do degrau `k`: pouca diferença do pé à ponta, que o musgo é fosco. */
function tons(escada: readonly Rgb[], k: number): TonsDaLamina {
  return { pe: tomDaEscada(escada, k - 0.55), corpo: tomDaEscada(escada, k), ponta: tomDaEscada(escada, k + 0.4) }
}

/** Altura do veludo num ponto: calombos de um quarto de casa e outros miúdos por cima. */
const calombo = (x: number, y: number): number => ruido(x * 0.06, y * 0.06) + 0.3 * ruido(x * 0.17 + 9, y * 0.17 + 4)
/** De quantos px é o passo que mede para onde o calombo desce. */
const DESCE = 2.6
/** O lado (px) da casa de cada raminho do veludo. */
const RAMINHO = 2.7

/** Quanto um raminho do veludo clareia (lado da luz) ou escurece (vão entre dois) o ponto. */
function veludo(x: number, y: number, semente: number): number {
  const gx = Math.floor(x / RAMINHO)
  const gy = Math.floor(y / RAMINHO)
  let menor = Infinity
  let paraALuz = 0
  for (let j = gy - 1; j <= gy + 1; j += 1) {
    for (let i = gx - 1; i <= gx + 1; i += 1) {
      const dx = x / RAMINHO - i - hash(i, j, semente)
      const dy = y / RAMINHO - j - hash(i, j, semente + 1)
      const d = dx * dx + dy * dy
      if (d >= menor) continue
      menor = d
      paraALuz = dx * LUZ_X + dy * LUZ_Y
    }
  }
  return 0.24 * paraALuz - 0.2 * Math.max(0, Math.sqrt(menor) - 0.45)
}

/** O miolo: dois tons de divisa firme, a luz dos calombos e o grão dos raminhos. */
function texturaDoMusgo(escada: readonly Rgb[], semente: number): Textura {
  return (_u, _v, x, y, p, s) => {
    const alto = calombo(x + p.su, y + p.sv)
    // A divisa dos dois tons treme no tamanho do raminho: reta, ela lia como tinta.
    const divisa = alto + 0.26 * ruido(x * 0.42 + p.sv, y * 0.42 + p.su)
    const claro = passoSuave(-0.03, 0.03, divisa)
    const sol = 0.62 * passoSuave(0.17, 0.23, divisa)
    for (let c = 0; c < 3; c += 1) {
      const tom = escada[1][c] + (escada[2][c] - escada[1][c]) * (0.2 + 1.05 * claro)
      s[c] = tom + (escada[3][c] - tom) * sol
    }
    s[3] += (alto - calombo(x + LUZ_X * DESCE + p.su, y + LUZ_Y * DESCE + p.sv)) * 0.7 + veludo(x, y, semente)
  }
}

function porFolhinha(c: ContextoDoCarimbo, cena: Cena, x: number, y: number, rumo: number, comprimento: number, largura: number, cores: TonsDaLamina, semente: number): void {
  porRente(c, cena, { x, y, rumo, comprimento, largura, curva: 0, bojo: 0.1, cheia: 0.8 }, cores, { dobra: 0.06, nasce: 0, semente, projeta: { dist: 0.8, forca: 0.2, suave: 0.8 } })
}

/** Uma mancha inteira de musgo, já no lugar. Quem chama põe a sombra dela no chão ou na raiz. */
export function porMusgo(c: ContextoDoCarimbo, cena: Cena, m: Mancha, numero: number, j: JeitoDoMusgo): void {
  const { escada } = j.cores
  const [longa, larga] = j.folha
  const sorte = sorteioDaPeca(c.semente, 14100 + numero)
  const semente = 14200 + numero * 10 + c.semente
  cena.partes.push(c.peca(m, { classe: 'folha', rgb: escada[2] }, { textura: texturaDoMusgo(escada, semente), bisel: 2.4, contorno: 0, semente }))
  /** Quanto um lugar da beira olha para a luz, de -1 a 1. */
  const naLuz = (l: Lugar): number => Math.cos(l.fora) * LUZ_X + Math.sin(l.fora) * LUZ_Y
  const fila = (fundo: number, vao: number, base: number, tamanho: number, salto: number): void => {
    for (const l of naBeira(m, fundo, vao, semente + salto)) {
      const n = salto * 1000 + l.numero
      const rumo = l.fora + (sorte(n, 1) - 0.5) * 1.1
      const k = base + 0.75 * naLuz(l) + (sorte(n, 2) - 0.5) * 0.7
      porFolhinha(c, cena, l.x - Math.cos(rumo) * longa * 0.5, l.y - Math.sin(rumo) * longa * 0.5, rumo, longa * tamanho * (0.8 + 0.4 * sorte(n, 3)), larga * (0.85 + 0.3 * sorte(n, 4)), tons(escada, k), n)
    }
  }
  fila(0, j.vao, 1, 1.1, 1)
  // A segunda fila é rala de propósito: cheia, as folhinhas cobriam o veludo do miolo e a mancha lia como arbusto.
  fila(1.4, j.vao * 2.4, 2, 0.85, 2)
  if (j.miudas > 0) {
    for (const l of noMiolo(m, longa * 0.8, j.miudas, semente + 3)) {
      // Os tufinhos só nascem no alto dos calombos: por igual, o miolo virava estampa.
      if (ruido(l.x * 0.05 + semente, l.y * 0.05) < -0.02) continue
      porFolhinha(c, cena, l.x, l.y, l.fora, longa * (0.55 + 0.25 * sorte(3000 + l.numero, 1)), larga * 0.7, tons(escada, 2.3 + 0.9 * sorte(3000 + l.numero, 2)), 3000 + l.numero)
    }
  }
  const beira = naBeira(m, 0, longa * 2.2, semente + 4)
  for (let i = 0; i < Math.min(j.soltas, beira.length); i += 1) {
    const l = beira[i]
    if (m.noFuro(l.x, l.y)) continue
    const longe = longa * (0.9 + 1.1 * sorte(4000 + i, 1))
    const x = l.x + Math.cos(l.fora) * longe
    const y = l.y + Math.sin(l.fora) * longe
    if (m.d(x, y) < longa * 0.7 || Math.max(Math.abs(x), Math.abs(y)) + longa > j.casas * PX_DA_CASA * 0.5) continue
    porFolhinha(c, cena, x, y, sorte(4000 + i, 2) * Math.PI * 2, longa * (0.6 + 0.35 * sorte(4000 + i, 3)), larga * 0.8, tons(escada, 1 + sorte(4000 + i, 4)), 4000 + i)
  }
}

/**
 * Uma almofada: um inchaço baixo no mesmo veludo do tapete, só um pouco mais claro do lado da luz. Sem tom próprio, sem coroa
 * de folhas e quase sem sombra de propósito: com o degradê cheio, ela lia como moita redonda no chão da gruta.
 */
export function porAlmofada(c: ContextoDoCarimbo, cena: Cena, l: Lobulo, numero: number, j: JeitoDoMusgo): void {
  const { escada } = j.cores
  const semente = 14600 + numero * 10 + c.semente
  const sorte = sorteioDaPeca(c.semente, 14700 + numero)
  const cupula = mancha([l], [], { semente, liga: 6, torta: 6, onda: 9 })
  /** A luz da cúpula rasa: o lado do sol sobe, a beira desce. */
  const luz = (x: number, y: number): number => {
    const dx = (x - l.x) / l.raio
    const dy = (y - l.y) / l.raio
    return dx * LUZ_X + dy * LUZ_Y - 0.35 * (dx * dx + dy * dy)
  }
  const doTapete = texturaDoMusgo(escada, semente)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    doTapete(u, v, x, y, p, s, escala)
    s[3] += 0.18 * luz(x, y)
  }
  cena.partes.push(c.peca(cupula, { classe: 'folha', rgb: escada[2] }, { textura, bisel: 1.2, contorno: 0, semente, projeta: { dist: 1.5, forca: 0.26, suave: 1.6 } }))
  for (const q of naBeira(cupula, 0.6, j.vao * 2.2, semente + 1)) {
    const rumo = q.fora + (sorte(q.numero, 1) - 0.5) * 1.1
    const [longa, larga] = j.folha
    porFolhinha(c, cena, q.x - Math.cos(rumo) * longa * 0.55, q.y - Math.sin(rumo) * longa * 0.55, rumo, longa * (0.8 + 0.3 * sorte(q.numero, 2)), larga, tons(escada, 2 + 0.7 * luz(q.x, q.y) + (sorte(q.numero, 3) - 0.5) * 0.6), 100 + q.numero)
  }
}
