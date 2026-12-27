import { criarSorteio } from '../../../lib/jogosDeMesa/sorteio'
import { BOLAS, NUMEROS } from '../../../regras/cassino/keno/cartela'
import { bolasPousadas, QUEDAS_MS } from '../../../regras/cassino/keno/ritmo'

/**
 * O GLOBO, sem tela: 80 bolas de verdade, com peso, batida e atrito, levantadas pelas aletas que giram, e as 20 que o mestre
 * sorteou saindo pela boca na hora certa. O globo não sorteia nada. As bolas se mexem como der; na hora de cada queda, a que
 * está mais perto da boca troca de número com a sorteada e sai.
 *
 * As bolas vivem num círculo de raio 1, com o y para baixo; `lugarNaPeca` leva para as medidas do desenho (760 x 720).
 */

export const RAIO = 0.07
/** Onde o globo e a bandeja ficam no desenho da peça. */
export const GLOBO = { x: 380, y: 292, r: 205 } as const
export const RAIO_NA_BANDEJA = 27
const VAGAS_POR_FILEIRA = 10
const VAGA_W = 62
const FILEIRAS_Y = [582, 643] as const
/** Por onde a bola passa: a boca do globo e o fim do funil. */
const BOCA_Y = GLOBO.y + GLOBO.r - 6
const FUNIL_Y = 536

export const ALETAS = 8
export const ALETA = 0.2
/** Quanto o globo gira, em radianos por segundo. */
export const RITMO = { parado: 0, esperando: 0.9, sorteando: 2.25, ultima: 0.3 } as const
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

/** Quanto a bola leva da boca até a vaga dela: ela pousa exatamente em `QUEDAS_MS`. */
export const SAIDA_MS = 450
/** Da 19ª bola até a última ficar presa na boca. */
export const PRENDE_MS = QUEDAS_MS[BOLAS - 2] + 350
export const SOLTA_MS = QUEDAS_MS[BOLAS - 1] - SAIDA_MS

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
  alvo: number
  sobraS: number
  /** Há quanto tempo o globo está parado. */
  paradoS: number
  /** As que já saíram, na ordem, com o lugar de onde saíram. */
  saidas: { bola: number; deX: number; deY: number }[]
}

export function criarGlobo(semente: number): Globo {
  const sorteio = criarSorteio(semente)
  const numero = Uint8Array.from({ length: NUMEROS }, (_, i) => i + 1)
  for (let i = NUMEROS - 1; i > 0; i--) {
    const j = Math.floor(sorteio() * (i + 1))
    const troca = numero[i]
    numero[i] = numero[j]
    numero[j] = troca
  }
  const globo: Globo = {
    x: new Float64Array(NUMEROS), y: new Float64Array(NUMEROS), vx: new Float64Array(NUMEROS), vy: new Float64Array(NUMEROS), gira: new Float64Array(NUMEROS),
    numero, onde: new Uint8Array(NUMEROS), presa: -1, angulo: 0, ritmo: 0, alvo: 0, sobraS: 0, paradoS: SOSSEGA_S, saidas: [],
  }
  // Uma grade de 10 por fileira, um pouco torta, que cai e assenta.
  for (let i = 0; i < NUMEROS; i++) {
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
  for (let i = 0; i < NUMEROS; i++) {
    if (onde[i] === FORA) continue
    for (let j = i + 1; j < NUMEROS; j++) {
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
  const falta = globo.alvo - globo.ritmo
  globo.ritmo += Math.sign(falta) * Math.min(Math.abs(falta), ACELERA * PASSO_S)
  globo.paradoS = globo.ritmo === 0 ? globo.paradoS + PASSO_S : 0
  globo.angulo = (globo.angulo + globo.ritmo * PASSO_S) % (2 * Math.PI)
  const ar = globo.ritmo === 0 ? AR_PARADO : AR
  for (let i = 0; i < NUMEROS; i++) {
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
  for (let i = 0; i < NUMEROS; i++) {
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
function maisPertoDaBoca({ x, y, numero, onde }: Globo, pedido: number): number {
  let perto = -1
  let menor = Infinity
  let quemTem = -1
  for (let i = 0; i < NUMEROS; i++) {
    if (onde[i] === FORA) continue
    if (numero[i] === pedido) quemTem = i
    const d = Math.hypot(x[i], y[i] - 1)
    if (d < menor) [perto, menor] = [i, d]
  }
  numero[quemTem] = numero[perto]
  numero[perto] = pedido
  return perto
}

/** O sorteio neste instante: solta as que já têm de estar a caminho e prende a última. */
export function encenar(globo: Globo, ms: number, bolas: readonly number[]): void {
  const { saidas, onde, x, y } = globo
  while (saidas.length < BOLAS && ms >= QUEDAS_MS[saidas.length] - SAIDA_MS) {
    const bola = globo.presa >= 0 ? globo.presa : maisPertoDaBoca(globo, bolas[saidas.length])
    onde[bola] = FORA
    globo.presa = -1
    saidas.push({ bola, deX: x[bola], deY: y[bola] })
  }
  if (saidas.length === BOLAS - 1 && ms >= PRENDE_MS && globo.presa < 0) {
    globo.presa = maisPertoDaBoca(globo, bolas[BOLAS - 1])
    onde[globo.presa] = PRESA
  }
}

/** Outro sorteio: as bolas da bandeja voltam por cima. */
export function recolher(globo: Globo): void {
  globo.saidas.forEach(({ bola }, i) => {
    globo.onde[bola] = NO_GLOBO
    globo.x[bola] = ((i % 5) - 2) * 0.16
    globo.y[bola] = -0.72 + Math.floor(i / 5) * 0.15
    globo.vx[bola] = globo.vy[bola] = 0
  })
  if (globo.presa >= 0) globo.onde[globo.presa] = NO_GLOBO
  globo.presa = -1
  globo.saidas = []
  globo.paradoS = 0
}

export const vagaDaBandeja = (i: number): { x: number; y: number } => ({ x: GLOBO.x + ((i % VAGAS_POR_FILEIRA) - (VAGAS_POR_FILEIRA - 1) / 2) * VAGA_W, y: FILEIRAS_Y[Math.floor(i / VAGAS_POR_FILEIRA)] })

/** Do círculo de raio 1 para o desenho da peça. */
export const lugarNaPeca = (x: number, y: number): { x: number; y: number } => ({ x: GLOBO.x + x * GLOBO.r, y: GLOBO.y + y * GLOBO.r })

const mistura = (a: number, b: number, s: number): number => a + (b - a) * s
/** Onde a queda troca de trecho: até a boca, pelo funil, e o salto até a vaga. */
const [NA_BOCA, NO_FUNIL] = [0.18, 0.4]
const PULO = 30
const ASSENTA_MS = 190

/** Quantas já pararam na vaga: a camada de baixo do desenho tem exatamente estas. */
export const assentadas = (ms: number): number => bolasPousadas(ms - ASSENTA_MS)

/** O mesmo sorteio sem a queda: cada bola fica no globo até a hora dela, e aparece na vaga já parada. */
export const semMovimento = (ms: number): number => (ms === Infinity ? ms : ([0, ...QUEDAS_MS][bolasPousadas(ms)] + ASSENTA_MS))

/** A última já espera na boca, sem escorregar até lá. */
export function prenderJa(globo: Globo): void {
  if (globo.presa < 0) return
  globo.x[globo.presa] = 0
  globo.y[globo.presa] = 1 - RAIO
}

/**
 * A bola `i` do sorteio a caminho da vaga dela, nas medidas do desenho. `s` = 1 quando ela pousa, em `QUEDAS_MS[i]`; depois
 * disso ela só quica um fio. `parada` = já pode ir para a camada que não se redesenha.
 */
export function lugarDaQueda({ deX, deY }: Globo['saidas'][number], i: number, ms: number): { x: number; y: number; raio: number; s: number; parada: boolean } {
  const vaga = vagaDaBandeja(i)
  const s = Math.min(1, Math.max(0, (ms - (QUEDAS_MS[i] - SAIDA_MS)) / SAIDA_MS))
  if (s >= 1) {
    const depois = (ms - QUEDAS_MS[i]) / ASSENTA_MS
    const quica = depois >= 1 ? 0 : 7 * Math.sin(Math.PI * depois) * (1 - depois)
    return { ...vaga, y: vaga.y - quica, raio: RAIO_NA_BANDEJA, s, parada: depois >= 1 }
  }
  const de = lugarNaPeca(deX, deY)
  const raio = mistura(RAIO * GLOBO.r, RAIO_NA_BANDEJA, Math.min(1, Math.max(0, (s - NA_BOCA) / (0.8 - NA_BOCA))))
  if (s < NA_BOCA) {
    const u = s / NA_BOCA
    return { x: mistura(de.x, GLOBO.x, u), y: mistura(de.y, BOCA_Y, u), raio, s, parada: false }
  }
  if (s < NO_FUNIL) {
    const u = (s - NA_BOCA) / (NO_FUNIL - NA_BOCA)
    return { x: GLOBO.x, y: mistura(BOCA_Y, FUNIL_Y, u * u), raio, s, parada: false }
  }
  const u = (s - NO_FUNIL) / (1 - NO_FUNIL)
  return { x: mistura(GLOBO.x, vaga.x, u), y: mistura(FUNIL_Y, vaga.y, u * u) - PULO * 4 * u * (1 - u) * (1 - u), raio, s, parada: false }
}
