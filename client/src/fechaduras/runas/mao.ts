import { OLHAR_ANTES_MS, type JogoSemTela, type Mao } from '../demonstracao/mao'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { acharSolucao, avancar, criarPartida, girar, terminou, type Giro, type PartidaDasRunas } from './logica'

/** Um giro por vez, com tempo de ver o anel andar e o vizinho ir junto. */
const ENTRE_GIROS_MS = 950

/** Gira pelo caminho mais curto até as runas ficarem na marca. */
export function maoDasRunas(): Mao<PartidaDasRunas, Giro> {
  let espera = OLHAR_ANTES_MS
  return (p, dt) => {
    espera -= dt
    if (terminou(p) || espera > 0) return null
    espera = ENTRE_GIROS_MS
    return acharSolucao(p.config, p.posicoes)[0] ?? null
  }
}

/** O selo do exemplo: sorteado na hora, nunca o da porta do mestre. */
export const EXEMPLO_DAS_RUNAS: Fechadura = { tipo: 'runas', dificuldade: 'facil' }

export const RUNAS_SEM_TELA: JogoSemTela<PartidaDasRunas, Giro> = {
  comecar: (semente) => criarPartida(EXEMPLO_DAS_RUNAS, semente),
  andar: (p, ms) => (p.comecou ? avancar(p, ms).partida : p),
  fazer: (p, giro) => girar(p, giro.anel, giro.sentido).partida,
  fim: (p) => (terminou(p) ? (p.fase === 'aberta' ? 'venceu' : 'falhou') : null),
}
