/**
 * A PONTE DO RELEVO PARA QUEM NÃO É FICHA (31/12/2026): por onde a gente da rua atravessa, e quem passa debaixo do piso. Pura, igual no desenho do
 * mestre e no recorte da jogadora: debaixo da ponte ninguém é visto de cima, e quem está nela aparece.
 */
import { pontasLivres, type TravessiaDaPonte } from '../../lib/caminhamento/travessia'
import type { PassagemNoCaminho } from '../../lib/caminhamento/passagens'
import type { MapData, RegionPoint } from '../../types/map'
import type { RuaViva } from '../populacao/rua/ruaViva'
import { alturaNoPonto } from './altura'
import { FOLGA_EMBAIXO } from './medidas'
import { relevoDoAndar, type MapaComAlturas } from './dePe'
import type { PonteNaMalha } from './malha'
import { passagensDoCaminho } from './paredes'
import { pisoDaPonte } from './passagens'

const pontesPorRua = new WeakMap<RuaViva, { readonly de: readonly PassagemNoCaminho[]; readonly prontas: readonly PassagemNoCaminho[] }>()

/** As pontes com rua pintada nas DUAS pontas. */
export function pontesDaRua(map: MapaComAlturas & Pick<MapData, 'grid'>, rua: RuaViva, piso: number): readonly PassagemNoCaminho[] {
  const de = passagensDoCaminho(map, piso)
  if (de.length === 0) return de
  const antes = pontesPorRua.get(rua)
  if (antes?.de === de) return antes.prontas
  const prontas = pontasLivres(de, map.grid, (p) => rua.alcance.chega(p))
  pontesPorRua.set(rua, { de, prontas })
  return prontas
}

type PonteAVista = (ponte: PonteNaMalha, x: number, y: number) => boolean
const TODAS: PonteAVista = () => true

/** Quem está debaixo do piso de uma ponte agora. `null` = andar sem ponte. `conhece`: a ponte que quem olha conhece neste ponto, em quadrados do relevo; ausente = todas. */
export function debaixoDaPonte(map: MapaComAlturas, piso: number, conhece: (grade: number) => PonteAVista = () => TODAS): ((quem: RegionPoint & { readonly ponte?: TravessiaDaPonte }) => boolean) | null {
  const r = relevoDoAndar(map, piso)
  if (r === undefined || r.malha.pontes.length === 0) return null
  const aVista = conhece(r.grade)
  return (quem) => {
    if (quem.ponte?.nela === true) return false
    const [x, y] = [quem.x / r.grade, quem.y / r.grade]
    return r.malha.pontes.some((p) => (pisoDaPonte(p, x, y) ?? Number.NEGATIVE_INFINITY) - alturaNoPonto(map, quem, piso) >= FOLGA_EMBAIXO && aVista(p, x, y))
  }
}
