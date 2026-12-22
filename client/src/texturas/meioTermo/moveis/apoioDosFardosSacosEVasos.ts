/**
 * APOIO DOS FARDOS, SACOS E VASOS (22/12/2026, família "Fardos, sacos e vasos" do item 16 do goal): o que o fardo
 * amarrado, os sacos em pilha e os vasos de barro dividem: o relevo, o contorno de almofada, o pano e a corda.
 *
 * Coisa CHEIA vista de cima não tem quina nem tábua que diga o que ela é: quem diz é a luz andando pelo volume. Então
 * a peça tem uma ALTURA (px) em cada ponto, e a claridade sai da inclinação dela, a mesma conta do motor. Gomo, sulco
 * de cinta, ruga e costura são todos altos e baixos do mesmo relevo, e clareiam e escurecem do lado certo em qualquer
 * giro. O chanfro do motor não serve aqui: ele só arredonda a beira, e o fardo ficava uma placa chata.
 *
 * O contorno é uma conta curta, e não um polígono: a sombra no chão pede a distância da forma até vinte vezes por pixel.
 */
import { misturar, type Rgb } from '../../ruido'
import { cadeia, type Forma, type Ponto } from './formas'
import { ruido, type MaterialDaPeca, type OpcoesDaPeca } from './motor'
import type { ContextoDoMovel } from './contexto'
import type { Lugar, Por } from './apoioDosCaixotes'
import { claridade, inclinacaoDoRolo, liso, luzNaCoisa, noLugar, tingir, type Risco } from './apoioDosLivrosEPapeis'

// ---------- as cores ----------

/** O escuro levantado da família: o pardo apagado do vão entre dois panos, e não o avermelhado da nogueira. */
export const ESCURO_DO_PANO: Rgb = [0x51, 0x47, 0x3e]
/** A estopa, a juta e o sisal: o que não é a lona escolhida pelo mestre. */
const ESTOPA: Rgb = [0xb4, 0xa0, 0x7a]
const SISAL: Rgb = [0x9c, 0x78, 0x48]
const LINHA_DA_COSTURA: Rgb = [0x72, 0x5e, 0x48]

/** O pano que o mestre escolheu puxado para a estopa na força `k` (0 a 1): o segundo pano da família. */
export function deEstopa(m: MaterialDaPeca, k: number): MaterialDaPeca {
  return { ...m, rgb: misturar(m.rgb, ESTOPA, k) }
}

// ---------- o relevo ----------

/** A altura (px) de uma coisa cheia no ponto, no referencial dela. */
export type Altura = (px: number, py: number) => number

/** O passo da diferença que tira a inclinação do relevo (px do protótipo). */
const PASSO = 0.35

export interface LuzDoRelevo {
  /** O alto da coisa (px): dali para cima clareia, dali para baixo escurece, que é o vão que não vê o céu. */
  readonly topo: number
  /** O peso desse claro-escuro de alto e baixo. */
  readonly alto?: number
  /** O peso da inclinação. */
  readonly forca?: number
  /** Até onde clareia e até onde escurece: a lona é quase branca e estoura; o vão não pode virar preto. */
  readonly teto?: number
  readonly piso?: number
}

const PESO_DO_ALTO = 0.17
const PESO_DA_INCLINACAO = 0.8
const TETO_DA_LUZ = 0.115
const PISO_DA_LUZ = 0.5
/** A sombra esfria: perde vermelho e ganha azul, na cor de qualquer pano. */
const ESFRIA = 0.16

/** A luz de um relevo: a inclinação, o alto e o baixo, com o claro e o escuro chegando macios ao limite. */
export function relevo(luz: Ponto, altura: Altura, o: LuzDoRelevo): Risco {
  const alto = o.alto ?? PESO_DO_ALTO
  const forca = o.forca ?? PESO_DA_INCLINACAO
  const teto = o.teto ?? TETO_DA_LUZ
  const piso = o.piso ?? PISO_DA_LUZ
  return (px, py, s) => {
    const h = altura(px, py)
    // O fio e a mancha do pano entram na mesma conta: somados depois, a lona passava do teto e estourava.
    const l = s[3] + forca * claridade(luz, (altura(px + PASSO, py) - h) / PASSO, (altura(px, py + PASSO) - h) / PASSO) + alto * (h / o.topo - 0.75)
    if (l >= 0) {
      s[3] = teto * (1 - Math.exp(-l / teto))
      return
    }
    const k = piso * (1 - Math.exp(l / piso))
    s[3] = -k
    s[0] *= 1 - k * ESFRIA
    s[2] *= 1 + k * ESFRIA
  }
}

/** O canal mais claro que uma peça da família pode ter: acima disto a cor clara vira branco estourado. */
const CANAL_MAXIMO = 233
/** A parte da luz que o motor soma em vez de multiplicar. */
const SOMADA = 22

/** Segura a luz de uma cor clara (o engobe, a farinha) antes de ela estourar. */
export function semEstourar(s: Float32Array): void {
  const maior = Math.max(s[0], s[1], s[2])
  const teto = (CANAL_MAXIMO - maior) / (maior + SOMADA)
  if (s[3] > teto) s[3] = teto
}

/** Uma vala no relevo: 1 no eixo, some a uns dois `m` dele. */
export function vala(d: number, m: number): number {
  const q = (d * d) / (m * m)
  return q > 7 ? 0 : Math.exp(-q)
}

// ---------- o contorno de almofada ----------

export interface FormaCheia {
  readonly forma: Forma
  /** 0 no meio, 1 na beira. */
  readonly norma: Altura
  /** O estofado, de 0 (na beira) a 1 (no meio): cai por igual para os quatro lados, sem aresta na diagonal. */
  readonly estofo: Altura
}

export interface Almofada {
  /** 0 = oval, 1 = quadrado de cantos moles. */
  readonly quina: number
  /** O quanto os quatro cantos esticam para fora (a orelha do saco costurado), em fração do tamanho. */
  readonly orelha?: number
  /** O quanto a beira sai da linha, em fração do tamanho. */
  readonly torta?: number
  /** Onde a amarra aperta a beira, em px: em x (as que vão de cima a baixo) e em y (as deitadas). */
  readonly apertaEmX?: readonly number[]
  readonly apertaEmY?: readonly number[]
  readonly sem: number
}

/** O quanto a amarra morde a beira e em que largura (px). */
const MORDIDA = 0.05
const LARGURA_DA_MORDIDA = 3.4

/** Em que fração do tamanho a beira arredonda para baixo. */
const ARREDONDADO = 0.42

/** O contorno de uma coisa cheia de meios lados (a, b), em volta da origem. */
export function almofada(a: number, b: number, o: Almofada): FormaCheia {
  const { quina, sem } = o
  const orelha = o.orelha ?? 0
  const torta = o.torta ?? 0.05
  const [emX, emY] = [o.apertaEmX ?? [], o.apertaEmY ?? []]
  const norma: Altura = (px, py) => {
    const x2 = (px * px) / (a * a)
    const y2 = (py * py) / (b * b)
    const soma = x2 + y2
    if (soma < 1e-6) return 0
    const oval = Math.sqrt(soma)
    let k = oval + (Math.sqrt(Math.sqrt(x2 * x2 + y2 * y2)) - oval) * quina
    if (orelha !== 0) {
      const canto = (4 * x2 * y2) / (soma * soma)
      k *= 1 - orelha * canto * canto * canto
    }
    // O torto e as mordidas so valem perto da beira, e entram aos poucos: de uma vez, riscavam um anel no pano.
    const perto = k < 0.5 ? 0 : k > 0.85 ? 1 : (k - 0.5) / 0.35
    if (perto === 0) return k
    k *= 1 + perto * torta * ruido(px * 0.16 + sem * 1.7, py * 0.16)
    for (const x of emX) k *= 1 + perto * MORDIDA * vala(px - x, LARGURA_DA_MORDIDA)
    for (const y of emY) k *= 1 + perto * MORDIDA * vala(py - y, LARGURA_DA_MORDIDA)
    return k
  }
  const estofo: Altura = (px, py) => {
    const k = norma(px, py)
    if (k >= 1) return 0
    const x2 = (px * px) / (a * a)
    const y2 = (py * py) / (b * b)
    const beira = (1 - k) / ARREDONDADO
    return (beira >= 1 ? 1 : beira * (2 - beira)) * (1 - 0.36 * x2 - 0.3 * x2 * x2) * (1 - 0.36 * y2 - 0.3 * y2 * y2)
  }
  const menor = Math.min(a, b)
  const folga = 1 + torta * 0.5 + orelha
  return {
    norma,
    estofo,
    forma: {
      b: [-a * folga, -b * folga, a * folga, b * folga],
      d(px, py) {
        const k = norma(px, py)
        if (k < 0.3) return -menor * 0.7
        // A inclinação da conta, sem as orelhas nem as mordidas: basta para a beira sair com um pixel de largura.
        const [x, y] = [px / a, py / b]
        const [x2, y2] = [x * x, y * y]
        const oval = Math.sqrt(x2 + y2)
        const q4 = Math.sqrt(Math.sqrt(x2 * x2 + y2 * y2))
        const cubo = q4 * q4 * q4
        const gx = ((x / oval) * (1 - quina) + ((x * x2) / cubo) * quina) / a
        const gy = ((y / oval) * (1 - quina) + ((y * y2) / cubo) * quina) / b
        return (k - 1) / Math.sqrt(gx * gx + gy * gy)
      },
    },
  }
}

// ---------- o pano ----------

/** O pano cru por cima do relevo: o fio do linho, a mancha de uso e o grão. */
export function fio(sem: number): Risco {
  return (px, py, s, escala) => {
    s[3] += ruido(px * 0.09 + sem * 2.3, py * 0.09) * 0.09 + ruido(px * 0.14, py * 1.3 + sem) * 0.05 + (escala < 1.5 ? 0 : ruido(px * 1.4, py * 0.16 + sem) * 0.035)
  }
}

// ---------- a corda ----------

export interface Corda extends OpcoesDaPeca {
  readonly cor?: Rgb
  /** Quantos px a torção leva para dar a volta. */
  readonly volta?: number
  /** O morro por onde ela passa: a corda escurece na descida do lado da sombra junto com ele. */
  readonly sobre?: Altura
}

const VOLTA_DA_TORCAO = 2.5

/** A corda torcida pelos pontos, de meia largura `m`: o cilindro com a luz dele e o sulco em diagonal da torção. */
export function corda(c: ContextoDoMovel, por: Por, lugar: Lugar, pontos: readonly Ponto[], m: number, { cor = SISAL, volta = VOLTA_DA_TORCAO, sobre, ...o }: Corda = {}): void {
  const luz = luzNaCoisa(c.giro, lugar.ang)
  const trechos: { ax: number; ay: number; ux: number; uy: number; l: number; de: number }[] = []
  let de = 0
  for (let i = 1; i < pontos.length; i += 1) {
    const [ax, ay] = pontos[i - 1]
    const [dx, dy] = [pontos[i][0] - ax, pontos[i][1] - ay]
    const l = Math.hypot(dx, dy) || 1e-6
    trechos.push({ ax, ay, ux: dx / l, uy: dy / l, l, de })
    de += l
  }
  const torcida: Risco = (px, py, s, escala) => {
    let menor = Infinity
    let [ao, fora, ux, uy] = [0, 0, 1, 0]
    for (const t of trechos) {
      const [wx, wy] = [px - t.ax, py - t.ay]
      const along = wx * t.ux + wy * t.uy
      const preso = along < 0 ? 0 : along > t.l ? t.l : along
      const atravessa = wy * t.ux - wx * t.uy
      const dd = (along - preso) * (along - preso) + atravessa * atravessa
      if (dd >= menor) continue
      menor = dd
      ao = t.de + along
      fora = atravessa
      ux = t.ux
      uy = t.uy
    }
    const inc = inclinacaoDoRolo(fora / m) * 0.62
    const ladeira = sobre === undefined ? 0 : (sobre(px + ux * 0.4, py + uy * 0.4) - sobre(px, py)) / 0.4
    s[3] += Math.min(0.12, claridade(luz, ux * ladeira - uy * inc, uy * ladeira + ux * inc))
    const f = (ao + fora * 1.15) / volta
    const longe = Math.abs(f - Math.round(f)) * volta
    const sulco = 1 - longe / 0.62
    if (sulco > 0) s[3] -= (escala < 1.5 ? 0.16 : 0.34) * sulco
  }
  por(cadeia(pontos, m), liso(cor), { tabua: 0, bisel: 0, contorno: 0.2, projeta: { dist: m * 0.9, forca: 0.4, suave: 0.7 }, ...o, textura: noLugar(lugar, torcida) })
}

/** A ponta de corda desfiada: uns fios curtos que abrem em leque a partir de `(x, y)`, no rumo `ang`. */
export function desfiado(por: Por, x: number, y: number, ang: number, l: number, cor: Rgb = SISAL): void {
  for (const [i, abre] of [-0.5, -0.1, 0.35].entries()) {
    const a = ang + abre
    por(cadeia([[x, y], [x + Math.cos(a) * l, y + Math.sin(a) * l]], 0.36), liso(cor), { bisel: 0, contorno: 0.1, tom: 0.92 + 0.12 * i })
  }
}

/** Pano franzido ou caído: dobras macias ao longo de `rumo`, uma a cada `passo` px, de `fundo` px. */
export function dobras(luz: Ponto, rumo: number, passo: number, fundo: number, sem: number): Risco {
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const k = 6.2832 / passo
  return (px, py, s) => {
    const v = py * co - px * si + ruido(px * 0.13 + sem, py * 0.13) * passo * 0.9
    const inc = -fundo * k * Math.sin(v * k)
    s[3] += Math.max(-0.42, Math.min(0.12, claridade(luz, -si * inc, co * inc))) + ruido(px * 0.4 + sem, py * 0.4) * 0.06
  }
}

/** Pontos de costura ao longo de um fio: `ao` = quanto se andou por ele, `d` = a distância a ele (px). */
export function costurar(s: Float32Array, ao: number, d: number, passo: number, forca: number): void {
  const f = ao / passo - Math.floor(ao / passo)
  const dentro = 1 - Math.abs(f - 0.5) / 0.3
  const perto = 1 - Math.abs(d) / 0.62
  if (dentro > 0 && perto > 0) tingir(s, LINHA_DA_COSTURA, forca * Math.min(1, dentro * 2) * Math.min(1, perto * 1.6))
}
