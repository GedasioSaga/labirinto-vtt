import { ENTRE_GESTOS_MS, OLHAR_ANTES_MS, REACAO_DA_MAO_MS, type JogoSemTela, type Mao } from '../demonstracao/mao'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { apertar, avancar, criarPartida, soltar, terminou, type PartidaDoLockPick } from './logica'

export type GestoDoLockPick = 'apertar' | 'soltar'

/** Segura até o pino estalar e solta logo em seguida, um pino por vez. */
export function maoDoLockPick(): Mao<PartidaDoLockPick, GestoDoLockPick> {
  let espera = OLHAR_ANTES_MS
  let segurando = false
  return (p, dt) => {
    espera -= dt
    if (!segurando) {
      if (p.fase !== 'parado' || espera > 0) return null
      segurando = true
      espera = REACAO_DA_MAO_MS
      return 'apertar'
    }
    if (p.fase === 'subindo') {
      if (!p.noPonto) espera = REACAO_DA_MAO_MS
      if (!p.noPonto || espera > 0) return null
    }
    segurando = false
    espera = ENTRE_GESTOS_MS
    return 'soltar'
  }
}

/** A fechadura do exemplo: nada da porta do mestre. */
export const EXEMPLO_DO_LOCK_PICK: Fechadura = { tipo: 'lockpick', dificuldade: 'facil' }

export const LOCK_PICK_SEM_TELA: JogoSemTela<PartidaDoLockPick, GestoDoLockPick> = {
  comecar: (semente) => criarPartida(EXEMPLO_DO_LOCK_PICK, semente),
  andar: (p, ms) => (p.comecou ? avancar(p, ms).partida : p),
  fazer: (p, gesto) => (gesto === 'apertar' ? apertar(p) : soltar(p)).partida,
  fim: (p) => (terminou(p) ? (p.fase === 'aberta' ? 'venceu' : 'falhou') : null),
}
