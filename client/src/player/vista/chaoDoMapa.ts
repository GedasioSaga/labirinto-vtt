/** O chão do mapa do jogador: cor, modo imagem, chave por conteúdo, raster, paredes visíveis e grade (saíram do `PlayerView.tsx`, Fase 3). */
import { Graphics, Texture } from 'pixi.js'
import type { MapData, Wall } from '../../types/map'
import { rasterizeMinimap, hexToRgb } from '../../lib/minimapRaster'
import type { Rgb } from '../../lib/minimapRaster'
import { compileFloor } from '../../lib/floorSdf'
import { computeAlignedGridLines } from '../../lib/gridAlign'
import { drawGrid } from '../../pixi/drawGrid'
import { drawHexGrid } from '../../pixi/drawHexGrid'
import { drawTriGrid } from '../../pixi/drawTriGrid'
import { computeVisibleHexCenters } from '../../pixi/hexGrid'
import { computeVisibleTriEdges } from '../../pixi/triGrid'
import type { FloorPiece } from '../../types/map'
import type { PapelNoChao } from '../../documentos/tipos'
import type { PixelGrid } from '../../pixi/pixelAlign'
import { paredesVisiveis, planoVisivel } from '../../regras/camadas'
import { HEX_COLOR, MAP_BACKGROUND_RGB, DEFAULT_FLOOR, RASTER_SAMPLES } from './constantes'

export function safeRgb(hex: string | null, fallback: Rgb): Rgb {
  return hex && HEX_COLOR.test(hex) ? hexToRgb(hex) : fallback
}

/** Sem Chão Liso desenhado (modo imagem, Salas escondidas): a mesma lista vazia, para o entorno da água ficar guardado. */
export const SEM_CHAO_DA_AGUA: readonly FloorPiece[] = []

export function isRasterMode(map: MapData): boolean {
  return map.floorStyle.renderMode === 'raster'
}

/** Chave do chão: snapshot novo chega como objeto novo, então a igualdade é por conteúdo. */
export function floorKey(map: MapData): string {
  return JSON.stringify([map.width, map.height, map.grid, map.floor, map.lines, map.markers, map.floorStyle, map.hiddenLayers])
}

/**
 * Chave por conteúdo de uma camada, atrás de um portão por referência
 * (`contentChanged`). `refs`: os campos crus do mapa na última olhada; `key`:
 * o conteúdo do último desenho (`null` = nenhum ainda).
 */
/** DOCUMENTOS: o papel no chão ocupa ~0,6 casa (`pixi/drawDocumentos.ts`); o toque vale até a borda dele. */
export const RAIO_DO_PAPEL_EM_CASAS = 0.32
export const SEM_PAPEIS: readonly PapelNoChao[] = []

export interface ContentKey {
  refs: readonly unknown[] | null
  key: string | null
}

export function emptyContentKey(): ContentKey {
  return { refs: null, key: null }
}

/** Mesmos itens, um a um, por `===`: referência para lista e objeto, valor para número e texto. */
export function sameRefs(previous: readonly unknown[] | null, next: readonly unknown[]): boolean {
  return previous !== null && previous.length === next.length && previous.every((value, i) => value === next[i])
}

/**
 * PORTÃO POR REFERÊNCIA antes do `JSON.stringify`. O patch do mestre mantém a
 * MESMA referência em todo campo do mapa que não mudou (`applyMapPatch`, em
 * `net/viewPatch.ts`), e nada na tela do jogador muta o mapa no lugar: com os
 * campos crus iguais aos da última olhada, o conteúdo é o mesmo. Serializar a
 * planta inteira (paredes, salas, chão) a cada passo de ficha só para descobrir
 * isso era o tranco do passo numa cena grande. Campo novo (snapshot inteiro,
 * camada escondida, o mestre editando) cai na chave por conteúdo de sempre, a
 * rede de segurança: mesmo conteúdo em listas novas, nada a redesenhar.
 *
 * `refs` são os campos CRUS do mapa de que a chave depende, nunca a lista
 * filtrada (`visibleWalls` devolve uma lista nova a cada chamada) — e todos
 * eles: faltar um deixaria a camada velha na tela. `true` = o conteúdo mudou
 * desde o último desenho: redesenhe.
 */
export function contentChanged(memo: ContentKey, refs: readonly unknown[], buildKey: () => string): boolean {
  if (sameRefs(memo.refs, refs)) return false
  memo.refs = refs
  const key = buildKey()
  if (key === memo.key) return false
  memo.key = key
  return true
}

export function rasterizeMap(map: MapData): Texture | null {
  const width = Math.round(map.width * map.grid)
  const height = Math.round(map.height * map.grid)
  if (width <= 0 || height <= 0) return null
  const style = map.floorStyle
  const planta = planoVisivel(map.hiddenLayers)
  const rgba = rasterizeMinimap(
    {
      originX: 0,
      originY: 0,
      width,
      height,
      floor: planta.salas && map.floor.length > 0 ? compileFloor(map.floor) : null,
      lines: planta.paredes ? map.lines : [],
      markers: planta.portas ? map.markers : [],
    },
    {
      // Mesmo fundo do mapa: com preto aqui o chão explorado lia como névoa.
      background: MAP_BACKGROUND_RGB,
      floor: safeRgb(style.fillColor, DEFAULT_FLOOR),
      stroke: style.strokeColor && HEX_COLOR.test(style.strokeColor) ? hexToRgb(style.strokeColor) : null,
      strokeAlpha: style.strokeAlpha ?? 1,
      strokeWidth: style.strokeWidth,
      lineAlpha: style.lineAlpha ?? 1,
      samples: RASTER_SAMPLES,
      pattern: 'analytic',
    },
  )
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  ctx.putImageData(new ImageData(rgba, width, height), 0, 0)
  return Texture.from(canvas)
}

/** Paredes visíveis ao jogador, respeitando as camadas ocultas do mestre (mesma regra do raster). */
export function visibleWalls(map: MapData): Wall[] {
  return paredesVisiveis(map.walls, map.hiddenLayers)
}

/** Grade inteira do mapa: o viewport é o próprio retângulo do mapa, e a máscara (silhueta do piso) corta o resto.
 *  Quadrada com `pixel`: traço de `lineWidth` px de tela no pixel físico inteiro. */
export function drawPlayerGrid(g: Graphics, map: MapData, pixel: PixelGrid): void {
  g.clear()
  const viewport = { left: 0, top: 0, right: map.width * map.grid, bottom: map.height * map.grid }
  if (map.gridShape === 'hex') {
    drawHexGrid(g, computeVisibleHexCenters(map.grid, viewport), map.grid, map.gridSettings)
  } else if (map.gridShape === 'triangle') {
    drawTriGrid(g, computeVisibleTriEdges(map.grid, viewport), map.gridSettings)
  } else {
    drawGrid(g, computeAlignedGridLines(map.grid, map.gridOffset ?? { x: 0, y: 0 }, viewport), viewport, map.gridSettings, pixel)
  }
}
