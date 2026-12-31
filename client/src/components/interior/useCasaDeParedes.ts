import { useDeferredValue, useEffect, useMemo, useState } from 'react'
import { roomCentroid } from '../../lib/roomRotation'
import { noPoligono } from '../../regras/interior/gradeDaSala'
import { comodosDoLugar, type LugarDosComodos } from '../../regras/interior/planta/comodosAchados'
import { gestoEmCurso } from '../../stores/mapa/gesto'
import { useMapStore } from '../../stores/mapStore'
import type { Region, RegionPoint, Wall } from '../../types/map'

/** O que o dono clicou: uma parede (ou a porta dela), ou uma região que não é Sala. */
export type CliqueNaCasa = { readonly parede: string } | { readonly regiao: string }

export interface CasaDeParedes {
  readonly lugar: LugarDosComodos
  readonly comodos: number
}

/** A que distância da parede fica cada lado dela, em casas (a de `comodosAchados.ts`). */
const AO_LADO = 0.3

const pisoDe = (coisa: { readonly piso?: number }): number => coisa.piso ?? 0

/** Um ponto de cada lado do meio da parede. */
function dosDoisLados(w: Wall, grid: number): RegionPoint[] {
  const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
  if (comprimento === 0) return []
  const [nx, ny] = [(-(w.y2 - w.y1) / comprimento) * AO_LADO * grid, ((w.x2 - w.x1) / comprimento) * AO_LADO * grid]
  const meio = { x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 }
  return [{ x: meio.x + nx, y: meio.y + ny }, { x: meio.x - nx, y: meio.y - ny }]
}

/** Um ponto do chão da região: o centro ou, na região em L ou em U, o meio de um canto dela que caia dentro. */
function dentroDe(r: Region): RegionPoint[] {
  const cantos = r.points.map((p, i) => roomCentroid([p, r.points[(i + 1) % r.points.length], r.points[(i + 2) % r.points.length]]))
  const ponto = [roomCentroid(r.points), ...cantos].find((p) => noPoligono(p, r.points, 0))
  return ponto === undefined ? [] : [ponto]
}

/** De quanto em quanto tempo se olha se o arrasto acabou. */
const OLHAR_DE_NOVO_MS = 150

/** O valor de fora do arrasto: a conta da casa passa de 100 ms num mapa grande, e a cada quadro do arrasto travava a mão. */
function useForaDoArrasto<T>(valor: T): T {
  const [parado, setParado] = useState({ valor })
  useEffect(() => {
    let relogio: ReturnType<typeof setTimeout> | undefined
    const olhar = (): void => {
      if (gestoEmCurso()) relogio = setTimeout(olhar, OLHAR_DE_NOVO_MS)
      else setParado((antes) => (antes.valor === valor ? antes : { valor }))
    }
    olhar()
    return () => clearTimeout(relogio)
  }, [valor])
  return parado.valor
}

/**
 * A CASA FEITA SÓ DE PAREDES (27/12/2026): o dono faz casas sem usar a ferramenta Sala, e elas também têm Interior. `null` =
 * o que ele clicou não cerca nada, ou é de uma Sala, que tem a ficha dela. As paredes entram adiadas: arrastar uma parede
 * não espera a conta, que só roda ao soltar.
 */
export function useCasaDeParedes(clique: CliqueNaCasa): CasaDeParedes | null {
  const walls = useDeferredValue(useForaDoArrasto(useMapStore((s) => s.map.walls)))
  const regions = useDeferredValue(useForaDoArrasto(useMapStore((s) => s.map.regions)))
  const grid = useMapStore((s) => s.map.grid)
  const parede = 'parede' in clique ? clique.parede : null
  const regiao = 'regiao' in clique ? clique.regiao : null
  return useMemo(() => {
    const w = parede === null ? undefined : walls.find((x) => x.id === parede)
    const r = regiao === null ? undefined : regions.find((x) => x.id === regiao && x.room === undefined)
    const alvo = w ?? r
    if (alvo === undefined || !(grid > 0)) return null
    const lugar: LugarDosComodos = { tipo: 'paredes', piso: pisoDe(alvo), pontos: w !== undefined ? dosDoisLados(w, grid) : r !== undefined ? dentroDe(r) : [] }
    const { comodos } = comodosDoLugar({ grid, regions, walls }, lugar)
    return comodos.length === 0 ? null : { lugar, comodos: comodos.length }
  }, [parede, regiao, walls, regions, grid])
}
