import { OLHAR_ANTES_MS, type JogoSemTela, type Mao } from '../demonstracao/mao'
import type { Fechadura } from '../../lib/fechaduras/tipos'
import { acionar, colocar, estadoInicial, gerarMecanismo, type EstadoDoMecanismo, type Mecanismo } from './logica'

/** Pegar, pôr e puxar: cada gesto com tempo de ver qual engrenagem e qual eixo. */
const ENTRE_GESTOS_MS = 800

export interface MesaDoMecanismo {
  m: Mecanismo
  estado: EstadoDoMecanismo
  /** A engrenagem escolhida na bandeja. */
  naMao: string | null
  /** A alavanca foi puxada e a manivela está girando. */
  girando: boolean
}

export type GestoDoMecanismo = { faz: 'pegar'; peca: string } | { faz: 'por'; eixo: string } | { faz: 'puxar' }

function proximoGesto({ m, estado, naMao }: MesaDoMecanismo): GestoDoMecanismo {
  const tamanhoEm = (eixo: string) => m.pecas.find((p) => p.id === estado.postas[eixo])?.tamanho
  const falta = Object.entries(m.solucao).find(([eixo, tamanho]) => tamanhoEm(eixo) !== tamanho)
  if (falta === undefined) return { faz: 'puxar' }
  const [eixo, tamanho] = falta
  if (naMao !== null) return { faz: 'por', eixo }
  const postas = new Set(Object.values(estado.postas))
  const peca = m.pecas.find((p) => p.tamanho === tamanho && !postas.has(p.id))
  return peca === undefined ? { faz: 'puxar' } : { faz: 'pegar', peca: peca.id }
}

/** Monta a corrente da manivela até a trava, uma engrenagem por vez, e puxa a alavanca. */
export function maoDoMecanismo(): Mao<MesaDoMecanismo, GestoDoMecanismo> {
  let espera = OLHAR_ANTES_MS
  return (mesa, dt) => {
    espera -= dt
    if (mesa.girando || espera > 0) return null
    espera = ENTRE_GESTOS_MS
    return proximoGesto(mesa)
  }
}

/** O mecanismo do exemplo: sorteado na hora e sem peça que falta. */
export const EXEMPLO_DO_MECANISMO: Fechadura = { tipo: 'mecanismo', dificuldade: 'facil' }

export const MECANISMO_SEM_TELA: JogoSemTela<MesaDoMecanismo & { abriu?: boolean }, GestoDoMecanismo> = {
  comecar: (semente) => ({ m: gerarMecanismo(EXEMPLO_DO_MECANISMO, semente), estado: estadoInicial(), naMao: null, girando: false }),
  andar: (mesa) => mesa,
  fazer: (mesa, gesto) => {
    if (gesto.faz === 'pegar') return { ...mesa, naMao: gesto.peca }
    if (gesto.faz === 'por') return mesa.naMao === null ? mesa : { ...mesa, naMao: null, estado: colocar(mesa.m, mesa.estado, mesa.naMao, gesto.eixo).estado }
    const { resultado, estado } = acionar(mesa.m, mesa.estado)
    return { ...mesa, estado, abriu: resultado.tipo === 'abriu' }
  },
  fim: (mesa) => (mesa.abriu === undefined ? null : mesa.abriu ? 'venceu' : 'falhou'),
}
