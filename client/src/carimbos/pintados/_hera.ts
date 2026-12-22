/**
 * A HERA vista de cima (não é carimbo): a folha de três pontas, a redonda e a haste que rasteja com uma folha de cada
 * lado. Servem ao cacho sobre o muro (`heraEmCacho.ts`) e ao cordão (`heraEmCordao.ts`).
 *
 * O que separa a hera da copa e da moita a 64 px por casa são três coisas: o recorte de três pontas, a nervura mais clara
 * que a folha, aberta em leque a partir do pé, e a folha pendurada numa haste que se vê sair do monte. A folha nasce da
 * haste, nunca de um centro: em roda, ela lia como flor.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { cadeia, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Projecao, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y, sorteioDaPeca, tomDaEscada, VOLTA } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

// ---------- o contorno ----------

/** Metade da folha, da ponta ao pé, em frações do comprimento: o pé fica em (0, 0) e a ponta em (1, 0). */
type Metade = readonly Ponto[]
const TRES_PONTAS: Metade = [[1, 0], [0.85, 0.09], [0.68, 0.17], [0.54, 0.22], [0.48, 0.38], [0.42, 0.63], [0.28, 0.56], [0.1, 0.48], [-0.07, 0.36], [-0.15, 0.2], [-0.1, 0.07], [-0.02, 0]]
const REDONDA: Metade = [[1.02, 0], [0.92, 0.09], [0.82, 0.21], [0.68, 0.34], [0.5, 0.44], [0.3, 0.49], [0.1, 0.46], [-0.06, 0.35], [-0.13, 0.19], [-0.08, 0.06], [0.02, 0]]
/** O rumo do lobo de lado, visto do pé, e o do fundo do corte entre ele e o do meio (radianos). */
const LOBO = 0.98
const CORTE = 0.42

/** De onde os raios do contorno são medidos (fração do comprimento, a partir do pé), e quantos são. */
const CENTRO = 0.34
const RAIOS = 80

interface Contorno {
  readonly pontos: readonly Ponto[]
  readonly raios: Float64Array
  /** Quanto dividir a diferença de raio para ela virar distância: na lateral de uma ponta o contorno corre inclinado. */
  readonly inclina: Float64Array
}

/** O raio do contorno no rumo `a`, a partir do centro: o cruzamento mais longe com as beiras. */
function raioEm(pontos: readonly Ponto[], a: number): number {
  const cx = Math.cos(a)
  const cy = Math.sin(a)
  let maior = 0
  for (let i = 0, j = pontos.length - 1; i < pontos.length; j = i, i += 1) {
    const ax = pontos[j][0] - CENTRO
    const ay = pontos[j][1]
    const ex = pontos[i][0] - CENTRO - ax
    const ey = pontos[i][1] - ay
    const det = ex * cy - ey * cx
    if (Math.abs(det) < 1e-9) continue
    const longe = (ex * ay - ey * ax) / det
    const naBeira = (cx * ay - cy * ax) / det
    if (naBeira >= -1e-6 && naBeira <= 1 + 1e-6) maior = Math.max(maior, longe)
  }
  return maior
}

function contorno(direita: Metade, esquerda: Metade): Contorno {
  const pontos: Ponto[] = [...direita, ...esquerda.slice(1, -1).reverse().map(([u, v]): Ponto => [u, -v])]
  const raios = new Float64Array(RAIOS + 1)
  const inclina = new Float64Array(RAIOS + 1)
  const passo = VOLTA / RAIOS
  for (let i = 0; i <= RAIOS; i += 1) raios[i] = raioEm(pontos, (i / RAIOS - 0.5) * VOLTA)
  for (let i = 0; i <= RAIOS; i += 1) {
    const antes = raios[i === 0 ? RAIOS - 1 : i - 1]
    const depois = raios[i === RAIOS ? 1 : i + 1]
    inclina[i] = 1 / Math.hypot(1, (depois - antes) / (2 * passo * raios[i]))
  }
  return { pontos, raios, inclina }
}

/** Uma metade um pouco mais larga ou mais curta que a outra: folha nenhuma é igual dos dois lados. */
const torta = (m: Metade, larga: number, recua: number): Metade => m.map(([u, v]): Ponto => [u - recua * v, v * larga])
export type FeitioDaHera = 'tres' | 'redonda'
const CONTORNOS: Readonly<Record<FeitioDaHera, readonly Contorno[]>> = {
  tres: [
    contorno(TRES_PONTAS, TRES_PONTAS),
    contorno(torta(TRES_PONTAS, 1.08, 0.08), torta(TRES_PONTAS, 0.9, -0.06)),
    contorno(torta(TRES_PONTAS, 0.88, -0.1), torta(TRES_PONTAS, 1.06, 0.05)),
    contorno(torta(TRES_PONTAS, 0.96, 0.14), torta(TRES_PONTAS, 0.98, 0.1)),
  ],
  redonda: [contorno(REDONDA, REDONDA), contorno(torta(REDONDA, 1.1, 0.06), torta(REDONDA, 0.94, 0)), contorno(torta(REDONDA, 0.92, 0), torta(REDONDA, 1.04, 0.1))],
}

// ---------- a folha ----------

export interface FolhaDeHera {
  readonly feitio: FeitioDaHera
  /** O pé da folha, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai, em radianos. */
  readonly rumo: number
  /** Do pé à ponta. */
  readonly comprimento: number
  readonly semente: number
}

function contornoDa(f: FolhaDeHera): Contorno {
  const lista = CONTORNOS[f.feitio]
  return lista[Math.abs(f.semente) % lista.length]
}

function formaDaHera(f: FolhaDeHera): Forma {
  const { pontos, raios, inclina } = contornoDa(f)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const b: [number, number, number, number] = [Infinity, Infinity, -Infinity, -Infinity]
  for (const [u, v] of pontos) {
    const x = f.x + (u * co - v * si) * L
    const y = f.y + (u * si + v * co) * L
    b[0] = Math.min(b[0], x)
    b[1] = Math.min(b[1], y)
    b[2] = Math.max(b[2], x)
    b[3] = Math.max(b[3], y)
  }
  const cx = f.x + CENTRO * L * co
  const cy = f.y + CENTRO * L * si
  return {
    b,
    d(x, y) {
      const dx = x - cx
      const dy = y - cy
      const t = (Math.atan2(-dx * si + dy * co, dx * co + dy * si) / VOLTA + 0.5) * RAIOS
      const i = t >= RAIOS ? RAIOS - 1 : Math.floor(t)
      const k = t - i
      return (Math.sqrt(dx * dx + dy * dy) - (raios[i] + (raios[i + 1] - raios[i]) * k) * L) * (inclina[i] + (inclina[i + 1] - inclina[i]) * k)
    },
  }
}

/** Os tons de uma folha: a face na luz, a outra, a beira e o risco da nervura. */
export interface TonsDaHera {
  readonly claro: Rgb
  readonly escuro: Rgb
  readonly beira: Rgb
  readonly fio: Rgb
}

export interface CoresDaHera {
  /** Do fundo do monte à folha de cima. */
  readonly escada: readonly Rgb[]
  /** Para onde a nervura puxa, e a cor da folha nova, da ponta da haste. */
  readonly fio: Rgb
  readonly nova: Rgb
  readonly haste: Rgb
}

/** Os quatro tons da folha do degrau `k`; `nova` (0 a 1) puxa para a cor da folha que acabou de abrir. */
export function tonsDaHera(c: CoresDaHera, k: number, nova: number): TonsDaHera {
  const puxa = (cor: Rgb, quanto: number): Rgb => misturar(cor, c.nova, nova * quanto)
  const claro = puxa(tomDaEscada(c.escada, k + 0.7), 0.75)
  return { claro, escuro: puxa(tomDaEscada(c.escada, k - 0.5), 0.55), beira: puxa(tomDaEscada(c.escada, k - 1.9), 0.35), fio: misturar(claro, c.fio, 0.5) }
}

/** O mínimo de diferença entre as duas faces, mesmo com a dobra apontada para a luz. */
const VIRADA_MINIMA = 0.6
/** Meia largura (px) da passagem entre duas faces. */
const MEIA_DA_DOBRA = 0.5
/** Meia largura (px) da nervura no pé, e quanto dela chega à ponta. */
const MEIA_DO_FIO = 0.52
const FIO_NA_PONTA = 0.35
/** Onde a beira começa a escurecer (fração do raio) e quanto. */
const DA_BEIRA = 0.6
const FORCA_DA_BEIRA = 0.62

/** Quanto o lado de v > 0 de uma dobra no rumo `rumo` olha para a luz, nunca perto de zero. */
function virada(rumo: number): number {
  const p = -Math.sin(rumo) * LUZ_X + Math.cos(rumo) * LUZ_Y
  return Math.sign(p || 1) * Math.max(VIRADA_MINIMA, Math.abs(p))
}

const limitar01 = (t: number): number => (t < 0 ? 0 : t > 1 ? 1 : t)
const ladoSuave = (e: number): number => (e > MEIA_DA_DOBRA ? 1 : e < -MEIA_DA_DOBRA ? -1 : e / MEIA_DA_DOBRA)

/** Cada lobo dobra na nervura dele; a beira é funda e as três nervuras saem claras do pé. */
function texturaDaHera(f: FolhaDeHera, tons: TonsDaHera, fio: number): Textura {
  const { raios } = contornoDa(f)
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  const L = f.comprimento
  const recortada = f.feitio === 'tres'
  const doMeio = virada(f.rumo)
  const daDireita = virada(f.rumo + LOBO)
  const daEsquerda = -virada(f.rumo - LOBO)
  const cl = Math.cos(LOBO)
  const sl = Math.sin(LOBO)
  return (_u, _v, x, y, p, s) => {
    const dx = x - f.x
    const dy = y - f.y
    const u = dx * co + dy * si
    const v = -dx * si + dy * co
    const longe = Math.abs(v)
    const du = u - CENTRO * L
    const i = Math.min(RAIOS - 1, Math.floor((Math.atan2(v, du) / VOLTA + 0.5) * RAIOS))
    const naBeira = Math.sqrt(du * du + v * v) / (raios[i] * L)
    // A distância até a nervura do lobo de lado: positiva do lado do pé, negativa do lado da ponta.
    const doLobo = longe * cl - u * sl
    const noLado = recortada && Math.atan2(longe, u) > CORTE
    const face = noLado ? 0.75 * ladoSuave(doLobo) * (v >= 0 ? daDireita : daEsquerda) : ladoSuave(v) * doMeio
    const k = limitar01(0.5 + 0.5 * face + ruido(x * 0.3 + p.su, y * 0.3 + p.sv) * 0.3)
    const fundo = limitar01((naBeira - DA_BEIRA) / (1 - DA_BEIRA)) * FORCA_DA_BEIRA
    const ate = limitar01(u / L)
    const meia = MEIA_DO_FIO * (1 - (1 - FIO_NA_PONTA) * ate)
    let risco = u > 0 && ate < 0.86 ? 1 - longe / meia : 0
    const noLobo = u * cl + longe * sl
    if (recortada && noLobo > 0 && noLobo < 0.6 * L) risco = Math.max(risco, 0.85 * (1 - Math.abs(doLobo) / (MEIA_DO_FIO * 0.85)))
    const claro = risco > 0 ? risco * fio : 0
    for (let c = 0; c < 3; c += 1) {
      let tom = tons.escuro[c] + (tons.claro[c] - tons.escuro[c]) * k
      tom += (tons.beira[c] - tom) * fundo
      s[c] = tom + (tons.fio[c] - tom) * claro
    }
  }
}

/** A sombra de uma folha na de baixo. */
const NA_DE_BAIXO: Projecao = { dist: 1.7, forca: 0.34, suave: 1.3 }

export interface PinturaDaHera {
  readonly fio: number
  /** A que altura do chão ela está (px), para a sombra dela; 0 = sem sombra no chão. */
  readonly alto: number
  readonly projeta?: Projecao
}

export function porHera(c: ContextoDoCarimbo, cena: Cena, f: FolhaDeHera, tons: TonsDaHera, o: PinturaDaHera): void {
  const forma = formaDaHera(f)
  if (o.alto > 0) cena.sombras.push({ forma, z: o.alto, suave: 1.5, forca: 0.27 })
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: tons.claro }, { textura: texturaDaHera(f, tons, o.fio), bisel: 0.7, contorno: 0.12, semente: f.semente, projeta: o.projeta ?? NA_DE_BAIXO }))
}

// ---------- a haste ----------

export interface Haste {
  /** O caminho dela, do monte para a ponta. */
  readonly pontos: readonly Ponto[]
  /** O rumo em cada ponto. */
  readonly rumos: readonly number[]
}

export interface MedidasDaHaste {
  readonly x: number
  readonly y: number
  readonly rumo: number
  readonly comprimento: number
  /** Quanto o rumo vira do começo ao fim (radianos), e quanto treme no caminho. */
  readonly vira: number
  readonly treme: number
  /** O número dela no sorteio. */
  readonly numero: number
}

/** Px entre dois pontos do caminho. */
const PASSO = 2

export function haste(m: MedidasDaHaste): Haste {
  const passos = Math.max(2, Math.round(m.comprimento / PASSO))
  const pontos: Ponto[] = [[m.x, m.y]]
  const rumos: number[] = [m.rumo]
  let [x, y] = [m.x, m.y]
  for (let i = 1; i <= passos; i += 1) {
    const t = i / passos
    const rumo = m.rumo + m.vira * t + m.treme * 2 * ruido(i * 0.24 + m.numero * 7.7, m.numero * 3.1)
    x += Math.cos(rumo) * (m.comprimento / passos)
    y += Math.sin(rumo) * (m.comprimento / passos)
    pontos.push([x, y])
    rumos.push(rumo)
  }
  return { pontos, rumos }
}

/** Uma folha pendurada na haste, já no lugar, e o que a pintura precisa saber dela. */
export interface FolhaNaHaste {
  readonly folha: FolhaDeHera
  /** De 0 (no monte) a 1 (na ponta da haste). */
  readonly ponta: number
}

export interface JeitoDasFolhas {
  readonly feitio: FeitioDaHera
  /** Px entre um nó e o seguinte, no monte e na ponta. */
  readonly vao: readonly [number, number]
  /** O comprimento da folha no monte e na ponta. */
  readonly tamanho: readonly [number, number]
  /** Quanto a folha se abre da haste, em radianos. */
  readonly abre: number
  readonly semente: number
}

/** As folhas de uma haste, uma de cada lado, encolhendo para a ponta; a última segue o rumo dela. */
export function folhasDaHaste(h: Haste, j: JeitoDasFolhas): FolhaNaHaste[] {
  const sorte = sorteioDaPeca(j.semente, 12700)
  const fim = h.pontos.length - 1
  const folhas: FolhaNaHaste[] = []
  let lado = sorte(0, 9) < 0.5 ? 1 : -1
  let proxima = 0
  for (let i = 0; i <= fim; i += 1) {
    if (i < proxima && i < fim) continue
    const t = i / fim
    const n = folhas.length
    const ultima = i === fim
    const comprimento = (j.tamanho[0] + (j.tamanho[1] - j.tamanho[0]) * t) * (0.84 + 0.32 * sorte(n, 1))
    const rumo = h.rumos[i] + (ultima ? (sorte(n, 2) - 0.5) * 0.5 : lado * j.abre * (0.6 + 0.8 * sorte(n, 2)))
    // O talo: a folha não encosta na haste, sai um pouco para o lado.
    const talo = ultima ? 0 : comprimento * (0.12 + 0.2 * sorte(n, 3))
    const [x, y] = h.pontos[i]
    folhas.push({ folha: { feitio: j.feitio, x: x + Math.cos(rumo) * talo, y: y + Math.sin(rumo) * talo, rumo, comprimento, semente: j.semente * 40 + n }, ponta: t })
    lado = -lado
    proxima = i + (j.vao[0] + (j.vao[1] - j.vao[0]) * t) * (0.75 + 0.5 * sorte(n, 4)) / PASSO
  }
  return folhas
}

/** O fio da haste, para onde as folhas o deixam aparecer. */
export function porHaste(c: ContextoDoCarimbo, cena: Cena, h: Haste, cor: Rgb, raio: number, semente: number): void {
  const forma = cadeia(h.pontos, raio)
  cena.sombras.push({ forma, z: 1.4, suave: 1, forca: 0.26 })
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: cor }, { bisel: raio, contorno: 0.08, semente }))
}

// ---------- as cores ----------

export const VERDE_DA_HERA: CoresDaHera = { escada: ['#1c4c36', '#245c3d', '#2c6c44', '#397a49', '#46884e', '#5b9755', '#70a65c'].map(rgb), fio: rgb('#cfe0a6'), nova: rgb('#a6b66a'), haste: rgb('#6b5a3e') }
export const PETROLEO_DA_HERA: CoresDaHera = { escada: ['#12423c', '#194f47', '#205f54', '#287063', '#358072', '#4a9180', '#66a490'].map(rgb), fio: rgb('#c4e0cc'), nova: rgb('#86b58e'), haste: rgb('#5b5242') }
export const SECA_DA_HERA: CoresDaHera = { escada: ['#4c4a2b', '#5d5a31', '#6d6b37', '#7d7d3e', '#8b884d', '#99935f', '#aca574'].map(rgb), fio: rgb('#ddd3a4'), nova: rgb('#b08a56'), haste: rgb('#6f583d') }
