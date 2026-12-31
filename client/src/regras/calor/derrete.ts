import { pieceBounds, pieceDistance } from '../../lib/floorSdf'
import { efeitoEmVigor } from '../../lib/mobilia/efeitosDaPeca'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { FloorPiece, MapData, PropPiece } from '../../types/map'
import { classeDoChao } from '../bordas/tabelas'

/**
 * O CALOR QUE DERRETE A NEVE (31/12/2026): a peça com o efeito 'calor' ligado (gerador central, torre de
 * calor) abre em volta de si uma mancha de chão molhado, sem neve. É só DESENHO: nada disto entra no mapa
 * gravado, e quem apaga a peça tem a neve de volta. O mestre e a jogadora fazem a mesma conta, cada tela com
 * as peças que ela tem: a jogadora que não viu o gerador não vê a mancha dele.
 */
export interface FonteDeCalor {
  readonly id: string
  readonly x: number
  readonly y: number
  /** Do meio da peça até onde a neve começa a voltar, em px do mundo. */
  readonly raio: number
  readonly piso: number
}

/** O shader da neve do Ambiente tem oito vagas; as mais largas ganham. */
export const FONTES_NO_MAXIMO = 8
/** A peça redonda ocupa o meio do quadrado dela: o calor sai da beira do desenho, não do canto. */
const DO_MEIO_A_BEIRA = 0.46
const LADOS_DA_MANCHA = 40

type Peca = Pick<PropPiece, 'id' | 'x' | 'y' | 'width' | 'height' | 'mobilia' | 'mobiliaVersao' | 'efeitos' | 'hidden' | 'piso'>

const guardadas = new WeakMap<readonly Peca[], { readonly grid: number; readonly fontes: readonly FonteDeCalor[] }>()

/** As fontes acesas destas peças, das mais largas às mais estreitas. A mesma lista de peças devolve a mesma resposta. */
export function fontesDeCalor(props: readonly Peca[], grid: number): readonly FonteDeCalor[] {
  const guardada = guardadas.get(props)
  if (guardada !== undefined && guardada.grid === grid) return guardada.fontes
  const fontes = props.flatMap((prop): FonteDeCalor[] => {
    const calor = prop.hidden === true ? null : efeitoEmVigor(prop, 'calor')
    if (calor === null || !calor.ligado) return []
    return [{ id: prop.id, x: prop.x, y: prop.y, raio: Math.max(prop.width, prop.height) * DO_MEIO_A_BEIRA + calor.valor * grid, piso: pisoDe(prop) }]
  })
  const asMaiores = fontes.sort((a, b) => b.raio - a.raio).slice(0, FONTES_NO_MAXIMO)
  guardadas.set(props, { grid, fontes: asMaiores })
  return asMaiores
}

/** Quanto do branco sobra neste ponto: 0 junto da fonte, 1 fora do alcance de todas. */
export function neveQueSobra(fontes: readonly FonteDeCalor[], x: number, y: number): number {
  return fontes.reduce((sobra, f) => {
    const t = Math.min(1, Math.max(0, (Math.hypot(x - f.x, y - f.y) / f.raio - INICIO_DA_VOLTA) / (1 - INICIO_DA_VOLTA)))
    return Math.min(sobra, t * t * (3 - 2 * t))
  }, 1)
}
/** A parte do alcance em que não sobra neve nenhuma; daí até a beira ela volta aos poucos. */
export const INICIO_DA_VOLTA = 0.7

const ehNeveOuGelo = ({ op, hidden, material }: FloorPiece): boolean =>
  op === 'add' && hidden !== true && material !== undefined && (classeDoChao(material) === 'neve' || material === 'gelo' || material.startsWith('gelo-rachado'))

/** A mancha encosta nesta peça: o meio dela, ou algum ponto de dois anéis. */
function encosta(peca: FloorPiece, f: FonteDeCalor): boolean {
  if (pisoDe(peca) !== f.piso) return false
  const b = pieceBounds(peca)
  if (b.minX > f.x + f.raio || b.maxX < f.x - f.raio || b.minY > f.y + f.raio || b.maxY < f.y - f.raio) return false
  if (pieceDistance(peca, f.x, f.y) <= 0) return true
  return [0.55, 0.9].some((parte) => Array.from({ length: 12 }, (_nada, i) => (i * Math.PI) / 6).some((a) => pieceDistance(peca, f.x + Math.cos(a) * f.raio * parte, f.y + Math.sin(a) * f.raio * parte) <= 0))
}

/** Até onde a neve vai neste rumo, saindo da fonte: a mancha não pinta lama na grama nem no vazio além da beira dela. */
function ateANeve(f: FonteDeCalor, neves: readonly FloorPiece[], rumo: number, raio: number): number {
  const passo = f.raio / PASSOS_ATE_A_NEVE
  for (let r = raio; r > passo; r -= passo) {
    const [x, y] = [f.x + Math.cos(rumo) * r, f.y + Math.sin(rumo) * r]
    // Um passo para dentro: a beira da neve é roída, e a lama não pode passar dela.
    if (neves.some((n) => pieceDistance(n, x, y) <= -passo)) return r
  }
  return passo
}
const PASSOS_ATE_A_NEVE = 24

/** A mancha de uma fonte: redonda e torta, sempre a mesma para o mesmo lugar, e só onde há neve ou gelo (`neves`). */
function mancha(f: FonteDeCalor, embaixo: FloorPiece, neves: readonly FloorPiece[]): FloorPiece {
  const fase = (f.x * 0.013 + f.y * 0.029) % (Math.PI * 2)
  const points = Array.from({ length: LADOS_DA_MANCHA }, (_nada, i) => {
    const a = (i * Math.PI * 2) / LADOS_DA_MANCHA
    const r = ateANeve(f, neves, a, f.raio * (0.94 + 0.05 * Math.sin(3 * a + fase) + 0.035 * Math.sin(7 * a - fase * 1.7) + 0.02 * Math.sin(13 * a + fase * 3)))
    return { x: f.x + Math.cos(a) * r, y: f.y + Math.sin(a) * r }
  })
  return { id: `calor-${f.id}`, shape: { kind: 'poly', points }, op: 'add', material: 'neve-derretida', borda: 1, soPintura: true, modifiers: embaixo.modifiers, piso: embaixo.piso, camada: embaixo.camada }
}

const prontos = new WeakMap<FloorPiece[], { readonly chave: string; readonly lista: FloorPiece[] }>()

/**
 * O chão com as manchas de calor, cada uma logo acima da última neve que ela toca: o que o mestre pôs por
 * cima da neve (chapa, passarela, rua) continua por cima. Sem fonte ou sem neve por baixo devolve a MESMA
 * lista, e a lista feita fica guardada: o terreno só repinta quando alguma fonte muda de verdade.
 */
export function chaoComCalor(floor: FloorPiece[], props: readonly Peca[], grid: number): FloorPiece[] {
  const fontes = fontesDeCalor(props, grid)
  if (fontes.length === 0) return floor
  const chave = fontes.map((f) => `${f.id}|${f.x}|${f.y}|${f.raio}|${f.piso}`).join(';')
  const pronta = prontos.get(floor)
  if (pronta?.chave === chave) return pronta.lista
  const acimaDe = new Map<number, FloorPiece[]>()
  for (const f of fontes) {
    const neves = floor.filter((peca) => ehNeveOuGelo(peca) && encosta(peca, f))
    const i = floor.lastIndexOf(neves[neves.length - 1])
    if (i >= 0) acimaDe.set(i, [...(acimaDe.get(i) ?? []), mancha(f, floor[i], neves)])
  }
  const lista = acimaDe.size === 0 ? floor : floor.flatMap((peca, i) => [peca, ...(acimaDe.get(i) ?? [])])
  prontos.set(floor, { chave, lista })
  return lista
}

/** O mesmo, já com o mapa que a tela desenha. */
export const chaoDoMapaComCalor = (map: Pick<MapData, 'props' | 'grid'>, floor: FloorPiece[]): FloorPiece[] => chaoComCalor(floor, map.props, map.grid)
