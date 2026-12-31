/** O ÍNDICE DAS PEÇAS DO VULCÃO (30/12/2026): as versões de cada uma, com o que ela mexe e o vapor, no molde de `../basesNoCeu/indice.ts`. */
import { IDS_DO_VULCAO, type IdDoVulcao } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { altarDeLava, canalDeLava, casaNaCinza, estatuaDePedraNegra, forjaDeLava } from './deQuemMora'
import { bombaVulcanica, colunaDeBasalto, geiserDeVapor, pedraEmCorda, pocaDeLava } from './doChao'

const VERSOES: Readonly<Record<IdDoVulcao, VersoesDaMaquina>> = {
  geiserDeVapor, pocaDeLava, bombaVulcanica, colunaDeBasalto, pedraEmCorda, altarDeLava, forjaDeLava, canalDeLava, estatuaDePedraNegra, casaNaCinza,
}

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDoVulcao(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  const versoes = Object.hasOwn(VERSOES, tipo) ? VERSOES[tipo as IdDoVulcao] : undefined // as: a chave existe na tabela
  return versoes?.[versao ?? Object.keys(versoes)[0]] ?? null
}

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDoVulcao, T> {
  return Object.fromEntries(IDS_DO_VULCAO.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDoVulcao, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DO_VULCAO: Record<IdDoVulcao, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DO_VULCAO: Record<IdDoVulcao, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
const comAlguma = (tem: (v: VersaoDaMaquina) => boolean): ReadonlySet<TipoMobilia> => new Set(IDS_DO_VULCAO.filter((id) => Object.values(VERSOES[id]).some(tem)))
export const TIPOS_DO_VULCAO_QUE_MEXEM = comAlguma((v) => v.mexe !== null)
export const TIPOS_DO_VULCAO_COM_VAPOR = comAlguma((v) => v.vapor !== null)
