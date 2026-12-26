/**
 * O PESO DO CANHÃO (26/12/2026): como cada um dos 6 se mexe na mão. Os números são os do protótipo aprovado
 * (`docs/design/imersao/canhao/regras.js` e `contas.js:113-179`). Só movimento: onde a bala cai, a firmeza e a recusa
 * continuam em `regras/canhao.ts`. Puro: entra o estado e o tempo, sai o estado.
 */
import { firmezaDepois, mirar, MODELO_DO_CANHAO, TREMOR_DO_CANHAO, type CanhaoResolvido, type MiraNoMapa, type Ponto } from '../../regras/canhao'
import type { ModeloDoCanhao } from '../../types/mapa/objetos'
import { limitar, VOLTA } from './tintaDoCanhao'

interface Peso {
  /** A mola que leva a peça ao rumo pedido e o tubo à distância pedida (quanto maior, mais ligeira). */
  readonly wAng: number
  readonly wDist: number
  /** Quanto a peça recua no disparo, em casas. */
  readonly coice: number
  /** Quanto a peça leva para voltar ao lugar depois do coice, em s. */
  readonly volta: number
  /** A arte recuada da peça aparece por isto, em s (0 = a peça não tem essa arte). */
  readonly aberta: number
}

const PESO: Readonly<Record<ModeloDoCanhao, Peso>> = {
  muralha: { wAng: 6.5, wDist: 6.5, coice: 0.75, volta: 2.2, aberta: 2.3 },
  morteiro: { wAng: 4.4, wDist: 3.8, coice: 0.18, volta: 1.4, aberta: 0 },
  orgao: { wAng: 8, wDist: 12, coice: 0.4, volta: 1.6, aberta: 0 },
  antiaereo: { wAng: 17, wDist: 17, coice: 0.14, volta: 0.5, aberta: 0 },
  jato: { wAng: 7.5, wDist: 8, coice: 0.1, volta: 0.8, aberta: 0 },
  gigante: { wAng: 2.7, wDist: 2.6, coice: 1.1, volta: 5, aberta: 4.5 },
}
const AMORTECE = 0.9
/** A mola anda em passos curtos: um quadro atrasado não a faz estourar. */
const PASSO_DA_MOLA_S = 1 / 120

/** O que a mão guarda entre um quadro e outro: o rumo (a partir da frente da peça), a distância e as velocidades. */
export interface MaoNoCanhao {
  desvio: number
  casas: number
  vDesvio: number
  vCasas: number
  firmeza: number
  /** Quanto o anel já rolou, em radianos: roda para o lado em que a mira anda. */
  rolou: number
}

export const voltaCurta = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a))
const rumo = (de: Ponto, ate: Ponto): number => Math.atan2(ate.y - de.y, ate.x - de.x)

export function maoNova(quer: MiraNoMapa, origem: Ponto, frente: number): MaoNoCanhao {
  return { desvio: voltaCurta(rumo(origem, quer.ponto) - frente), casas: quer.casas, vDesvio: 0, vCasas: 0, firmeza: 0, rolou: 0 }
}

export const pontoDaMao = (mao: MaoNoCanhao, origem: Ponto, frente: number, grid: number): Ponto => ({
  x: origem.x + Math.cos(frente + mao.desvio) * mao.casas * grid,
  y: origem.y + Math.sin(frente + mao.desvio) * mao.casas * grid,
})

/** Um passo da mira: a peça gira e o tubo sobe com o peso deles, atrás do lugar pedido. Devolve quanto andou, em casas. */
export function andarAMao(mao: MaoNoCanhao, c: CanhaoResolvido, origem: Ponto, frente: number, quer: MiraNoMapa, dt: number, grid: number): number {
  const p = PESO[c.modelo]
  const inteira = c.abertura >= 360
  const pedido = voltaCurta(rumo(origem, quer.ponto) - frente)
  const antes = pontoDaMao(mao, origem, frente, grid)
  const vMax = (c.vAng * Math.PI) / 180
  for (let resta = dt; resta > 1e-6; resta -= PASSO_DA_MOLA_S) {
    const h = Math.min(resta, PASSO_DA_MOLA_S)
    const falta = inteira ? voltaCurta(pedido - mao.desvio) : pedido - mao.desvio
    mao.vDesvio = limitar(mao.vDesvio + (p.wAng * p.wAng * falta - 2 * AMORTECE * p.wAng * mao.vDesvio) * h, -vMax, vMax)
    mao.desvio += mao.vDesvio * h
    mao.vCasas = limitar(mao.vCasas + (p.wDist * p.wDist * (quer.casas - mao.casas) - 2 * AMORTECE * p.wDist * mao.vCasas) * h, -c.vDist, c.vDist)
    mao.casas += mao.vCasas * h
  }
  // A mola passa um dedo do lugar; a mira nunca passa do alcance nem do quanto a peça vira.
  mao.casas = limitar(mao.casas, c.min, c.max)
  const meia = (c.abertura * Math.PI) / 360
  mao.desvio = inteira ? voltaCurta(mao.desvio) : limitar(mao.desvio, -meia, meia)
  const depois = pontoDaMao(mao, origem, frente, grid)
  const andou = Math.hypot(depois.x - antes.x, depois.y - antes.y) / grid
  mao.firmeza = firmezaDepois(mao.firmeza, dt, dt > 0 ? andou / dt : 0, c)
  mao.rolou += mao.vDesvio * dt * 1.6 + (mao.vCasas * dt * 9 * Math.PI) / 180
  return andou
}

/** A mira já chegou onde o clique marcou? */
export function chegouEm(mao: MaoNoCanhao, c: CanhaoResolvido, origem: Ponto, frente: number, marcado: Ponto, grid: number): boolean {
  const lugar = mirar(c, origem, frente, marcado, grid)
  if (c.forma === 'leque') return Math.abs(voltaCurta(rumo(origem, lugar.ponto) - frente - mao.desvio)) < 0.05
  const onde = pontoDaMao(mao, origem, frente, grid)
  return Math.hypot(onde.x - lugar.ponto.x, onde.y - lugar.ponto.y) < 0.3 * grid
}

/**
 * A entrada da mira: uma volta inteira, que perde força como roda pesada, passa um dedo do lugar e assenta. `u` de 0 a 1.
 * É só desenho: a mira já obedece ao mouse com ela girando.
 */
export function entradaDaMira(u: number): { readonly giro: number; readonly escala: number; readonly alfa: number; readonly pressa: number } {
  const v = limitar(u, 0, 1)
  const resta = 1 - v
  return { giro: -VOLTA * Math.pow(resta, 1.4) * Math.cos(v * Math.PI * 0.58), escala: 1 + 0.75 * resta * resta * resta, alfa: limitar(v * 6, 0, 1), pressa: Math.pow(resta, 0.7) }
}

const IDA_DO_COICE_S = 0.06
const SEGURA_O_COICE_S = 0.12
/** Com a arte recuada na tela, a peça inteira anda menos: o tubo já recuou no desenho. */
const COICE_COM_ARTE = 0.35

/** Quanto a peça está recuada `t` s depois do disparo, em casas: vai num tranco, segura e volta devagar. */
export function recuoDaPeca(modelo: ModeloDoCanhao, t: number): number {
  const p = PESO[modelo]
  const inteiro = p.coice * (p.aberta > 0 && modelo === 'muralha' ? COICE_COM_ARTE : 1)
  if (t < 0) return 0
  if (t < IDA_DO_COICE_S) return inteiro * (t / IDA_DO_COICE_S)
  const u = (t - IDA_DO_COICE_S - SEGURA_O_COICE_S) / p.volta
  if (u <= 0) return inteiro
  if (u >= 1) return 0
  return inteiro * (1 - u * u * (3 - 2 * u))
}

/** A peça está com a arte recuada (o tubo para trás, a culatra aberta) `t` s depois do disparo? */
export const estaRecuada = (modelo: ModeloDoCanhao, t: number): boolean => t >= 0 && t < PESO[modelo].aberta
export const duracaoDoCoice = (modelo: ModeloDoCanhao): number => Math.max(PESO[modelo].aberta, IDA_DO_COICE_S + SEGURA_O_COICE_S + PESO[modelo].volta)

export interface Tremor {
  readonly px: number
  readonly s: number
  /** O tranco: para que lado a tela vai primeiro (o contrário do cano), em radianos. Ausente = só treme. */
  readonly tranco?: number
}

/**
 * O coice na tela, na hora do disparo: quem está com o canhão na mão leva o do modelo inteiro; quem só vê, bem menos
 * (`contas.js:167`). `forca` é a que o mestre deu na ficha.
 */
export function coiceNaTela(modelo: ModeloDoCanhao, meu: boolean, forca: number, tranco: number): Tremor | null {
  const nivel = MODELO_DO_CANHAO[modelo].tremor
  const sentido = meu ? Math.max(nivel, 1) : nivel >= 3 ? 2 : nivel > 0 ? 1 : 0
  const px = TREMOR_DO_CANHAO.forca[sentido] * forca
  return px <= 0 ? null : { px, s: TREMOR_DO_CANHAO.duracao[sentido], tranco: tranco + Math.PI }
}

const TREMOR_HZ = 13
/** O gigante treme fundo e devagar (`contas.js:163`). */
const TREMOR_FUNDO_HZ = 8.5
const TREMOR_FUNDO_PX = 10

/** Onde a tela está `t` s depois de começar a tremer, em px: perde força ao quadrado, com a vertical a 70%. */
export function desvioDoTremor(tremor: Tremor, t: number): Ponto {
  const u = t / tremor.s
  if (u < 0 || u >= 1) return { x: 0, y: 0 }
  const some = (1 - u) * (1 - u)
  const hz = tremor.px >= TREMOR_FUNDO_PX ? TREMOR_FUNDO_HZ : TREMOR_HZ
  const x = tremor.px * some * Math.sin(VOLTA * hz * t)
  const y = tremor.px * 0.7 * some * Math.sin(VOLTA * hz * 0.83 * t + 1.7 * Math.min(1, t * 20))
  if (tremor.tranco === undefined) return { x, y }
  const empurra = tremor.px * 1.1 * Math.exp(-t * 11) * Math.min(1, t / 0.02)
  return { x: x * 0.7 + Math.cos(tremor.tranco) * empurra, y: y * 0.7 + Math.sin(tremor.tranco) * empurra }
}
