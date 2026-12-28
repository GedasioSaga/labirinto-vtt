import type { Agua, MapData, RegionPoint, Token, Wall } from '../../types/map'
import { raioDaFicha } from '../caminhamento/daFicha'
import { moveCrossesWall } from '../collision'
import { atravessaAAgua } from '../../regras/movimento/jeito'
import { paredesParaAndarDaFicha } from '../../regras/movimento/paredes'
import { obstaculosDeObjeto, pontoNoObstaculo } from '../obstaculosDeObjeto'
import { pisoDe } from '../pisoDaEntidade'
import { corteDoRio, noTrechoSeco } from './comporta'
import { larguraDoRio } from './dados'
import { curvaGuardada, pontoMaisPerto, pontoNaAgua } from './forma'
import { naPonteDoPiso } from './regra'
import { semQuemVaiNoTunel } from '../../regras/ferrovia/naCena'

/**
 * A ÁGUA QUE VOLTA EMPURRA (decisão do dono de 14/12/2026 23:03, PEDIDOS.md "Comporta que corta a água"). Ao abrir
 * a comporta (ou desligar o "Corta a água" dela), a ficha que estava no leito seco e fica embaixo da água que volta
 * sai para a margem mais perto: fora do rio pela normal dele, a meia largura do rio mais meia ficha do meio. Quem
 * chama faz isso no MESMO passo do desfazer da troca: o Ctrl+Z devolve as fichas ao ponto exato de antes, de graça
 * (elas moram em `map.tokens`).
 *
 * - Só a ficha do mesmo piso do rio, no rio (dentro da largura), seca antes e molhada depois.
 * - A ficha numa ponte do piso fica (a ponte é caminho por cima da água), menos na água Alta, que cobre a ponte.
 * - Quem nada ou voa fica (22/12/2026, item 22): a água não a cobre.
 * - O rio secreto não empurra: o empurrão contaria à jogadora que ele existe (como a recusa, `regra.ts`).
 * - A MARGEM É LUGAR LIVRE (volta 4 do conselho): dentro do mapa, sem parede (nem objeto que barra, barranco,
 *   carimbo ou abismo) entre o leito e o ponto novo, fora de objeto com "Barra a passagem" e sem outra ficha do
 *   piso em cima (a já empurrada conta no lugar novo). Primeiro o lado em que a ficha estava; preso, o outro; os
 *   dois presos, ela fica onde está.
 * - Ficha bem no meio do rio: primeiro o lado que fica mais perto do meio do mapa (onde costuma haver chão).
 */

/** Passos extras de meia casa quando a margem calculada ainda cai na água (a parte de dentro de uma curva fechada). */
const PASSOS_EXTRAS = 4
/** Folga para duas fichas encostadas (a distância igual à soma dos raios) não contarem como uma em cima da outra. */
const FOLGA_DO_ENCOSTO = 0.5

/** Sem o ruído da conta em ponto flutuante (425.00000000000006): a ficha fica no centésimo de px. */
function emCentesimos(v: number): number {
  return Math.round(v * 100) / 100
}

/** O ponto do meio do rio mais perto de `p` e a direção (unitária) do meio para o lado em que `p` está; `null` no meio exato. */
function meioEDirecao(xy: readonly number[], p: RegionPoint): { meio: RegionPoint; direcao: RegionPoint | null; normal: RegionPoint } | null {
  const perto = pontoMaisPerto(xy, p.x, p.y)
  if (perto === null) return null
  const pontos = xy.length / 2
  const i = Math.max(0, Math.min(Math.floor(perto.indice), pontos - 2))
  const t = pontos < 2 ? 0 : perto.indice - i
  const vx = pontos < 2 ? 0 : xy[2 * i + 2] - xy[2 * i]
  const vy = pontos < 2 ? 0 : xy[2 * i + 3] - xy[2 * i + 1]
  const meio = { x: xy[2 * i] + vx * t, y: xy[2 * i + 1] + vy * t }
  const l = Math.hypot(vx, vy)
  const normal = l > 0 ? { x: -vy / l, y: vx / l } : { x: 1, y: 0 }
  const d = Math.hypot(p.x - meio.x, p.y - meio.y)
  return { meio, normal, direcao: d > 1e-6 ? { x: (p.x - meio.x) / d, y: (p.y - meio.y) / d } : null }
}

/** O ponto da margem na `direcao`, a `distancia` do meio; ainda na água (dentro de curva), mais meia casa por vez. */
function naMargem(agua: Agua, grid: number, meio: RegionPoint, direcao: RegionPoint, distancia: number): RegionPoint {
  let alvo = { x: emCentesimos(meio.x + direcao.x * distancia), y: emCentesimos(meio.y + direcao.y * distancia) }
  for (let k = 1; k <= PASSOS_EXTRAS && pontoNaAgua(agua, grid, alvo.x, alvo.y); k += 1) {
    const mais = distancia + (k * grid) / 2
    alvo = { x: emCentesimos(meio.x + direcao.x * mais), y: emCentesimos(meio.y + direcao.y * mais) }
  }
  return alvo
}

interface Contexto {
  mapa: MapData
  piso: number
  /** Onde cada ficha do mapa fica depois do empurrão (as já empurradas no lugar novo). */
  onde: Map<string, RegionPoint>
}

/** O ponto `para` é lugar livre para a `ficha` que sai de `de`? */
function lugarLivre(ctx: Contexto, ficha: Token, paredes: readonly Wall[], de: RegionPoint, para: RegionPoint): boolean {
  const { mapa, piso } = ctx
  if (!(para.x >= 0 && para.y >= 0 && para.x <= mapa.width * mapa.grid && para.y <= mapa.height * mapa.grid)) return false
  if (paredes.some((parede) => moveCrossesWall(de, para, parede))) return false
  if (obstaculosDeObjeto(mapa.props, mapa.grid, piso).some((o) => pontoNoObstaculo(o, para))) return false
  const raio = raioDaFicha(ficha, mapa.grid)
  return !mapa.tokens.some((outra) => {
    if (outra.id === ficha.id || pisoDe(outra) !== piso) return false
    const p = ctx.onde.get(outra.id) ?? outra
    return Math.hypot(p.x - para.x, p.y - para.y) < raio + raioDaFicha(outra, mapa.grid) - FOLGA_DO_ENCOSTO
  })
}

/** Para onde a água empurra a `ficha`: a margem do lado dela, a do outro lado, ou `null` (as duas presas: fica). */
function paraOndeVai(ctx: Contexto, agua: Agua, xy: readonly number[], ficha: Token): RegionPoint | null {
  const grid = ctx.mapa.grid
  const base = meioEDirecao(xy, ficha)
  if (base === null) return null
  const distancia = (larguraDoRio(agua) * grid) / 2 + raioDaFicha(ficha, grid)
  const meioDoMapa = { x: (ctx.mapa.width * grid) / 2, y: (ctx.mapa.height * grid) / 2 }
  const { meio, normal } = base
  // No meio exato, o lado que olha para o meio do mapa primeiro.
  const rumo = base.direcao ?? ((meioDoMapa.x - meio.x) * normal.x + (meioDoMapa.y - meio.y) * normal.y >= 0 ? normal : { x: -normal.x, y: -normal.y })
  const paredes = paredesParaAndarDaFicha(ctx.mapa.walls, ctx.mapa, ficha)
  for (const lado of [rumo, { x: -rumo.x, y: -rumo.y }]) {
    const alvo = naMargem(agua, grid, meio, lado, distancia)
    if (!pontoNaAgua(agua, grid, alvo.x, alvo.y) && lugarLivre(ctx, ficha, paredes, ficha, alvo)) return alvo
  }
  return null
}

/** O mapa `depois`, com as fichas que a água que voltou cobriria postas na margem. Nada a empurrar: o mesmo `depois`. */
export function comFichasEmpurradas(antes: MapData, depois: MapData): MapData {
  const grid = depois.grid
  // Quem passa por baixo do rio, no túnel do trem, não está no leito nem ocupa a margem.
  const noChao = semQuemVaiNoTunel(depois)
  if (!(grid > 0) || noChao.tokens.length === 0) return depois
  const onde = new Map<string, RegionPoint>()
  const novas = new Map<string, RegionPoint>()
  const vistas = new Set<string>()
  for (const agua of depois.aguas ?? []) {
    if (agua.tipo !== 'rio' || agua.secret === true) continue
    const corteAntes = corteDoRio(agua, antes.props, grid)
    if (corteAntes === null) continue
    const corteDepois = corteDoRio(agua, depois.props, grid)
    const piso = pisoDe(agua)
    const xy = curvaGuardada(agua, grid)
    const ctx: Contexto = { mapa: noChao, piso, onde }
    for (const ficha of noChao.tokens) {
      if (vistas.has(ficha.id) || atravessaAAgua(ficha, agua) || pisoDe(ficha) !== piso || !Number.isFinite(ficha.x) || !Number.isFinite(ficha.y)) continue
      if (!pontoNaAgua(agua, grid, ficha.x, ficha.y)) continue
      if (!noTrechoSeco(agua, corteAntes, grid, ficha.x, ficha.y) || noTrechoSeco(agua, corteDepois, grid, ficha.x, ficha.y)) continue
      if (agua.nivel !== 'alta' && naPonteDoPiso(depois.props, piso, ficha)) continue
      vistas.add(ficha.id)
      const alvo = paraOndeVai(ctx, agua, xy, ficha)
      if (alvo === null) continue
      novas.set(ficha.id, alvo)
      onde.set(ficha.id, alvo)
    }
  }
  if (novas.size === 0) return depois
  return {
    ...depois,
    tokens: depois.tokens.map((t) => {
      const p = novas.get(t.id)
      return p === undefined ? t : { ...t, x: p.x, y: p.y }
    }),
  }
}
