/**
 * O ÍNDICE DO VAPOR (29/12/2026): as versões de cada máquina, do cano grosso e da engrenagem de parede, e as versões novas das peças que já existiam. O desenho
 * de cada versão, a parte que anda e a nuvem dela saem daqui para as listas de sempre (`../doIndice/desenhosDaArteNova.ts`,
 * `../versoes/` e `../pecasQueMexem.ts`).
 */
import { IDS_DO_VAPOR, type IdDoVapor } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersoesDesenhadas } from '../versoes'
import { bombaVazando, caldeiraRachada, chamineDeLatao, foleDeFabrica, foleRasgado, painelDeManometros, painelEstourado, respiroSoltandoVapor } from './antigas'
import { naMedida, type VersaoDaMaquina, type VersoesDaMaquina } from './apoio'
import { montarCanoComJuntaVazando } from './canoFino'
import { canoGrosso } from './canoGrosso'
import { bobinaDeCobre, holofoteGiratorio, mesaDeComando, paraRaios, relogioDeEngrenagens, telegrafoDeOrdens } from './comando'
import { caldeiraDeFornalha, condensador, tanqueDeVapor, torreDeResfriamento } from './fogo'
import { compressorDeAr, geradorDeCobre, motorAVapor, pistoesEmFila, prensaAVapor, turbinaAVapor, ventiladorDeChao } from './forca'
import { bancadaDeInventor, elevadorDeGrade, guindasteDeCorrente } from './oficina'
import { engrenagemDeParede } from './rodasDeParede'

/** A 1ª chave de cada uma é a versão de fábrica, que o mapa não grava. */
const DO_VAPOR: Readonly<Record<IdDoVapor, VersoesDaMaquina>> = {
  caldeiraDeFornalha, motorAVapor, turbinaAVapor, geradorDeCobre, compressorDeAr, prensaAVapor, pistoesEmFila, tanqueDeVapor, torreDeResfriamento, condensador,
  mesaDeComando, telegrafoDeOrdens, bobinaDeCobre, paraRaios, holofoteGiratorio, relogioDeEngrenagens, guindasteDeCorrente, bancadaDeInventor, elevadorDeGrade, ventiladorDeChao,
  canoGrosso, engrenagemDeParede,
}

/** As versões novas de quem já existia: só o que elas acrescentam. */
export const VERSOES_NOVAS_DE_ANTES = {
  caldeiraAVapor: { rachada: caldeiraRachada },
  bombaDePistao: { vazando: bombaVazando },
  fole: { deFabrica: foleDeFabrica, rasgado: foleRasgado },
  painelDeValvulas: { comManometros: painelDeManometros, estourado: painelEstourado },
  respiroBlindado: { soltandoVapor: respiroSoltandoVapor },
  chamineIndustrial: { deLatao: chamineDeLatao },
  cano: { juntaVazando: { inteira: montarCanoComJuntaVazando, mexe: null, vapor: naMedida(1, 1).versao(() => {}, { vapor: { x: 0, y: -2 } }).vapor } },
} as const satisfies Readonly<Partial<Record<TipoMobilia, VersoesDaMaquina>>>

const primeira = (versoes: VersoesDaMaquina): string => Object.keys(versoes)[0] ?? ''

/** Só os desenhos das versões, na forma da lista `versoes/`. */
export const soOsDesenhos = (versoes: VersoesDaMaquina): VersoesDesenhadas =>
  Object.fromEntries(Object.entries(versoes).map(([id, { inteira }]) => [id, inteira]))

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDoVapor, T> {
  return Object.fromEntries(IDS_DO_VAPOR.map((id) => [id, fazer(DO_VAPOR[id])])) as Record<IdDoVapor, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DO_VAPOR: Record<IdDoVapor, MontarMovel> = porId((versoes) => versoes[primeira(versoes)].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DO_VAPOR: Record<IdDoVapor, VersoesDesenhadas> = porId((versoes) => {
  const { [primeira(versoes)]: _aPrimeira, ...outras } = soOsDesenhos(versoes)
  return outras
})

/** A versão do tipo com o que ela mexe e solta; `undefined` = a de fábrica. `null` = o tipo ou a versão não são deste lote. */
export function versaoDoVapor(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  const versoes: VersoesDaMaquina | undefined = Object.hasOwn(DO_VAPOR, tipo)
    ? DO_VAPOR[tipo as IdDoVapor]
    : Object.hasOwn(VERSOES_NOVAS_DE_ANTES, tipo) ? VERSOES_NOVAS_DE_ANTES[tipo as keyof typeof VERSOES_NOVAS_DE_ANTES] : undefined
  if (versoes === undefined) return null
  const id = versao ?? (Object.hasOwn(DO_VAPOR, tipo) ? primeira(versoes) : '')
  return Object.hasOwn(versoes, id) ? versoes[id] : null
}

const todas = (): [TipoMobilia, VersoesDaMaquina][] => [...IDS_DO_VAPOR.map((id): [TipoMobilia, VersoesDaMaquina] => [id, DO_VAPOR[id]]), ...(Object.entries(VERSOES_NOVAS_DE_ANTES) as [TipoMobilia, VersoesDaMaquina][])]
const tiposCom = (parte: 'mexe' | 'vapor'): ReadonlySet<TipoMobilia> => new Set(todas().filter(([, versoes]) => Object.values(versoes).some((v) => v[parte] !== null)).map(([tipo]) => tipo))
export const TIPOS_DO_VAPOR_QUE_MEXEM = tiposCom('mexe')
export const TIPOS_DO_VAPOR_COM_NUVEM = tiposCom('vapor')
