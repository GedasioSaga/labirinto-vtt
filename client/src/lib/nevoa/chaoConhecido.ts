/**
 * O CHÃO DO RECORTE (27/12/2026): só vai a peça que tem algum pedaço no que ela conhece. A pergunta é mais fina que a do material
 * (`terrenoConhecido`, `faseDaMemoria.ts`): a tela pinta também a lasca de uma peça grande que a visão só raspou, e essa não pode faltar.
 */
import type { FloorPiece, RegionPoint, Wall } from '../../types/map'
import { distanceToWall } from '../doorReach'
import type { MemoryRing } from '../exploration'
import { pieceBounds, pieceDistance, type Bounds } from '../floorSdf'
import { amostrasDoTerreno } from '../terrenoDoChao'
import { FLOOR_SEEN_DEPTH } from './amostras'
import type { BoxedRing } from './caixas'

/** De quanto em quanto, em casas, a borda do que ela viu é conferida. */
const PASSO_NA_BORDA = 0.25
/**
 * A folga da beira do BURACO, em casas e o mínimo em px: na cena bloqueada a visão para nela, no contorno do chão, que não cai
 * exatamente na beira da peça redonda ou irregular.
 */
const FOLGA_DO_BURACO = 0.1
const FOLGA_MINIMA_DO_BURACO = 2
/** A até isto de uma parede, em px, quem segurou a visão foi ela: o buraco encostado do outro lado é do cômodo vizinho. */
const PAREDE_NA_BEIRA = 2

/** O que limita o olhar na cena: o lado do quadrado e as paredes que barram a luz. `paredes` nula: a cena livre, em que o buraco não segura o olhar. */
export interface LimitesDoOlhar {
  grid: number
  paredes: readonly Wall[] | null
  /** TERRENO ALTO: o chão de quem olha de cima tapa este ponto da peça. Nulo = nada tapa. */
  coberto: ((p: RegionPoint) => boolean) | null
}

type AnelComCaixa = Bounds & { pontos: readonly RegionPoint[] }

const longe = (a: Bounds, b: Bounds): boolean => a.maxX < b.minX || a.minX > b.maxX || a.maxY < b.minY || a.minY > b.maxY

/** O buraco que segura o olhar é visto pela beira. A outra peça, não: encostar nela é olhar para a parede que a separa da vizinha. */
function folgaDaBeira(peca: FloorPiece, { grid, paredes }: LimitesDoOlhar): number {
  return peca.op === 'subtract' && paredes !== null ? Math.max(FOLGA_MINIMA_DO_BURACO, grid * FOLGA_DO_BURACO) : 0
}

/** A caixa em que a borda do que ela viu precisa entrar para a peça ser conferida ponto a ponto. */
function caixaDaPeca(peca: FloorPiece, limites: LimitesDoOlhar): Bounds {
  const folga = folgaDaBeira(peca, limites)
  const { minX, minY, maxX, maxY } = pieceBounds(peca)
  return { minX: minX - folga, minY: minY - folga, maxX: maxX + folga, maxY: maxY + folga }
}

/** A borda do anel passa por DENTRO da peça, ou na beira do buraco que segurou a visão? */
function bordaEntra(peca: FloorPiece, caixa: Bounds, anel: AnelComCaixa, limites: LimitesDoOlhar): boolean {
  if (longe(caixa, anel)) return false
  const passo = Math.max(1, limites.grid * PASSO_NA_BORDA)
  const folga = folgaDaBeira(peca, limites)
  const conta = (p: RegionPoint): boolean => {
    if (p.x < caixa.minX || p.x > caixa.maxX || p.y < caixa.minY || p.y > caixa.maxY) return false
    const distancia = pieceDistance(peca, p.x, p.y)
    const porDentro = distancia < -FLOOR_SEEN_DEPTH
    if ((!porDentro && (folga === 0 || distancia >= folga)) || limites.coberto?.(p) === true) return false
    return porDentro || !(limites.paredes ?? []).some((w) => w.blocksLight && distanceToWall(p, w) <= PAREDE_NA_BEIRA)
  }
  return anel.pontos.some((b, i) => {
    const a = anel.pontos[(i + anel.pontos.length - 1) % anel.pontos.length] ?? b
    if (longe(caixa, { minX: Math.min(a.x, b.x), minY: Math.min(a.y, b.y), maxX: Math.max(a.x, b.x), maxY: Math.max(a.y, b.y) })) return false
    const partes = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / passo))
    for (let k = 1; k <= partes; k += 1) if (conta({ x: a.x + ((b.x - a.x) * k) / partes, y: a.y + ((b.y - a.y) * k) / partes })) return true
    return false
  })
}

/** O contorno lembrado e a peça não mudam depois de prontos: a resposta deles fica guardada, e o passo seguinte só confere a visão nova. */
const naMemoria = new WeakMap<MemoryRing, WeakMap<FloorPiece, boolean>>()

function bordaLembradaEntra(peca: FloorPiece, caixa: Bounds, anel: MemoryRing, limites: LimitesDoOlhar): boolean {
  if (longe(caixa, anel)) return false
  let porPeca = naMemoria.get(anel)
  if (porPeca === undefined) {
    porPeca = new WeakMap()
    naMemoria.set(anel, porPeca)
  }
  let entra = porPeca.get(peca)
  if (entra === undefined) {
    entra = bordaEntra(peca, caixa, { ...anel, pontos: anel.points }, limites)
    porPeca.set(peca, entra)
  }
  return entra
}

/** A borda do que ela vê agora, ou do que lembra, entra na peça? A peça inteira dentro do que ela conhece não passa por aqui: quem responde são as amostras dela. */
export function bordaDoConhecidoEntraNaPeca(peca: FloorPiece, visao: readonly BoxedRing[], memoria: readonly MemoryRing[], limites: LimitesDoOlhar): boolean {
  const caixa = caixaDaPeca(peca, limites)
  return visao.some((r) => bordaEntra(peca, caixa, { ...r, pontos: r.ring }, limites)) || memoria.some((anel) => bordaLembradaEntra(peca, caixa, anel, limites))
}

/** As amostras de cada peça, guardadas por ela: a que ela nunca viu é perguntada a cada passo da ficha. */
const amostrasGuardadas = new WeakMap<FloorPiece, { grid: number; pontos: readonly RegionPoint[] }>()

export function amostrasDaPeca(peca: FloorPiece, grid: number): readonly RegionPoint[] {
  const guardada = amostrasGuardadas.get(peca)
  if (guardada !== undefined && guardada.grid === grid) return guardada.pontos
  const pontos = amostrasDoTerreno(peca, grid)
  amostrasGuardadas.set(peca, { grid, pontos })
  return pontos
}
