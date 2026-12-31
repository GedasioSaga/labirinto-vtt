/**
 * O QUE CAI DO CÉU NA LUTA DE TESTE: o "Dano a céu aberto" da cena (mecânica 7) e o RAIO do mestre (31/12/2026). A arena não tem teto: a chuva de
 * fogo pega todo mundo no começo da vez; o raio pega um por rodada, em média, sorteado pela semente. Sem raio, a luta sai igual à de antes.
 * A lava que fere não cai do céu, mas segue a mesma conta do raio, na linha dela.
 */
import type { DanoQueCai } from '../../regras/danoDoCeu'
import { sorteioDoFogo } from '../../regras/sorteioDoFogo'
import type { OpcoesDoRobo } from './opcoesDoRobo'

const LIMITE_DO_SORTEIO = 1e6

/** Pega um por rodada, em média: a mesma conta para o raio e para a lava, cada um com o sorteio dele. */
const pegou = (semente: number, vez: number, qual: number, combatentes: number): boolean => sorteioDoFogo(semente % LIMITE_DO_SORTEIO, vez, qual) < 1 / Math.max(1, combatentes)

/** A LAVA QUE FERE da cena aberta na luta de teste. `undefined` = nenhuma. */
export function lavaDaLuta({ lava, danoDaLava = 0 }: OpcoesDoRobo, semente: number, combatentes: () => number): (() => number) | undefined {
  if (!lava || danoDaLava <= 0) return undefined
  let vez = 0
  return () => {
    vez += 1
    return pegou(semente, vez, 43, combatentes()) ? danoDaLava : 0
  }
}

export function ceuDaLuta({ chuvaDeFogo, danoDoCeu = 0, raio, danoDoRaio = 0 }: OpcoesDoRobo, semente: number, combatentes: () => number): (() => DanoQueCai) | undefined {
  const [doCeu, doRaio] = [chuvaDeFogo ? danoDoCeu : 0, raio ? danoDoRaio : 0]
  if (doCeu <= 0 && doRaio <= 0) return undefined
  let vez = 0
  return () => {
    vez += 1
    if (doRaio <= 0 || !pegou(semente, vez, 41, combatentes())) return { dano: doCeu, de: 'Dano a céu aberto' }
    return { dano: doCeu + doRaio, de: doCeu > 0 ? 'Dano a céu aberto e raio' : 'Raio' }
  }
}
