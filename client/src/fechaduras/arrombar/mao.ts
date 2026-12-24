import { ENTRE_GESTOS_MS, OLHAR_ANTES_MS, type JogoSemTela, type Mao } from '../demonstracao/mao'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { avancar, criarPartida, dentroDaZona, empurrar, msAteOCentro, terminou, type PartidaDoArrombar } from './logica'

/** Espera o marcador chegar ao meio da zona clara e empurra: no quadro seguinte ele já teria passado. */
export function maoDoArrombar(): Mao<PartidaDoArrombar, 'empurrar'> {
  let espera = OLHAR_ANTES_MS
  return (p, dt) => {
    espera -= dt
    if (p.fase !== 'pronto' || espera > 0 || !dentroDaZona(p) || msAteOCentro(p) > dt) return null
    espera = ENTRE_GESTOS_MS
    return 'empurrar'
  }
}

/** A porta do exemplo: nada da porta do mestre. */
export const EXEMPLO_DO_ARROMBAR: Fechadura = { tipo: 'arrombar', dificuldade: 'facil' }

export const ARROMBAR_SEM_TELA: JogoSemTela<PartidaDoArrombar, 'empurrar'> = {
  comecar: (semente) => criarPartida(EXEMPLO_DO_ARROMBAR, semente),
  andar: (p, ms) => avancar(p, ms).partida,
  fazer: (p) => empurrar(p).partida,
  fim: (p) => (terminou(p) ? (p.fase === 'aberta' ? 'venceu' : 'falhou') : null),
}
