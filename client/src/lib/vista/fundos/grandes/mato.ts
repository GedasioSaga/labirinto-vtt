/**
 * O MATO DOS FUNDOS GRANDES: o chão ponto a ponto, as copas carimbadas, as flores, o capim e as pedras soltas. O rio, o campo
 * e a mata usam o mesmo; cada um só diz onde é mata, onde é seco e onde nada nasce.
 */
import { arvore, bola, COR, moita, pedra, respiro, suave, tela, type Ctx, type Rgb } from '../pincel'
import { fbm, sorte, type Caixa } from './plano'

const { floor, max, min, round } = Math

/** Longe basta a mancha; de `PERTO` pontos por casa em diante entram capim, pedrinha e beirada fina. */
export const PERTO = 10.5

export const misturar = (a: Readonly<Rgb>, b: Readonly<Rgb>, t: number, sai: number[]): void => {
  for (let i = 0; i < 3; i += 1) sai[i] = a[i] + (b[i] - a[i]) * t
}

/**
 * Ler um ponto faz o navegador pintar já o que guardou. Vai depois de cada camada com milhares de pinceladas: o gelo do túnel
 * inteiro, ou as flores de um campo, de uma vez só travavam a tela por um quarto de segundo.
 */
export async function pintarJa(x: Ctx): Promise<void> {
  x.getImageData(0, 0, 1, 1)
  await respiro()
}

/** Pinta um retângulo ponto a ponto, com `k` pontos por casa, esticado no lugar. `cor` escreve em `sai`. */
export async function pontoAPonto(x: Ctx, z: Caixa, k: number, cor: (a: number, b: number, sai: number[]) => void): Promise<void> {
  const w = round(z.w * k)
  const h = round(z.h * k)
  const t = tela(w + 2, h + 2)
  if (t === null) return
  const im = t.x.createImageData(w + 2, h + 2)
  const sai = [0, 0, 0]
  for (let j = 0; j < h + 2; j += 1) {
    const b = z.y + (j - 0.5) / k
    for (let i = 0; i < w + 2; i += 1) {
      cor(z.x + (i - 0.5) / k, b, sai)
      const o = (j * (w + 2) + i) * 4
      im.data[o] = sai[0]
      im.data[o + 1] = sai[1]
      im.data[o + 2] = sai[2]
      im.data[o + 3] = 255
    }
    if (j % 4 === 0) await respiro()
  }
  t.x.putImageData(im, 0, 0)
  x.save()
  x.imageSmoothingEnabled = true
  x.imageSmoothingQuality = 'high'
  x.beginPath()
  x.rect(z.x, z.y, z.w, z.h)
  x.clip()
  x.drawImage(t.c, z.x - 1 / k, z.y - 1 / k, (w + 2) / k, (h + 2) / k)
  x.restore()
}

/* ------------------------------------------------------------ as copas */

const ESPECIES = [
  { cor: COR.folhaEscura, claro: COR.folha }, { cor: '#4c9558', claro: '#66ad67' }, { cor: '#3f8c69', claro: '#58a783' },
  { cor: '#5f9c55', claro: '#83bb6a' }, { cor: '#80995a', claro: '#a5b873' },
] as const
const COPAS_POR_ESPECIE = 5
/** O carimbo vai até aqui, em raios da copa: cabe a sombra dela. */
const ALCANCE = 1.72
const LADO_GRANDE = 224
const LADO_PEQUENO = 56

interface Carimbo {
  readonly grande: HTMLCanvasElement
  readonly pequeno: HTMLCanvasElement
}
let carimbos: readonly (readonly Carimbo[])[] | null = null
/** Cada espécie tem cinco copas e uma moita. Pintadas uma vez: a mata de um mapa inteiro tem mais de dez mil. */
async function pedirCarimbos(): Promise<readonly (readonly Carimbo[])[]> {
  if (carimbos !== null) return carimbos
  const todos: Carimbo[][] = []
  for (const [i, especie] of ESPECIES.entries()) {
    const familia: Carimbo[] = []
    for (let k = 0; k <= COPAS_POR_ESPECIE; k += 1) {
      const grande = tela(LADO_GRANDE, LADO_GRANDE)
      const pequeno = tela(LADO_PEQUENO, LADO_PEQUENO)
      if (grande === null || pequeno === null) continue
      grande.x.translate(LADO_GRANDE / 2, LADO_GRANDE / 2)
      grande.x.scale(LADO_GRANDE / 2 / ALCANCE, LADO_GRANDE / 2 / ALCANCE)
      if (k < COPAS_POR_ESPECIE) arvore(grande.x, 0, 0, 1, 500 + i * 31 + k * 7, especie)
      else moita(grande.x, 0, 0, 0.62, 700 + i * 13, especie.cor, especie.claro)
      pequeno.x.imageSmoothingQuality = 'high'
      pequeno.x.drawImage(grande.c, 0, 0, LADO_PEQUENO, LADO_PEQUENO)
      familia.push({ grande: grande.c, pequeno: pequeno.c })
    }
    todos.push(familia)
    await respiro()
  }
  carimbos = todos
  return todos
}

export interface Bosque {
  /** 0 = campo aberto, 1 = mata fechada. */
  readonly mata: (a: number, b: number) => number
  /** Cabe uma copa de raio `r` aqui? (longe da água, da estrada, da casa) */
  readonly cabe: (a: number, b: number, r: number) => boolean
}

/** As árvores, de cima para baixo: a mata fecha, o campo tem uma aqui e outra ali. */
export async function pintarBosque(x: Ctx, res: number, z: Caixa, { mata, cabe }: Bosque): Promise<void> {
  const familias = await pedirCarimbos()
  const passo = 1.85
  for (let j = floor(z.y / passo) - 3; j < (z.y + z.h) / passo + 3; j += 1) {
    for (let i = floor(z.x / passo) - 3; i < (z.x + z.w) / passo + 3; i += 1) {
      const a = (i + 0.5 + (sorte(i, j, 80) - 0.5) * 0.95) * passo
      const b = (j + 0.5 + (sorte(i, j, 81) - 0.5) * 0.95) * passo
      const m = mata(a, b)
      const g = sorte(i, j, 82)
      const chance = m > 0.55 ? 0.86 : m > 0.08 ? 0.12 + m * 0.6 : 0.012 + 0.05 * suave(0.55, 0.75, fbm(a / 14 + 5, b / 14, 2, 83))
      const arbusto = g >= chance && g < chance + (m > 0.03 && m < 0.6 ? 0.22 : 0.02)
      if (g >= chance && !arbusto) continue
      const r = arbusto ? 0.55 + sorte(i, j, 84) * 0.4 : (m > 0.55 ? 1.05 : 1.15) + sorte(i, j, 84) ** 1.6 * 0.95
      if (!cabe(a, b, r)) continue
      // A espécie muda por mancha de mata, com uma ou outra diferente no meio.
      const e = min(ESPECIES.length - 1, max(0, floor((fbm(a / 30 + 11, b / 30 + 5, 2, 85) * 1.5 - 0.25 + (sorte(i, j, 86) - 0.5) * 0.35) * 5)))
      const q = familias[e]?.[arbusto ? COPAS_POR_ESPECIE : floor(sorte(i, j, 87) * COPAS_POR_ESPECIE)]
      if (q === undefined) continue
      const t = r * ALCANCE
      x.drawImage(t * res * 2 < 70 ? q.pequeno : q.grande, a - t, b - t, t * 2, t * 2)
    }
    if (j % 3 === 0) await respiro()
  }
}

/* ------------------------------------------------------------ flor, capim e pedra */

const FLORES = [COR.branco, COR.amarelo, COR.rosa, '#c9b6e4'] as const

/** Longe só as manchas de flor; perto, também o capim. `vale` = aqui nasce relva. */
export async function pintarRelva(x: Ctx, res: number, z: Caixa, flores: (a: number, b: number) => number, vale: (a: number, b: number) => boolean): Promise<void> {
  const perto = res > PERTO
  for (let j = floor(z.y) - 1; j < z.y + z.h + 1; j += 1) {
    for (let i = floor(z.x) - 1; i < z.x + z.w + 1; i += 1) {
      const a = i + sorte(i, j, 1)
      const b = j + sorte(i, j, 2)
      const quanto = flores(a, b)
      const flor = quanto > 0.02 && sorte(i, j, 3) < quanto * 0.9
      if ((!perto && !flor) || !vale(a, b)) continue
      if (flor) {
        const daMancha = FLORES[floor(fbm(i / 11, j / 11, 1, 61) * 3.99)] ?? COR.branco
        x.globalAlpha = perto ? 0.95 : 0.8
        for (let k = 0; k < (perto ? 6 : 3); k += 1) {
          x.fillStyle = sorte(i + k, j, 4) > 0.8 ? COR.branco : daMancha
          bola(x, a + sorte(i, j + k, 5) - 0.5, b + sorte(i + k, j - k, 6) - 0.5, perto ? 0.05 + sorte(k, i, 7) * 0.03 : 0.11)
          x.fill()
        }
        x.globalAlpha = 1
      }
      if (perto && sorte(i, j, 8) > 0.34) {
        x.strokeStyle = sorte(i, j, 9) > 0.5 ? 'rgba(84,128,76,.7)' : 'rgba(206,224,166,.7)'
        x.lineWidth = 0.035
        x.lineCap = 'round'
        x.beginPath()
        const p = a + 0.35 - sorte(j, i, 10) * 0.7
        for (let k = -1; k < 2; k += 1) {
          x.moveTo(p + k * 0.05, b)
          x.lineTo(p + k * 0.1, b - 0.13 - sorte(i + k, j, 11) * 0.09)
        }
        x.stroke()
      }
    }
    if (j % 6 === 0) await respiro()
  }
}

/** Pedras soltas, de uma a três juntas. */
export function pintarPedras(x: Ctx, res: number, z: Caixa, chance: number, cor: string, vale: (a: number, b: number) => boolean): void {
  const passo = 5
  for (let j = floor(z.y / passo) - 1; j < (z.y + z.h) / passo + 1; j += 1) for (let i = floor(z.x / passo) - 1; i < (z.x + z.w) / passo + 1; i += 1) {
    if (sorte(i, j, 42) < 1 - chance) continue
    const a = (i + sorte(i, j, 43)) * passo
    const b = (j + sorte(i, j, 44)) * passo
    if (!vale(a, b)) continue
    for (let k = 0; k < 1 + floor(sorte(i, j, 45) * 3); k += 1) pedra(x, res, a + (sorte(k, i, 46) - 0.5) * 1.6, b + (sorte(k, j, 47) - 0.5) * 1.1, 0.24 + sorte(i + k, j, 48) * 0.36, cor, 990 + i * 7 + j + k)
  }
}
