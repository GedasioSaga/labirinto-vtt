import { ENTRE_GESTOS_MS, OLHAR_ANTES_MS, REACAO_DA_MAO_MS, type JogoSemTela, type Mao } from '../demonstracao/mao'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { avancar, criarPartida, EMBALO, NUMEROS_NO_DISCO, segurar, sentidoDaVez, soltar, terminou, type PartidaDoCofre, type Sentido } from './logica'

export type GestoDoCofre = Sentido | 'soltar'

/** Perto do número o bastante para soltar, no disco que não clica (a regra aceita bem mais no Fácil). */
const EM_CIMA_DO_NUMERO = 0.75

/** O disco que não clica: a marca está no número da vez, e a roda já pegou (antes da meia volta, soltar não vale nada). */
function noNumero(p: PartidaDoCofre): boolean {
  if (p.embalo < EMBALO) return false
  const adiante = Math.abs(p.posicao - p.combinacao[p.atual]) % NUMEROS_NO_DISCO
  return Math.min(adiante, NUMEROS_NO_DISCO - adiante) <= EM_CIMA_DO_NUMERO
}

/** Segura para o lado da vez até o disco clicar (ou, no que não clica, até o número) e solta; o próximo é para o outro lado. */
export function maoDoCofre(): Mao<PartidaDoCofre, GestoDoCofre> {
  let espera = OLHAR_ANTES_MS
  let segurando = false
  return (p, dt) => {
    espera -= dt
    if (!segurando) {
      if (terminou(p) || p.segurando !== null || espera > 0) return null
      segurando = true
      espera = REACAO_DA_MAO_MS
      return sentidoDaVez(p)
    }
    if (p.segurando !== null && !p.clica) {
      if (!noNumero(p)) return null
    } else if (p.segurando !== null) {
      if (p.janelaMs === null) espera = REACAO_DA_MAO_MS
      if (p.janelaMs === null || espera > 0) return null
    }
    segurando = false
    espera = ENTRE_GESTOS_MS
    return 'soltar'
  }
}

/** O cofre do exemplo: dois números sorteados na hora, nunca a combinação do mestre. */
export const EXEMPLO_DO_COFRE: Fechadura = { tipo: 'cofre', dificuldade: 'facil', numerosDoCofre: 2 }

/** O disco que não clica: a combinação é inventada, e a dica do exemplo a diz. */
export const EXEMPLO_DO_COFRE_MUDO: Fechadura = { tipo: 'cofre', dificuldade: 'facil', clique: false, combinacao: [30, 9], dica: 'Só de exemplo: 30 e depois 9.' }

export const cofreSemTela = (exemplo: Fechadura): JogoSemTela<PartidaDoCofre, GestoDoCofre> => ({
  comecar: (semente) => criarPartida(exemplo, semente),
  andar: (p, ms) => (p.comecou ? avancar(p, ms).partida : p),
  fazer: (p, gesto) => (gesto === 'soltar' ? soltar(p) : segurar(p, gesto, 'motor')).partida,
  fim: (p) => (terminou(p) ? (p.fase === 'aberta' ? 'venceu' : 'falhou') : null),
})
