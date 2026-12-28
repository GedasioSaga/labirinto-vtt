import { sortearLugar, sorteioDaSemente, type EstadoDoSorteio } from '../lib/jogosDeMesa/cartas'
import type { JogoDeMesa } from '../lib/jogosDeMesa/contrato'

/**
 * O ROBÔ QUE COMPLETA A MESA (24/12/2026): o relógio dele. Quem escolhe o lance é o motor (`robo`, em
 * `lib/jogosDeMesa/`), que só lê a visão do lugar. Aqui se guarda quando cada robô vai agir: ele pensa um tempo a
 * partir da hora em que passou a ter o que fazer, e a mesa que muda enquanto isso não faz ele recomeçar a pensar.
 * Puro: a hora entra de fora, e quem acorda a sessão é a ponte (`ponte/minijogosNaPonte.ts`).
 */

type Motor = JogoDeMesa<unknown, unknown, unknown>

/** Quantas partes tem o acaso dele: um milhão de passos entre 0 e 1. */
const PASSOS_DO_ACASO = 1_000_000

export interface RelogioDosRobos {
  /** O sorteio é da partida, e a semente nunca viaja: quem a tivesse saberia o que ele vai fazer. */
  acaso: () => number
  /** lugar → quando ele age. */
  quando: Map<number, number>
}

export function criarRelogioDosRobos(semente: number): RelogioDosRobos {
  let sorteio: EstadoDoSorteio = sorteioDaSemente(semente)
  return {
    acaso: () => {
      const feito = sortearLugar(PASSOS_DO_ACASO, sorteio)
      sorteio = feito.sorteio
      return feito.lugar / PASSOS_DO_ACASO
    },
    quando: new Map(),
  }
}

/** Espera deste tamanho não é pensar: é deixar as pessoas agirem primeiro (dar as cartas). Se a mesa andou, ela caduca. */
const ESPERA_POR_GENTE_MS = 10_000

/** Marca a hora de quem passou a ter o que fazer e esquece a de quem já não tem. `soRobos` = nenhuma pessoa disputa a mão. */
export function marcarOsRobos(relogio: RelogioDosRobos, motor: Motor, estado: unknown, robos: readonly number[], lancesDe: (lugar: number) => unknown[], agora: number, soRobos = false): void {
  const robo = motor.robo
  if (robo === undefined) return
  for (const lugar of robos) {
    if (lancesDe(lugar).length === 0) {
      relogio.quando.delete(lugar)
      continue
    }
    const marcada = relogio.quando.get(lugar)
    if (marcada !== undefined && marcada - agora < ESPERA_POR_GENTE_MS) continue
    const nova = agora + robo.espera(motor.visaoDoLugar(estado, lugar), relogio.acaso, soRobos)
    relogio.quando.set(lugar, marcada === undefined ? nova : Math.min(marcada, nova))
  }
}

/** O robô que age primeiro; `null` = nenhum tem o que fazer. */
export function proximoRobo(relogio: RelogioDosRobos): { lugar: number; quando: number } | null {
  let primeiro: { lugar: number; quando: number } | null = null
  for (const [lugar, quando] of relogio.quando) if (primeiro === null || quando < primeiro.quando) primeiro = { lugar, quando }
  return primeiro
}
