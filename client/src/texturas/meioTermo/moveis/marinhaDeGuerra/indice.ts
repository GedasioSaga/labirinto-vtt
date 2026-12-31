/**
 * O ÍNDICE DA MARINHA DE GUERRA (31/12/2026): as versões de cada peça, com o que ela mexe, no molde de `../basePorFora/indice.ts`.
 */
import { IDS_DA_MARINHA_DE_GUERRA, type IdDaMarinhaDeGuerra } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { bateriaEmArco, canhaoGiratorioDuplo, casamata, porticoDeEntrada, torreDeComando } from './defesa'
import { boiaDeAmarrar, celaDoMar, minaMaritima, periscopio, quadroDePatentes, rampaDeBarcos, sireneDeAlarme } from './miudezas'
import { muralhaPortao, muralhaQuina, muralhaReta, muralhaTorre } from './muralha'
import { correnteDoPorto, docaSeca, guindasteDeCais, portaoDoMar } from './porto'
import { armarioDeArmas, arquibancadaDeFormatura, bancadaDeRancho, estatuaDoAlmirante, obstaculosDeTreino, painelDeComando } from './quartel'

const VERSOES: Readonly<Record<IdDaMarinhaDeGuerra, VersoesDaMaquina>> = {
  muralhaReta, muralhaQuina, muralhaTorre, muralhaPortao, porticoDeEntrada, bateriaEmArco, canhaoGiratorioDuplo, casamata, torreDeComando, docaSeca,
  guindasteDeCais, portaoDoMar, correnteDoPorto, estatuaDoAlmirante, obstaculosDeTreino, arquibancadaDeFormatura, armarioDeArmas, bancadaDeRancho, painelDeComando,
  minaMaritima, periscopio, quadroDePatentes, rampaDeBarcos, celaDoMar, sireneDeAlarme, boiaDeAmarrar,
}

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDaMarinhaDeGuerra(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  const versoes = Object.hasOwn(VERSOES, tipo) ? VERSOES[tipo as IdDaMarinhaDeGuerra] : undefined // as: a chave existe na tabela
  return versoes?.[versao ?? Object.keys(versoes)[0]] ?? null
}

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDaMarinhaDeGuerra, T> {
  return Object.fromEntries(IDS_DA_MARINHA_DE_GUERRA.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDaMarinhaDeGuerra, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DA_MARINHA_DE_GUERRA: Record<IdDaMarinhaDeGuerra, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DA_MARINHA_DE_GUERRA: Record<IdDaMarinhaDeGuerra, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
export const TIPOS_DA_MARINHA_DE_GUERRA_QUE_MEXEM: ReadonlySet<TipoMobilia> = new Set(IDS_DA_MARINHA_DE_GUERRA.filter((id) => Object.values(VERSOES[id]).some((v) => v.mexe !== null)))
