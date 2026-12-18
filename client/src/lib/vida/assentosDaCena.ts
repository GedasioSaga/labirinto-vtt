import type { MapData, Prop } from '../../types/map'
import { type AjusteDosAssentos, type Assento, assentosDaSala } from '../../regras/vida/assentos'
import { contextoDeCamadas } from '../camadas/consulta'

/**
 * OS ASSENTOS DA CENA, em cache (Cidade viva, parte 1, C3). A regra (`regras/vida/assentos.ts`) acha os assentos de uma
 * sala com a busca do alcance a partir da porta, que custa: aqui ela roda uma vez por sala e só de novo quando mudam os
 * objetos, as PAREDES (a porta que abre ou fecha muda o alcance), as salas, os carimbos, a grade ou as camadas.
 *
 * O mapa da cena é novo a cada tique (a ficha com vida anda), mas esses arrays ficam os mesmos: a chave é por eles, nunca
 * pelo mapa. O assento cujo objeto está numa camada oculta (do mestre ou dos jogadores) não conta: ninguém senta no ar,
 * e quem estava sentado nele levanta (`gente/senta.ts`). Sem React, Pixi, rede nem store.
 */

/** O que muda os assentos de uma sala. */
interface ChaveDaCena {
  readonly walls: MapData['walls']
  readonly regions: MapData['regions']
  readonly carimbos: MapData['carimbos']
  readonly grid: number
  readonly hiddenLayers: MapData['hiddenLayers']
  readonly ocultasDoJogador: MapData['ocultasDoJogador']
  readonly opacidadeDasCamadas: MapData['opacidadeDasCamadas']
  readonly versaoDasCamadas: MapData['versaoDasCamadas']
  readonly modeloCamadas: MapData['modeloCamadas']
}

interface Guardado {
  readonly chave: ChaveDaCena
  /** `<sala>|<corpo>` → os assentos. */
  readonly porSala: Map<string, readonly Assento[]>
}

const porObjetos = new WeakMap<readonly Prop[], Guardado>()

function chaveDe(map: MapData): ChaveDaCena {
  return {
    walls: map.walls,
    regions: map.regions,
    carimbos: map.carimbos,
    grid: map.grid,
    hiddenLayers: map.hiddenLayers,
    ocultasDoJogador: map.ocultasDoJogador,
    opacidadeDasCamadas: map.opacidadeDasCamadas,
    versaoDasCamadas: map.versaoDasCamadas,
    modeloCamadas: map.modeloCamadas,
  }
}

function mesmaChave(a: ChaveDaCena, b: ChaveDaCena): boolean {
  return (
    a.walls === b.walls &&
    a.regions === b.regions &&
    a.carimbos === b.carimbos &&
    a.grid === b.grid &&
    a.hiddenLayers === b.hiddenLayers &&
    a.ocultasDoJogador === b.ocultasDoJogador &&
    a.opacidadeDasCamadas === b.opacidadeDasCamadas &&
    a.versaoDasCamadas === b.versaoDasCamadas &&
    a.modeloCamadas === b.modeloCamadas
  )
}

/** Os objetos que estão à mostra para o mestre E para os jogadores: o assento oculto de alguém deixaria gente no ar. */
function objetosAMostra(map: MapData): ReadonlySet<string> {
  const camadas = contextoDeCamadas(map)
  return new Set(map.props.filter((p) => camadas.aparece(camadas.camadaDe('objeto', p)) && camadas.jogadorVeItem('objeto', p)).map((p) => p.id))
}

/**
 * Os assentos da sala (o mestre), na ordem da regra, sem os de objeto em camada oculta. `corpoCasas` troca o corpo de
 * quem senta (a ficha com vida é maior que o figurante); ausente = o do figurante. A MESMA lista enquanto nada muda.
 */
export function assentosDaCena(map: MapData, salaId: string, corpoCasas?: number): readonly Assento[] {
  const chave = chaveDe(map)
  let guardado = porObjetos.get(map.props)
  if (guardado === undefined || !mesmaChave(guardado.chave, chave)) {
    guardado = { chave, porSala: new Map() }
    porObjetos.set(map.props, guardado)
  }
  const nome = `${salaId}|${corpoCasas ?? ''}`
  const pronto = guardado.porSala.get(nome)
  if (pronto !== undefined) return pronto
  const ajuste: Partial<AjusteDosAssentos> | undefined = corpoCasas === undefined ? undefined : { corpoCasas }
  const aMostra = objetosAMostra(map)
  const assentos = assentosDaSala(map, salaId, ajuste).filter((a) => aMostra.has(a.objeto))
  guardado.porSala.set(nome, assentos)
  return assentos
}
