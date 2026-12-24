import { CONTAGEM } from './som'
import { criarPartida, criarRng, DT, forcaMax, passo, type Partida } from './sim'
import type { DificuldadeAlavanca } from './tipos'

/** Apertos por segundo da mão do exemplo: ritmo de gente disposta, sem cansar nem parar. */
const RITMO = 7.6
/** Quanto cada intervalo varia, para não soar como relógio. */
const VARIACAO = 0.12
const PRIMEIRO_APERTO_S = 0.25

export interface ExemploDaAlavanca {
  partida: Partida
  /** Anda a rodada até `s` segundos depois do "Prontos…". */
  andarAte(s: number): void
  tensao(): number
}

/** A MÃO DO "VER COMO É" DA ALAVANCA: o lugar do mestre (a partida de verdade) com alguém girando no ritmo certo. */
export function criarExemploDaAlavanca(dif: DificuldadeAlavanca, semente: string): ExemploDaAlavanca {
  const partida = criarPartida({ dif, jogadores: 1, tempo: null })
  const rng = criarRng(semente)
  let proximo = PRIMEIRO_APERTO_S
  return {
    partida,
    andarAte(s) {
      const alvo = s - CONTAGEM
      while (partida.fase === 'rodada' && partida.t + DT <= alvo) {
        const gira = partida.t >= proximo
        if (gira) proximo += (1 + VARIACAO * (rng() * 2 - 1)) / RITMO
        passo(partida, gira ? [0] : [])
      }
    },
    tensao: () => partida.forca / forcaMax(partida.R),
  }
}
