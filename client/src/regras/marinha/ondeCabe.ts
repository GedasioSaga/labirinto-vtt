/** ONDE A BASE CAI: no mapa vazio, no meio, com o mar até a borda; no mapa com coisa do mestre, no livre mais perto; sem livre, o mapa cresce. Puro. */
import { MAP_SIDE_MAX } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { ocupacaoDoMapa, contador } from '../lugares/terrenoLivre'
import { semChaoNenhum } from '../relevo/noMapa'

export interface Queda {
  readonly em: Ponto
  readonly cresceu: boolean
  /** Nada do mestre no mapa: o mar pode ir até a borda. */
  readonly vazio: boolean
}

const vazio = (map: MapData): boolean => semChaoNenhum(map) && map.walls.length === 0 && map.props.length === 0 && (map.carimbos ?? []).length === 0 && map.lines.length === 0

export function ondeCaiABase(map: MapData, piso: number, [w, h]: Ponto, alvo: Ponto): Queda | null {
  const [L, A] = [Math.ceil(map.width), Math.ceil(map.height)]
  if (vazio(map)) return { em: [Math.max(0, Math.floor((L - w) / 2)), Math.max(0, Math.floor((A - h) / 2))], cresceu: w > L || h > A, vazio: true }
  if (w <= L && h <= A) {
    const ocupado = ocupacaoDoMapa(map, piso)
    // As outras bases são da Marinha, e não estão na conta comum: o terreno delas inteiro é delas. O morro também.
    const tomar = (x0: number, y0: number, x1: number, y1: number): void => {
      for (let l = Math.max(0, Math.floor(y0)); l < Math.min(ocupado.linhas, Math.ceil(y1)); l += 1) ocupado.m.fill(1, l * ocupado.colunas + Math.max(0, Math.floor(x0)), l * ocupado.colunas + Math.min(ocupado.colunas, Math.ceil(x1)))
    }
    for (const b of map.basesDaMarinha ?? []) tomar(b.x / map.grid, b.y / map.grid, (b.x + b.largura) / map.grid, (b.y + b.altura) / map.grid)
    for (const { formas } of map.alturas ?? []) for (const f of formas) if (f.tipo === 'montanha') tomar((f.x - f.raio) / map.grid, (f.y - f.raio) / map.grid, (f.x + f.raio) / map.grid, (f.y + f.raio) / map.grid)
    const conta = contador(ocupado)
    let melhor: { readonly em: Ponto; readonly d: number } | null = null
    const passo = Math.max(1, Math.round(Math.max(L, A) / 160))
    for (let l = 0; l + h <= ocupado.linhas; l += passo) {
      for (let c = 0; c + w <= ocupado.colunas; c += passo) {
        const d = Math.hypot(c + w / 2 - alvo[0], l + h / 2 - alvo[1])
        if ((melhor === null || d < melhor.d) && conta(c, l, w, h) === 0) melhor = { em: [c, l], d }
      }
    }
    if (melhor !== null) return { em: melhor.em, cresceu: false, vazio: false }
  }
  const cabem = (v: number, lado: number, mapa: number): number => Math.max(0, Math.min(Math.round(v - lado / 2), mapa - lado))
  if (L + w + 1 <= MAP_SIDE_MAX) return { em: [L + 1, cabem(alvo[1], h, A)], cresceu: true, vazio: false }
  return A + h + 1 <= MAP_SIDE_MAX ? { em: [cabem(alvo[0], w, L), A + 1], cresceu: true, vazio: false } : null
}
