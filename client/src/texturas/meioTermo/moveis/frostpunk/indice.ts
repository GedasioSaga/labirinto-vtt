/**
 * O ÍNDICE DO FROSTPUNK (31/12/2026): as versões de cada peça nova, com o que ela mexe e a fumaça, e as versões que as peças de antes
 * ganharam, que se juntam às de sempre. No molde de `../dieselpunk/indice.ts`.
 */
import { IDS_DO_FROSTPUNK, type IdDoFrostpunk } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { automatoDeQuatroPatas } from './automato'
import { torreDeCalor, tuboGigante } from './calor'
import { postoDeCarvao, serrariaAVapor, siloComFaixa, trenoAVapor } from './carvao'
import { casaDeLata, panelaoDoRefeitorio, sinoDeTurno } from './casas'
import { NEVADAS_DAS_DE_ANTES } from './deAntes'
import { geloPendurado } from './gelo'
import { geradorCentral } from './gerador'
import { portaoDeEngrenagem } from './portao'

const VERSOES: Readonly<Record<IdDoFrostpunk, VersoesDaMaquina>> = {
  geradorCentral, torreDeCalor, siloComFaixa, tuboGigante, portaoDeEngrenagem, postoDeCarvao, serrariaAVapor, trenoAVapor, casaDeLata, panelaoDoRefeitorio, sinoDeTurno,
  geloPendurado, automatoDeQuatroPatas,
}

/** O que as peças de antes ganharam. As versões que elas já tinham não moram aqui, e seguem iguais. */
const NOVAS_DAS_DE_ANTES: Readonly<Partial<Record<TipoMobilia, VersoesDaMaquina>>> = NEVADAS_DAS_DE_ANTES

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDoFrostpunk(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  if (Object.hasOwn(VERSOES, tipo)) {
    const versoes = VERSOES[tipo as IdDoFrostpunk] // as: a chave existe na tabela
    return versoes[versao ?? Object.keys(versoes)[0]] ?? null
  }
  return NOVAS_DAS_DE_ANTES[tipo]?.[versao ?? ''] ?? null
}

const soOsDesenhos = (versoes: VersoesDaMaquina): VersoesDesenhadas => Object.fromEntries(Object.entries(versoes).map(([id, { inteira }]) => [id, inteira]))

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDoFrostpunk, T> {
  return Object.fromEntries(IDS_DO_FROSTPUNK.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDoFrostpunk, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DO_FROSTPUNK: Record<IdDoFrostpunk, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DO_FROSTPUNK: Record<IdDoFrostpunk, VersoesDesenhadas> = porId((versoes) => soOsDesenhos(Object.fromEntries(Object.entries(versoes).slice(1))))

/** A lista das versões desenhadas, com as que as peças de antes ganharam ao lado das que elas já tinham. */
export function comAsDoFrostpunk(desenhadas: Readonly<Partial<Record<TipoMobilia, VersoesDesenhadas>>>): Readonly<Partial<Record<TipoMobilia, VersoesDesenhadas>>> {
  const novas = Object.entries(NOVAS_DAS_DE_ANTES).map(([tipo, versoes]) => [tipo, { ...desenhadas[tipo as TipoMobilia], ...soOsDesenhos(versoes) }] as const) // as: a chave é da tabela
  return { ...desenhadas, ...Object.fromEntries(novas) }
}

const comAlguma = (tem: (v: VersaoDaMaquina) => boolean): ReadonlySet<TipoMobilia> =>
  new Set([...Object.entries(VERSOES), ...Object.entries(NOVAS_DAS_DE_ANTES)].filter(([, versoes]) => Object.values(versoes).some(tem)).map(([tipo]) => tipo as TipoMobilia))
/** Os tipos com peça que mexe em alguma versão daqui, e os que soltam fumaça ou vapor. */
export const TIPOS_DO_FROSTPUNK_QUE_MEXEM = comAlguma((v) => v.mexe !== null)
export const TIPOS_DO_FROSTPUNK_COM_NUVEM = comAlguma((v) => v.vapor !== null)
