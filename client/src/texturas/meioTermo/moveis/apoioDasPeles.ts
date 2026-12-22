/**
 * AJUDANTE DAS PELES (22/12/2026): o contorno da pele aberta e o pelo dela.
 *
 * O PELO É PENTEADO MECHA POR MECHA, como quem pinta: cada mecha nasce na direção da espinha, corre para a beira e para
 * o rabo, tem a raiz escura e a ponta clara, e a de cima cobre a raiz da de baixo. Risco de ruído por cima de uma cor
 * lisa lia como madeira; camada de mechas lê como pelo até a 25% de zoom, porque a beira sai em pelinhos sozinha e a
 * passagem de um tom para o outro fica felpuda.
 *
 * As mechas são pintadas uma vez numa grade (a distância, a luz e o tom de cada ponto), e a peça inteira é uma só: são
 * centenas de mechas ao preço de uma leitura por pixel.
 */
import { hash, type Rgb } from '../../ruido'
import type { Forma, Ponto } from './formas'
import { ruido, type Textura } from './motor'
import { LUZ_X, LUZ_Y } from './apoioDosTapetes'

/** A curva fechada e mole que passa por todos os pontos (Catmull-Rom), em `passos` pedaços entre dois vizinhos. */
export function curvaFechada(pontos: readonly Ponto[], passos: number): Ponto[] {
  const n = pontos.length
  const curva: Ponto[] = []
  for (let i = 0; i < n; i += 1) {
    const a = pontos[(i + n - 1) % n]
    const b = pontos[i]
    const c = pontos[(i + 1) % n]
    const d = pontos[(i + 2) % n]
    for (let j = 0; j < passos; j += 1) {
      const t = j / passos
      const eixo = (k: 0 | 1): number => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)
      curva.push([eixo(0), eixo(1)])
    }
  }
  return curva
}

export interface Mecha {
  /** A raiz, em px. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai, em radianos. */
  readonly rumo: number
  readonly comprimento: number
  readonly largura: number
  /** Quanto a ponta sai de lado, em fração do comprimento. */
  readonly curva: number
  /** O degrau da escada de tons (0 = o primeiro). */
  readonly tom: number
  /** Um pouco mais clara ou mais escura que as vizinhas. */
  readonly luz: number
}

export interface Pente {
  /** A luz na raiz e na ponta da mecha. */
  readonly raiz: number
  readonly ponta: number
  /** Quanto o lado da mecha virado para a luz clareia. */
  readonly lombo: number
  /** De 0,2 (a ponta gorda da lã) a 1 (a ponta em agulha). */
  readonly fino: number
}

export interface Pelagem {
  readonly forma: Forma
  /** A luz e o tom do ponto, em `s`. */
  readonly textura: (escada: readonly Rgb[]) => Textura
}

const PASSO_DO_PENTE = 0.5
/** A distância de quem não tem mecha por perto (px). */
const LONGE = 9
/** Até onde da mecha a distância é medida (px): é o que a sombra mole dela lê. */
const FOLGA_DA_MECHA = 2
/** Em quantos degraus o afinar da mecha é guardado: a potência ponto a ponto era metade do tempo da pele. */
const DEGRAUS_DO_FINO = 48

/** O tom da pele por baixo do pelo é medido de quatro em quatro pontos da grade: só aparece entre duas mechas. */
const BLOCO_DO_TOM = 4

/** Penteia as mechas, na ordem da lista (a última fica por cima), sobre a pele `base`, que tem o tom do lugar. */
export function pentear(base: Forma, mechas: readonly Mecha[], pente: Pente, tomEm: TomDoLugar): Pelagem {
  let [bx0, by0, bx1, by1] = base.b
  for (const m of mechas) {
    bx0 = Math.min(bx0, m.x - m.comprimento)
    by0 = Math.min(by0, m.y - m.comprimento)
    bx1 = Math.max(bx1, m.x + m.comprimento)
    by1 = Math.max(by1, m.y + m.comprimento)
  }
  const x0 = bx0 - FOLGA_DA_MECHA
  const y0 = by0 - FOLGA_DA_MECHA
  const colunas = Math.ceil((bx1 + FOLGA_DA_MECHA - x0) / PASSO_DO_PENTE) + 2
  const linhas = Math.ceil((by1 + FOLGA_DA_MECHA - y0) / PASSO_DO_PENTE) + 2
  const distancia = new Float32Array(colunas * linhas).fill(LONGE)
  const luz = new Float32Array(colunas * linhas).fill(pente.raiz)
  const tom = new Float32Array(colunas * linhas)
  for (let j = 0; j < linhas; j += BLOCO_DO_TOM) {
    for (let i = 0; i < colunas; i += BLOCO_DO_TOM) {
      const t = tomEm(x0 + (i + BLOCO_DO_TOM / 2) * PASSO_DO_PENTE, y0 + (j + BLOCO_DO_TOM / 2) * PASSO_DO_PENTE, 0.5)
      for (let q = j; q < Math.min(linhas, j + BLOCO_DO_TOM); q += 1) tom.fill(t, q * colunas + i, q * colunas + Math.min(colunas, i + BLOCO_DO_TOM))
    }
  }

  const fino = Float32Array.from({ length: DEGRAUS_DO_FINO + 1 }, (_, i) => (1 - i / DEGRAUS_DO_FINO) ** pente.fino)
  for (const m of mechas) {
    const co = Math.cos(m.rumo)
    const si = Math.sin(m.rumo)
    const L = m.comprimento
    const meia = m.largura / 2
    const px = m.x + co * L - si * m.curva * L
    const py = m.y + si * L + co * m.curva * L
    const i0 = Math.max(0, Math.floor((Math.min(m.x, px) - meia - FOLGA_DA_MECHA - x0) / PASSO_DO_PENTE))
    const i1 = Math.min(colunas - 1, Math.ceil((Math.max(m.x, px) + meia + FOLGA_DA_MECHA - x0) / PASSO_DO_PENTE))
    const j0 = Math.max(0, Math.floor((Math.min(m.y, py) - meia - FOLGA_DA_MECHA - y0) / PASSO_DO_PENTE))
    const j1 = Math.min(linhas - 1, Math.ceil((Math.max(m.y, py) + meia + FOLGA_DA_MECHA - y0) / PASSO_DO_PENTE))
    // Quanto o lado de e > 0 da mecha olha para a luz.
    const paraALuz = -si * LUZ_X + co * LUZ_Y
    for (let j = j0; j <= j1; j += 1) {
      const dy = y0 + j * PASSO_DO_PENTE - m.y
      for (let i = i0; i <= i1; i += 1) {
        const dx = x0 + i * PASSO_DO_PENTE - m.x
        const u = dx * co + dy * si
        const t = u / L
        const e = -dx * si + dy * co - m.curva * L * t * t * (t > 0 ? 1 : 0)
        if (e > meia + FOLGA_DA_MECHA || e < -meia - FOLGA_DA_MECHA) continue
        let d: number
        if (t <= 0) d = Math.hypot(u, e) - meia
        else if (t >= 1) d = Math.hypot(u - L, e)
        else d = Math.abs(e) - meia * fino[(t * DEGRAUS_DO_FINO) | 0]
        const k = j * colunas + i
        if (d < distancia[k]) distancia[k] = d
        const cobertura = 0.5 - d / PASSO_DO_PENTE
        if (cobertura <= 0) continue
        const q = cobertura > 1 ? 1 : cobertura
        const claro = m.luz + pente.raiz + (pente.ponta - pente.raiz) * Math.min(1, Math.max(0, t) * 1.25) + (e / meia) * paraALuz * pente.lombo
        luz[k] += (claro - luz[k]) * q
        tom[k] += (m.tom - tom[k]) * q
      }
    }
  }

  const ler = (grade: Float32Array, x: number, y: number, fora: number): number => {
    const u = (x - x0) / PASSO_DO_PENTE
    const v = (y - y0) / PASSO_DO_PENTE
    const i = Math.floor(u)
    const j = Math.floor(v)
    if (i < 0 || j < 0 || i >= colunas - 1 || j >= linhas - 1) return fora
    const fu = u - i
    const fv = v - j
    const k = j * colunas + i
    return (grade[k] * (1 - fu) + grade[k + 1] * fu) * (1 - fv) + (grade[k + colunas] * (1 - fu) + grade[k + colunas + 1] * fu) * fv
  }

  return {
    forma: { b: [bx0, by0, bx1, by1], d: (x, y) => Math.min(base.d(x, y), ler(distancia, x, y, LONGE)) },
    textura: (escada) => (_u, _v, x, y, _p, s) => {
      const t = Math.min(escada.length - 1, Math.max(0, ler(tom, x, y, 0)))
      const i = Math.min(escada.length - 2, Math.floor(t))
      const f = t - i
      for (let c = 0; c < 3; c += 1) s[c] = escada[i][c] + (escada[i + 1][c] - escada[i][c]) * f
      s[3] += ler(luz, x, y, 0)
    },
  }
}

/** O degrau da escada de tons num lugar da pele; `sorte` (0 a 1) deixa cada mecha sair um pouco para lá ou para cá. */
export type TomDoLugar = (x: number, y: number, sorte: number) => number

export interface Pelo {
  /** O espaço entre duas raízes (px). */
  readonly passo: number
  /** O comprimento de uma mecha, do menor ao maior (px), e a largura (px). */
  readonly curto: number
  readonly comprido: number
  readonly largura: number
  /** Quanto o pelo sai da beira da pele, do que sai menos ao que sai mais (px). */
  readonly paraFora: readonly [number, number]
  /** Quanto o rumo e a luz variam de uma mecha para a outra. */
  readonly despenteado: number
  readonly variacao: number
  /** Quanto a luz muda de um punhado de mechas para o outro: é o que dá corpo ao pelo alto. */
  readonly punhado: number
  /** Quanto a ponta vira de lado. */
  readonly curva: number
  readonly semente: number
}

/** Até que distância da beira (px) o pelo já aponta para fora dela. */
const PERTO_DA_BEIRA = 9
/** O passo da diferença que diz para onde a beira olha (px). */
const PASSO_DA_NORMAL = 1.5
/** Quantos punhados cabem num px: um a cada nove. */
const PUNHADO = 0.11
/** Até esta distância da beira (px) o pelo é o dobro: com um fio aqui e outro ali a beira lia como espinho de cacto. */
const BEIRA_CERRADA = 4.2

/**
 * As mechas de uma pele com a espinha deitada em y = 0 e o rabo à direita: do meio para fora e para trás, e, perto da
 * beira, para fora dela. Saem na ordem de pintar: a de cima é a que está mais perto da cabeça e da espinha.
 */
export function plantarMechas(base: Forma, pelo: Pelo, tomEm: TomDoLugar): Mecha[] {
  const mechas: (Mecha & { readonly ordem: number })[] = []
  const [x0, y0, x1, y1] = base.b
  const colunas = Math.ceil((x1 - x0) / pelo.passo)
  const linhas = Math.ceil((y1 - y0) / pelo.passo)
  const plantar = (i: number, j: number, vez: number): void => {
    const sorte = (n: number): number => hash(i, j, pelo.semente + n + vez * 31)
    const x = x0 + (i + (sorte(1) - 0.5) * 0.9 + (j % 2) * 0.5) * pelo.passo
    const y = y0 + (j + (sorte(2) - 0.5) * 0.9) * pelo.passo
    const d = base.d(x, y)
    if (d > -0.8 || (vez === 1 && d < -BEIRA_CERRADA)) return
    const gx = base.d(x + PASSO_DA_NORMAL, y) - base.d(x - PASSO_DA_NORMAL, y)
    const gy = base.d(x, y + PASSO_DA_NORMAL) - base.d(x, y - PASSO_DA_NORMAL)
    const g = Math.hypot(gx, gy) || 1
    const beira = Math.max(0, 1 + d / PERTO_DA_BEIRA)
    const fluxoY = Math.max(-1, Math.min(1, y / 7))
    const vx = 0.75 * (1 - beira * 0.55) + (gx / g) * beira * 1.5
    const vy = fluxoY * (1 - beira) + (gy / g) * beira * 1.5
    mechas.push({
      x,
      y,
      rumo: Math.atan2(vy, vx) + (sorte(3) - 0.5) * pelo.despenteado,
      comprimento: Math.min(pelo.curto + (pelo.comprido - pelo.curto) * sorte(4), pelo.paraFora[0] + (pelo.paraFora[1] - pelo.paraFora[0]) * sorte(10) - d),
      largura: pelo.largura * (0.8 + 0.4 * sorte(5)),
      curva: (sorte(6) - 0.5) * pelo.curva,
      tom: tomEm(x, y, sorte(7)),
      luz: (sorte(8) - 0.5) * pelo.variacao + ruido(x * PUNHADO + pelo.semente, y * PUNHADO) * pelo.punhado,
      ordem: x * 0.6 + Math.abs(y) + (sorte(9) - 0.5) * 3,
    })
  }
  for (let j = 0; j <= linhas; j += 1) {
    for (let i = 0; i <= colunas; i += 1) {
      plantar(i, j, 0)
      plantar(i, j, 1)
    }
  }
  return mechas.sort((a, b) => b.ordem - a.ordem)
}
