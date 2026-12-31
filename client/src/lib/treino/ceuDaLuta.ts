/**
 * O QUE CAI DO CÉU NA LUTA DE TESTE: o "Dano a céu aberto" da cena (mecânica 7) e o RAIO do mestre (31/12/2026). A arena não tem teto: a chuva de
 * fogo pega todo mundo no começo da vez; o raio pega um por rodada, em média, sorteado pela semente. Sem raio, a luta sai igual à de antes.
 */
import type { DanoQueCai } from '../../regras/danoDoCeu'
import { sorteioDoFogo } from '../../regras/sorteioDoFogo'
import type { OpcoesDoRobo } from './opcoesDoRobo'

const LIMITE_DO_SORTEIO = 1e6

export function ceuDaLuta({ chuvaDeFogo, danoDoCeu = 0, raio, danoDoRaio = 0 }: OpcoesDoRobo, semente: number, combatentes: () => number): (() => DanoQueCai) | undefined {
  const [doCeu, doRaio] = [chuvaDeFogo ? danoDoCeu : 0, raio ? danoDoRaio : 0]
  if (doCeu <= 0 && doRaio <= 0) return undefined
  let vez = 0
  return () => {
    vez += 1
    const pegou = doRaio > 0 && sorteioDoFogo(semente % LIMITE_DO_SORTEIO, vez, 41) < 1 / Math.max(1, combatentes())
    if (!pegou) return { dano: doCeu, de: 'Dano a céu aberto' }
    return { dano: doCeu + doRaio, de: doCeu > 0 ? 'Dano a céu aberto e raio' : 'Raio' }
  }
}
