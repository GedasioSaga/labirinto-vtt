/**
 * O ÍNDICE DOS PONTOS TURÍSTICOS (30/12/2026): as versões de cada peça nova, com o que ela mexe, e as versões grandes da roda-gigante, do
 * carrossel, do coreto e da barraca de jogos, que se juntam às de sempre. No molde de `../vapor/indice.ts`.
 */
import { IDS_DOS_PONTOS_TURISTICOS, type IdDoPontoTuristico } from '../../../../lib/mobilia/doMovelDaArteNova/ids'
import type { TipoMobilia } from '../../../../lib/mobilia/tipos'
import type { MontarMovel } from '../contexto'
import type { VersaoDaMaquina, VersoesDaMaquina } from '../vapor/apoio'
import type { VersoesDesenhadas } from '../versoes'
import { barcoQueBalanca, carrosseisGrandes, rodasGrandes } from './brinquedos'
import { arquibancadaEmArco, jaulaDoCirco, picadeiro } from './circo'
import { barracasDeJogo, bilheteria, carrinhoDeDoces, portalDoPasseio } from './feira'
import { coretosGrandes, fonteDancante } from './jardim'
import { montanhaRussa } from './montanhaRussa'
import { palcoDeTeatro, poltronasDeTeatro } from './teatro'

const VERSOES: Readonly<Record<IdDoPontoTuristico, VersoesDaMaquina>> = {
  montanhaRussa, barcoQueBalanca, carrinhoDeDoces, bilheteria, portalDoPasseio, picadeiro, arquibancadaEmArco, jaulaDoCirco, fonteDancante, palcoDeTeatro, poltronasDeTeatro,
}

/** O que as peças de antes ganharam. A 1ª versão delas não mora aqui, e segue igual. */
const NOVAS_DAS_DE_ANTES = { rodaGigante: rodasGrandes, carrossel: carrosseisGrandes, coreto: coretosGrandes, barracaDeJogosDaFeira: barracasDeJogo } as const satisfies Readonly<Partial<Record<TipoMobilia, VersoesDaMaquina>>>
type DeAntes = keyof typeof NOVAS_DAS_DE_ANTES

/** A versão da peça com o que ela mexe; `undefined` = a de fábrica. `null` = o tipo ou a versão não são daqui. */
export function versaoDoPontoTuristico(tipo: TipoMobilia, versao: string | undefined): VersaoDaMaquina | null {
  if (Object.hasOwn(VERSOES, tipo)) {
    const versoes = VERSOES[tipo as IdDoPontoTuristico] // as: a chave existe na tabela
    return versoes[versao ?? Object.keys(versoes)[0]] ?? null
  }
  const novas: VersoesDaMaquina | undefined = Object.hasOwn(NOVAS_DAS_DE_ANTES, tipo) ? NOVAS_DAS_DE_ANTES[tipo as DeAntes] : undefined // as: a chave existe na tabela
  return novas?.[versao ?? ''] ?? null
}

const soOsDesenhos = (versoes: VersoesDaMaquina): VersoesDesenhadas => Object.fromEntries(Object.entries(versoes).map(([id, { inteira }]) => [id, inteira]))

function porId<T>(fazer: (versoes: VersoesDaMaquina) => T): Record<IdDoPontoTuristico, T> {
  return Object.fromEntries(IDS_DOS_PONTOS_TURISTICOS.map((id) => [id, fazer(VERSOES[id])])) as Record<IdDoPontoTuristico, T>
}

/** A 1ª versão de cada tipo, a de `MONTADORES`. */
export const MONTADORES_DOS_PONTOS_TURISTICOS: Record<IdDoPontoTuristico, MontarMovel> = porId((versoes) => Object.values(versoes)[0].inteira)
/** As outras versões, sem a 1ª. */
export const VERSOES_DOS_PONTOS_TURISTICOS: Record<IdDoPontoTuristico, VersoesDesenhadas> = porId((versoes) => Object.fromEntries(Object.entries(versoes).slice(1).map(([id, v]) => [id, v.inteira])))
/** As versões novas das peças de antes, para a lista `../versoes/`. */
export const DESENHOS_NOVOS_DAS_DE_ANTES: Record<DeAntes, VersoesDesenhadas> = {
  rodaGigante: soOsDesenhos(rodasGrandes), carrossel: soOsDesenhos(carrosseisGrandes), coreto: soOsDesenhos(coretosGrandes), barracaDeJogosDaFeira: soOsDesenhos(barracasDeJogo),
}
/** Os tipos com peça que mexe em alguma versão. Nenhum solta vapor. */
export const TIPOS_DOS_PONTOS_QUE_MEXEM: ReadonlySet<TipoMobilia> = new Set(
  [...Object.entries(VERSOES), ...Object.entries(NOVAS_DAS_DE_ANTES)].filter(([, versoes]) => Object.values(versoes).some((v) => v.mexe !== null)).map(([tipo]) => tipo as TipoMobilia),
)
