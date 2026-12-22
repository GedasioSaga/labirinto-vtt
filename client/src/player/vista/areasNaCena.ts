/**
 * AS ÁREAS PRESAS ÀS FICHAS na tela do jogador (22/12/2026, item 32): só as casas e a cor que o recorte trouxe
 * (`areasVistas`), sob a névoa, logo embaixo da gente. VAZIO até a frente G encher.
 */
import { Container, type Ticker } from 'pixi.js'
import type { MapData } from '../../types/map'
import type { AreaVista } from '../../types/mapa/areaPresa'

/** A faixa `areasPresasDoMapa` (`lib/camadas/ordem.ts`). */
export function criarFaixaDasAreas(): Container {
  const faixa = new Container()
  faixa.label = 'areasPresasDoMapa'
  faixa.eventMode = 'none'
  faixa.interactiveChildren = false
  return faixa
}

export interface AreasNaCena {
  atualizar(areas: readonly AreaVista[] | undefined, mapa: Pick<MapData, 'grid' | 'gridShape'>, escala: number): void
}

export function criarAreasNaCena(_ctx: { readonly pai: Container; readonly ticker: Pick<Ticker, 'add' | 'remove'>; readonly el: HTMLElement }): AreasNaCena {
  return { atualizar: () => undefined }
}
