/**
 * APOIO DA ALQUIMIA (22/12/2026): as coisas que a mesa de alquimia e as versões dela dividem: o FOGAREIRO de ferro, o
 * ALAMBIQUE de cobre com o bico que pinga no frasco, o ALMOFARIZ de pedra, o RAMO de flor secando e o FIO DE VAPOR.
 *
 * O alambique é a peça que diz "alquimia" de longe, e o perigo dele visto de cima é virar panela, moeda ou botão: um
 * disco dentro de outro. O que o tira daí: o fogareiro QUADRADO embaixo (é nas quinas dele que se vê o carvão), o capelo
 * com a luz dele próprio, mais claro que a barriga, e o BICO comprido que sai de lado e entra no frasco. Nada disso é
 * contorno: cada volume tem a luz da inclinação dele (`texDoCobre`) e a sombra que faz no de baixo.
 *
 * O laboratório que já existia (`mesaDeLaboratorio.ts`) é de metal esmaltado, vidro reto e porcelana branca. Aqui é
 * cobre, pedra, ferro e flor seca: as duas mesas ficam na mesma sala sem parecer a mesma.
 */
import { hash, limitar01, passoSuave, type Rgb } from '../../ruido'
import { cadeia, caixa, capsula, elipse, elipseGirada, poligono, type Forma, type Ponto } from './formas'
import { ruido, texturaDaClasse, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { materialDaPeca, type ContextoDoMovel } from './contexto'
import { mancha, porNoLugar, type Lugar, type Por } from './apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, tingir, traco } from './apoioDosLivrosEPapeis'
import { emPe, type Liquido } from './apoioDosComesEBebes'
import { linguas } from './apoioDoFogoEVela'
import { paraCimaNaTela } from './lampiaoDeMesa'
import { redondo } from './frascosDeRemedio'

const VOLTA = Math.PI * 2

// ---------- as cores ----------

/** O escuro levantado da família: o pardo quente da madeira escura, sem o avermelhado da nogueira. */
export const ESCURO_DA_ALQUIMIA: Rgb = [0x48, 0x3b, 0x31]
/** O brilho do cobre polido e o azinhavre de quando ninguém o lustra mais. */
const BRILHO_DO_COBRE: Rgb = [0xe8, 0xc0, 0xa2]
const AZINHAVRE: Rgb = [0x72, 0x98, 0x84]
const POCO_DO_FOGAREIRO: Rgb = [0x3a, 0x30, 0x2b]
const CARVAO: Rgb = [0x5a, 0x54, 0x50]
const CINZA: Rgb = [0xa4, 0x9d, 0x92]
const BRASA: Rgb = [0xd8, 0x62, 0x34]
const BRASA_VIVA: Rgb = [0xf2, 0xb0, 0x5c]
const PEDRA_DO_ALMOFARIZ: MaterialDaPeca = { classe: 'pedra', rgb: [0x98, 0x93, 0x8a], pedra: 'granito' }
const FUNDO_DO_ALMOFARIZ: Rgb = [0x66, 0x60, 0x58]
const VAPOR: Rgb = [0xe6, 0xe6, 0xdc]

/** Os líquidos da mesa: os do frasco de poção (`apoioDosComesEBebes.ts`) mais estes dois. */
export const VIOLETA: Liquido = { cor: [0x74, 0x54, 0x92], aceso: [0xb6, 0x9a, 0xcc] }
export const ELIXIR: Liquido = { cor: [0x62, 0x92, 0x5c], aceso: [0xb8, 0xd0, 0xa2] }

/** As flores do ramo, já secas: a cor de antes, com a palha por cima. */
export const FLOR_RUBRA: Rgb = [0xa8, 0x54, 0x4a]
export const FLOR_AMARELA: Rgb = [0xca, 0xa6, 0x58]
export const FLOR_LILAS: Rgb = [0x90, 0x7c, 0x9e]
export const FLOR_MURCHA: Rgb = [0x94, 0x7a, 0x5c]
const TALO_SECO: Rgb = [0x86, 0x82, 0x54]
const FOLHA_SECA: Rgb = [0x82, 0x88, 0x5a]
const TALO_MORTO: Rgb = [0x7a, 0x68, 0x4e]
const BARBANTE: Rgb = [0xd2, 0xbe, 0x90]

/** A sombra de coisa baixa e a de coisa alta em cima do tampo. */
const SOMBRA_BAIXA: Projecao = { dist: 1, forca: 0.36, suave: 0.7 }
const SOMBRA_ALTA: Projecao = { dist: 2.6, forca: 0.4, suave: 1.2 }

// ---------- o cobre ----------

const METAL = texturaDaClasse('metal')
/** Quanto da luz da inclinação entra: inteira, o lado de lá da barriga virava breu. */
const FORCA_DA_CURVA = 0.62
/** O cobre não passa disto de luz: dali em diante o laranja estoura; quem clareia é o reflexo, que é quase creme. */
const CLARO_DO_COBRE = 0.1

export interface CobreTorneado {
  readonly x: number
  readonly y: number
  readonly r: number
  /** Quanto a parede cai para fora (1 = 45 graus) a `t` raios do meio. */
  readonly desce: (t: number) => number
  /** Onde corre o reflexo, em raios, e a meia largura dele (px). */
  readonly reflexo: readonly [number, number]
  /** 0 = lustrado, 1 = tomado de azinhavre. */
  readonly velho?: number
}

/** O cobre torneado visto de cima: a luz da curva, as marcas do martelo e o reflexo em arco do lado da luz. */
export function texDoCobre(c: ContextoDoMovel, q: CobreTorneado): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const n = Math.hypot(luz[0], luz[1])
  const velho = q.velho ?? 0
  return (u, v, x, y, p, s, escala) => {
    METAL?.(u, v, x, y, p, s, escala)
    const [dx, dy] = [(x - q.x) / q.r, (y - q.y) / q.r]
    const t = Math.hypot(dx, dy)
    const k = t > 1e-4 ? q.desce(t) / t : 0
    s[3] = Math.min(CLARO_DO_COBRE, s[3] + FORCA_DA_CURVA * claridade(luz, -dx * k, -dy * k) + ruido(x * 0.75 + p.su, y * 0.75 + p.sv) * 0.09)
    azinhavrar(s, x, y, p.su, velho)
    const paraLuz = t > 1e-4 ? (dx * luz[0] + dy * luz[1]) / (t * n) : 0
    const abre = limitar01((paraLuz - 0.42) / 0.58)
    tingir(s, BRILHO_DO_COBRE, (0.85 - 0.7 * velho) * passoSuave(0, 0.4, abre) * traco((t - q.reflexo[0]) * q.r, q.reflexo[1] * Math.sqrt(abre), escala))
  }
}

/** O cobre deitado, no referencial dele (o eixo em x): `meia` = a meia largura do torneado em cada ponto do eixo (px). */
export function texDoCobreDeitado(c: ContextoDoMovel, lugar: Lugar, meia: (x: number) => number, velho: number): Textura {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const lado = luz[1] < 0 ? -1 : 1
  const pintar = noLugar(lugar, (x, y, s, escala) => {
    const m = meia(x)
    const q = Math.max(-1, Math.min(1, y / m))
    // Medida em cinco px: mais curta, cada trecho do perfil virava uma faceta.
    const cai = Math.max(-0.7, Math.min(0.7, (meia(x + 2.5) - meia(x - 2.5)) / 5))
    s[3] = Math.min(CLARO_DO_COBRE, s[3] + FORCA_DA_CURVA * claridade(luz, cai * 0.7, inclinacaoDoRolo(q) * 0.62) + ruido(x * 0.7, y * 0.7) * 0.1)
    azinhavrar(s, x, y, 3, velho)
    tingir(s, BRILHO_DO_COBRE, (0.8 - 0.6 * velho) * traco((q - lado * 0.46) * m, m * 0.07, escala))
  })
  return (u, v, x, y, p, s, escala) => {
    METAL?.(u, v, x, y, p, s, escala)
    pintar(u, v, x, y, p, s, escala)
  }
}

/** O azinhavre em manchas, mais onde a água parou. */
function azinhavrar(s: Float32Array, x: number, y: number, sem: number, velho: number): void {
  if (velho <= 0) return
  tingir(s, AZINHAVRE, 0.78 * velho * passoSuave(-0.16, 0.2, ruido(x * 0.2 + sem, y * 0.2) + 0.4 * ruido(x * 0.7, y * 0.7 + sem)))
}

/** Um cano que afina: o contorno de `pontos`, com a meia largura indo de `m0` a `m1`. */
export function cano(pontos: readonly Ponto[], m0: number, m1: number): Forma {
  const n = pontos.length
  const lado = (sinal: 1 | -1): Ponto[] => pontos.map(([x, y], i): Ponto => {
    const [ax, ay] = pontos[Math.max(0, i - 1)]
    const [bx, by] = pontos[Math.min(n - 1, i + 1)]
    const l = Math.hypot(bx - ax, by - ay) || 1
    const m = (m0 + ((m1 - m0) * i) / (n - 1)) * sinal
    return [x - ((by - ay) / l) * m, y + ((bx - ax) / l) * m]
  })
  return poligono([...lado(1), ...lado(-1).reverse()])
}

/** A curva de `a` a `b` puxada por `meio`, em pedaços. */
export function curvaDe(a: Ponto, meio: Ponto, b: Ponto, passos = 9): Ponto[] {
  return Array.from({ length: passos + 1 }, (_, i): Ponto => {
    const t = i / passos
    const [p, q, r] = [(1 - t) * (1 - t), 2 * t * (1 - t), t * t]
    return [p * a[0] + q * meio[0] + r * b[0], p * a[1] + q * meio[1] + r * b[1]]
  })
}

// ---------- o fogareiro ----------

export type Fogo = 'apagado' | 'aceso' | 'cinza'

/** Meio lado da caixa de ferro e do poço da brasa (px). */
export const LADO_DO_FOGAREIRO = 13.6
const POCO = 11.4
/** Os carvões nas quinas: o que o alambique não tapa. Em px, a partir da quina de cima à esquerda, e o raio. */
const CARVOES: readonly (readonly [number, number, number])[] = [[2.3, 2.3, 2], [5.6, 1.9, 1.7], [1.9, 5.7, 1.7], [4.6, 4.8, 1.8], [8.6, 1.7, 1.4], [1.6, 8.8, 1.4]]

/** As línguas de fogo ao longo da beira: onde nascem, a altura, a meia largura e o pendor. Duas iguais nas quinas liam como orelhas. */
const LINGUAS: readonly (readonly [number, number, number, number])[] = [[-10, 5.4, 1.7, 0.5], [-6.4, 7.8, 2.1, -0.3], [-2, 5, 1.6, 0.4], [2.2, 6.6, 1.9, -0.5], [6.2, 5, 1.7, 0.2], [9.8, 7.2, 2, 0.5]]

/** A cinza que sobrou no meio do poço. */
const MONTE_DE_CINZA: readonly Ponto[] = [[-8.4, -2.6], [-4, -6], [0.6, -4.4], [5.4, -6.6], [8.2, -1.4], [6, 3], [7.4, 6.4], [1.6, 5.2], [-3.2, 7.4], [-6.2, 3.6]]

/** O carvão no poço. Aceso, o miolo é claro e só emite; em cinza, o monte desbotou. */
function carvao(c: ContextoDoMovel, cena: Cena, x: number, y: number, r: number, fogo: Fogo, sem: number): void {
  const forma = elipseGirada(x, y, r, r * 0.8, hash(sem, 3, 701) * 3)
  const vivo = 0.55 + 0.45 * hash(sem, 4, 702)
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    s[3] += ruido(px * 0.8 + sem, py * 0.8) * 0.3
    if (fogo !== 'aceso') return
    const k = vivo * passoSuave(1.1, 0.1, Math.hypot(px - x, py - y) / r)
    tingir(s, BRASA, 0.92)
    tingir(s, BRASA_VIVA, k)
    s[4] = 0.92
  }
  cena.partes.push(c.peca(forma, liso(fogo === 'cinza' ? CINZA : CARVAO), { tabua: 0, bisel: 0.8, contorno: 0.18, semente: sem, textura }))
}

/** A caixa de ferro com a brasa e a grelha: quadrada, para o redondo do cobre aparecer em cima dela. */
export function fogareiro(c: ContextoDoMovel, cena: Cena, lugar: Lugar, fogo: Fogo, sem: number): void {
  const por = porNoLugar(c, cena, lugar)
  const ferro = materialDaPeca('ferro')
  const l = LADO_DO_FOGAREIRO
  for (const [sx, sy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) {
    por(caixa(Math.min(sx * (l - 2), sx * (l + 1.4)), Math.min(sy * (l - 2), sy * (l + 1.4)), Math.max(sx * (l - 2), sx * (l + 1.4)), Math.max(sy * (l - 2), sy * (l + 1.4)), 1), ferro, { bisel: 0.7, contorno: 0.16, tom: 0.78, semente: sem, projeta: SOMBRA_BAIXA })
  }
  por(caixa(-l, -l, l, l, 2.4), ferro, { bisel: 1.1, contorno: 0.18, tom: 1.12, metal: 0.3, semente: sem + 1, projeta: { dist: 2, forca: 0.4, suave: 1.1 } })
  por(caixa(-POCO, -POCO, POCO, POCO, 1.6), liso(POCO_DO_FOGAREIRO), { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: 1.6, forca: 0.4 }, semente: sem + 2 })
  const [co, si] = [Math.cos(lugar.ang), Math.sin(lugar.ang)]
  const [paraCimaX, paraCimaY] = paraCimaNaTela(c.giro)
  const quinas = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const
  quinas.forEach(([sx, sy], q) => CARVOES.forEach(([ao, de, r], i) => {
    const [px, py] = [sx * (POCO - ao), sy * (POCO - de)]
    carvao(c, cena, lugar.x + px * co - py * si, lugar.y + px * si + py * co, r, fogo, sem + 10 + q * 10 + i)
  }))
  if (fogo === 'cinza') por(mancha(MONTE_DE_CINZA), liso(CINZA), { tabua: 0, bisel: 1, contorno: 0, suave: 2.2, tom: 0.7, semente: sem + 4, textura: (_u, _v, x, y, _p, s) => { s[3] += ruido(x * 0.5, y * 0.5) * 0.3 + ruido(x * 1.4, y * 1.4) * 0.16 } })
  for (const ao of [-7.4, 0, 7.4]) por(capsula(-POCO, ao, POCO, ao, 0.62), ferro, { bisel: 0.5, contorno: 0.12, tom: fogo === 'aceso' ? 0.72 : 0.96, semente: sem + 3, projeta: { dist: 0.8, forca: 0.3, suave: 0.5 } })
  if (fogo !== 'aceso') return
  linguas(c, cena, LINGUAS.map(([ao, alta, larga, torta]) => {
    // Nascem na beira do poço que fica para cima NA TELA, em qualquer giro, e lambem a barriga do cobre.
    return { x: lugar.x + paraCimaX * 9.4 - paraCimaY * ao, y: lugar.y + paraCimaY * 9.4 + paraCimaX * ao, alta, larga, torta }
  }), sem + 60)
}

// ---------- o alambique ----------

export interface Alambique {
  readonly x: number
  readonly y: number
  /** O raio da barriga (px); o resto vem dele. */
  readonly r: number
  /** Onde o bico acaba (o meio do frasco que recebe) e por onde ele se curva. */
  readonly bico: Ponto
  readonly curva: Ponto
  readonly recebe?: { readonly r: number; readonly liquido: Liquido; readonly dentro?: (x: number, y: number, s: Float32Array, escala: number) => void }
  readonly sem: number
}

/** A barriga: quase plana no meio, caindo depressa na beira. */
const BARRIGA = (t: number): number => 0.18 + 1.25 * t * t * t
const CAPELO = (t: number): number => 1.5 * t
const REBITES = 14
/** Para onde ficam as duas alças da barriga (rad): com elas o redondo deixa de ser chapéu ou moeda. */
const ALCAS: readonly number[] = [2.36, -0.78]

/** `n` bolinhas de raio `m` na volta de raio `r`, numa forma só: a distância é a da mais perto. */
function naVolta(x: number, y: number, r: number, n: number, m: number): Forma {
  const passo = VOLTA / n
  return {
    b: [x - r - m, y - r - m, x + r + m, y + r + m],
    d(px, py) {
      const [dx, dy] = [px - x, py - y]
      const longe = Math.sqrt(dx * dx + dy * dy)
      const a = Math.atan2(dy, dx) / passo
      const fora = (a - Math.floor(a) - 0.5) * passo
      return Math.sqrt(longe * longe + r * r - 2 * longe * r * Math.cos(fora)) - m
    },
  }
}

/** O alambique inteiro, da barriga ao frasco: barriga, cinta com rebites, bico, frasco com a rolha furada e o capelo. */
export function alambique(c: ContextoDoMovel, cena: Cena, { x, y, r, bico, curva, recebe, sem }: Alambique): void {
  const cobre = c.m.metal
  const latao = materialDaPeca('latao')
  const P = c.peca
  const L = cena.partes
  for (const a of ALCAS) {
    const em = (longe: number, abre: number): Ponto => [x + Math.cos(a + abre) * r * longe, y + Math.sin(a + abre) * r * longe]
    L.push(P(cadeia([em(0.96, -0.3), em(1.2, -0.27), em(1.27, 0), em(1.2, 0.27), em(0.96, 0.3)], r * 0.085), latao, { bisel: r * 0.08, contorno: 0.16, metal: 0.08, tom: 0.98, semente: sem + 7, projeta: { dist: 1.6, forca: 0.38, suave: 0.7 } }))
  }
  L.push(P(elipse(x, y, r, r), cobre, { bisel: r * 0.12, contorno: 0.14, metal: 0.14, semente: sem, projeta: SOMBRA_ALTA, textura: texDoCobre(c, { x, y, r, desce: BARRIGA, reflexo: [0.76, r * 0.062] }) }))
  L.push(P(naVolta(x, y, r * 0.9, REBITES, r * 0.055), latao, { bisel: 0.4, contorno: 0.1, metal: 0.08, tom: 1.06, semente: sem + 1 }))
  // A gola de latão que prende o capelo na barriga.
  L.push(P(elipse(x, y, r * 0.63, r * 0.63), latao, { bisel: r * 0.07, contorno: 0.16, metal: 0.1, semente: sem + 2, projeta: { dist: 1.2, forca: 0.36, suave: 0.7 } }))
  if (recebe !== undefined) emPe(c, cena, { x: bico[0], y: bico[1], ang: 0, ...redondo(recebe.r), liquido: recebe.liquido, gargalo: recebe.r * 0.42, tampa: 'rolha', z: 0, sem: sem + 20, dentro: recebe.dentro })
  const caminho = curvaDe([x, y], curva, bico)
  L.push(P(cano(caminho, r * 0.26, r * 0.1), cobre, { bisel: r * 0.13, contorno: 0.14, metal: 0.16, tom: 1.02, semente: sem + 3, projeta: { dist: 2.8, forca: 0.36, suave: 1.1 } }))
  const [ax, ay] = caminho[6]
  const [bx, by] = caminho[7]
  L.push(P(capsula(ax, ay, ax + (bx - ax) * 0.3, ay + (by - ay) * 0.3, r * 0.17), latao, { bisel: 0.7, contorno: 0.14, metal: 0.08, tom: 1, semente: sem + 4 }))
  const cr = r * 0.52
  L.push(
    P(elipse(x, y, cr, cr), cobre, { bisel: cr * 0.14, contorno: 0.12, metal: 0.08, tom: 1.08, semente: sem + 5, projeta: { dist: 1.6, forca: 0.4, suave: 0.9 }, textura: texDoCobre(c, { x, y, r: cr, desce: CAPELO, reflexo: [0.6, r * 0.075] }) }),
    P(elipse(x, y, r * 0.13, r * 0.13), latao, { bisel: r * 0.08, contorno: 0.14, tom: 1, metal: 0.1, semente: sem + 6, projeta: { dist: 1, forca: 0.36, suave: 0.5 } }),
  )
}

// ---------- o almofariz ----------

export interface Almofariz {
  readonly x: number
  readonly y: number
  readonly r: number
  /** Para onde o cabo do pilão aponta (rad) e a cor do que se moeu. */
  readonly cabo: number
  readonly moido?: Rgb
  readonly sem: number
}

/** O almofariz de pedra: a beira grossa, a cova com o que se moeu e o pilão de madeira apoiado nela. */
export function almofariz(c: ContextoDoMovel, cena: Cena, { x, y, r, cabo, moido, sem }: Almofariz): void {
  const P = c.peca
  const [co, si] = [Math.cos(cabo), Math.sin(cabo)]
  cena.partes.push(
    P(elipse(x, y, r, r), PEDRA_DO_ALMOFARIZ, { tabua: 0, bisel: r * 0.24, contorno: 0.16, tom: 1.04, semente: sem, projeta: { dist: 2.2, forca: 0.4, suave: 1.1 } }),
    P(elipse(x, y, r * 0.7, r * 0.7), liso(FUNDO_DO_ALMOFARIZ), { tabua: 0, bisel: 0, contorno: 0.2, recesso: { k: r * 0.3, forca: 0.44 }, semente: sem + 1 }),
  )
  if (moido !== undefined) {
    cena.partes.push(P(elipse(x - co * r * 0.08, y - si * r * 0.08, r * 0.5, r * 0.46), liso(moido), {
      tabua: 0,
      bisel: r * 0.14,
      contorno: 0.1,
      suave: 0.4,
      semente: sem + 2,
      textura: (_u, _v, px, py, _p, s) => { s[3] += ruido(px * 1.3 + sem, py * 1.3) * 0.34 },
    }))
  }
  const madeira = materialDaPeca('carvalho')
  const em = (ao: number): Ponto => [x + co * ao * r, y + si * ao * r]
  cena.partes.push(
    P(cano([em(-0.2), em(0.7), em(1.62)], r * 0.13, r * 0.2), madeira, { tabua: 0, eixo: cabo, bisel: r * 0.13, contorno: 0.14, tom: 1.24, semente: sem + 3, projeta: { dist: 1.5, forca: 0.38, suave: 0.7 } }),
    P(elipseGirada(...em(-0.22), r * 0.3, r * 0.24, cabo), madeira, { tabua: 0, eixo: cabo, bisel: r * 0.13, contorno: 0.14, tom: 1.1, semente: sem + 4, projeta: { dist: 0.7, forca: 0.36, suave: 0.5 } }),
    P(elipse(...em(1.62), r * 0.235, r * 0.235), madeira, { tabua: 0, bisel: r * 0.13, contorno: 0.14, tom: 1.34, semente: sem + 5 }),
  )
}

// ---------- o ramo de flor ----------

/** A flor vista de frente: `n` pétalas na volta, e a beira funda entre elas (a distância é aproximada, e basta aqui). */
export function corola(x: number, y: number, r: number, n: number, giro: number, funda = 0.24): Forma {
  return {
    b: [x - r, y - r, x + r, y + r],
    d(px, py) {
      const [dx, dy] = [px - x, py - y]
      const beira = 1 - funda * (0.5 - 0.5 * Math.cos((Math.atan2(dy, dx) - giro) * n))
      return (Math.sqrt(dx * dx + dy * dy) - r * beira) * 0.92
    },
  }
}

export interface FlorDoRamo {
  /** Onde ela abre, no referencial do ramo (o barbante na origem, as flores para +x), e o raio (px). */
  readonly x: number
  readonly y: number
  readonly r: number
  readonly cor: Rgb
  readonly petalas?: number
}

export interface Ramo extends Lugar {
  readonly flores: readonly FlorDoRamo[]
  /** Quanto os talos passam do barbante (px). */
  readonly talo: number
  readonly morto?: true
  readonly sem: number
}

const MIOLO_DA_FLOR: Rgb = [0x6a, 0x4a, 0x34]

/** Uma flor seca: a corola com os vincos das pétalas e o miolo escuro. */
export function florSeca(por: Por, f: FlorDoRamo, sem: number): void {
  const n = f.petalas ?? 6
  const giro = hash(sem, 5, 731) * VOLTA
  por(corola(f.x, f.y, f.r, n, giro), liso(f.cor), { tabua: 0, bisel: f.r * 0.3, contorno: 0.16, semente: sem, projeta: { dist: 0.9, forca: 0.36, suave: 0.6 } })
  por(elipse(f.x, f.y, f.r * 0.34, f.r * 0.34), liso(MIOLO_DA_FLOR), { tabua: 0, bisel: 0.4, contorno: 0.1, semente: sem + 1 })
}

/** O ramo amarrado, deitado para secar: os talos que se abrem nas duas pontas, as folhas, as flores e o barbante. */
export function ramo(c: ContextoDoMovel, cena: Cena, q: Ramo): void {
  const por = porNoLugar(c, cena, q)
  const { flores, talo, sem } = q
  const doTalo = liso(q.morto === true ? TALO_MORTO : TALO_SECO)
  const daFolha = liso(q.morto === true ? TALO_MORTO : FOLHA_SECA)
  flores.forEach((f, i) => {
    const fim = -talo * (0.8 + 0.2 * hash(i, sem, 741))
    por(cano(curvaDe([fim, -f.y * 0.42], [0, 0], [f.x, f.y]), 0.5, 0.42), doTalo, { tabua: 0, bisel: 0.4, contorno: 0.14, tom: 0.92 + 0.16 * hash(i, sem, 742), semente: sem + i, projeta: SOMBRA_BAIXA })
  })
  flores.forEach((f, i) => {
    const giro = Math.atan2(f.y, f.x) + (i % 2 === 0 ? 0.6 : -0.6)
    const [fx, fy] = [f.x * 0.55, f.y * 0.62 + (i % 2 === 0 ? 1 : -1)]
    por(elipseGirada(fx, fy, 2.5, 0.95, giro), daFolha, { tabua: 0, eixo: giro, bisel: 0.5, contorno: 0.16, tom: 0.92 + 0.2 * hash(i, sem, 743), semente: sem + 20 + i, projeta: { dist: 0.7, forca: 0.32, suave: 0.5 } })
  })
  flores.forEach((f, i) => florSeca(por, f, sem + 40 + i * 2))
  const grosso = 0.9 + flores.length * 0.22
  por(caixa(-1.5, -grosso, 1.3, grosso, 0.8), liso(BARBANTE), {
    tabua: 0,
    bisel: 0.7,
    contorno: 0.2,
    semente: sem + 70,
    projeta: { dist: 0.8, forca: 0.36, suave: 0.5 },
    textura: (u, _v, _x, _y, p, s) => { s[3] += Math.sin((u - p.su) * 6.4) * 0.12 },
  })
  por(cano(curvaDe([0, grosso - 0.4], [-0.6, grosso + 2.6], [2, grosso + 3.8]), 0.42, 0.34), liso(BARBANTE), { tabua: 0, bisel: 0.3, contorno: 0.16, semente: sem + 71, projeta: { dist: 0.6, forca: 0.3, suave: 0.4 } })
}

// ---------- o vapor ----------

export interface Vapor {
  /** De onde sai, até onde sobe (px) e a meia largura na ponta. */
  readonly x: number
  readonly y: number
  readonly sobe: number
  readonly largo: number
  /** Quanto ondula para os lados (px). */
  readonly onda: number
  readonly alfa: number
  readonly sem: number
}

/** O fio de vapor: sobe NA TELA em qualquer giro, abre e se desfaz. Sem contorno e sem sombra: é ar. */
export function fioDeVapor(c: ContextoDoMovel, cena: Cena, q: Vapor): void {
  const [ux, uy] = paraCimaNaTela(c.giro)
  const folga = q.onda + q.largo + 1
  const [ax, ay] = [q.x + ux * q.sobe, q.y + uy * q.sobe]
  const forma: Forma = {
    b: [Math.min(q.x, ax) - folga, Math.min(q.y, ay) - folga, Math.max(q.x, ax) + folga, Math.max(q.y, ay) + folga],
    d: () => -1,
  }
  const textura: Textura = (_u, _v, x, y, _p, s) => {
    const [dx, dy] = [x - q.x, y - q.y]
    const t = (dx * ux + dy * uy) / q.sobe
    if (t <= 0 || t >= 1) {
      s[5] = 0
      return
    }
    const de = -dx * uy + dy * ux
    const meio = q.onda * t ** 0.7 * Math.sin(t * 7.4 + q.sem) - q.onda * 0.12 * Math.sin(q.sem)
    const m = 0.7 + (q.largo - 0.7) * t
    const k = passoSuave(1, 0, Math.abs(de - meio) / m)
    s[4] = 0.8
    s[5] = q.alfa * k * passoSuave(0, 0.08, t) * passoSuave(1, 0.45, t) * (0.86 + ruido(x * 0.3, y * 0.3 + q.sem) * 0.5)
  }
  cena.partes.push(c.peca(forma, liso(VAPOR), { tabua: 0, bisel: 0, contorno: 0, textura, semente: q.sem }))
}
