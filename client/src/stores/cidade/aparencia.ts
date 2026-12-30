/**
 * A CARA DA CIDADE (P46): o estilo das casas, os moinhos e as luzes. O que o mestre muda no cartão vale para a próxima cidade e, na hora, para a que
 * já está no mapa: cada mudança, um passo do desfazer.
 */
import { MOINHOS_DE_FABRICA } from '../../regras/cidade/estilo'
import type { EscolhasDosMoinhos, EstiloBranco } from '../../types/mapa/estiloDaCidade'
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

export function mudarMoinhos(muda: Partial<EscolhasDosMoinhos>, juntar?: string): void {
  const { escolhas, mudarEscolhas } = useObraDaCidade.getState()
  const moinhos: EscolhasDosMoinhos = { ...(escolhas.moinhos ?? MOINHOS_DE_FABRICA), ...muda }
  mudarEscolhas({ moinhos })
  // O pedido vai inteiro: com nenhum de pé, o tamanho e o vento escolhidos só existem no cartão.
  if (temCidade()) fazerNaCidade({ tipo: 'mudarMoinhos', muda: moinhos }, noPasso(juntar))
}
