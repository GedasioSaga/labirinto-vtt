import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'

/**
 * O GLOBO DE BOLAS, sem tela: bolas de verdade, com peso, batida e atrito, levantadas pelas aletas que giram. Serve ao keno (80)
 * e ao bingo (75). O globo não sorteia nada: as bolas se mexem como der, e na hora de uma sair, a que está mais perto da boca
 * troca de número com a que o mestre mandou (`maisPertoDaBoca`).
 *
 * As bolas vivem num círculo de raio 1, com o y para baixo e a boca embaixo; quem desenha leva para as medidas da peça.
 */

export const RAIO = 0.07
export const ALETAS = 8
export const ALETA = 0.2
const ACELERA = 2.4

const PASSO_S = 1 / 120
const PASSOS_POR_QUADRO = 4
const PESO = 9
const AR = 0.9985
/** Com o globo parado as bolas perdem o embalo logo, e o desenho pode descansar. */
const AR_PARADO = 0.965
const BATE = 0.72
const BATE_NA_PAREDE = 0.6
const ATRITO = 0.008
/** Passos para as bolas assentarem antes de alguém as ver. */
const ASSENTA = 300
/** Quanto as bolas levam para assentar depois que o globo para. */
const SOSSEGA_S = 2.5

const NO_GLOBO = 0
const PRESA = 1
const FORA = 2

export interface Globo {
  readonly x: Float64Array
  readonly y: Float64Array
  readonly vx: Float64Array
  readonly vy: Float64Array
  /** Quanto cada bola já rolou, para o número girar com ela. */
  readonly gira: Float64Array
  readonly numero: Uint8Array
  readonly onde: Uint8Array
  /** A que está presa na boca, esperando a hora. `-1` = nenhuma. */
  presa: number
  angulo: number
  ritmo: number
  /** Quanto o globo quer girar, em radianos por segundo. */
  alvo: number
  sobraS: number
  /** Há quanto tempo o globo está parado. */
  paradoS: number
}

/** `quantas` bolas, de 1 em diante, já assentadas no fundo. */
export function criarGlobo(semente: number, quantas: number): Globo {
  const sorteio = criarSorteio(semente)
  const numero = Uint8Array.from({ length: quantas }, (_, i) => i + 1)
  for (let i = quantas - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1))
    const troca = numero[i]
    numero[i] = numero[j]
    numero[j] = troca
  }
  const globo: Globo = {
    x: new Float64Array(quantas), y: new Float64Array(quantas), vx: new Float64Array(quantas), vy: new Float64Array(quantas), gira: new Float64Array(quantas),
    numero, onde: new Uint8Array(quantas), presa: -1, angulo: 0, ritmo: 0, alvo: 0, sobraS: 0, paradoS: SOSSEGA_S,
  }
  // Uma grade de 10 por fileira, um pouco torta, que cai e assenta.
  for (let i = 0; i < quantas; i++) {
    globo.x[i] = ((i % 10) - 4.5) * 0.145 + (sorteio() - 0.5) * 0.02
    globo.y[i] = 0.62 - Math.floor(i / 10) * 0.155
    globo.gira[i] = (sorteio() - 0.5) * 1.6
  }
  assentar(globo)
  return globo
}

/** As bolas caem e param sem ninguém ver: a arrumação do começo, e cada sorteio com movimento reduzido. */
export function assentar(globo: Globo): void {
  for (let i = 0; i < ASSENTA; i++) passo(globo)
  globo.vx.fill(0)
  globo.vy.fill(0)
}

function baterEntreSi({ x, y, vx, vy, onde }: Globo): void {
  const perto = 2 * RAIO
  const quantas = onde.length
  for (let i = 0; i < quantas; i++) {
    if (onde[i] === FORA) continue
    for (let j = i + 1; j < quantas; j++) {
      if (onde[j] === FORA) continue
      const dx = x[j] - x[i]
      const dy = y[j] - y[i]
      const d2 = dx * dx + dy * dy
      if (d2 >= perto * perto || d2 === 0) continue
      const d = Math.sqrt(d2)
      const [nx, ny] = [dx / d, dy / d]
      // A presa não sai do lugar: a outra leva tudo.
      const [pi, pj] = onde[i] === PRESA ? [0, 1] : onde[j] === PRESA ? [1, 0] : [0.5, 0.5]
      const entra = perto - d
      x[i] -= nx * entra * pi
      y[i] -= ny * entra * pi
      x[j] += nx * entra * pj
      y[j] += ny * entra * pj
      const junta = (vx[j] - vx[i]) * nx + (vy[j] - vy[i]) * ny
      if (junta >= 0) continue
      const empurra = -(1 + BATE) * junta
      vx[i] -= nx * empurra * pi
      vy[i] -= ny * empurra * pi
      vx[j] += nx * empurra * pj
      vy[j] += ny * empurra * pj
    }
  }
}

/** A aleta é um pedaço de raio que gira com o globo: empurra a bola e a leva para cima. */
function baterNasAletas({ x, y, vx, vy, angulo, ritmo }: Globo, i: number): void {
  for (let k = 0; k < ALETAS; k++) {
    const a = angulo + (k * 2 * Math.PI) / ALETAS
    const [ca, sa] = [Math.cos(a), Math.sin(a)]
    const s = Math.min(1, Math.max(1 - ALETA, x[i] * ca + y[i] * sa))
    const dx = x[i] - s * ca
    const dy = y[i] - s * sa
    const d = Math.hypot(dx, dy)
    if (d >= RAIO || d === 0) continue
    const [nx, ny] = [dx / d, dy / d]
    x[i] += nx * (RAIO - d)
    y[i] += ny * (RAIO - d)
    const junta = (vx[i] + ritmo * s * sa) * nx + (vy[i] - ritmo * s * ca) * ny
    if (junta >= 0) continue
    vx[i] -= (1 + BATE_NA_PAREDE) * junta * nx
    vy[i] -= (1 + BATE_NA_PAREDE) * junta * ny
  }
}

function passo(globo: Globo): void {
  const { x, y, vx, vy, gira, onde, presa } = globo
  const quantas = onde.length
  const falta = globo.alvo - globo.ritmo
  globo.ritmo += Math.sign(falta) * Math.min(Math.abs(falta), ACELERA * PASSO_S)
  globo.paradoS = globo.ritmo === 0 ? globo.paradoS + PASSO_S : 0
  globo.angulo = (globo.angulo + globo.ritmo * PASSO_S) % (2 * Math.PI)
  const ar = globo.ritmo === 0 ? AR_PARADO : AR
  for (let i = 0; i < quantas; i++) {
    if (onde[i] !== NO_GLOBO) continue
    vy[i] += PESO * PASSO_S
    vx[i] *= ar
    vy[i] *= ar
    x[i] += vx[i] * PASSO_S
    y[i] += vy[i] * PASSO_S
    gira[i] += (vx[i] * PASSO_S) / RAIO
  }
  if (presa >= 0) {
    // Ela escorrega até a boca e fica.
    x[presa] += (0 - x[presa]) * 12 * PASSO_S
    y[presa] += (1 - RAIO - y[presa]) * 12 * PASSO_S
    gira[presa] *= 1 - 8 * PASSO_S
  }
  baterEntreSi(globo)
  for (let i = 0; i < quantas; i++) {
    if (onde[i] !== NO_GLOBO) continue
    baterNasAletas(globo, i)
    const d = Math.hypot(x[i], y[i])
    if (d <= 1 - RAIO) continue
    const [nx, ny] = [x[i] / d, y[i] / d]
    x[i] = nx * (1 - RAIO)
    y[i] = ny * (1 - RAIO)
    const sai = vx[i] * nx + vy[i] * ny
    if (sai > 0) {
      vx[i] -= (1 + BATE_NA_PAREDE) * sai * nx
      vy[i] -= (1 + BATE_NA_PAREDE) * sai * ny
    }
    // A parede arrasta a bola que encosta nela.
    vx[i] += (-globo.ritmo * ny - vx[i]) * ATRITO
    vy[i] += (globo.ritmo * nx - vy[i]) * ATRITO
  }
}

/** Anda o que passou desde o quadro de antes. O que não coube em `PASSOS_POR_QUADRO` se perde: a aba escondida não volta correndo. */
export function andar(globo: Globo, ms: number): void {
  globo.sobraS += ms / 1000
  const passos = Math.min(PASSOS_POR_QUADRO, Math.floor(globo.sobraS / PASSO_S))
  for (let i = 0; i < passos; i++) passo(globo)
  globo.sobraS = Math.min(PASSO_S, globo.sobraS - passos * PASSO_S)
}

/** Nada mais se mexe: o desenho pode parar. */
export const sossegou = ({ paradoS, alvo, presa }: Globo): boolean => presa < 0 && alvo === 0 && paradoS >= SOSSEGA_S

export const noGlobo = ({ onde }: Globo, i: number): boolean => onde[i] !== FORA

/** A mais perto da boca, já com o número pedido: quem o tinha fica com o dela. */
export function maisPertoDaBoca({ x, y, numero, onde }: Globo, pedido: number): number {
  let perto = -1
  let menor = Infinity
  let quemTem = -1
  for (let i = 0; i < onde.length; i++) {
    if (onde[i] === FORA) continue
    if (numero[i] === pedido) quemTem = i
    const d = Math.hypot(x[i], y[i] - 1)
    if (d < menor) [perto, menor] = [i, d]
  }
  numero[quemTem] = numero[perto]
  numero[perto] = pedido
  return perto
}

/** A bola saiu pela boca. */
export function tirar(globo: Globo, bola: number): void {
  globo.onde[bola] = FORA
  globo.presa = -1
}

/** A bola fica presa na boca, esperando a hora de sair. */
export function prender(globo: Globo, bola: number): void {
  globo.presa = bola
  globo.onde[bola] = PRESA
}

/** As que estavam fora voltam por cima, de cinco em cinco. */
export function devolver(globo: Globo, bolas: readonly number[]): void {
  bolas.forEach((bola, i) => {
    globo.onde[bola] = NO_GLOBO
    globo.x[bola] = ((i % 5) - 2) * 0.16
    globo.y[bola] = -0.72 + (Math.floor(i / 5) % 6) * 0.15
    globo.vx[bola] = globo.vy[bola] = 0
  })
  if (globo.presa >= 0) globo.onde[globo.presa] = NO_GLOBO
  globo.presa = -1
  globo.paradoS = 0
}
