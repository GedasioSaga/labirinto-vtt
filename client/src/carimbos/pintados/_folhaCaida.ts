/**
 * A FOLHA CAÍDA vista de cima (não é carimbo): a folha solta no chão, uma a uma, de `folhaAvulsa.ts` e `anelDeFolhas.ts`.
 *
 * A de `_folha.ts` é para massa, a copa e o capim, onde uma encosta na outra; sozinha no chão ela lia como semente. O que
 * faz a solta ler como folha a 64 px por casa são quatro coisas: o talo, a ponta que afina, as duas metades em dois tons
 * da mesma cor e a sombra que se afasta para o lado da ponta, porque folha seca pousa pelo talo e fica com a ponta no ar.
 *
 * Dois feitios: a GOTA e a RECORTADA, de três ou cinco pontas. A metade que olha para a luz é sempre a clara, em qualquer
 * rumo: com a nervura apontada para a própria luz as duas metades sairiam no mesmo tom e a folha viraria uma mancha.
 */
import { misturar, rgb, type Rgb } from '../../texturas/ruido'
import { poligono, type Forma, type Ponto } from '../../texturas/meioTermo/moveis/formas'
import { ruido, type Cena, type Textura } from '../../texturas/meioTermo/moveis/motor'
import { LUZ_X, LUZ_Y } from './_folha'
import type { ContextoDoCarimbo } from './pintura'

/** Os três tons de uma folha: a metade na luz, a outra, e a beira. */
export interface CorDaFolha {
  readonly claro: Rgb
  readonly escuro: Rgb
  readonly beira: Rgb
}

export function corDaFolha(claro: string, escuro: string, beira: string): CorDaFolha {
  return { claro: rgb(claro), escuro: rgb(escuro), beira: rgb(beira) }
}

export type Feitio = 'gota' | 'tres' | 'cinco'
type Recortada = Exclude<Feitio, 'gota'>

export interface FolhaCaida {
  readonly feitio: Feitio
  /** O meio da folha, em px do protótipo. */
  readonly x: number
  readonly y: number
  /** Para onde a ponta vai, em radianos. */
  readonly rumo: number
  /** Do pé à ponta, sem o talo. */
  readonly comprimento: number
  readonly largura: number
  /** Quanto a ponta sai de lado, em fração do comprimento. */
  readonly curva: number
  /** De -0,4 a 0,4: quanto a folha está tombada para um lado, e por isso uma metade aparece mais estreita que a outra. */
  readonly tomba: number
  readonly semente: number
}

/** O pé da folha fica a esta fração do comprimento, para trás do meio. */
const PE = 0.46

interface Eixo {
  readonly co: number
  readonly si: number
  /** O pé da folha. */
  readonly px: number
  readonly py: number
}

function eixoDa(f: FolhaCaida): Eixo {
  const co = Math.cos(f.rumo)
  const si = Math.sin(f.rumo)
  return { co, si, px: f.x - co * f.comprimento * PE, py: f.y - si * f.comprimento * PE }
}

// ---------- a gota ----------

/** Quanto a ponta da gota afina: 0 = reta. */
const AFINA = 0.52
/** O pé da gota, de redondo a em cunha. A folha larga tem o pé redondo e a estreita, em cunha: são duas árvores. */
const PE_REDONDO = 0.5
const PE_EM_CUNHA = 0.84
/** Largura sobre comprimento a partir da qual o pé é todo redondo, e quanto abaixo dela ele já é todo em cunha. */
const LARGA = 0.66
const ATE_A_ESTREITA = 0.2
const PASSOS_DA_NORMA = 24
/** A inclinação da beira entra na conta da distância só até aqui: no pé redondo ela é infinita. */
const INCLINACAO_MAXIMA = 1.8
/** O quanto a beira ondula, em fração da largura, e quantas ondas cabem nela. */
const ONDA = 0.16
const ONDAS = 3.4
const PASSOS_DA_CAIXA = 9

/** Mais larga entre um quarto e um terço do comprimento, ponta fina. */
function formaDaGota(f: FolhaCaida): Forma {
  const { co, si, px, py } = eixoDa(f)
  const L = f.comprimento
  const pe = PE_REDONDO + (PE_EM_CUNHA - PE_REDONDO) * limitar01((LARGA - f.largura / L) / ATE_A_ESTREITA)
  const perfil = (t: number): number => t ** pe * (1 - t) * (1 - AFINA * t)
  // Dividido pelo maior valor do perfil, a largura pedida é a largura de verdade.
  let maior = 0
  for (let i = 1; i < PASSOS_DA_NORMA; i += 1) maior = Math.max(maior, perfil(i / PASSOS_DA_NORMA))
  const M = f.largura / 2 / maior
  const meia = (t: number, lado: number): number => M * (1 + lado * f.tomba) * perfil(t) * (1 + ONDA * ruido(t * ONDAS + f.semente * 3.7, lado * 4.3))
  let x0 = Infinity
  let y0 = Infinity
  let x1 = -Infinity
  let y1 = -Infinity
  for (let i = 0; i <= PASSOS_DA_CAIXA; i += 1) {
    const t = i / PASSOS_DA_CAIXA
    for (const lado of [-1, 1]) {
      const v = f.curva * L * t * t + lado * (meia(t, lado) * 1.08 + 0.3)
      const x = px + t * L * co - v * si
      const y = py + t * L * si + v * co
      x0 = Math.min(x0, x)
      y0 = Math.min(y0, y)
      x1 = Math.max(x1, x)
      y1 = Math.max(y1, y)
    }
  }
  return {
    b: [x0, y0, x1, y1],
    d(x, y) {
      const dx = x - px
      const dy = y - py
      const u = dx * co + dy * si
      const v = -dx * si + dy * co
      if (u <= 0) return Math.hypot(u, v)
      if (u >= L) return Math.hypot(u - L, v - f.curva * L)
      const t = u / L
      const e = v - f.curva * L * t * t
      const lado = e >= 0 ? 1 : -1
      const w = meia(t, lado)
      const m = Math.min(INCLINACAO_MAXIMA, Math.abs(2 * f.curva * t - (lado * w * (pe / t - 1 / (1 - t) - AFINA / (1 - AFINA * t))) / L))
      return (Math.abs(e) - w) / Math.sqrt(1 + m * m)
    },
  }
}

// ---------- a recortada ----------

/** Um lobo, a partir do pé da folha: o rumo e o comprimento dele, e o ombro de cada lado (a que altura do lobo, e quão largo). */
interface Lobo {
  readonly rumo: number
  readonly comprimento: number
  /** O ombro virado para a nervura do meio; o lobo do meio não tem este, só o de fora, dos dois lados. */
  readonly dentro: Ponto
  readonly fora: Ponto
  /** O fundo do vão entre este lobo e o seguinte: distância e rumo a partir do pé. */
  readonly vao: Ponto
}

/** Metade da folha, da nervura do meio para o lado, em frações do comprimento. O ombro cheio com a ponta fina é o que a separa de uma estrela. */
const LOBOS: Readonly<Record<Recortada, readonly Lobo[]>> = {
  cinco: [
    { rumo: 0, comprimento: 1, dentro: [0, 0], fora: [0.66, 0.18], vao: [0.44, 0.39] },
    { rumo: 0.82, comprimento: 0.9, dentro: [0.6, 0.12], fora: [0.52, 0.15], vao: [0.36, 1.26] },
    { rumo: 1.72, comprimento: 0.64, dentro: [0.38, 0.07], fora: [0.24, 0.13], vao: [0.06, 2.6] },
  ],
  tres: [
    { rumo: 0, comprimento: 1, dentro: [0, 0], fora: [0.62, 0.21], vao: [0.46, 0.46] },
    { rumo: 0.94, comprimento: 0.86, dentro: [0.56, 0.12], fora: [0.36, 0.2], vao: [0.07, 2.4] },
  ],
}
/** A largura do recorte acima, para a largura pedida ser a largura de verdade. */
const LARGURA_DO_RECORTE = 1.24
/** As pontas saem levemente arredondadas (px). */
const CANTO = 0.3
/** Quanto o rumo (radianos) e o comprimento (fração) de um lobo do lado variam de uma folha para a outra. */
const VARIA_O_RUMO = 0.34
const VARIA_O_COMPRIMENTO = 0.36

/** Os lobos de um lado, sorteados. O sorteio é do lobo inteiro: ponto a ponto, as pontas saíam cortadas reto. */
function lobosDoLado(f: FolhaCaida, feitio: Recortada, lado: number): Lobo[] {
  return LOBOS[feitio].map((l, i) => {
    if (i === 0) return l
    const cresce = 1 + VARIA_O_COMPRIMENTO * ruido(i * 2.7 + f.semente * 5.31, lado * 7.1 + 6.6)
    return { ...l, rumo: l.rumo + VARIA_O_RUMO * ruido(i * 2.7 + f.semente * 5.31, lado * 7.1 + 3.3), comprimento: l.comprimento * cresce, dentro: [l.dentro[0] * cresce, l.dentro[1]], fora: [l.fora[0] * cresce, l.fora[1]] }
  })
}

function formaRecortada(f: FolhaCaida, feitio: Recortada): Forma {
  const { co, si, px, py } = eixoDa(f)
  const L = f.comprimento
  const K = f.largura / LARGURA_DO_RECORTE
  const noChao = (u: number, v: number, lado: number): Ponto => {
    const a = u * L
    const b = lado * v * K * (1 + lado * f.tomba) + f.curva * L * u * u
    return [px + a * co - b * si, py + a * si + b * co]
  }
  const metade = (lado: number): Ponto[] =>
    lobosDoLado(f, feitio, lado).flatMap((l, i) => {
      const cr = Math.cos(l.rumo)
      const sr = Math.sin(l.rumo)
      const doLobo = (longe: number, desvio: number): Ponto => noChao(cr * longe - sr * desvio, sr * longe + cr * desvio, lado)
      const [longe, fundo] = l.vao
      const pontos: Ponto[] = [doLobo(...l.fora), noChao(Math.cos(fundo) * longe, Math.sin(fundo) * longe, lado)]
      return i === 0 ? pontos : [doLobo(l.dentro[0], -l.dentro[1]), doLobo(l.comprimento, 0), ...pontos]
    })
  const miolo = poligono([noChao(1, 0, 1), ...metade(1), ...metade(-1).reverse()])
  const [x0, y0, x1, y1] = miolo.b
  return { b: [x0 - CANTO, y0 - CANTO, x1 + CANTO, y1 + CANTO], d: (x, y) => miolo.d(x, y) - CANTO }
}

function formaDaCaida(f: FolhaCaida): Forma {
  return f.feitio === 'gota' ? formaDaGota(f) : formaRecortada(f, f.feitio)
}

// ---------- a cor ----------

/** O mínimo de diferença entre as duas metades, mesmo com a nervura apontada para a luz. */
const VIRADA_MINIMA = 0.74
/** Meia largura, em px, da passagem entre as duas metades. */
const MEIA_DA_DOBRA = 0.5
/** Quanto a dobra de cada lobo soma à da folha inteira. */
const DOBRA_DO_LOBO = 0.22
/** Meia largura da nervura (px), quanto dela puxa para a beira e de quantos em quantos px sai uma de lado, na gota. */
const MEIA_DA_NERVURA = 0.55
const FORCA_DA_NERVURA = 0.45
const PASSO_DA_NERVURA = 2.4
/** Quanto a ponta e a margem puxam para o tom da beira, em manchas. */
const FORCA_DA_IDADE = 0.42

/** Quanto o lado de v > 0 de uma nervura no rumo `rumo` olha para a luz, nunca perto de zero. */
function virada(rumo: number): number {
  const p = -Math.sin(rumo) * LUZ_X + Math.cos(rumo) * LUZ_Y
  return Math.sign(p || 1) * Math.max(VIRADA_MINIMA, Math.abs(p))
}

function ladoSuave(e: number): number {
  return e > MEIA_DA_DOBRA ? 1 : e < -MEIA_DA_DOBRA ? -1 : e / MEIA_DA_DOBRA
}

function risco(e: number, meia: number): number {
  const k = 1 - Math.abs(e) / meia
  return k > 0 ? k : 0
}

function limitar01(t: number): number {
  return t < 0 ? 0 : t > 1 ? 1 : t
}

/** O que a pintura precisa saber de um ponto: a claridade (0 a 1), o quanto é nervura e o quanto está perto da margem. */
type LerPonto = (u: number, v: number) => void
const PONTO = { claridade: 0, nervura: 0, margem: 0 }

function lerGota(f: FolhaCaida, doMeio: number): LerPonto {
  const M = f.largura / 2
  return (u, v) => {
    const longe = Math.abs(v)
    const fase = (u - longe * 0.85) / PASSO_DA_NERVURA
    PONTO.claridade = 0.5 + 0.5 * ladoSuave(v) * doMeio
    PONTO.nervura = Math.max(risco(v, MEIA_DA_NERVURA), 0.7 * risco((fase - Math.round(fase)) * PASSO_DA_NERVURA, 0.5))
    PONTO.margem = Math.max(longe / M, u / f.comprimento)
  }
}

function lerRecortada(f: FolhaCaida, feitio: Recortada, doMeio: number): LerPonto {
  const L = f.comprimento
  const K = f.largura / LARGURA_DO_RECORTE
  const doLado = (lado: number): { readonly rumo: number; readonly ate: number; readonly luz: number }[] =>
    lobosDoLado(f, feitio, lado).map((l, i, todos) => ({ rumo: l.rumo, ate: i === todos.length - 1 ? Math.PI : l.vao[1], luz: i === 0 ? 0 : lado * virada(f.rumo + lado * l.rumo) }))
  const direita = doLado(1)
  const esquerda = doLado(-1)
  return (u, v) => {
    const lobos = v >= 0 ? direita : esquerda
    const un = u / L
    const vn = Math.abs(v) / (K * (1 + (v >= 0 ? f.tomba : -f.tomba)))
    const angulo = Math.atan2(vn, un)
    const longe = Math.sqrt(un * un + vn * vn)
    let i = 0
    while (angulo > lobos[i].ate) i += 1
    const e = longe * L * Math.sin(angulo - lobos[i].rumo)
    PONTO.claridade = 0.5 + 0.5 * ladoSuave(v) * doMeio + DOBRA_DO_LOBO * ladoSuave(e) * lobos[i].luz
    PONTO.nervura = Math.max(risco(v, MEIA_DA_NERVURA), longe < 0.72 ? 0.8 * risco(e, MEIA_DA_NERVURA) : 0)
    PONTO.margem = longe
  }
}

/** Os dois tons das metades, a margem que envelhece em manchas e as nervuras no tom da beira. */
function texturaDaCaida(f: FolhaCaida, cor: CorDaFolha): Textura {
  const { co, si, px, py } = eixoDa(f)
  const L = f.comprimento
  const doMeio = virada(f.rumo)
  const ler = f.feitio === 'gota' ? lerGota(f, doMeio) : lerRecortada(f, f.feitio, doMeio)
  return (_u, _v, x, y, p, s) => {
    const dx = x - px
    const dy = y - py
    const u = dx * co + dy * si
    ler(u, -dx * si + dy * co - (f.curva * u * u) / L)
    const k = limitar01(PONTO.claridade)
    const idade = limitar01((PONTO.margem - 0.5) * 1.5 + ruido(x * 0.28 + p.su, y * 0.28 + p.sv) * 0.9) * FORCA_DA_IDADE
    const some = 1 - 0.7 * limitar01(u / L)
    const fundo = Math.max(idade, PONTO.nervura * FORCA_DA_NERVURA * some)
    for (let c = 0; c < 3; c += 1) {
      const tom = cor.escuro[c] + (cor.claro[c] - cor.escuro[c]) * k
      s[c] = tom + (cor.beira[c] - tom) * fundo
    }
    s[3] += ruido(x * 0.5 + p.sv, y * 0.5 + p.su) * 0.07
  }
}

// ---------- o talo e a sombra ----------

const PEDACOS_DO_TALO = 4
/** O raio do talo (px): fino no meio, um nada mais grosso no pé da folha e na ponta que se soltou do galho. */
const RAIO_DO_TALO = 0.3
const NO_DO_TALO = 0.1
/** O tom do talo: a beira da folha puxada para a madeira. Entra na paleta de quem usa a folha. */
export const LENHO: Rgb = rgb('#6d4a36')

/** O talo, do pé da folha para trás, com a curva dele. */
function formaDoTalo(f: FolhaCaida, comprido: number, curva: number): Forma {
  const { px, py } = eixoDa(f)
  const X: number[] = []
  const Y: number[] = []
  for (let i = 0; i <= PEDACOS_DO_TALO; i += 1) {
    const t = i / PEDACOS_DO_TALO
    const rumo = f.rumo + Math.PI + curva * t
    X.push(px + Math.cos(rumo) * comprido * t)
    Y.push(py + Math.sin(rumo) * comprido * t)
  }
  const folga = RAIO_DO_TALO + NO_DO_TALO
  return {
    b: [Math.min(...X) - folga, Math.min(...Y) - folga, Math.max(...X) + folga, Math.max(...Y) + folga],
    d(x, y) {
      let menor = Infinity
      for (let i = 0; i < PEDACOS_DO_TALO; i += 1) {
        const dx = X[i + 1] - X[i]
        const dy = Y[i + 1] - Y[i]
        const wx = x - X[i]
        const wy = y - Y[i]
        const h = limitar01((wx * dx + wy * dy) / (dx * dx + dy * dy))
        const meio = ((i + h) / PEDACOS_DO_TALO) * 2 - 1
        menor = Math.min(menor, Math.hypot(wx - dx * h, wy - dy * h) - RAIO_DO_TALO - NO_DO_TALO * meio * meio)
      }
      return menor
    },
  }
}

/** Quanto do afastamento a sombra já tem no pé da folha. */
const SOMBRA_NO_PE = 0.25

/** A sombra de uma folha pousada pelo pé: quase nenhuma ali, `alto` px de afastamento na ponta. */
function sombraDaPonta(f: FolhaCaida, forma: Forma, alto: number): Forma {
  const { co, si, px, py } = eixoDa(f)
  const ax = -LUZ_X * alto
  const ay = -LUZ_Y * alto
  const [x0, y0, x1, y1] = forma.b
  return {
    b: [x0, y0, x1 + ax, y1 + ay],
    d(x, y) {
      const k = SOMBRA_NO_PE + (1 - SOMBRA_NO_PE) * limitar01(((x - px) * co + (y - py) * si) / f.comprimento)
      return forma.d(x - ax * k, y - ay * k)
    },
  }
}

export interface PinturaDaCaida {
  /** Quantos px a sombra da ponta se afasta: a folha encrespada mais, a molhada menos. */
  readonly alto?: number
  /** O talo, em frações do comprimento; 0 = sem talo. */
  readonly talo?: number
  readonly curvaDoTalo?: number
}

/** Põe a folha na cena com o talo e a sombra dela, por cima do que já está lá. */
export function porFolhaCaida(c: ContextoDoCarimbo, cena: Cena, f: FolhaCaida, cor: CorDaFolha, o: PinturaDaCaida = {}): void {
  const { alto = 2, talo = 0.34, curvaDoTalo = 0.45 } = o
  const forma = formaDaCaida(f)
  if (talo > 0) {
    const doTalo = formaDoTalo(f, talo * f.comprimento, curvaDoTalo)
    cena.sombras.push({ forma: doTalo, z: 1.4, suave: 0.6, forca: 0.2 })
    cena.partes.push(c.peca(doTalo, { classe: 'liso', rgb: misturar(cor.beira, LENHO, 0.4) }, { bisel: 0.3, contorno: 0, semente: f.semente + 500 }))
  }
  cena.sombras.push({ forma: sombraDaPonta(f, forma, alto), z: 0, suave: 1, forca: 0.3 })
  cena.partes.push(c.peca(forma, { classe: 'folha', rgb: cor.claro }, { textura: texturaDaCaida(f, cor), bisel: 0.6, contorno: 0.17, semente: f.semente, projeta: { dist: 1.6, forca: 0.28, suave: 1.1 } }))
}
