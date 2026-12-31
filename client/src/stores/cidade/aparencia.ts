/**
 * A CARA DA CIDADE (P46, P57): o estilo das casas, os moinhos, as luzes, o verde e a riqueza da capital, o terreno em volta e a tempestade. O que o mestre muda no cartão vale para a próxima cidade e, na hora, para a que
 * já está no mapa: cada mudança, um passo do desfazer.
 */
import { MOINHOS_DE_FABRICA } from '../../regras/cidade/estilo'
import { TEMPESTADE_DE_FABRICA, comecandoAgora, naAreiaDeFerro } from '../../regras/cidade/emVolta/tempestade'
import { FABRICA_DO_IMPERIO } from '../../regras/cidade/imperio/estilos'
import type { TempestadeDeFerro } from '../../types/mapa/ambiente'
import type { EscolhasDosMoinhos, EstiloBranco } from '../../types/mapa/estiloDaCidade'
import type { EnfeitesDoImperio } from '../../types/mapa/imperio'
import type { TerrenoDaCidade } from '../../types/mapa/terrenoDaCidade'
import { useMapStore } from '../mapStore'
import { fazerNaCidade, type ComoFazer } from './fazerACidade'
import { useObraDaCidade } from './obra'

const temCidade = (): boolean => useMapStore.getState().map.cidade !== undefined
const noPasso = (juntar: string | undefined): ComoFazer => (juntar === undefined ? {} : { juntar })

/** `null` = de volta às telhas. `juntar`: o arrasto de um controle é um passo só. */
export function mudarEstilo(estilo: EstiloBranco | null, juntar?: string): void {
  useObraDaCidade.getState().mudarEscolhas({ estilo: estilo ?? undefined })
  if (temCidade()) fazerNaCidade({ tipo: 'mudarEstilo', estilo }, noPasso(juntar))
}

/** Quanto as janelas e as lanternas acendem à tarde e à noite; 0 = apagadas. Nenhuma casa se refaz por elas. */
export function mudarLuzes(luzes: number, juntar?: string): void {
  useObraDaCidade.getState().mudarEscolhas({ luzes })
  if (temCidade()) useMapStore.getState().porLuzesDaCidade(luzes, juntar)
}

/** Quanto as ruas acendem à tarde e à noite; 0 = apagadas, e nada fica guardado. */
export function mudarRuasAcesas(ruasAcesas: number, juntar?: string): void {
  useObraDaCidade.getState().mudarEscolhas({ ruasAcesas: ruasAcesas === 0 ? undefined : ruasAcesas })
  if (temCidade()) useMapStore.getState().porRuasAcesas(ruasAcesas, juntar)
}

/** Quanto a tarde e a noite pintam a cena; 0 = a tinta de sempre. */
export function mudarCorDaHora(corDaHora: number, juntar?: string): void {
  useObraDaCidade.setState({ corDaMao: corDaHora })
  useObraDaCidade.getState().mudarEscolhas({ corDaHora })
  if (temCidade()) useMapStore.getState().porCorDaHora(corDaHora, juntar)
}

/** O verde, a riqueza e as bandeiras da capital valem na hora; o resto dela, na próxima. */
export function mudarImperio(muda: Partial<EnfeitesDoImperio>, juntar?: string): void {
  const { escolhas, mudarEscolhas } = useObraDaCidade.getState()
  mudarEscolhas({ imperio: { ...(escolhas.imperio ?? FABRICA_DO_IMPERIO), ...muda } })
  if (useMapStore.getState().map.cidade?.imperio !== undefined) fazerNaCidade({ tipo: 'mudarImperio', muda }, noPasso(juntar))
}

/** `null` = de volta à grama. Só a areia e o que está nela mudam. A tempestade que o cartão mostra ligada chega com a areia de ferro, no mesmo passo. */
export function mudarTerreno(terreno: TerrenoDaCidade | null, juntar?: string): void {
  const { tempestade, mudarEscolhas } = useObraDaCidade.getState()
  mudarEscolhas({ terreno: terreno ?? undefined })
  if (temCidade()) fazerNaCidade({ tipo: 'mudarTerreno', terreno }, { ...noPasso(juntar), ...(tempestade?.ligada === true ? { tempestade } : {}) })
}

/** A tempestade da areia de ferro: na hora, se é ela que está no mapa, e com a próxima cidade, se não. */
export function mudarTempestade(muda: Partial<TempestadeDeFerro>, juntar?: string): void {
  const { map, setAmbiente } = useMapStore.getState()
  const { tempestade } = useObraDaCidade.getState()
  const antes = (naAreiaDeFerro(map) ? map.ambiente?.tempestadeDeFerro : tempestade) ?? TEMPESTADE_DE_FABRICA
  const nova = comecandoAgora(antes, { ...antes, ...muda }, Date.now())
  useObraDaCidade.setState({ tempestade: nova })
  if (naAreiaDeFerro(map)) setAmbiente({ tempestadeDeFerro: nova }, juntar)
}

export function mudarMoinhos(muda: Partial<EscolhasDosMoinhos>, juntar?: string): void {
  const { escolhas, mudarEscolhas } = useObraDaCidade.getState()
  const moinhos: EscolhasDosMoinhos = { ...(escolhas.moinhos ?? MOINHOS_DE_FABRICA), ...muda }
  mudarEscolhas({ moinhos })
  // O pedido vai inteiro: com nenhum de pé, o tamanho e o vento escolhidos só existem no cartão.
  if (temCidade()) fazerNaCidade({ tipo: 'mudarMoinhos', muda: moinhos }, noPasso(juntar))
}
