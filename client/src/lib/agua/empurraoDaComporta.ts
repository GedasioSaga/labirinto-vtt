import type { Agua, MapData, RegionPoint, Token } from '../../types/map'
import { pisoDe } from '../pisoDaEntidade'
import { corteDoRio, noTrechoSeco, pontoMaisPerto } from './comporta'
import { larguraDoRio } from './dados'
import { curvaGuardada, pontoNaAgua } from './forma'
import { naPonteDoPiso } from './regra'

/**
 * A ÁGUA QUE VOLTA EMPURRA (decisão do dono de 14/12/2026 23:03, PEDIDOS.md "Comporta que corta a água"). Ao abrir
 * a comporta (ou desligar o "Corta a água" dela), a ficha que estava no leito seco e fica embaixo da água que volta
 * sai para a margem mais perto: fora do rio pela normal dele, a meia largura do rio mais meia ficha do meio, do
 * lado em que ela estava. Quem chama faz isso no MESMO passo do desfazer da troca: o Ctrl+Z devolve as fichas ao
 * ponto exato de antes, de graça (elas moram em `map.tokens`).
 *
 * - Só a ficha do mesmo piso do rio, no rio (dentro da largura), seca antes e molhada depois.
 * - A ficha numa ponte do piso fica (a ponte é caminho por cima da água), menos na água Alta, que cobre a ponte.
 * - O rio secreto não empurra: o empurrão contaria à jogadora que ele existe (como a recusa, `regra.ts`).
 */

/** Passos extras de meia casa quando a margem calculada ainda cai na água (a parte de dentro de uma curva fechada). */
const PASSOS_EXTRAS = 4

/** Sem o ruído da conta em ponto flutuante (425.00000000000006): a ficha fica no centésimo de px. */
function emCentesimos(v: number): number {
  return Math.round(v * 100) / 100
}

/** O ponto da margem, a `distancia` do meio do rio, do lado em que `p` está. */
function naMargem(xy: readonly number[], p: RegionPoint, distancia: number): RegionPoint {
  const perto = pontoMaisPerto(xy, p.x, p.y)
  if (perto === null) return p
  const pontos = xy.length / 2
  const i = Math.max(0, Math.min(Math.floor(perto.indice), pontos - 2))
  const t = pontos < 2 ? 0 : perto.indice - i
  const ax = xy[2 * i]
  const ay = xy[2 * i + 1]
  const vx = pontos < 2 ? 0 : xy[2 * i + 2] - ax
  const vy = pontos < 2 ? 0 : xy[2 * i + 3] - ay
  const cx = ax + vx * t
  const cy = ay + vy * t
  let nx = p.x - cx
  let ny = p.y - cy
  const d = Math.hypot(nx, ny)
  if (d > 1e-6) {
    nx /= d
    ny /= d
  } else {
    // Bem no meio do rio: a esquerda de quem desce com a água (sempre o mesmo lado, para o mesmo mapa).
    const l = Math.hypot(vx, vy)
    nx = l > 0 ? -vy / l : 1
    ny = l > 0 ? vx / l : 0
  }
  return { x: emCentesimos(cx + nx * distancia), y: emCentesimos(cy + ny * distancia) }
}

/** O mapa `depois`, com as fichas que a água que voltou cobriria postas na margem. Nada a empurrar: o mesmo `depois`. */
export function comFichasEmpurradas<M extends Pick<MapData, 'aguas' | 'props' | 'tokens' | 'grid'>>(antes: M, depois: M): M {
  const grid = depois.grid
  if (!(grid > 0) || depois.tokens.length === 0) return depois
  const novas = new Map<string, RegionPoint>()
  for (const agua of depois.aguas ?? []) {
    if (agua.tipo !== 'rio' || agua.secret === true) continue
    const corteAntes = corteDoRio(agua, antes.props, grid)
    if (corteAntes === null) continue
    const corteDepois = corteDoRio(agua, depois.props, grid)
    const piso = pisoDe(agua)
    const meia = (larguraDoRio(agua) * grid) / 2
    const xy = curvaGuardada(agua, grid)
    for (const ficha of depois.tokens) {
      if (novas.has(ficha.id) || pisoDe(ficha) !== piso || !Number.isFinite(ficha.x) || !Number.isFinite(ficha.y)) continue
      if (!pontoNaAgua(agua, grid, ficha.x, ficha.y)) continue
      if (!noTrechoSeco(agua, corteAntes, grid, ficha.x, ficha.y) || noTrechoSeco(agua, corteDepois, grid, ficha.x, ficha.y)) continue
      if (agua.nivel !== 'alta' && naPonteDoPiso(depois.props, piso, ficha)) continue
      novas.set(ficha.id, foraDaAgua(agua, xy, grid, ficha, meia))
    }
  }
  if (novas.size === 0) return depois
  return { ...depois, tokens: depois.tokens.map((t) => { const p = novas.get(t.id); return p === undefined ? t : { ...t, x: p.x, y: p.y } }) }
}

/** A margem para a ficha: meia largura do rio mais meia ficha; ainda na água (dentro de curva), mais meia casa por vez. */
function foraDaAgua(agua: Agua, xy: readonly number[], grid: number, ficha: Token, meia: number): RegionPoint {
  const metadeDaFicha = ((Number.isFinite(ficha.size) && ficha.size > 0 ? ficha.size : 1) * grid) / 2
  let distancia = meia + metadeDaFicha
  let alvo = naMargem(xy, ficha, distancia)
  for (let k = 0; k < PASSOS_EXTRAS && pontoNaAgua(agua, grid, alvo.x, alvo.y); k += 1) {
    distancia += grid / 2
    alvo = naMargem(xy, ficha, distancia)
  }
  return alvo
}
