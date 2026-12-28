import type { RelogioDoJogo } from '../lib/jogosDeMesa/contrato'

/**
 * O RELÓGIO DA MESA (27/12/2026): o prazo do jogo que anda sozinho com o tempo (`relogio` no motor; hoje, o pôquer). O
 * motor diz quanto dura cada espera; aqui se guarda até quando, na HORA DA MESA, que para enquanto a cena está em pausa
 * ou em batalha. Puro: a hora entra de fora, e quem acorda a sessão é a ponte, a mesma que acorda os robôs.
 */

/** A demora da rede não come o tempo de quem joga: o host espera isto a mais e não conta na tela. */
const FOLGA_DO_FIO_MS = 700
/** Quem caiu e já perdeu uma vez não segura a mesa de novo. */
const QUEM_CAIU_MS = 2000
/** De quanto em quanto o host confere, no máximo, se a cena parou ou voltou. */
export const TIQUE_DA_MESA_MS = 1000

export interface RelogioDaMesa {
  /** A espera de agora; muda, e o prazo recomeça. */
  marco: number | null
  /** Na hora da mesa; `null` = sem prazo. */
  prazo: number | null
  /** É o tempo de alguém pensar: só este aparece na tela. */
  daVez: boolean
  /** Quando a cena parou; `null` = anda. */
  parouEm: number | null
  /** Quanto tempo a mesa já ficou parada. */
  parado: number
  /** Lugares de quem caiu e deixou o tempo acabar. */
  perderam: Set<number>
}

export const criarRelogioDaMesa = (): RelogioDaMesa => ({ marco: null, prazo: null, daVez: false, parouEm: null, parado: 0, perderam: new Set() })

export const horaDaMesa = (r: RelogioDaMesa, agora: number): number => (r.parouEm ?? agora) - r.parado

/** A cena parou ou voltou. Diz se mudou. */
export function pararAMesa(r: RelogioDaMesa, parada: boolean, agora: number): boolean {
  if (parada === (r.parouEm !== null)) return false
  if (r.parouEm === null) r.parouEm = agora
  else {
    r.parado += agora - r.parouEm
    r.parouEm = null
  }
  return true
}

/** Marca o prazo da espera nova; a mesma espera segue com o que já tinha. O robô não tem prazo: quem o apressa é ele. */
export function acertarOPrazo(r: RelogioDaMesa, espera: ReturnType<RelogioDoJogo<unknown>['espera']>, lugar: number | null, quem: { robo: boolean; caiu: boolean }, agora: number): void {
  if (espera === null) {
    r.marco = null
    r.prazo = null
    return
  }
  if (espera.marco === r.marco) return
  r.marco = espera.marco
  r.daVez = espera.daVez
  if (!espera.daVez) r.prazo = horaDaMesa(r, agora) + espera.ms
  else if (quem.robo) r.prazo = null
  else r.prazo = horaDaMesa(r, agora) + (quem.caiu && lugar !== null && r.perderam.has(lugar) ? Math.min(QUEM_CAIU_MS, espera.ms) : espera.ms) + FOLGA_DO_FIO_MS
}

export const venceu = (r: RelogioDaMesa, agora: number): boolean => r.prazo !== null && horaDaMesa(r, agora) >= r.prazo

/** Quem caiu voltou: a vez dele ganha o tempo inteiro. */
export function voltouAMesa(r: RelogioDaMesa, lugar: number, eAVezDele: boolean): void {
  if (r.perderam.delete(lugar) && eAVezDele) r.marco = null
}

/** O que a tela de quem está longe lê: quanto falta agora. */
export function relogioNoFio(r: RelogioDaMesa, agora: number): { restaMs?: number; parada?: true } {
  return {
    ...(r.prazo === null || !r.daVez ? {} : { restaMs: Math.max(0, Math.round(r.prazo - FOLGA_DO_FIO_MS - horaDaMesa(r, agora))) }),
    ...(r.parouEm === null ? {} : { parada: true as const }),
  }
}

/** O que a tela do mestre lê: a hora em que acaba, que não muda a cada olhada; com a mesa parada, quanto falta. */
export function relogioDoMestre(r: RelogioDaMesa): { prazo?: number; restaMs?: number; parada?: true } {
  if (r.parouEm !== null) return relogioNoFio(r, r.parouEm)
  return r.prazo === null || !r.daVez ? {} : { prazo: r.prazo - FOLGA_DO_FIO_MS + r.parado }
}
