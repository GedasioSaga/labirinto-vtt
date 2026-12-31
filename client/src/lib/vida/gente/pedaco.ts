import type { Casa } from '../../../regras/gas'
import { casasNaGrade, chaveDaCasa, manchaDasCasas, semCasas } from '../../../regras/populacao/rua/mancha'
import type { MapData, Region } from '../../../types/map'
import { QUANTIDADE_DO_NIVEL, SENTA_LIGADO } from '../../../types/mapa/genteDeFundo'
import type { ManchaDeGente } from '../../../types/mapa/manchaDeGente'
import type { AreaDeGente } from '../../../types/mapa/vida'
import { pisoDe } from '../../pisoDaEntidade'
import { pointInPolygonInclusive } from '../../roomNesting'
import { comOPedaco, type SalaDaVida, salaDaVida } from '../sala'
import { idDaAreaNova } from './area'

/*
 * SÓ NUM PEDAÇO DA SALA (30/12/2026): na Sala grande, a gente da zona fica só onde o mestre pintou. Cada zona tem uma área por Sala; pintar para uma
 * tira aquelas casas das outras, e a zona que tinha a Sala toda fica com o resto. O pedaço limita onde a gente nasce, para e senta, e não o caminho:
 * ela pode cruzar a Sala para chegar lá. Diferente da rua (`regras/populacao/rua/mancha.ts`), que não tem Sala. Pura.
 */

const casasGuardadas = new WeakMap<Region, { readonly grid: number; readonly casas: readonly Casa[] }>()

/** As casas do mapa com o meio dentro da Sala. */
export function casasDaSala(sala: Region, grid: number): readonly Casa[] {
  const antes = casasGuardadas.get(sala)
  if (antes?.grid === grid) return antes.casas
  const [xs, ys] = [sala.points.map((p) => p.x), sala.points.map((p) => p.y)]
  const casas: Casa[] = []
  for (let l = Math.floor(Math.min(...ys) / grid); l * grid < Math.max(...ys); l += 1) {
    for (let c = Math.floor(Math.min(...xs) / grid); c * grid < Math.max(...xs); c += 1) {
      if (pointInPolygonInclusive({ x: (c + 0.5) * grid, y: (l + 0.5) * grid }, sala.points)) casas.push([c, l])
    }
  }
  casasGuardadas.set(sala, { grid, casas })
  return casas
}

const daSala = (map: MapData, id: string): Region | undefined => map.regions.find((r) => r.id === id && r.room !== undefined)

function comGente(map: MapData, gente: readonly AreaDeGente[]): MapData {
  if (gente.length > 0) return { ...map, gente: [...gente] }
  const { gente: _sai, ...resto } = map
  return resto
}

/** As áreas da Sala sem estas casas, menos a `menos`. A que ficou sem casa nenhuma sai. Nada saiu: a MESMA lista. */
function semAsCasas(map: MapData, sala: Region, casas: readonly Casa[], menos?: AreaDeGente): readonly AreaDeGente[] {
  const gente = map.gente ?? []
  const tirar = new Set(casas.map(([c, l]) => chaveDaCasa(c, l)))
  let mudou = false
  const ficam = gente.flatMap((a) => {
    if (a.sala !== sala.id || a === menos) return [a]
    const antes = a.pedaco ?? manchaDasCasas(casasDaSala(sala, map.grid), { casa: map.grid, piso: pisoDe(sala) })
    const pedaco = antes === null ? null : semCasas(antes, tirar, map.grid)
    if (pedaco !== null && pedaco === antes) return [a]
    mudou = true
    return pedaco === null ? [] : [{ ...a, pedaco }]
  })
  return mudou ? ficam : gente
}

/** As casas pintadas para a zona nesta Sala. A zona que tinha a Sala toda passa a ficar só onde se pintou. Nada mudou: o MESMO mapa. */
export function comPedacoPintado(map: MapData, zonaId: string, salaId: string, casas: readonly Casa[]): MapData {
  const sala = daSala(map, salaId)
  if (sala === undefined || casas.length === 0) return map
  const dela = map.gente?.find((a) => a.sala === salaId && a.zona === zonaId)
  const eram = dela?.pedaco === undefined ? [] : casasNaGrade(dela.pedaco, map.grid)
  const juntas = new Map([...eram, ...casas].map((casa) => [chaveDaCasa(casa[0], casa[1]), casa] as const))
  const gente = semAsCasas(map, sala, casas, dela)
  if (dela?.pedaco !== undefined && juntas.size === eram.length && gente === (map.gente ?? [])) return map
  const pedaco = manchaDasCasas([...juntas.values()], { casa: map.grid, piso: pisoDe(sala) })
  if (pedaco === null) return map
  if (dela !== undefined) return comGente(map, gente.map((a) => (a === dela ? { ...a, pedaco } : a)))
  return comGente(map, [...gente, { id: idDaAreaNova(map, salaId), sala: salaId, quantidade: QUANTIDADE_DO_NIVEL.media, zona: zonaId, senta: { ...SENTA_LIGADO }, pedaco }])
}

/** A borracha: as casas saem de todas as zonas da Sala; a que era da Sala toda fica com o resto. Nada saiu: o MESMO mapa. */
export function semPedaco(map: MapData, salaId: string, casas: readonly Casa[]): MapData {
  const sala = daSala(map, salaId)
  if (sala === undefined || casas.length === 0 || map.gente === undefined) return map
  const gente = semAsCasas(map, sala, casas)
  return gente === map.gente ? map : comGente(map, gente)
}

/** "A sala toda": as Salas tocadas voltam a ter uma área só, a da zona ou a primeira, sem pedaço. Sem pedaço nelas, o MESMO mapa. */
export function semPedacos(map: MapData, salaIds: readonly string[], zonaId: string): MapData {
  const gente = map.gente ?? []
  const tocadas = new Set(gente.flatMap((a) => (a.pedaco !== undefined && salaIds.includes(a.sala) ? [a.sala] : [])))
  if (tocadas.size === 0) return map
  const fica = new Map([...tocadas].map((id) => [id, gente.find((a) => a.sala === id && a.zona === zonaId) ?? gente.find((a) => a.sala === id)] as const))
  return comGente(map, gente.flatMap((a) => {
    if (!tocadas.has(a.sala)) return [a]
    const { pedaco: _toda, ...inteira } = a
    return fica.get(a.sala) === a ? [inteira] : []
  }))
}

/** O pedaço levado com a Sala que andou inteira ou mudou de andar. A que mudou de forma o deixa onde estava. */
export function pedacoComASala(pedaco: ManchaDeGente, antes: Region, depois: Region): ManchaDeGente {
  const [a, d] = [antes.points[0], depois.points[0]]
  if (a === undefined || d === undefined || antes.points.length !== depois.points.length) return pedaco
  const [dx, dy] = [d.x - a.x, d.y - a.y]
  const inteira = antes.points.every((p, i) => {
    const q = depois.points[i]
    return q !== undefined && Math.abs(q.x - p.x - dx) < 0.5 && Math.abs(q.y - p.y - dy) < 0.5
  })
  const [colunas, linhas] = inteira ? [Math.round(dx / pedaco.casa), Math.round(dy / pedaco.casa)] : [0, 0]
  const piso = pisoDe(depois)
  if (colunas === 0 && linhas === 0 && pisoDe(pedaco) === piso) return pedaco
  const { piso: _antigo, ...resto } = pedaco
  return { ...resto, coluna: pedaco.coluna + colunas, linha: pedaco.linha + linhas, ...(piso === 0 ? {} : { piso }) }
}

/** O mapa com os pedaços seguindo as Salas que andaram neste passo. Nenhum andou: o MESMO mapa. */
export function comPedacosSeguidos(antes: MapData, depois: MapData): MapData {
  if (depois.gente === undefined || antes.regions === depois.regions || !depois.gente.some((a) => a.pedaco !== undefined)) return depois
  let mudou = false
  const gente = depois.gente.map((a) => {
    // O pedaço pintado neste mesmo passo já está no lugar.
    if (a.pedaco === undefined || !(antes.gente ?? []).some((b) => b.id === a.id && b.pedaco === a.pedaco)) return a
    const [era, ficou] = [antes.regions.find((r) => r.id === a.sala), depois.regions.find((r) => r.id === a.sala)]
    if (era === undefined || ficou === undefined || era === ficou) return a
    const pedaco = pedacoComASala(a.pedaco, era, ficou)
    if (pedaco === a.pedaco) return a
    mudou = true
    return { ...a, pedaco }
  })
  return mudou ? { ...depois, gente } : depois
}

/** O lugar de um evento: a Sala (ou a rua) e, quando a zona dele só tem um pedaço dela, só esse pedaço. */
export function lugarDaZona(map: MapData, salaId: string, ehDela: (area: AreaDeGente) => boolean): SalaDaVida | null {
  const lugar = salaDaVida(map, salaId)
  return lugar === null ? null : comOPedaco(lugar, map.gente?.find((a) => a.sala === salaId && ehDela(a))?.pedaco)
}
