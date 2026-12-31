/** A MARCA DE UMA BASE: o resumo curto do que ela pôs. Se o de agora não bate com o guardado, o mestre mexeu, e Refazer pergunta antes. Puro. */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { MapData } from '../../types/map'
import type { BaseNoMapa, PecaDaBase } from '../../types/mapa/marinha'

const px = (v: number | undefined): number => Math.round(v ?? 0)

/** O que conta como mexida: lugar, tamanho, giro, versão, cor e material. A porta que alguém abriu e a luz que alguém apagou não contam. */
function resumoDoMapa(map: MapData): ReadonlyMap<string, string> {
  const r = new Map<string, string>()
  const por = (id: string, ...v: readonly (string | number | undefined)[]): void => void r.set(id, v.map((x) => x ?? '').join(','))
  for (const f of map.floor) por(f.id, f.material, f.shape.kind)
  for (const s of map.regions) por(s.id, s.points.length, px(s.points[0]?.x), px(s.points[0]?.y), s.room?.name, s.room?.corDoTeto, s.room?.modeloDoTeto)
  for (const w of map.walls) por(w.id, px(w.x1), px(w.y1), px(w.x2), px(w.y2), w.material)
  for (const p of map.props) por(p.id, px(p.x), px(p.y), px(p.width), px(p.height), px(p.rotation), p.mobilia, p.mobiliaCor, p.mobiliaCorDaLinha, p.alturaDaMuralha)
  for (const c of map.carimbos ?? []) por(c.id, px(c.x), px(c.y), px(c.tamanho), c.tipo)
  for (const a of map.aguas ?? []) por(a.id, a.pontos.length, a.cor, a.ilhas?.length)
  for (const g of map.gente ?? []) por(g.id, g.quantidade, g.fazer)
  for (const e of map.stairs) por(e.id, px(e.segments[0]?.x1), px(e.segments[0]?.y1))
  for (const { formas } of map.alturas ?? []) for (const f of formas) por(f.id, f.tipo, 'x' in f ? px(f.x) : 0, 'altura' in f ? f.altura : 0)
  return r
}

/** FNV-1a de 32 bits: curto no arquivo, e muda com qualquer troca. */
function digerir(texto: string): string {
  let h = 0x811c9dc5
  for (let i = 0; i < texto.length; i += 1) h = Math.imul(h ^ texto.charCodeAt(i), 0x01000193)
  return (h >>> 0).toString(36)
}

export function marcaDaBase(map: MapData, pecas: readonly PecaDaBase[]): string {
  const resumo = resumoDoMapa(map)
  return digerir(pecas.map((p) => resumo.get(p.id) ?? 'fora').join('|'))
}

/** O mestre mudou algo do que a base pôs, ou pôs um objeto dele dentro dela? */
export const baseMexida = (map: MapData, base: BaseNoMapa): boolean => marcaDaBase(map, base.pecas) !== base.marca

/** Quantas coisas do mestre há em cima da base: Refazer não as tira, mas elas podem ficar no meio de uma parede nova. */
export function coisasEmCima(map: MapData, base: BaseNoMapa): number {
  const dela = new Set(base.pecas.map((p) => p.id))
  const dentro = (x: number, y: number): boolean => x > base.x && y > base.y && x < base.x + base.largura && y < base.y + base.altura
  return [...map.props, ...map.pins].filter((p) => !dela.has(p.id) && pisoDe(p) === pisoDe(base) && dentro(p.x, p.y)).length
}
