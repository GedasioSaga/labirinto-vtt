import type { PinosNoToque } from './marcadorDeContinente'
import type { CamadaId, FloorPiece, MapData } from '../types/map'
import { selectEntitiesInArea, type AreaRect } from './areaSelection'
import type { Bloco } from './floorBlocks'
import { apagarBlocosDoChao, findFloorPieceAt } from './floorTool'
import { resolveHoverHit, type HoverHit, type HoverHitInput } from './hoverHitTest'
import { comPiso, mapaDoPiso, pisoDe } from './pisos'
import { camadaTravadaNaBorracha, findLockedLayerAt, findSelectableAt, type Point } from './selectionHitTest'
import { selectionFromAreaSelection, type SelectionSet } from './selectionModel'
import type { SelectionKind } from '../types/tools'
import { riscosDoPiso, trilhoPorCima, type TrilhoPorCima } from './terrenoNaSelecao'
import { abismosDoPiso } from './abismo'
import { genteNoPiso, plataformasNoPiso } from './noChaoDaSelecao'

/**
 * PISOS NA MESMA CENA — as ferramentas do editor que MIRAM o mapa agem só no
 * piso em edição. O mestre vê um piso por vez (`mapaDoPiso`); o que está em
 * outro piso no mesmo lugar não aparece, então não pode ser pego pelo laço
 * nem furado pela borracha de blocos (o balde, ver `lib/camadasDoPincel.ts`).
 */

/**
 * A seleção do mestre só com o que está no piso em edição. Item que saiu dele
 * — a ficha que o jogador levou pela escada — sai da seleção: continuaria
 * escolhido e invisível, e o Delete apagaria o que o mestre não vê. Nada
 * saiu: a PRÓPRIA seleção (quem assina a store não redesenha à toa).
 */
export function selecaoNoPiso(map: MapData, piso: number, selection: SelectionSet): SelectionSet {
  if (selection.length === 0) return selection
  const doPiso = mapaDoPiso(map, piso)
  const listas: Record<SelectionKind, readonly { id: string }[]> = {
    token: doPiso.tokens,
    wall: doPiso.walls,
    light: doPiso.lights,
    region: doPiso.regions,
    stair: doPiso.stairs,
    prop: doPiso.props,
    drawing: doPiso.drawings,
    floor: doPiso.floor,
    carimbo: doPiso.carimbos ?? [],
    pin: doPiso.pins,
    zone: doPiso.concealZones,
    agua: doPiso.aguas ?? [],
    // O mapa do piso não recorta o barranco: os riscos do piso, pelo campo `piso` de cada um.
    barranco: riscosDoPiso(map.barranco, piso),
    // Nem o abismo: os do piso, pelo campo `piso` de cada um.
    abismo: abismosDoPiso(map.abismos, piso),
    trilho: doPiso.trilhos ?? [],
    poca: doPiso.pocas ?? [],
    plataforma: plataformasNoPiso(map, piso),
    gente: genteNoPiso(map, piso),
  }
  // Os ids de cada tipo num conjunto, só dos tipos que a seleção tem: o laço
  // que pega 5.000 carimbos não pode virar 5.000 × 5.000 comparações.
  const ids = new Map<SelectionKind, ReadonlySet<string>>()
  const idsDo = (kind: SelectionKind): ReadonlySet<string> => {
    const feitos = ids.get(kind)
    if (feitos !== undefined) return feitos
    const novos = new Set(listas[kind].map((entidade) => entidade.id))
    ids.set(kind, novos)
    return novos
  }
  const fica = selection.filter((item) => idsDo(item.kind).has(item.id))
  return fica.length === selection.length ? selection : fica
}

/**
 * O pino selecionado (`selectedPinId`, fora de `selection`) só se ele está no
 * piso em edição. O pino preso a uma ficha (`presoA`) sobe com ela pela
 * escada: selecionado e invisível, o Delete o apagaria sem o mestre ver.
 * Nenhum pino, ou ele está no piso: o PRÓPRIO id.
 */
export function pinoNoPiso(map: MapData, piso: number, pinId: string | null): string | null {
  if (pinId === null) return null
  return mapaDoPiso(map, piso).pins.some((pino) => pino.id === pinId) ? pinId : null
}

/** Laço (arrasto no vazio com Selecionar): só o que está no piso em edição. `pinos`: MAPA DE CONTINENTE, o pino inteiro conta. */
export function selecaoDoLacoNoPiso(map: MapData, piso: number, rect: AreaRect, pinos?: PinosNoToque): SelectionSet {
  return selectionFromAreaSelection(selectEntitiesInArea(mapaDoPiso(map, piso), rect, pinos, piso))
}

/**
 * Hover ocioso (anel e cursor "clicável"): só o que está no piso em edição.
 * O item de outro piso no mesmo lugar não aparece na tela e o clique
 * (`clickSelectMap`) não o pega — o hover não pode prometer esse clique.
 */
export function hoverNoPiso(input: HoverHitInput, piso: number): HoverHit {
  return resolveHoverHit({ ...input, map: mapaDoPiso(input.map, piso), piso })
}

/**
 * Camada travada sob o ponto, olhando só o piso em edição: o item de cima que
 * barra o gesto tem de ser um que o mestre vê. Uma ficha do térreo em camada
 * travada não impede de pegar a parede do 1º piso no mesmo lugar. O trilho
 * por cima da sala responde por ele, e não por ela.
 */
export function camadaTravadaNoPiso(map: MapData, piso: number, point: Point, pinos?: PinosNoToque): CamadaId | null {
  if (map.lockedLayers.length === 0) return null
  const trilho = trilhoNoClique(map, piso, point, pinos)
  return trilho === null ? findLockedLayerAt(mapaDoPiso(map, piso), point, pinos) : trilho.travada
}

/** O trilho, a plataforma ou a poça que o clique do Selecionar pega no ponto (`trilhoPorCima`), entre os do piso em edição. */
export function trilhoNoClique(map: MapData, piso: number, point: Point, pinos?: PinosNoToque): TrilhoPorCima | null {
  if (map.trilhos === undefined && map.pocas === undefined && map.plataformas === undefined) return null
  const doPiso = mapaDoPiso(map, piso)
  return trilhoPorCima(doPiso, piso, point, findSelectableAt(doPiso, point, pinos))
}

/** A barreira da borracha (`camadaTravadaNaBorracha`), olhando só o piso em edição, pela mesma razão. */
export function camadaTravadaNaBorrachaNoPiso(map: MapData, piso: number, point: Point, pinos?: PinosNoToque): CamadaId | null {
  return camadaTravadaNaBorracha(mapaDoPiso(map, piso), point, pinos)
}

/** Peça de chão sob o ponto, só entre as do piso em edição. */
export function pecaDeChaoNoPiso(map: MapData, piso: number, point: Point): FloorPiece | null {
  return findFloorPieceAt(mapaDoPiso(map, piso), point)
}

/**
 * Borracha do pincel de blocos (botão direito ou Subtrair) no piso em edição:
 * as células saem só das peças DESTE piso, e o buraco que precisar nascer
 * nasce nele. As peças dos outros pisos ficam intocadas e na mesma posição da
 * lista — a ordem das peças é a ordem em que o chão se soma e se subtrai.
 * Nada apagado: o próprio mapa (quem chama não gasta Ctrl+Z).
 */
export function apagarBlocosNoPiso(map: MapData, piso: number, blocos: readonly Bloco[], cell: number, novoId: () => string): MapData {
  const doPiso = map.floor.filter((peca) => pisoDe(peca) === piso)
  const depois = apagarBlocosDoChao(doPiso, blocos, cell, novoId)
  if (depois === null) return map
  const porId = new Map(depois.map((peca) => [peca.id, peca]))
  const existiam = new Set(doPiso.map((peca) => peca.id))
  const mantidas = map.floor.flatMap((peca) => {
    if (pisoDe(peca) !== piso) return [peca]
    const nova = porId.get(peca.id)
    return nova === undefined ? [] : [nova]
  })
  const nascidas = depois.filter((peca) => !existiam.has(peca.id)).map((peca) => comPiso(peca, piso))
  return { ...map, floor: [...mantidas, ...nascidas] }
}
