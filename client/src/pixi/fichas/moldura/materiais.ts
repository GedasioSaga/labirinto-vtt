import type { IdDaMoldura } from '../../../types/mapa/visualDasFichas'

/**
 * OS OITO MATERIAIS DA MOLDURA (22/12/2026, item 33). Cada um diz, para um ponto da faixa do aro, a altura, a cor e o brilho
 * dali; a luz é uma só e mora em `pintura.ts`. Puro e sem sorteio: o mesmo ponto dá sempre o mesmo valor, e a moldura sai
 * igual no mestre, no jogador e na miniatura do menu.
 *
 * As medidas são em larguras da faixa: `b` vai de -0,5 (a beira de dentro) a 0,5 (a de fora) e `s` anda pelo aro a partir
 * do alto, no sentido do relógio. Assim o enfeite não estica quando o mestre muda a grossura.
 */

export type Rgb = readonly [number, number, number]

export interface PontoDaMoldura {
  b: number
  s: number
  /** O ângulo em radianos, 0 no alto. */
  ang: number
  /** A volta inteira, em larguras da faixa. */
  volta: number
  /** O pixel, em larguras da faixa, para o ruído que não pode acompanhar a curva. */
  x: number
  y: number
}

/** O que o material escreve. Um objeto só, reaproveitado: são dezenas de milhares de pontos por moldura. */
export interface CorpoDaMoldura {
  /** Altura, em larguras da faixa. */
  h: number
  r: number
  g: number
  bl: number
  /** 0 = fosco, 1 = metal polido. */
  brilho: number
  /** 0 a 1: quanto do ponto a peça cobre. */
  cobre: number
}

export interface MaterialDaMoldura {
  /** Quanto o enfeite passa da faixa, de cada lado, em larguras. */
  readonly sobra: number
  /** Quanto a foto entra por baixo da beira de dentro, em larguras: a peça vazada (o osso) deixaria ver o chão. */
  readonly encaixe: number
  /** O campo escuro atrás do personagem recortado, quando a ficha não tem cor. */
  readonly fundo: Rgb
  readonly ponto: (p: PontoDaMoldura, friso: Rgb | null, saida: CorpoDaMoldura) => void
}

const PI2 = Math.PI * 2

export function degrau(de: number, ate: number, x: number): number {
  const t = Math.min(1, Math.max(0, (x - de) / (ate - de)))
  return t * t * (3 - 2 * t)
}

/** Sorteio fixo de dois inteiros. Conta de inteiro, e não de seno: são quatro por ruído, e o ruído roda em cada pixel. */
function sorte(x: number, y: number): number {
  let n = Math.imul(x, 374761393) + Math.imul(y, 668265263)
  n = Math.imul(n ^ (n >>> 13), 1274126177)
  return ((n ^ (n >>> 16)) >>> 0) / 4294967296
}

/** Ruído liso de 0 a 1. */
export function ruido(x: number, y: number): number {
  const xi = Math.floor(x)
  const yi = Math.floor(y)
  const xf = x - xi
  const yf = y - yi
  const u = xf * xf * (3 - 2 * xf)
  const v = yf * yf * (3 - 2 * yf)
  const cima = sorte(xi, yi) * (1 - u) + sorte(xi + 1, yi) * u
  const baixo = sorte(xi, yi + 1) * (1 - u) + sorte(xi + 1, yi + 1) * u
  return cima * (1 - v) + baixo * v
}

function nuvem(x: number, y: number): number {
  return ruido(x, y) * 0.55 + ruido(x * 2.1 + 7, y * 2.1 + 3) * 0.3 + ruido(x * 4.3 + 1, y * 4.3 + 9) * 0.15
}

/** O dorso redondo de um cordão de centro `centro` e meia largura `meia`. */
function cordao(b: number, centro: number, meia: number): number {
  const d = (b - centro) / meia
  return d * d >= 1 ? 0 : meia * Math.sqrt(1 - d * d)
}

/** O fundo côncavo entre dois cordões: um lado pega a luz e o outro fica na sombra. */
function calha(b: number, centro: number, meia: number): number {
  const d = (b - centro) / meia
  return 0.02 + 0.09 * Math.min(1.4, d * d)
}

/** Distância, pelo aro, até o mais perto de `n` lugares iguais (o primeiro em `desde`, em voltas). */
function ateOEnfeite(p: PontoDaMoldura, n: number, desde: number): number {
  const passo = p.volta / n
  const t = p.s / passo - desde * n
  return (t - Math.round(t)) * passo
}

/** Quantos pedaços de tamanho `tamanho` cabem na volta, sem emenda. */
function quantos(p: PontoDaMoldura, tamanho: number): number {
  return Math.max(6, Math.round(p.volta / tamanho))
}

function pintar(saida: CorpoDaMoldura, cor: Rgb, brilho: number): void {
  saida.r = cor[0]
  saida.g = cor[1]
  saida.bl = cor[2]
  saida.brilho = brilho
}

function misturar(saida: CorpoDaMoldura, cor: Rgb, quanto: number): void {
  saida.r += (cor[0] - saida.r) * quanto
  saida.g += (cor[1] - saida.g) * quanto
  saida.bl += (cor[2] - saida.bl) * quanto
}

/** A faixa reta: cobre de uma beira à outra, com um pixel de suavidade dado por `mole`. */
function beira(b: number, de: number, ate: number): number {
  return degrau(de - 0.035, de + 0.035, b) * (1 - degrau(ate - 0.035, ate + 0.035, b))
}

/** Rebite: meia esfera de raio `raio` em (a, b0). Devolve a altura, 0 fora dele. */
function rebite(a: number, b: number, b0: number, raio: number): number {
  const d2 = (a * a + (b - b0) * (b - b0)) / (raio * raio)
  return d2 >= 1 ? 0 : raio * Math.sqrt(1 - d2)
}

const LATAO: Rgb = [196, 146, 66]
const LATAO_FUNDO: Rgb = [118, 80, 36]

/** Dois cordões polidos com o friso de esmalte no meio e quatro tachas. */
const latao: MaterialDaMoldura = {
  sobra: 0.12,
  encaixe: 0.06,
  fundo: [62, 52, 40],
  ponto(p, friso, saida) {
    saida.cobre = beira(p.b, -0.5, 0.5)
    const fora = cordao(p.b, 0.32, 0.19)
    const dentro = cordao(p.b, -0.37, 0.14)
    const alto = Math.max(fora, dentro)
    if (alto > 0.055) {
      saida.h = alto + 0.02
      pintar(saida, LATAO, 0.75)
      // Os dentinhos de moeda no cordão de fora.
      if (fora > 0) saida.h += 0.022 * Math.cos((p.s / p.volta) * PI2 * quantos(p, 0.34))
    } else {
      saida.h = calha(p.b, -0.05, 0.19)
      pintar(saida, friso ?? LATAO_FUNDO, 0.4)
    }
    const a = ateOEnfeite(p, 4, 0.125)
    const base = rebite(a, p.b, 0, 0.6)
    if (base > 0) {
      const tacha = rebite(a, p.b, 0, 0.42)
      saida.h = Math.max(saida.h, tacha > 0 ? 0.16 + tacha * 0.75 : 0.14)
      saida.cobre = Math.max(saida.cobre, degrau(0, 0.16, base))
      pintar(saida, tacha > 0 ? LATAO : LATAO_FUNDO, tacha > 0 ? 0.9 : 0.3)
    }
    misturar(saida, LATAO_FUNDO, 0.3 * degrau(0.5, 0.85, nuvem(p.x * 1.3, p.y * 1.3)))
  },
}

const FERRO: Rgb = [104, 110, 119]
const FERRUGEM: Rgb = [126, 84, 58]

/** Chapa batida a martelo, quatro talas com rebites e um fio incrustado. */
const ferro: MaterialDaMoldura = {
  sobra: 0.04,
  encaixe: 0.06,
  fundo: [48, 52, 58],
  ponto(p, friso, saida) {
    saida.cobre = beira(p.b, -0.5, 0.5)
    const a = ateOEnfeite(p, 4, 0)
    const tala = 1 - degrau(0.86, 0.94, Math.abs(a))
    const batida = nuvem(p.x * 3.4, p.y * 3.4)
    saida.h = Math.min(0.2, (0.52 - Math.abs(p.b)) * 0.95) + 0.09 * tala + 0.075 * batida
    pintar(saida, FERRO, 0.5)
    misturar(saida, FERRUGEM, 0.55 * degrau(0.56, 0.78, nuvem(p.x * 0.9 + 11, p.y * 0.9 + 5)) * (1 - tala * 0.7))
    const fio = beira(p.b, -0.12, 0.1) * (1 - tala)
    if (fio > 0) {
      saida.h -= 0.08 * fio
      misturar(saida, friso ?? [58, 62, 69], fio)
    }
    if (tala > 0) {
      const prego = Math.max(rebite(Math.abs(a) - 0.5, p.b, 0.22, 0.16), rebite(Math.abs(a) - 0.5, p.b, -0.22, 0.16))
      if (prego > 0) {
        saida.h = 0.3 + prego
        pintar(saida, [134, 140, 149], 0.8)
      }
    }
  },
}

const OURO: Rgb = [222, 172, 72]
const OURO_FUNDO: Rgb = [138, 88, 32]

/** Fileira de pérolas por fora, esmalte no meio e folhas de ouro. */
const ouro: MaterialDaMoldura = {
  sobra: 0.2,
  encaixe: 0.06,
  fundo: [70, 50, 30],
  ponto(p, friso, saida) {
    saida.cobre = beira(p.b, -0.5, 0.5)
    pintar(saida, OURO, 0.95)
    const n = quantos(p, 0.36)
    const conta = rebite(ateOEnfeite(p, n, 0), p.b, 0.31, 0.185)
    const dentro = cordao(p.b, -0.38, 0.13)
    if (conta > 0) saida.h = 0.08 + conta
    else if (dentro > 0.04) saida.h = dentro + 0.04
    else {
      saida.h = calha(p.b, -0.07, 0.21)
      pintar(saida, OURO_FUNDO, 0.4)
      if (friso !== null && p.b > -0.3 && p.b < 0.14) pintar(saida, friso, 0.5)
    }
    // As folhas: um losango comprido a cada 1/16 de volta, no meio do esmalte.
    const folha = Math.abs(ateOEnfeite(p, 16, 1 / 32)) / 0.4 + Math.abs(p.b + 0.08) / 0.17
    if (folha < 1) {
      saida.h = 0.1 + 0.16 * (1 - folha)
      pintar(saida, OURO, 0.95)
    }
    // Os quatro florões: um botão com três pétalas para cada lado.
    const a = Math.abs(ateOEnfeite(p, 4, 0))
    if (a < 1) {
      const miolo = rebite(a, p.b, 0, 0.36)
      const petalas = Math.max(rebite(a - 0.48, p.b, 0.27, 0.27), rebite(a - 0.48, p.b, -0.27, 0.27), rebite(a - 0.68, p.b, 0, 0.27))
      const alto = Math.max(miolo > 0 ? 0.2 + miolo : 0, petalas > 0 ? 0.12 + petalas : 0)
      if (alto > saida.h) {
        saida.h = alto
        saida.cobre = Math.max(saida.cobre, degrau(0, 0.1, Math.max(miolo, petalas)))
        pintar(saida, OURO, 0.95)
      }
    }
    misturar(saida, OURO_FUNDO, 0.22 * degrau(0.55, 0.85, nuvem(p.x * 1.6 + 3, p.y * 1.6)))
  },
}

const MADEIRA: Rgb = [142, 95, 56]
const MADEIRA_ESCURA: Rgb = [84, 52, 30]
const CINTA: Rgb = [92, 96, 104]

/** Aduelas de carvalho com o veio pelo comprimento, uma faixa pintada já gasta e quatro cintas de ferro. */
const madeira: MaterialDaMoldura = {
  sobra: 0.06,
  encaixe: 0.06,
  fundo: [58, 45, 35],
  ponto(p, friso, saida) {
    saida.cobre = beira(p.b, -0.5, 0.5)
    const aduela = Math.floor((p.ang / PI2) * 8)
    const veio = ruido(p.b * 13 + aduela * 9.7, p.s * 0.85 + aduela * 3.1) * 0.65 + ruido(p.b * 29 + aduela * 5, p.s * 1.7) * 0.35
    const junta = degrau(0.02, 0.09, Math.abs(ateOEnfeite(p, 8, 0)))
    saida.h = 0.3 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(p.b) / 0.53, 3))) * (0.55 + 0.45 * junta) + 0.05 * veio
    pintar(saida, MADEIRA, 0.16)
    misturar(saida, MADEIRA_ESCURA, 0.75 * degrau(0.42, 0.78, veio))
    misturar(saida, [172, 124, 78], 0.4 * sorte(aduela, 3))
    if (friso !== null) misturar(saida, friso, 0.85 * beira(p.b, -0.17, 0.17) * (1 - 0.8 * degrau(0.5, 0.72, nuvem(p.x * 2.6, p.y * 2.6))))
    misturar(saida, [52, 32, 20], 0.8 * (1 - junta))
    const a = ateOEnfeite(p, 4, 0.125)
    const cinta = 1 - degrau(0.4, 0.47, Math.abs(a))
    if (cinta > 0.02) {
      saida.h = saida.h * (1 - cinta) + cinta * (0.34 * Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(p.b) / 0.55, 4))) + 0.05 * nuvem(p.x * 4, p.y * 4))
      misturar(saida, CINTA, cinta)
      saida.brilho = 0.16 + 0.4 * cinta
      const prego = Math.max(rebite(a, p.b, 0.24, 0.14), rebite(a, p.b, -0.24, 0.14))
      if (prego > 0) {
        saida.h = 0.34 + prego
        pintar(saida, [132, 136, 144], 0.7)
      }
    }
  },
}

const OSSO: Rgb = [224, 208, 172]
const COURO: Rgb = [86, 58, 42]

/** Ossos compridos, ponta com ponta, presos numa tira de couro. */
const osso: MaterialDaMoldura = {
  sobra: 0.1,
  encaixe: 0.24,
  fundo: [56, 48, 40],
  ponto(p, friso, saida) {
    const passo = p.volta / 8
    const a = ateOEnfeite(p, 8, 0.0625)
    const ponta = passo / 2 - Math.abs(a)
    // O corpo afina no meio; cada ponta tem duas cabeças.
    const meia = 0.2 + 0.1 * degrau(1.3, 0.35, ponta)
    const corpo = ponta > 0.24 ? cordao(p.b, 0, meia) : 0
    const cabeca = Math.max(rebite(ponta - 0.33, p.b, 0.22, 0.3), rebite(ponta - 0.33, p.b, -0.22, 0.3))
    const alto = Math.max(corpo, cabeca)
    if (alto > 0) {
      saida.h = 0.12 + alto * 1.1
      saida.cobre = degrau(0, 0.1, alto)
      pintar(saida, OSSO, 0.28)
      // Osso velho: escurece na beira e nas pontas, com umas rachas pelo comprimento.
      misturar(saida, [150, 118, 80], 0.75 * (1 - degrau(0.03, 0.17, alto)))
      misturar(saida, [166, 134, 92], 0.5 * degrau(0.5, 0.8, nuvem(p.x * 2.2, p.y * 2.2)))
      misturar(saida, [122, 92, 60], 0.6 * degrau(0.8, 0.9, ruido(p.b * 20 + 4, p.s * 1.1)) * (cabeca > 0 ? 0 : 1))
    }
    const tira = beira(p.b, -0.31, 0.31)
    if (tira > saida.cobre) {
      const escuro = 0.6 + 0.4 * nuvem(p.x * 3, p.y * 3)
      const cor = friso ?? COURO
      const antes = saida.cobre
      saida.r = (cor[0] * escuro * (tira - antes) + saida.r * antes) / tira
      saida.g = (cor[1] * escuro * (tira - antes) + saida.g * antes) / tira
      saida.bl = (cor[2] * escuro * (tira - antes) + saida.bl * antes) / tira
      saida.brilho = 0.15
      saida.h = Math.max(saida.h * antes, 0.05 * Math.sqrt(Math.max(0, 1 - Math.pow(p.b / 0.32, 2))))
      saida.cobre = tira
    }
    // O cordão que amarra as pontas.
    const no = cordao(a === 0 ? passo : ponta, 0.02, 0.13)
    if (no > 0 && Math.abs(p.b) < 0.34) {
      saida.h = Math.max(saida.h, 0.3 + no * 0.8)
      saida.cobre = Math.max(saida.cobre, beira(p.b, -0.34, 0.34))
      pintar(saida, friso ?? COURO, 0.2)
    }
  },
}

const CANHAMO: Rgb = [196, 160, 106]
const CANHAMO_ESCURO: Rgb = [106, 74, 42]

/** Corda grossa de três pernas, com quatro amarras de linha. */
const corda: MaterialDaMoldura = {
  sobra: 0.08,
  encaixe: 0.1,
  fundo: [60, 50, 38],
  ponto(p, friso, saida) {
    saida.cobre = beira(p.b, -0.47, 0.47)
    const dorso = Math.sqrt(Math.max(0, 1 - Math.pow(p.b / 0.5, 2)))
    const volta = (p.s / p.volta) * quantos(p, 0.62) + p.b * 0.95 + 0.1 * Math.sin(p.b * 6)
    const t = volta - Math.floor(volta) - 0.5
    const perna = Math.sqrt(Math.max(0, 1 - Math.pow(Math.abs(t) * 2, 2.4)))
    const fibra = ruido(t * 16 + Math.floor(volta) * 7, (p.b - p.s * 0.4) * 3.2)
    saida.h = 0.34 * dorso * (0.45 + 0.55 * perna) + 0.03 * fibra
    pintar(saida, CANHAMO, 0.1)
    misturar(saida, CANHAMO_ESCURO, 0.85 * (1 - degrau(0.15, 0.75, perna)))
    misturar(saida, [226, 196, 144], 0.35 * degrau(0.55, 0.85, fibra))
    const a = Math.abs(ateOEnfeite(p, 4, 0.125))
    if (a < 0.68) {
      const linha = Math.abs(Math.sin((a / 0.68) * Math.PI * 4.5))
      const alto = 0.46 * Math.sqrt(Math.max(0, 1 - Math.pow(p.b / 0.56, 2)))
      const amarra = 1 - degrau(0.62, 0.68, a)
      saida.h = saida.h * (1 - amarra) + amarra * (alto + 0.05 * linha)
      saida.cobre = Math.max(saida.cobre, amarra * beira(p.b, -0.53, 0.53))
      const cor = friso ?? [122, 66, 48]
      misturar(saida, cor, amarra)
      misturar(saida, [cor[0] * 0.45, cor[1] * 0.45, cor[2] * 0.45], 0.7 * amarra * (1 - degrau(0.1, 0.5, linha)))
      saida.brilho = 0.1 + 0.15 * amarra
    }
  },
}

const PEDRA: Rgb = [142, 140, 130]
const MUSGO: Rgb = [98, 112, 68]

/** Blocos de pedra em roda, de larguras diferentes, com um sulco pintado e musgo nas juntas. */
const pedra: MaterialDaMoldura = {
  sobra: 0.04,
  encaixe: 0.12,
  fundo: [52, 54, 50],
  ponto(p, friso, saida) {
    const n = 14
    const passo = p.volta / n
    const casa = p.s / passo
    const i = Math.floor(casa)
    // A junta de cada bloco anda um pouco para o lado, e a mesma junta serve aos dois vizinhos.
    const jeito = (k: number) => (sorte(((k % n) + n) % n, 17) - 0.5) * 0.42
    const esquerda = i + jeito(i)
    const direita = i + 1 + jeito(i + 1)
    const bloco = casa < esquerda ? i - 1 : casa > direita ? i + 1 : i
    const de = bloco + jeito(bloco)
    const ate = bloco + 1 + jeito(bloco + 1)
    const torta = 0.05 * (ruido(p.x * 3 + 5, p.y * 3) - 0.5)
    const lado = Math.min(casa - de, ate - casa) * passo + torta
    const quina = Math.min(lado, 0.5 - Math.abs(p.b) + torta * 1.4 - 0.05 * sorte(bloco + n, 5))
    saida.cobre = degrau(-0.01, 0.06, 0.5 - Math.abs(p.b) + torta * 1.4 - 0.05 * sorte(bloco + n, 5))
    const grao = nuvem(p.x * 4.2, p.y * 4.2)
    saida.h = 0.26 * degrau(0, 0.17, quina) + 0.075 * grao
    pintar(saida, PEDRA, 0.08)
    const tom = 0.84 + 0.3 * sorte(((bloco % n) + n) % n, 41)
    saida.r *= tom
    saida.g *= tom
    saida.bl *= tom
    misturar(saida, [96, 94, 88], 0.45 * degrau(0.5, 0.8, grao))
    const sulco = beira(p.b, -0.11, 0.09) * degrau(0.2, 0.3, lado)
    if (sulco > 0) {
      saida.h -= 0.1 * sulco
      misturar(saida, friso ?? [84, 82, 76], (friso === null ? 0.8 : 0.9) * sulco * (1 - 0.45 * degrau(0.55, 0.8, grao)))
    }
    misturar(saida, [66, 62, 54], 0.75 * (1 - degrau(0, 0.1, lado)))
    misturar(saida, MUSGO, 0.7 * degrau(0.55, 0.72, nuvem(p.x * 1.1 + 21, p.y * 1.1 + 8)) * (1 - 0.7 * degrau(0.02, 0.3, quina)))
  },
}

const PRATA: Rgb = [170, 172, 182]
const PRATA_FUNDA: Rgb = [84, 84, 96]
const RUBI: Rgb = [168, 30, 48]
const RUBI_CLARO: Rgb = [236, 96, 104]
const RUBI_FUNDO: Rgb = [92, 10, 28]

/** Prata lavrada com oito rubis lapidados, cada um no engaste dele. */
const rubi: MaterialDaMoldura = {
  sobra: 0.14,
  encaixe: 0.06,
  fundo: [58, 38, 44],
  ponto(p, friso, saida) {
    saida.cobre = beira(p.b, -0.5, 0.5)
    pintar(saida, PRATA, 0.8)
    const fora = cordao(p.b, 0.39, 0.12)
    const dentro = cordao(p.b, -0.39, 0.12)
    const alto = Math.max(fora, dentro)
    if (alto > 0.03) saida.h = alto + 0.05
    else {
      saida.h = 0.05 + 0.03 * Math.cos((p.s / p.volta) * PI2 * quantos(p, 0.26))
      pintar(saida, friso ?? PRATA_FUNDA, friso === null ? 0.35 : 0.5)
    }
    const a = ateOEnfeite(p, 8, 0)
    const lado = (a * a) / (0.72 * 0.72) + (p.b * p.b) / (0.5 * 0.5)
    if (lado < 1.35) {
      const pedraX = a / 0.56
      const pedraY = p.b / 0.37
      const d = Math.sqrt(pedraX * pedraX + pedraY * pedraY)
      if (d >= 1) {
        const engaste = Math.sqrt(Math.max(0, 1 - Math.pow((Math.sqrt(lado) - 0.98) / 0.18, 2)))
        if (engaste > 0) {
          saida.h = Math.max(saida.h, 0.1 + 0.16 * engaste)
          saida.cobre = Math.max(saida.cobre, degrau(0, 0.5, engaste))
          pintar(saida, PRATA, 0.9)
        }
      } else {
        // Lapidação: a mesa lisa no meio e oito faces em volta, cada uma de um tom.
        const giro = Math.atan2(pedraY, pedraX)
        const face = Math.floor((giro / PI2 + 0.5) * 8)
        const mesa = d < 0.5
        const meio = ((face + 0.5) / 8 - 0.5) * PI2
        // A face olha para a luz (alto, à esquerda) ou foge dela; no rubi a luz também volta por dentro, do lado oposto.
        const daLuz = Math.cos(meio) * -0.54 + Math.sin(meio) * 0.84
        saida.h = 0.36
        pintar(saida, RUBI, 0)
        if (mesa) misturar(saida, RUBI_CLARO, 0.3 + 0.35 * degrau(0.3, -0.5, pedraX - pedraY))
        else if (daLuz > 0) misturar(saida, RUBI_CLARO, 0.75 * daLuz)
        else misturar(saida, RUBI_FUNDO, 0.8 * -daLuz)
        if (Math.pow(pedraX + 0.3, 2) + Math.pow(pedraY - 0.34, 2) < 0.028) pintar(saida, [255, 226, 224], 0)
        misturar(saida, RUBI_FUNDO, 0.7 * degrau(0.84, 1, d))
      }
    }
  },
}

export const MATERIAIS: Readonly<Record<IdDaMoldura, MaterialDaMoldura>> = { latao, ferro, ouro, madeira, osso, corda, pedra, rubi }
