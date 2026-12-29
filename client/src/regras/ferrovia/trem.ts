/**
 * O PASSO DO TREM (28/12/2026): arrancar, frear, virar o sentido e parar antes da ponta da linha ou de quem está no trilho. As contas do
 * protótipo que o dono aprovou. Um trem é um número só, onde a frente está; o resto sai de `composicao.ts`. Pura, sem relógio próprio.
 */
import { posicionar, pontasNoPercurso, FOLGA_DA_PONTA, type PoseDoVagao } from './composicao'
import { LONGE_DA_ESTACAO, paradaAdiante, passoDaParada, type NaEstacao, type ParadaDoPercurso } from './estacao'
import type { Percurso } from './percurso'
import type { AvisoNoTrilho, Trem, Vagao } from '../../types/mapa/trens'

/** Parado, devagar e a toda, em parte da velocidade do trem. */
export const MARCHAS = [0, 0.4, 1] as const
export type Marcha = 0 | 1 | 2

/** Casas por segundo. */
export const VELOCIDADE = { minima: 1, maxima: 10, fabrica: 6 } as const
/** Casas por segundo a cada segundo. */
const ARRANQUE = 1.3
export const FREIO = 3
/** Segundos parado na ponta da linha antes de voltar. */
export const ESPERA_NA_PONTA = { minima: 1, maxima: 120, fabrica: 4 } as const
/** Um tique longo é andado em pedaços deste tamanho, em segundos. */
const SUBPASSO = 0.05
/** Mais devagar que isto (casas por segundo) já é parado. */
const QUASE_PARADO = 0.12
/** Falta menos que isto (casas): já chegou. */
export const JA_CHEGOU = 0.02
/** Mais rápido que isto (casas por segundo) o trem não para na estação que ficou em cima dele agora: a freada seria um tranco. */
const CORRENDO = 1.5
/** Quanto o freio pode apertar para parar numa estação, em vezes o de sempre. */
const APERTO = 1.5
/** A estação que passou por menos que isto (casas), já quase parado, ainda é a dele. */
const POR_POUCO = 0.1

/** Casas entre dois trens da mesma linha. */
export const ENTRE_TRENS = 2

export const TETO_DE_TRENS = 3
export const TETO_DE_VAGOES = 8

export const FORCA_DE_FABRICA = { fumaca: 60, balanco: 50, som: 60, apito: 70 } as const
export type EfeitoDoTrem = keyof typeof FORCA_DE_FABRICA
/** De 0 a 100, inteiro. */
export const forcaDoEfeito = (efeitos: Trem['efeitos'], qual: EfeitoDoTrem): number => Math.round(efeitos?.[qual] ?? FORCA_DE_FABRICA[qual])

/** O aviso a quem está no trilho (`aviso.ts`): em segundos, e a força do tremor de 0 a 100. */
export const AVISO_NO_TRILHO = { antesS: { minima: 1, maxima: 5, fabrica: 2 }, tremor: 60 } as const
export const avisoDeFabrica = (): AvisoNoTrilho => ({ antesS: AVISO_NO_TRILHO.antesS.fabrica, tremor: AVISO_NO_TRILHO.tremor })

export interface EstadoDoTrem {
  /** O truque da frente da locomotiva, em px ao longo do percurso. */
  s: number
  /** Para que sentido do percurso a locomotiva aponta. */
  rumo: 1 | -1
  /** 1 = a locomotiva puxa; -1 = o trem vai de ré. */
  dir: 1 | -1
  /** Casas por segundo, sempre positivo. */
  v: number
  marcha: Marcha
  /** Freando para virar o sentido. */
  invertendo: boolean
  /** Casas andadas, com o sinal do sentido: a roda e o balanço saem daqui. */
  andou: number
  /** Segundos que faltam parado na ponta da linha; `null` = não está esperando. */
  espera: number | null
  /** Parado com as portas abertas, abrindo ou fechando; o trem de carga, só esperando. */
  naEstacao: NaEstacao | null
  /** As estações de onde ele acabou de sair, e quantas casas andou desde então: nelas ele não para de novo. */
  saiuDe: { ids: readonly string[]; andado: number } | null
}

export type FatoDoTrem = 'partiu' | 'parou' | 'inverteu' | 'chegou' | 'saiu'

/** Por que o trem com marcha está parado: a ponta da linha, ou outro trem na frente. */
export type PorqueParado = 'fim' | 'outro-trem'

export interface JeitoDoTrem {
  vagoes: readonly Vagao[]
  velocidade: number
  /** Segundos de espera na ponta; ausente = ele para lá e fica. */
  esperaS?: number
  /** As estações em que ele para (`paradasDoPercurso`). */
  paradas?: readonly ParadaDoPercurso[]
}

const suave = (t: number): number => {
  const k = Math.min(1, Math.max(0, t))
  return k * k * (3 - 2 * k)
}

/** Quanto falta (px) até o para-choque que vai na frente chegar à ponta da linha; na volta fechada, nunca chega. */
export function faltaAteAPonta(percurso: Percurso, poses: readonly PoseDoVagao[], rumo: 1 | -1, dir: 1 | -1, grid: number): number {
  if (percurso.linha.fechada) return Infinity
  const { nariz, cauda } = pontasNoPercurso(poses, rumo)
  const ponta = dir === 1 ? nariz : cauda
  const folga = FOLGA_DA_PONTA * grid
  return Math.max(0, rumo * dir === 1 ? percurso.linha.total - folga - ponta : ponta - folga)
}

/**
 * Um passo de `dt` segundos. `obstaculo`: quantos px faltam até parar encostado em quem está na frente (`null` = ninguém), medido no
 * começo do passo. O lugar novo sai em `s`; os carros, de `posicionar`.
 */
export function passoDoTrem(antes: EstadoDoTrem, jeito: JeitoDoTrem, percurso: Percurso, dt: number, obstaculo: number | null, grid: number): { estado: EstadoDoTrem; fatos: FatoDoTrem[] } {
  const e: EstadoDoTrem = { ...antes }
  const fatos: FatoDoTrem[] = []
  const { paradas = [] } = jeito
  /** Quanto falta (casas) até a ponta da linha e até a próxima estação. */
  const medir = (): { ponta: number; parada: ReturnType<typeof paradaAdiante>; comprimento: number } => {
    const poses = posicionar(percurso, jeito.vagoes, e.s, e.rumo, grid)
    const { nariz, cauda } = pontasNoPercurso(poses, e.rumo)
    const aoMenos = e.v < CORRENDO ? -POR_POUCO : (e.v * e.v) / (2 * FREIO * APERTO)
    const onde = { meio: (nariz + cauda) / 2, sentido: e.rumo * e.dir === 1 ? 1 : -1, aoMenos, menos: e.saiuDe?.ids ?? [] } as const
    return { ponta: faltaAteAPonta(percurso, poses, e.rumo, e.dir, grid) / grid, parada: paradas.length === 0 ? null : paradaAdiante(percurso, paradas, onde, grid), comprimento: Math.abs(nariz - cauda) / grid }
  }
  const { comprimento, ...comeco } = medir()
  let { ponta, parada } = comeco
  let estacao = parada?.falta ?? Infinity
  let gente = obstaculo === null ? Infinity : obstaculo / grid
  /** O caminho à frente mudou. O obstáculo foi medido para o de antes: neste passo o trem não anda, e parte no seguinte. */
  const outroCaminho = (): void => {
    ;({ ponta, parada } = medir())
    estacao = parada?.falta ?? Infinity
    gente = 0
  }
  const inverter = (): void => {
    e.dir = e.dir === 1 ? -1 : 1
    outroCaminho()
    fatos.push('inverteu')
  }
  const partes = Math.max(1, Math.ceil(dt / SUBPASSO - 1e-9))
  const passo = dt / partes
  for (let k = 0; k < partes; k += 1) {
    if (e.naEstacao !== null) {
      const { id } = e.naEstacao
      e.naEstacao = passoDaParada(e.naEstacao, passo, e.marcha > 0, percurso.tipo === 'metro')
      if (e.naEstacao !== null) continue
      fatos.push('saiu')
      if (id !== null) e.saiuDe = { ids: [...(e.saiuDe?.ids ?? []), id], andado: 0 }
      outroCaminho()
      // Quem anda sozinho volta da última estação: adiante dela o trem inteiro não cabe mais.
      if (id !== null && jeito.esperaS !== undefined && e.marcha > 0 && parada === null && ponta < comprimento) inverter()
      continue
    }
    if (e.espera !== null) {
      e.espera -= passo
      if (e.espera > 0) continue
      e.espera = null
      inverter()
    }
    const falta = Math.min(ponta, gente, estacao)
    const alvo = e.invertendo ? 0 : MARCHAS[e.marcha] * jeito.velocidade
    const antesDoPasso = e.v
    const precisa = (e.v * e.v) / (2 * Math.max(0.004, falta))
    if (falta <= JA_CHEGOU || (e.v > 0 && precisa >= FREIO * 0.98)) {
      // O freio aperta o quanto for preciso para parar encostado, nunca em cima.
      e.v = falta <= JA_CHEGOU ? 0 : Math.max(0, e.v - precisa * passo)
      if (e.v < QUASE_PARADO) e.v = 0
    } else if (e.v < alvo) e.v = Math.min(alvo, e.v + ARRANQUE * passo * (0.35 + 0.65 * suave(e.v / 1.2)))
    else if (e.v > alvo) e.v = Math.max(alvo, e.v - FREIO * passo * (0.3 + 0.7 * suave(e.v / 0.9)))
    if (e.v > 0 && e.v < QUASE_PARADO && alvo === 0) e.v = 0
    if (antesDoPasso > 0 && e.v === 0) fatos.push('parou')
    if (antesDoPasso === 0 && e.v > 0) fatos.push('partiu')
    const andado = Math.min(e.v * passo, falta)
    e.s += andado * grid * e.rumo * e.dir
    e.andou += andado * e.dir
    ponta -= andado
    gente -= andado
    estacao -= andado
    if (e.saiuDe !== null && andado > 0) e.saiuDe = e.saiuDe.andado + andado >= LONGE_DA_ESTACAO ? null : { ...e.saiuDe, andado: e.saiuDe.andado + andado }
    if (e.v > 0) continue
    if (e.invertendo) {
      e.invertendo = false
      inverter()
    } else if (e.marcha > 0 && parada !== null && (estacao <= JA_CHEGOU || ponta <= JA_CHEGOU)) {
      // Perto da ponta da linha o meio do trem não alcança a estação: parar na ponta é chegar.
      e.naEstacao = { id: parada.id, lado: parada.lado * e.rumo === 1 ? 1 : -1, esperaS: parada.esperaS, passou: 0 }
      fatos.push('chegou')
    } else if (jeito.esperaS !== undefined && e.marcha > 0 && ponta <= JA_CHEGOU && gente > JA_CHEGOU) e.espera = jeito.esperaS
  }
  if (percurso.linha.fechada && percurso.linha.total > 0) e.s = ((e.s % percurso.linha.total) + percurso.linha.total) % percurso.linha.total
  return { estado: e, fatos }
}

/** Até onde ele chega em `s` segundos, em casas, se ninguém o parar: do jeito que vai agora, e ainda ganhando velocidade se a marcha pede mais. */
export function andaEm({ v, marcha }: Pick<EstadoDoTrem, 'v' | 'marcha'>, velocidade: number, s: number): number {
  const alvo = Math.max(v, MARCHAS[marcha] * velocidade)
  const ganhando = Math.min(s, (alvo - v) / ARRANQUE)
  return v * ganhando + (ARRANQUE * ganhando * ganhando) / 2 + alvo * (s - ganhando)
}

export function tremParado(s: number, rumo: 1 | -1, dir: 1 | -1 = 1): EstadoDoTrem {
  return { s, rumo, dir, v: 0, marcha: 0, invertendo: false, andou: 0, espera: null, naEstacao: null, saiuDe: null }
}

/** O que falta mover para o último carro ou a locomotiva ficarem a esta distância do outro trem do mesmo percurso, em px; `null` = nenhum. */
export function faltaAteOutroTrem(percurso: Percurso, eu: { ponta: number; lado: 1 | -1 }, outros: readonly (readonly [number, number])[], alcance: number, grid: number): number | null {
  const { total, fechada } = percurso.linha
  let falta: number | null = null
  for (const [a, b] of outros) {
    const cru = eu.lado === 1 ? Math.min(a, b) - eu.ponta : eu.ponta - Math.max(a, b)
    // Na volta fechada o outro está sempre à frente, por um lado ou pelo outro; na aberta, quem ficou para trás não conta.
    const vao = fechada ? ((cru % total) + total) % total : cru
    if (vao < -1 || vao > alcance * grid) continue
    const livre = Math.max(0, vao - ENTRE_TRENS * grid)
    if (falta === null || livre < falta) falta = livre
  }
  return falta
}
