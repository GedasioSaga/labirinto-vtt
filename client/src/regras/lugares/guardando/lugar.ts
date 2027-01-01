/** REFAZER UM LUGAR PRONTO GUARDANDO O QUE O MESTRE MEXEU: o terreno e a planta são os de `refeito` (`montar.ts`), e a conta peça a peça, a de `guardar.ts`. Puro. */
import type { MapData } from '../../../types/map'
import type { EscolhasDoLugar, LugarNoMapa } from '../../../types/mapa/lugares'
import { acharInteiro } from '../inteiro'
import { deNovo, refeito, type LugarPosto } from '../montar'
import { comAsCoisas, semAsCoisas, suasCoisas } from './coisas'
import { guardarAsPecas } from './guardar'
import { recadoDoQueFicou } from './recado'

/** O lugar não tem mais como ser comparado com o que nasceu: a planta dele mudou numa versão nova do programa. */
export const NAO_DA_PARA_GUARDAR = 'naoDaParaGuardar'

/** O registro do lugar novo com as peças que ficaram. */
export const comAsPecas = (lugar: LugarNoMapa, { pecas, placa }: { readonly pecas: readonly LugarNoMapa['pecas'][number][]; readonly placa?: string }): LugarNoMapa => {
  const { placa: _antes, ...resto } = lugar
  return { ...resto, ...(placa === undefined ? {} : { placa }), pecas }
}

/** `null` = não cabe em mapa nenhum. */
export function refeitoGuardando(map: MapData, id: string, muda: Partial<EscolhasDoLugar>, novoId: () => string, zona?: string): LugarPosto | typeof NAO_DA_PARA_GUARDAR | null {
  const inteiro = acharInteiro(map, { qual: 'lugar', id })
  if (inteiro === null || inteiro.qual !== 'lugar') return null
  const era = inteiro.registro
  const igual = deNovo(map, era)
  if (igual.lugar.largura !== era.largura || igual.lugar.altura !== era.altura) return NAO_DA_PARA_GUARDAR
  const coisas = suasCoisas(map, inteiro)
  // As Salas se casam aqui, uma a uma: as de antes não podem sair levando o que mora nelas.
  const posto = refeito(semAsCoisas(map, coisas), id, muda, novoId, zona, (_antes, depois) => depois)
  if (posto === null) return null
  const { lugar } = posto
  const feito = guardarAsPecas({
    antes: map, era, nasceu: { map: igual.map, pecas: igual.lugar.pecas }, depois: posto.map, novo: lugar, mesmaPlanta: era.tipo === lugar.tipo && era.tamanho === lugar.tamanho && era.semente === lugar.semente,
  })
  if (feito === null) return NAO_DA_PARA_GUARDAR
  // as: as peças são as do lugar novo e as do antigo, que são deste tipo.
  const novo = comAsPecas(lugar, { ...feito, pecas: feito.pecas as LugarNoMapa['pecas'] })
  const comTudo = comAsCoisas(map, feito.map, coisas, feito.passoPara)
  return { map: { ...comTudo, lugares: comTudo.lugares?.map((l) => (l.id === id ? novo : l)) }, lugar: novo, avisos: [...posto.avisos, ...recadoDoQueFicou(feito.conta())] }
}
