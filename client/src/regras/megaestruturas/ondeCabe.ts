/** ONDE A MEGAESTRUTURA CAI: no mapa vazio, no meio; no mapa com coisa do mestre, no livre mais perto; sem livre, o mapa cresce. Puro. */
import { MAP_SIDE_MAX } from '../../lib/mapFactory'
import type { MapData } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { ocupacaoDoMapa, contador, type Ocupacao } from '../lugares/terrenoLivre'
import { alturaNoPonto } from '../relevo/altura'
import { semChaoNenhum } from '../relevo/noMapa'

export interface Queda {
  readonly em: Ponto
  readonly cresceu: boolean
}

/** Nada do mestre: nem chão, nem peça, nem ficha, nem morro. */
const vazio = (map: MapData): boolean =>
  semChaoNenhum(map) && [map.walls, map.props, map.lines, map.tokens, map.pins, map.lights, map.stairs, map.markers, map.carimbos ?? [], map.abismos ?? []].every((lista) => lista.length === 0) && (map.alturas ?? []).every((andar) => andar.formas.length === 0)

/** A beira do relevo do mestre toma a casa: no plano, em cima ou embaixo, ela cabe. */
function comAsBeiras(map: MapData, piso: number, { colunas, linhas, m }: Ocupacao): void {
  if (map.alturas === undefined) return
  const altura = (c: number, l: number): number => alturaNoPonto(map, { x: (c + 0.5) * map.grid, y: (l + 0.5) * map.grid }, piso)
  let deCima = Array.from({ length: colunas }, (_, c) => altura(c, 0))
  for (let l = 0; l < linhas; l += 1) {
    const daqui = l === 0 ? deCima : Array.from({ length: colunas }, (_, c) => altura(c, l))
    for (let c = 0; c < colunas; c += 1) if (daqui[c] !== deCima[c] || (c > 0 && daqui[c] !== daqui[c - 1])) m[l * colunas + c] = 1
    deCima = daqui
  }
}

export function ondeCaiAMega(map: MapData, piso: number, [w, h]: Ponto, alvo: Ponto): Queda | null {
  const [L, A] = [Math.ceil(map.width), Math.ceil(map.height)]
  if (vazio(map)) return { em: [Math.max(0, Math.floor((L - w) / 2)), Math.max(0, Math.floor((A - h) / 2))], cresceu: w > L || h > A }
  if (w <= L && h <= A) {
    const ocupado = ocupacaoDoMapa(map, piso)
    // O terreno das outras construções prontas é todo delas, e os buracos do mestre não são chão.
    const tomar = (x0: number, y0: number, x1: number, y1: number): void => {
      for (let l = Math.max(0, Math.floor(y0)); l < Math.min(ocupado.linhas, Math.ceil(y1)); l += 1) ocupado.m.fill(1, l * ocupado.colunas + Math.max(0, Math.floor(x0)), l * ocupado.colunas + Math.min(ocupado.colunas, Math.ceil(x1)))
    }
    for (const b of [...(map.basesDaMarinha ?? []), ...(map.lugares ?? []), ...(map.megaestruturas ?? [])]) tomar(b.x / map.grid, b.y / map.grid, (b.x + b.largura) / map.grid, (b.y + b.altura) / map.grid)
    for (const { pontos } of map.abismos ?? []) {
      const [xs, ys] = [pontos.map((p) => p.x / map.grid), pontos.map((p) => p.y / map.grid)]
      tomar(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys))
    }
    comAsBeiras(map, piso, ocupado)
    const conta = contador(ocupado)
    let melhor: { readonly em: Ponto; readonly d: number } | null = null
    const passo = Math.max(1, Math.round(Math.max(L, A) / 160))
    for (let l = 0; l + h <= ocupado.linhas; l += passo) {
      for (let c = 0; c + w <= ocupado.colunas; c += passo) {
        const d = Math.hypot(c + w / 2 - alvo[0], l + h / 2 - alvo[1])
        if ((melhor === null || d < melhor.d) && conta(c, l, w, h) === 0) melhor = { em: [c, l], d }
      }
    }
    if (melhor !== null) return { em: melhor.em, cresceu: false }
  }
  const cabem = (v: number, lado: number, mapa: number): number => Math.max(0, Math.min(Math.round(v - lado / 2), mapa - lado))
  if (L + w + 1 <= MAP_SIDE_MAX) return { em: [L + 1, cabem(alvo[1], h, A)], cresceu: true }
  return A + h + 1 <= MAP_SIDE_MAX ? { em: [cabem(alvo[0], w, L), A + 1], cresceu: true } : null
}
