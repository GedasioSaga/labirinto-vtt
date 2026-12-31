/**
 * O ÍNDICE DO DIESELPUNK (31/12/2026): as versões de cada peça nova, com o que ela mexe e a fumaça, e as versões que as peças de antes
 * ganharam, que se juntam às de sempre. No molde de `../pontosTuristicos/indice.ts`.
 */
import { IDS_DO_DIESELPUNK, type IdDoDieselpunk } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { aviaoAHelice } from './aviao'
import { chamineDeFabrica, torresDeConcreto } from './chamines'
import { estatuaDeco, holofoteDeBusca, letreiroDeco, relogioDePonto, sirene } from './deco'
import { ESTRAGOS_DAS_DE_ANTES } from './deAntes'
import { casamatas, elevadorDeCarga } from './defesa'
import { esteiraDeCarga, fornoDeFundicao, ponteRolante, prensaHidraulica } from './fabrica'
import { motorADiesel, turbogerador } from './forca'
import { bombaDeGasolina, bombaDePetroleo, mesaDaUsina, silosDeAco, tanqueNovo } from './oleo'
import { caminhaoAntigo, meiaLagarta, motoComCarro, tanqueDeGuerra } from './veiculos'

const VERSOES: Readonly<Record<IdDoDieselpunk, VersoesDaMaquina>> = {
  chamineDeFabrica, turbogerador, motorADiesel, esteiraDeCarga, prensaHidraulica, fornoDeFundicao, ponteRolante, letreiroDeco, sirene, relogioDePonto, bombaDePetroleo,
  bombaDeGasolina, caminhaoAntigo, meiaLagarta, tanqueDeGuerra, aviaoAHelice,
}

/** O que as peças de antes ganharam. As versões que elas já tinham não moram aqui, e seguem iguais. */
const NOVAS_DAS_DE_ANTES = {
  torreDeResfriamento: torresDeConcreto, tanqueDeCombustivel: tanqueNovo, siloDeGraos: silosDeAco, mesaDeComando: mesaDaUsina, elevadorDeGrade: elevadorDeCarga,
  holofoteDeVigia: holofoteDeBusca, bunkerDeConcreto: casamatas, moto: motoComCarro, estatua: estatuaDeco,
  ...ESTRAGOS_DAS_DE_ANTES,
} as const satisfies Readonly<Partial<Record<TipoMobilia, VersoesDaMaquina>>>

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDoDieselpunk(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  if (Object.hasOwn(VERSOES, tipo)) {
    const versoes = VERSOES[tipo as IdDoDieselpunk] // as: a chave existe na tabela
    return versoes[versao ?? Object.keys(versoes)[0]] ?? null
  }
  const novas: VersoesDaMaquina | undefined = Object.hasOwn(NOVAS_DAS_DE_ANTES, tipo) ? NOVAS_DAS_DE_ANTES[tipo as keyof typeof NOVAS_DAS_DE_ANTES] : undefined // as: a chave existe na tabela
  return novas?.[versao ?? ''] ?? null
}

const soOsDesenhos = (versoes: VersoesDaMaquina): VersoesDesenhadas => Object.fromEntries(Object.entries(versoes).map(([id, { inteira }]) => [id, inteira]))

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDoDieselpunk, T> {
  return Object.fromEntries(IDS_DO_DIESELPUNK.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDoDieselpunk, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DO_DIESELPUNK: Record<IdDoDieselpunk, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DO_DIESELPUNK: Record<IdDoDieselpunk, VersoesDesenhadas> = porId((versoes) => soOsDesenhos(Object.fromEntries(Object.entries(versoes).slice(1))))

/** A lista das versões desenhadas, com as que as peças de antes ganharam ao lado das que elas já tinham. */
export function comAsDoDieselpunk(desenhadas: Readonly<Partial<Record<TipoMobilia, VersoesDesenhadas>>>): Readonly<Partial<Record<TipoMobilia, VersoesDesenhadas>>> {
  const novas = Object.entries(NOVAS_DAS_DE_ANTES).map(([tipo, versoes]) => [tipo, { ...desenhadas[tipo as TipoMobilia], ...soOsDesenhos(versoes) }] as const) // as: a chave é da tabela
  return { ...desenhadas, ...Object.fromEntries(novas) }
}

const comAlguma = (tem: (v: VersaoDaMaquina) => boolean): ReadonlySet<TipoMobilia> =>
  new Set([...Object.entries(VERSOES), ...Object.entries(NOVAS_DAS_DE_ANTES)].filter(([, versoes]) => Object.values(versoes).some(tem)).map(([tipo]) => tipo as TipoMobilia))
/** Os tipos com peça que mexe em alguma versão daqui, e os que soltam fumaça ou vapor. */
export const TIPOS_DO_DIESELPUNK_QUE_MEXEM = comAlguma((v) => v.mexe !== null)
export const TIPOS_DO_DIESELPUNK_COM_NUVEM = comAlguma((v) => v.vapor !== null)
