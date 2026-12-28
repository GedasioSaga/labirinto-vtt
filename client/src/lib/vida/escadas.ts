import type { MapData } from '../../types/map'
import type { OndeDoDia } from '../../types/mapa/diaDaFicha'
import { pisoDe } from '../pisos'
import { stairMidpoint } from '../stairCurve'
import type { Ponto } from './tipos'

/*
 * QUEM VIVE TROCA DE ANDAR (População, fatia 3): a escada que o morador (`moradores/passo.ts`) e a ficha com dia (`fichas.ts`) usam para ir
 * ao lugar deles em outro piso. Uma regra só: quem vira ficha não pode perder o quarto de cima. Puro.
 */

export interface EscadaDaVida {
  readonly id: string
  /** O meio do lance: chega-se a ele num piso e sai-se dele no outro. */
  readonly ponto: Ponto
  /** O piso do outro lado. */
  readonly piso: number
}

/**
 * A escada que leva de `de` para mais perto de `para`: a `preferida`, se ainda serve (quem já ia para uma não troca no meio do caminho),
 * senão a mais perto de `aqui`. `null` = nenhuma; a secreta e a de enfeite não contam.
 */
export function escadaPara(map: Pick<MapData, 'stairs'>, de: number, para: number, aqui: Ponto, preferida?: string): EscadaDaVida | null {
  let melhor: EscadaDaVida | null = null
  let menor = Number.POSITIVE_INFINITY
  for (const s of map.stairs) {
    const leva = s.levaAoPiso
    if (leva === undefined || s.secret === true || leva === pisoDe(s)) continue
    const outro = pisoDe(s) === de ? leva : leva === de ? pisoDe(s) : null
    if (outro === null || Math.abs(outro - para) >= Math.abs(de - para)) continue
    const meio = stairMidpoint(s)
    if (meio === null) continue
    const d = s.id === preferida ? -1 : Math.hypot(meio.x - aqui.x, meio.y - aqui.y)
    if (d < menor) {
      menor = d
      melhor = { id: s.id, ponto: { x: meio.x, y: meio.y }, piso: outro }
    }
  }
  return melhor
}

/** O piso do lugar da linha, pelo móvel ou pela Sala dela (ou a rua pintada, na festa); `null` = a linha não diz (um ponto solto vale no piso em que ela está). */
export function pisoDaLinha(map: Pick<MapData, 'props' | 'regions' | 'gente'>, onde: OndeDoDia): number | null {
  if (onde.t !== 'movel' && onde.t !== 'sala') return null
  const { id } = onde
  const lugar = onde.t === 'movel' ? map.props.find((p) => p.id === id) : (map.regions.find((r) => r.id === id) ?? map.gente?.find((a) => a.sala === id)?.mancha)
  return lugar === undefined ? null : pisoDe(lugar)
}
