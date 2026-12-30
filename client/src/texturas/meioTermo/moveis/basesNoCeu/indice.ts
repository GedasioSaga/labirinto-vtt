/** O ÍNDICE DAS BASES NO CÉU (30/12/2026): as versões de cada peça, com o que ela mexe, no molde de `../vapor/indice.ts`. */
import { IDS_DAS_BASES_NO_CEU, type IdDaBaseNoCeu } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { nuvemSolta, passarosLonge } from './ar'
import { cascataDoCeu } from './cascata'
import { balaoDeSustentacao, escadaEmCaracol, jardimSuspenso, turbinaDeSustentacao } from './levante'
import { campanario, cupulaDeCobre, predioRedondo } from './predios'

const VERSOES: Readonly<Record<IdDaBaseNoCeu, VersoesDaMaquina>> = {
  cupulaDeCobre, predioRedondo, campanario, balaoDeSustentacao, turbinaDeSustentacao, escadaEmCaracol, jardimSuspenso, cascataDoCeu, nuvemSolta, passarosLonge,
}

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDaBaseNoCeu(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  const versoes = Object.hasOwn(VERSOES, tipo) ? VERSOES[tipo as IdDaBaseNoCeu] : undefined // as: a chave existe na tabela
  return versoes?.[versao ?? Object.keys(versoes)[0]] ?? null
}

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDaBaseNoCeu, T> {
  return Object.fromEntries(IDS_DAS_BASES_NO_CEU.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDaBaseNoCeu, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DAS_BASES_NO_CEU: Record<IdDaBaseNoCeu, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DAS_BASES_NO_CEU: Record<IdDaBaseNoCeu, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
/** Os tipos com peça que mexe em alguma versão. Nenhum solta vapor. */
export const TIPOS_DAS_BASES_QUE_MEXEM: ReadonlySet<TipoMobilia> = new Set(IDS_DAS_BASES_NO_CEU.filter((id) => Object.values(VERSOES[id]).some((v) => v.mexe !== null)))
