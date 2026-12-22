/**
 * APOIO DO BALCÃO E DO FOGO DA TAVERNA (22/12/2026, família "Balcão e fogo da taverna" do item 16 do goal): o que o
 * balcão em L, o caldeirão solto, o assador de brasas e as panelas soltas dividem: a PANELA de ferro vista de cima (o
 * bojo, o beiço com o fio de luz, as alças e os pés), o CALDO que a enche, a CANECA de estanho, a COLHER de pau e a
 * sombra do que está em cima de um tampo.
 *
 * Panela vista de cima é um disco dentro de outro, e disco dentro de disco lê como prato, botão ou tampa de bueiro. O que
 * a tira daí, nesta ordem: o DEGRAU (o beiço sobe do bojo e faz sombra dos dois lados dele: no ferro, para fora, e no
 * caldo, para dentro), o ferro que VIRA para baixo na beira, com o lado da luz claro e o outro fundo, e o que quebra o
 * círculo (alças, pés, cabo, colher). O caldo nunca é chapado: ele roda, e a espuma junta de um lado só.
 *
 * O volume do ferro é pintado (`texDoBojo`), e não o chanfro do motor: o chanfro acende um aro fino, e bojo é curva larga.
 * A luz vem sempre de cima à esquerda da tela, em qualquer giro.
 */
import { hash, misturar, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { cadeia, dentroDe, elipse, poligono, type Forma, type Ponto } from './formas'
import { contato, ruido, SOMBRA_X, SOMBRA_Y, texturaDaClasse, type Cena, type MaterialDaPeca, type Peca, type Projecao, type Textura } from './motor'
import { levada, mancha, porNoLugar, type Lugar } from './apoioDosCaixotes'
import { coisaEm, type Posto } from './apoioDasMiudezasDeMesa'
import { claridade, liso, luzNaCoisa, tingir, traco } from './apoioDosLivrosEPapeis'
import { brilhar, ladoDaLuz } from './apoioDosComesEBebes'
import { emendadas, type Gota } from './apoioDoFogoEVela'
import { anelExato, passo } from './fossoDeArena'
import { desgirado, quartosDeVolta } from './varalDeBandeirinhas'

const VOLTA = Math.PI * 2

/** O escuro levantado do ferro e da fuligem: quase neutro, para a sombra da panela não virar chocolate. */
export const ESCURO_DA_PANELA: Rgb = [0x44, 0x42, 0x41]
const ESTANHO: MaterialDaPeca = { classe: 'metal', rgb: [0x9c, 0xa0, 0x9c] }
const ESPUMA_DA_CERVEJA: Rgb = [0xe4, 0xd8, 0xb8]
const CERVEJA: Rgb = [0x8a, 0x58, 0x30]
const CERVEJA_CLARA: Rgb = [0xcc, 0x94, 0x50]

/** O ponto a `raio` px do meio, no rumo `ang` (rad), desviado `de` px de través. */
export function noRaio([x, y]: Ponto, ang: number, raio: number, de = 0): Ponto {
  return [x + Math.cos(ang) * raio - Math.sin(ang) * de, y + Math.sin(ang) * raio + Math.cos(ang) * de]
}

// ---------- em cima do tampo ----------

const SOMBRA_NO_TAMPO: MaterialDaPeca = { classe: 'liso', rgb: [0x2c, 0x1f, 0x18] }

/** A peça girada e levada para o lugar; a textura continua lendo o ponto dela. */
function pecaLevada(p: Peca, lugar: Lugar): Peca {
  const { x: cx, y: cy, ang } = lugar
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  const tex = p.tex
  return {
    ...p,
    forma: levada(p.forma, lugar),
    dx: p.dx * co - p.dy * si,
    dy: p.dx * si + p.dy * co,
    eixo: p.eixo + ang,
    tex: tex === null ? null : (u, v, x, y, q, s, escala) => tex(u, v, (x - cx) * co + (y - cy) * si, (y - cy) * co - (x - cx) * si, q, s, escala),
  }
}

/**
 * Põe em cima do tampo, no lugar, o que foi desenhado em volta da origem como se estivesse no chão. A sombra do chão
 * ficaria embaixo do balcão: aqui ela vira uma mancha escura na madeira. O giro do lugar é pequeno (a coisa torta na
 * mesa): a luz de dentro dela não é refeita.
 */
export function noTampo(c: ContextoDoMovel, cena: Cena, lugar: Lugar, desenhar: (cena: Cena) => void): void {
  const solta: Cena = { partes: [], sombras: [] }
  desenhar(solta)
  const quartos = quartosDeVolta(c.giro)
  for (const s of solta.sombras) {
    const [x, y] = desgirado(SOMBRA_X * s.z, SOMBRA_Y * s.z, quartos)
    const suave = 2 * (s.suave ?? 0.8 + 0.09 * s.z)
    cena.partes.push(c.peca(levada(levada(s.forma, lugar), { x, y, ang: 0 }), SOMBRA_NO_TAMPO, { bisel: 0, contorno: 0, suave, alfa: s.forca ?? 0.3 }))
  }
  for (const p of solta.partes) cena.partes.push(pecaLevada(p, lugar))
}

// ---------- o ferro ----------

/** O fio de luz de um metal: a cor dele puxada para o claro, sem chegar ao branco. */
const fioDeLuz = (metal: MaterialDaPeca): Rgb => misturar(metal.rgb, [0xd6, 0xd6, 0xcc], 0.62)

/** Quanto o volume pintado entra no ferro: inteiro, o lado da sombra fechava em preto. */
const VOLUME_DO_FERRO = 0.66

/** O bojo visto de cima: plano até `alto` px do meio, e dali em diante virando para baixo até a `beira`. */
function texDoBojo(c: ContextoDoMovel, [x, y]: Ponto, alto: number, beira: number, metal: MaterialDaPeca): Textura {
  const luz = luzNaCoisa(c.giro, 0)
  const [lx, ly] = ladoDaLuz(c)
  const grao = texturaDaClasse(metal.classe)
  const claro = fioDeLuz(metal)
  return (u, v, px, py, p, s, escala) => {
    grao?.(u, v, px, py, p, s, escala)
    const dx = px - x
    const dy = py - y
    const longe = Math.sqrt(dx * dx + dy * dy) || 1e-6
    const q = Math.min(0.94, Math.max(0, (longe - alto) / (beira - alto)))
    const inc = q / Math.sqrt(1 - q * q)
    s[3] += VOLUME_DO_FERRO * claridade(luz, (-dx / longe) * inc, (-dy / longe) * inc)
    // O lustro do ferro velho: uma mancha larga e fosca do lado da luz, partida pelo ruído da fundição.
    const paraLuz = (dx * lx + dy * ly) / longe
    if (paraLuz <= 0.3) return
    const lustro = 1 - Math.min(1, Math.abs(q - 0.46) / 0.3)
    tingir(s, claro, 0.42 * lustro * passo(0.3, 0.95, paraLuz) * (0.8 + ruido(px * 0.5 + p.su, py * 0.5) * 0.9))
  }
}

export interface Panela {
  readonly meio: Ponto
  /** Os raios (px): o bojo, o beiço por fora e a boca. */
  readonly bojo: number
  readonly beico: number
  readonly boca: number
  /** A altura do beiço (px): é a sombra dela no chão. */
  readonly alta: number
  readonly metal: MaterialDaPeca
  readonly sem: number
}

/** O bojo, com a sombra dele no chão. As alças, os pés, o que vai dentro e o beiço vêm depois. */
export function bojoDaPanela(c: ContextoDoMovel, cena: Cena, q: Panela, projeta?: Projecao): void {
  const forma = elipse(q.meio[0], q.meio[1], q.bojo, q.bojo)
  // Uma sombra só, a da barriga: com a do beiço à parte, a vista 3/4 fazia dela outra coluna e tampava a boca.
  cena.sombras.push(contato(forma, 0.36), { forma, z: q.alta * 0.9, forca: 0.32 })
  cena.partes.push(c.peca(forma, q.metal, { tabua: 0, bisel: 0, contorno: 0.12, metal: 0, tom: 0.92, textura: texDoBojo(c, q.meio, q.boca, q.bojo * 1.02, q.metal), semente: q.sem, projeta }))
}

/** O beiço: o anel grosso, com o fio de luz na crista do lado da luz. `sobe`: o degrau dele até o caldo (px). */
export function beicoDaPanela(c: ContextoDoMovel, cena: Cena, q: Panela, sobe: number): void {
  const [x, y] = q.meio
  const grossa = q.beico - q.boca
  const [lx, ly] = ladoDaLuz(c)
  const claro = fioDeLuz(q.metal)
  const grao = texturaDaClasse(q.metal.classe)
  const textura: Textura = (u, v, px, py, p, s, escala) => {
    grao?.(u, v, px, py, p, s, escala)
    const dx = px - x
    const dy = py - y
    const longe = Math.sqrt(dx * dx + dy * dy) || 1e-6
    const paraLuz = (dx * lx + dy * ly) / longe
    const falha = 0.85 + ruido(px * 0.34 + p.su, py * 0.34) * 0.8
    // Do lado da luz o fio corre a crista por fora; do lado de lá, a quina de dentro.
    tingir(s, claro, 0.92 * falha * passo(-0.25, 0.6, paraLuz) * traco(longe - q.boca - grossa * 0.62, Math.max(0.3, grossa * 0.15), escala))
    tingir(s, claro, 0.5 * falha * passo(0.1, 0.8, -paraLuz) * traco(longe - q.boca - grossa * 0.26, Math.max(0.24, grossa * 0.1), escala))
  }
  cena.partes.push(c.peca(anelExato(x, y, q.boca, q.beico), q.metal, { tabua: 0, bisel: grossa * 0.5, contorno: 0.16, metal: 0.1, tom: 1.04, textura, semente: q.sem + 1, projeta: { dist: sobe, forca: 0.44, suave: 1.1 } }))
}

export interface Alca {
  /** O rumo dela (rad), a distância do pé e a da ponta até o meio da panela, a meia abertura e a grossura (px). */
  readonly ang: number
  readonly perto: number
  readonly longe: number
  readonly abre: number
  readonly r: number
}

/** Uma alça em U de lado: passa por cima do bojo e sobra para fora dele. */
export function alcaDeLado(c: ContextoDoMovel, cena: Cena, q: Panela, a: Alca, sem: number): void {
  const em = (raio: number, de: number): Ponto => noRaio(q.meio, a.ang, raio, de)
  const dobra = a.longe - a.perto
  const forma = cadeia([em(a.perto, -a.abre), em(a.perto + dobra * 0.62, -a.abre), em(a.longe - dobra * 0.08, -a.abre * 0.56), em(a.longe, 0), em(a.longe - dobra * 0.08, a.abre * 0.56), em(a.perto + dobra * 0.62, a.abre), em(a.perto, a.abre)], a.r)
  cena.sombras.push({ forma, z: q.alta * 0.74, forca: 0.28, suave: 1.4 })
  cena.partes.push(c.peca(forma, q.metal, { tabua: 0, bisel: a.r, contorno: 0.2, metal: 0.22, tom: 1.1, semente: sem, projeta: { dist: 2, forca: 0.42, suave: 1 } }))
}

/** A alça de arame de carregar, caída de um lado: o arco que sai de uma orelha e volta na outra. */
export function arameCaido(c: ContextoDoMovel, cena: Cena, q: Panela, ang: number, longe: number, r: number, sem: number): void {
  const PASSOS = 14
  const pontos = Array.from({ length: PASSOS + 1 }, (_, i): Ponto => {
    // Das duas orelhas (a um quarto de volta do rumo) até a ponta, o arco abre do beiço para fora.
    const t = i / PASSOS
    const abre = Math.sin(t * Math.PI)
    return noRaio(q.meio, ang + (t - 0.5) * Math.PI * 0.98, q.beico + (longe - q.beico) * abre ** 0.8)
  })
  const forma = cadeia(pontos, r)
  cena.sombras.push({ forma, z: q.alta * 0.5, forca: 0.26, suave: 1.2 })
  cena.partes.push(c.peca(forma, q.metal, { tabua: 0, bisel: r, contorno: 0.18, metal: 0.3, tom: 1.2, semente: sem, projeta: { dist: 1.6, forca: 0.4, suave: 0.8 } }))
  for (const [i, [px, py]] of [pontos[0], pontos[PASSOS]].entries()) {
    cena.partes.push(c.peca(elipse(px, py, r * 2, r * 2), q.metal, { tabua: 0, bisel: r * 1.1, contorno: 0.24, metal: 0.2, tom: 1.06, semente: sem + 1 + i, projeta: { dist: 1, forca: 0.36, suave: 0.6 } }))
  }
}

/** Os pés curtos, só com a ponta para fora do bojo. */
export function pesDaPanela(c: ContextoDoMovel, cena: Cena, q: Panela, rumos: readonly number[], sobra: number, r: number): void {
  rumos.forEach((ang, i) => {
    const forma = cadeia([noRaio(q.meio, ang, q.bojo * 0.8), noRaio(q.meio, ang, q.bojo + sobra - r)], r)
    cena.sombras.push(contato(forma, 0.36), { forma, z: q.alta * 0.2 })
    cena.partes.push(c.peca(forma, q.metal, { tabua: 0, bisel: r * 0.9, contorno: 0.24, metal: 0.08, tom: 0.84, semente: q.sem + 20 + i }))
  })
}

/** O fundo de uma panela vazia: a parede escura do lado da luz, clara do outro, e o fundo gasto. */
export function fundoVazio(c: ContextoDoMovel, cena: Cena, q: Panela, plano: number, sem: number): void {
  const [x, y] = q.meio
  const r = q.boca + 0.6
  const luz = luzNaCoisa(c.giro, 0)
  const grao = texturaDaClasse(q.metal.classe)
  const claro = fioDeLuz(q.metal)
  const textura: Textura = (u, v, px, py, p, s, escala) => {
    grao?.(u, v, px, py, p, s, escala)
    const dx = px - x
    const dy = py - y
    const longe = Math.sqrt(dx * dx + dy * dy) || 1e-6
    const t = longe / r
    // A parede sobe do fundo para o beiço: a conta do bojo ao contrário.
    const inc = 1.5 * passo(plano - 0.12, plano + 0.2, t)
    s[3] += 0.74 * claridade(luz, (dx / longe) * inc, (dy / longe) * inc) - 0.12
    if (t < plano) {
      // O fundo raspado de colher: riscos em arco, mais claros que a fuligem.
      const risco = ruido(longe * 1.7 + sem, Math.atan2(dy, dx) * 1.4 + sem)
      s[3] += 0.1 * passo(0.12, 0.34, risco) + ruido(px * 0.2 + sem, py * 0.2) * 0.2
    }
    tingir(s, claro, 0.34 * passo(plano + 0.04, plano + 0.1, t) * passo(plano + 0.2, plano + 0.1, t) * passo(-0.1, 0.8, -(dx * luz[0] + dy * luz[1]) / longe))
  }
  cena.partes.push(c.peca(elipse(x, y, r, r), q.metal, { tabua: 0, bisel: 0, contorno: 0, metal: 0, tom: 0.8, textura, semente: sem }))
}

// ---------- o caldo ----------

export interface Caldo {
  readonly cor: Rgb
  /** A volta clara, a bolha e a beira fina da poça. */
  readonly clara: Rgb
  readonly espuma: Rgb
  /** Quanto ele acende sozinho (0 a 1). */
  readonly aceso: number
}

export const CALDO_VERDE: Caldo = { cor: [0x6a, 0x93, 0x48], clara: [0xb7, 0xcf, 0x7a], espuma: [0xd2, 0xde, 0xa6], aceso: 0.34 }
export const CALDO_AZUL: Caldo = { cor: [0x3a, 0x74, 0xa4], clara: [0x9c, 0xd8, 0xe2], espuma: [0xcc, 0xe8, 0xea], aceso: 0.4 }
export const CALDO_DE_SOPA: Caldo = { cor: [0xb2, 0x78, 0x40], clara: [0xda, 0xa2, 0x50], espuma: [0xe4, 0xc0, 0x84], aceso: 0 }

/** Um disco de caldo: o meio e o raio (px). */
export interface Boca {
  readonly meio: Ponto
  readonly r: number
}

/** Como o caldo se mexe: rodando numa espiral de tantas voltas, em anéis que abrem do meio, ou parado. */
/** `centro`: de onde as voltas saem, em fração do raio; fora do meio, os anéis são onda de bolha que estourou, e não alvo. */
export type Mexido = { readonly jeito: 'espiral' | 'aneis'; readonly voltas: number; readonly fase: number; readonly centro?: Ponto } | { readonly jeito: 'parado' }

/** O caldo na boca da panela: mais claro onde ferve, fundo junto da parede, com as voltas pintadas a pincel. */
export function caldoNaBoca(c: ContextoDoMovel, cena: Cena, { meio: [x, y], r }: Boca, caldo: Caldo, mexido: Mexido, sem: number): void {
  const cheio = r + 0.6
  const [ox, oy] = mexido.jeito === 'parado' || mexido.centro === undefined ? [0, 0] : [mexido.centro[0] * r, mexido.centro[1] * r]
  const textura: Textura = (_u, _v, px, py, _p, s, escala) => {
    const dx = px - x
    const dy = py - y
    const longe = Math.sqrt(dx * dx + dy * dy)
    const t = longe / cheio
    const lento = ruido(px * 0.15 + sem, py * 0.15)
    s[3] += lento * 0.24 + ruido(px * 0.5, py * 0.5 + sem) * 0.07 - 0.2 * passo(0.66, 1, t)
    s[4] = caldo.aceso
    tingir(s, caldo.clara, 0.3 * passo(0.72, 0.1, t + lento * 0.5))
    if (mexido.jeito === 'parado') return
    // Quantas voltas até aqui: na espiral o ângulo entra na conta; nos anéis, não. O ruído entorta a mão.
    const ang = Math.atan2(dy - oy, dx - ox) / VOLTA
    const n = (Math.hypot(dx - ox, dy - oy) / cheio) * mexido.voltas + mexido.fase + lento * 0.34 - (mexido.jeito === 'espiral' ? ang : 0)
    const q = n - Math.round(n)
    const perto = (Math.abs(q) * cheio) / mexido.voltas
    // O fio engrossa e afina como pincelada, e some antes de encostar na parede.
    const mao = ruido(ang * 9 + sem * 3, Math.round(n) * 5.3 + sem)
    const falha = mexido.jeito === 'aneis' ? 0.8 * passo(-0.3, -0.08, mao) : 1
    const forca = passo(0.97, 0.74, t) * falha
    const meia = (0.62 + 0.5 * (1 - t)) * (1 + mao * 0.9)
    tingir(s, caldo.clara, 0.9 * forca * traco(perto, meia, escala))
    // O vale do lado de fora do fio: é ele que faz a volta ter altura.
    s[3] -= 0.17 * forca * passo(0.1, 0.24, q) * passo(0.5, 0.3, q)
  }
  cena.partes.push(c.peca(elipse(x, y, cheio, cheio), liso(caldo.cor), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

/** As bolhas: a redoma fina, clara na volta e do lado de lá da luz, com o ponto de luz. */
export function bolhas(c: ContextoDoMovel, cena: Cena, caldo: Caldo, lista: readonly Gota[], sem: number): void {
  const [lx, ly] = ladoDaLuz(c)
  lista.forEach(([x, y, r], i) => {
    const textura: Textura = (_u, _v, px, py, _p, s) => {
      const dx = (px - x) / r
      const dy = (py - y) / r
      const t = Math.sqrt(dx * dx + dy * dy)
      const deLa = -(dx * lx + dy * ly)
      tingir(s, caldo.clara, 0.85 * passo(0.45, 0.86, t) + 0.5 * passo(0.1, 0.8, deLa) * passo(0.2, 0.6, t))
      s[4] = caldo.aceso
      brilhar(s, 0.9 * passo(0.36, 0.16, Math.hypot(dx - lx * 0.42, dy - ly * 0.42)), caldo.espuma)
    }
    cena.partes.push(c.peca(elipse(x, y, r, r), liso(misturar(caldo.cor, caldo.clara, 0.22)), { tabua: 0, bisel: 0, contorno: 0.16, textura, semente: sem + i, projeta: { dist: r * 0.42, forca: 0.3, suave: 0.6 } }))
  })
}

/** A espuma: gotas emendadas numa massa só, com os montinhos fundidos e os furinhos. `dentro`: o que passa dela não aparece. */
export function espuma(c: ContextoDoMovel, cena: Cena, cor: Rgb, gotas: readonly Gota[], sem: number, dentro?: Forma, aceso = 0): void {
  const solta = emendadas(gotas, 1.5, 0.22, sem)
  const luz = luzNaCoisa(c.giro, 0)
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    // Cada gota empurra a inclinação pelo tanto que está perto. Com a luz da mais perto só, os vincos liam como couve-flor.
    let gx = 0
    let gy = 0
    let peso = 0.3
    for (const [x, y, r] of gotas) {
      const dx = (px - x) / r
      const dy = (py - y) / r
      const d = dx * dx + dy * dy
      if (d > 4) continue
      const w = Math.exp(-1.2 * d)
      gx -= dx * w
      gy -= dy * w
      peso += w
    }
    s[3] += Math.max(-0.2, Math.min(0.05, claridade(luz, (gx / peso) * 0.6, (gy / peso) * 0.6)))
    s[3] -= 0.09 * passo(0.3, 0.44, ruido(px * 1.3 + sem, py * 1.3))
    s[4] = aceso
  }
  cena.partes.push(c.peca(dentro === undefined ? solta : dentroDe(solta, dentro), liso(cor), { tabua: 0, bisel: 0, contorno: 0.1, textura, semente: sem, projeta: { dist: 0.9, forca: 0.26, suave: 0.8 } }))
}

/** As gotas da espuma encostada na parede da boca, do rumo `de` ao rumo `ate` (rad): gordas no meio, miúdas nas pontas. */
export function gotasNaBeira({ meio, r }: Boca, de: number, ate: number, n: number, gorda: number, sem: number): Gota[] {
  return Array.from({ length: n }, (_, i): Gota => {
    const t = (i + 0.5) / n
    const cheia = Math.sin(t * Math.PI)
    const raio = gorda * (0.42 + 0.58 * cheia) * (0.62 + 0.62 * hash(i, 1, sem))
    const [x, y] = noRaio(meio, de + (ate - de) * t + (hash(i, 2, sem) - 0.5) * 0.12, r - raio * (0.55 + 0.9 * hash(i, 3, sem) * cheia))
    return [x, y, raio]
  })
}

// ---------- o que boia na sopa ----------

export const CENOURA: Rgb = [0xcf, 0x80, 0x44]
export const BATATA: Rgb = [0xd3, 0xb7, 0x7c]
export const CARNE: Rgb = [0x84, 0x52, 0x3a]
const ERVA: Rgb = [0x7a, 0x8a, 0x4a]

/** Um pedaço na sopa: a cor, o lugar (rumo em graus e fração do raio da boca), os meios lados (px) e o giro (rad). */
export type PedacoNaSopa = readonly [Rgb, number, number, number, number, number]
/** As quinas de um pedaço cortado à faca, em meios lados. */
const QUINAS_DO_PEDACO: readonly Ponto[] = [[-1, -0.7], [-0.2, -1.05], [0.9, -0.85], [1.05, 0.3], [0.5, 1], [-0.7, 0.95]]

const naBoca = ({ meio, r }: Boca, graus: number, longe: number, ang: number): Lugar => {
  const [x, y] = noRaio(meio, (graus * Math.PI) / 180, r * longe)
  return { x, y, ang }
}

/** Um pedaço de quina gasta, boiando: a cara de cima clara e a sombra curta no caldo. */
export function pedacoNaSopa(c: ContextoDoMovel, cena: Cena, boca: Boca, [cor, graus, longe, a, b, ang]: PedacoNaSopa, sem: number): void {
  const forma = mancha(QUINAS_DO_PEDACO.map(([x, y], i): Ponto => [x * a * (0.88 + 0.24 * hash(i, 1, sem)), y * b * (0.88 + 0.24 * hash(i, 2, sem))]))
  porNoLugar(c, cena, naBoca(boca, graus, longe, ang))(forma, liso(cor), {
    tabua: 0,
    bisel: 0.9,
    contorno: 0.12,
    tom: 0.9,
    semente: sem,
    projeta: { dist: 0.8, forca: 0.34, suave: 0.8 },
    textura: (_u, _v, px, py, _p, s) => { s[3] += ruido(px * 0.5 + sem, py * 0.5) * 0.2 - 0.03 },
  })
}

/** Uma folhinha de erva: o rumo (graus), a fração do raio e o giro (rad). */
export type FolhaNaSopa = readonly [number, number, number]

export function folhaNaSopa(c: ContextoDoMovel, cena: Cena, boca: Boca, [graus, longe, ang]: FolhaNaSopa, sem: number): void {
  const forma = mancha([[-1.5, 0], [0, -0.75], [1.6, 0], [0, 0.75]])
  porNoLugar(c, cena, naBoca(boca, graus, longe, ang))(forma, liso(ERVA), { tabua: 0, bisel: 0.4, contorno: 0.1, semente: sem, projeta: { dist: 0.4, forca: 0.26, suave: 0.4 } })
}

/** O caldo que acende o beiço por dentro: um halo da cor dele, que morre no ferro. */
export function luzDoCaldo(c: ContextoDoMovel, cena: Cena, { meio: [x, y], r }: Boca, caldo: Caldo, longe: number, alfa: number, sem: number): void {
  const textura: Textura = (_u, _v, px, py, _p, s) => {
    s[4] = 1
    s[5] = alfa * passo(longe, 0, Math.sqrt((px - x) * (px - x) + (py - y) * (py - y)) - r)
  }
  cena.partes.push(c.peca(anelExato(x, y, r - 0.5, r + longe), liso(caldo.clara), { bisel: 0, contorno: 0, textura, semente: sem }))
}

// ---------- a caneca ----------

export interface Caneca {
  readonly x: number
  readonly y: number
  /** O raio do pé (px), o mais largo dela, e para onde vai a asa (rad). */
  readonly r: number
  readonly asa: number
  readonly dentro: 'espuma' | 'cerveja' | 'vazia'
  /** A altura (px), quando ela está no chão; no tampo a sombra é a projetada. */
  readonly alta?: number
  /** O metal escolhido, que entra misturado no estanho; ausente = o estanho puro. */
  readonly metal?: MaterialDaPeca
  readonly sem: number
}

/** Quanto do metal escolhido entra no estanho: o latão doura a caneca, e o ferro de partida só a envelhece. */
const LIGA_DO_ESTANHO = 0.24

/** O perfil da asa vista do alto: a tira grossa que sai da parede e arredonda na ponta (em raios). Com a ponta larga, lia como porca. */
const ASA_DA_CANECA: readonly Ponto[] = [[0.7, 0.4], [0.98, 0.31], [1.2, 0.27], [1.5, 0.27], [1.64, 0.22], [1.7, 0.1]]

/** A caneca de estanho: o pé largo, a parede que sobe afinando, a boca, o que tem dentro e a asa de um lado. */
export function canecaDeEstanho(c: ContextoDoMovel, cena: Cena, q: Caneca): void {
  const { x, y, r, asa, sem } = q
  const meio: Ponto = [x, y]
  const estanho: MaterialDaPeca = q.metal === undefined ? ESTANHO : { ...ESTANHO, rgb: misturar(ESTANHO.rgb, q.metal.rgb, LIGA_DO_ESTANHO) }
  const pega = poligono([...ASA_DA_CANECA.map(([ao, de]) => noRaio(meio, asa, ao * r, de * r)), ...[...ASA_DA_CANECA].reverse().map(([ao, de]) => noRaio(meio, asa, ao * r, -de * r))])
  const pe = elipse(x, y, r, r)
  if (q.alta !== undefined) cena.sombras.push(contato(pe, 0.34), { forma: pe, z: q.alta, forca: 0.32 }, { forma: pega, z: q.alta * 0.8, forca: 0.28 })
  const P = c.peca
  const L = cena.partes
  const naMesa: Projecao = { dist: r * 0.62, forca: 0.4, suave: 1.2 }
  L.push(P(pega, estanho, { tabua: 0, bisel: r * 0.2, contorno: 0.22, metal: 0.16, tom: 0.98, semente: sem, projeta: naMesa }))
  L.push(P(pe, estanho, { tabua: 0, bisel: 0, contorno: 0.18, metal: 0, tom: 0.94, textura: texDoBojo(c, meio, r * 0.66, r * 1.04, estanho), semente: sem + 1, projeta: naMesa }))
  const boca = r * 0.68
  if (q.dentro === 'vazia') fundoVazio(c, cena, { meio, bojo: r, beico: r * 0.86, boca, alta: 0, metal: estanho, sem }, 0.62, sem + 2)
  else cervejaNaCaneca(c, cena, meio, boca, sem + 2)
  beicoDaPanela(c, cena, { meio, bojo: r, beico: r * 0.86, boca, alta: 0, metal: estanho, sem: sem + 3 }, r * 0.24)
  if (q.dentro !== 'espuma') return
  // O colarinho junta de um lado e deixa ver a meia-lua de cerveja do outro: cheia até a beira, a espuma lia como ricota.
  const colarinho = noRaio(meio, asa + 2.5, boca * 0.22)
  const gotas: readonly Gota[] = [[...colarinho, boca * 0.6], ...Array.from({ length: 7 }, (_, i): Gota => [...noRaio(colarinho, asa + i * 0.9 + 0.3 * hash(i, 1, sem), boca * 0.46), boca * (0.28 + 0.14 * hash(i, 2, sem))])]
  espuma(c, cena, ESPUMA_DA_CERVEJA, gotas, sem + 6, elipse(x, y, boca + 0.3, boca + 0.3))
}

function cervejaNaCaneca(c: ContextoDoMovel, cena: Cena, [x, y]: Ponto, r: number, sem: number): void {
  const [lx, ly] = ladoDaLuz(c)
  const textura: Textura = (_u, _v, px, py, _p, s, escala) => {
    const dx = px - x
    const dy = py - y
    const longe = Math.sqrt(dx * dx + dy * dy) || 1e-6
    const paraLuz = (dx * lx + dy * ly) / longe
    tingir(s, CERVEJA_CLARA, 0.75 * passo(0.62, 0.95, longe / r) * passo(-0.4, 0.6, -paraLuz))
    s[3] += ruido(px * 0.5 + sem, py * 0.5) * 0.14
    brilhar(s, 0.7 * passo(0.55, 0.9, paraLuz) * traco(longe - r * 0.62, 0.4, escala), ESPUMA_DA_CERVEJA)
  }
  cena.partes.push(c.peca(elipse(x, y, r + 0.4, r + 0.4), liso(CERVEJA), { tabua: 0, bisel: 0, contorno: 0, textura, semente: sem }))
}

// ---------- a colher de pau ----------

/** O perfil da colher deitada, do cabo (-16) à ponta da concha (16): a distância ao longo e a meia largura (px). */
const PERFIL_DA_COLHER: readonly Ponto[] = [[-16, 0.7], [-15.4, 1.3], [-13, 1.42], [-6, 1.02], [2, 0.98], [5, 1.3], [7, 2.6], [9, 3.75], [11.4, 4.2], [13.6, 3.6], [15.2, 2.2], [16, 0.7]]

/** A colher de pau: o cabo comprido, mais grosso na ponta, e a concha cavada, manchada do caldo. */
export function colherDePau(c: ContextoDoMovel, cena: Cena, posto: Posto, pau: MaterialDaPeca, sem: number, alta = 2.6): void {
  const { por, sombra, luz, pintada } = coisaEm(c, cena, posto)
  const inteira = poligono([...PERFIL_DA_COLHER, ...[...PERFIL_DA_COLHER].reverse().map(([ao, de]): Ponto => [ao, -de])])
  sombra(inteira, alta, 0.36)
  const veio = texturaDaClasse(pau.classe)
  const textura: Textura = (u, v, x, y, p, s, escala) => {
    veio?.(u, v, x, y, p, s, escala)
    manchada(u, v, x, y, p, s, escala)
  }
  // A concha escureceu de tanto caldo; o cabo, onde a mão pega, ficou claro.
  const manchada = pintada((px, py, s) => {
    s[3] += 0.1 * passo(-6, -14, px) - 0.16 * passo(3, 10, px) + ruido(px * 0.4 + sem, py * 0.4) * 0.08
  })
  por(inteira, pau, { tabua: 0, bisel: 1.1, contorno: 0.24, textura, semente: sem, projeta: { dist: alta * 0.55, forca: 0.36, suave: 0.9 } })
  // A cova: a parede do lado da luz fica escura, a do outro clareia.
  const cova = pintada((px, py, s) => {
    const dx = (px - 11.3) / 3.6
    const dy = py / 2.9
    const t = Math.min(1, Math.sqrt(dx * dx + dy * dy))
    s[3] += Math.max(-0.4, Math.min(0.2, claridade(luz, dx * t * 1.2, dy * t * 1.2))) - 0.08
  })
  por(elipse(11.3, 0, 3.6, 2.9), pau, { tabua: 0, bisel: 0, contorno: 0.06, tom: 0.84, textura: cova, semente: sem + 1 })
}
