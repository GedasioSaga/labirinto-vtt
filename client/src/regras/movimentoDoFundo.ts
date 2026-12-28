/**
 * O FUNDO QUE SE MEXE, a conta pura (27/12/2026): o arranque e a freada do veículo, quantas casas o fundo corre por segundo,
 * o balanço da tela e de onde as ondas, as nuvens e o vento partem. Igual no mestre e na jogadora.
 * Quem chama: `pixi/fundo/relogioDoFundo.ts` (o fundo), `player/efeitosDaTela/corpoNaCamera.ts` (o balanço) e
 * `lib/sons/viagem/somDaViagem.ts` (o som segue o mesmo arranque).
 */
import type { FamiliaDoFundo } from './fundoDaCena'

/** Quanto o veículo leva para mudar de ritmo, em segundos. */
export const TEMPO_DA_MUDANCA_S = 1.5
/** Parado, andando devagar e andando rápido, de 0 a 1. */
export const FORCA_DO_RITMO = [0, 0.36, 1] as const

/** A passagem de um ritmo ao outro sem quina: guarda também a aceleração, para trocar no meio do caminho sem tranco. */
export interface Ritmo {
  /** O ritmo de agora, de 0 a 1. */
  v: number
  a: number
  de: number
  ate: number
  a0: number
  t: number
}

export const novoRitmo = (v: number): Ritmo => ({ v, a: 0, de: v, ate: v, a0: 0, t: TEMPO_DA_MUDANCA_S })

export function mudarRitmo(r: Ritmo, alvo: number): void {
  if (alvo === r.ate) return
  r.de = r.v
  r.a0 = r.a
  r.ate = alvo
  r.t = 0
}

/** Anda `dt` segundos na passagem e devolve o ritmo de agora. */
export function andarRitmo(r: Ritmo, dt: number): number {
  if (r.t < TEMPO_DA_MUDANCA_S) r.t = Math.min(TEMPO_DA_MUDANCA_S, r.t + dt)
  if (r.t >= TEMPO_DA_MUDANCA_S) {
    r.v = r.ate
    r.a = 0
    return r.v
  }
  const T = TEMPO_DA_MUDANCA_S
  const s = r.t / T
  const s2 = s * s
  const s3 = s2 * s
  // Hermite: sai com a velocidade e a aceleração que tinha e chega parado na nova. O `max` segura a sobra abaixo de zero.
  r.v = Math.max(0, (2 * s3 - 3 * s2 + 1) * r.de + (s3 - 2 * s2 + s) * T * r.a0 + (3 * s2 - 2 * s3) * r.ate)
  r.a = ((6 * s2 - 6 * s) * r.de + (3 * s2 - 4 * s + 1) * T * r.a0 + (6 * s - 6 * s2) * r.ate) / T
  return r.v
}

/** Casas por segundo com o "Fundo correndo" em 100 e o veículo no rápido: o mar e o céu são largos e passam devagar. */
const CORRIDA_A_100: Readonly<Record<FamiliaDoFundo, number>> = { agua: 5, ar: 5, trilhos: 15, tunel: 15, terra: 15 }

/** Quantas casas o fundo corre por segundo agora. `fundo`: a barra "Fundo correndo", de 0 a 100. */
export const casasPorSegundo = (familia: FamiliaDoFundo, ritmo: number, fundo: number): number => (CORRIDA_A_100[familia] * ritmo * fundo) / 100

const VOLTA = 2 * Math.PI
const suave = (t: number): number => {
  const s = Math.min(1, Math.max(0, t))
  return s * s * (3 - 2 * s)
}

export interface Balanco {
  x: number
  y: number
}

const SEM_BALANCO: Readonly<Balanco> = { x: 0, y: 0 }

/**
 * O balanço da tela dentro do veículo, em pontos da tela: de 1 a 3, conforme a barra. No mar e no céu é longo; no chão, curto.
 * `t` em segundos, `balanco` de 0 a 100. Só ondas somadas: não há sorteio nem quina.
 */
export function balancoDaViagem(familia: FamiliaDoFundo, t: number, ritmo: number, balanco: number): Readonly<Balanco> {
  if (ritmo <= 0 || balanco <= 0) return SEM_BALANCO
  const alcance = (1 + (2 * balanco) / 100) * suave(ritmo / FORCA_DO_RITMO[1]) * (0.7 + 0.3 * ritmo)
  const v = VOLTA * t
  const largo = familia === 'agua' || familia === 'ar'
  const y = largo ? 0.76 * Math.sin(v / 5.2) + 0.24 * Math.sin(v / 3.1 + 1) : 0.55 * Math.sin(v * 1.35) + 0.3 * Math.sin(v * 2.3 + 1.1)
  const x = largo ? 0.42 * Math.sin(v / 7.3 + 0.6) : 0.4 * Math.sin(v * 0.62 + 0.4)
  const m = Math.max(1, Math.hypot(x, y))
  return { x: (alcance * x) / m, y: (alcance * y) / m }
}

const JANELA_DA_FASE_MS = 6 * 60 * 60 * 1000
/** A janela vira às 5h, 11h, 17h e 23h de Brasília, fora do horário em que se joga. */
const VIRADA_DA_FASE_MS = 2 * 60 * 60 * 1000
/** A força em que a vida do fundo anda no tempo de verdade. */
const FORCA_DO_TEMPO_CERTO = 50

/** Quantos segundos de vida o fundo já tem ao abrir: sai do relógio, para o mestre e a jogadora verem quase a mesma onda. */
export function faseInicial(agoraMs: number, forca: number): number {
  const naJanela = (((agoraMs - VIRADA_DA_FASE_MS) % JANELA_DA_FASE_MS) + JANELA_DA_FASE_MS) % JANELA_DA_FASE_MS
  return (naJanela / 1000) * (forca / FORCA_DO_TEMPO_CERTO)
}

/** Quanto a vida do fundo anda em `dt` segundos: a força muda a velocidade daqui em diante, sem salto. */
export const passoDaVida = (dt: number, forca: number): number => dt * (forca / FORCA_DO_TEMPO_CERTO)
