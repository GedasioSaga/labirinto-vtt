import { pieceDistance } from '../../lib/floorSdf'
import { efeitoEmVigor } from '../../lib/mobilia/efeitosDaPeca'
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { FloorPiece, FloorShape, MapData, PropPiece } from '../../types/map'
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

/** O shader da neve do Ambiente tem oito vagas por andar, e as mais largas ganham (`pixi/chaoMolhado.ts`). A mancha do chão não tem limite. */
export const FONTES_NO_MAXIMO = 8
/** A peça redonda ocupa o meio do quadrado dela: o calor sai da beira do desenho, não do canto. */
const DO_MEIO_A_BEIRA = 0.46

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
  fontes.sort((a, b) => b.raio - a.raio)
  guardadas.set(props, { grid, fontes })
  return fontes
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

/** O material desta peça, se ela é neve ou gelo que o calor derrete. */
const neveDa = ({ op, hidden, material }: FloorPiece): string | null =>
  op === 'add' && hidden !== true && material !== undefined && (classeDoChao(material) === 'neve' || material === 'gelo' || material.startsWith('gelo-rachado')) ? material : null

/** A mancha é redonda e torta: quanto ela entorta, e de quanto em quanto, em partes do alcance. */
const TORTO = { amplitude: 0.07, escala: 0.55 }
const SEMENTE_DO_TORTO = 31

const prontos = new WeakMap<FloorPiece[], { readonly chave: string; readonly lista: FloorPiece[] }>()

/**
 * O chão com as manchas de calor, uma por fonte e por material de neve que ela alcança. Cada mancha diz que neve derrete (`derrete`), e o terreno a
 * pinta na altura dessa neve e só onde ela está (`lib/terrenoDoChao.ts`): o que o mestre pôs por cima (chapa, rua, piso de casa) continua por cima, e
 * a grama ao lado não vira lama. Sem fonte ou sem neve por perto devolve a MESMA lista, e a lista feita fica guardada: o terreno só repinta quando
 * alguma fonte muda de verdade.
 */
export function chaoComCalor(floor: FloorPiece[], props: readonly Peca[], grid: number): FloorPiece[] {
  const fontes = fontesDeCalor(props, grid)
  if (fontes.length === 0) return floor
  const chave = fontes.map((f) => `${f.id}|${f.x}|${f.y}|${f.raio}|${f.piso}`).join(';')
  const pronta = prontos.get(floor)
  if (pronta?.chave === chave) return pronta.lista
  const manchas = fontes.flatMap((f): FloorPiece[] => {
    const neves = new Map<string, FloorPiece>()
    for (const peca of floor) {
      const neve = neveDa(peca)
      const qual = neve === null ? '' : `${neve}${peca.noFundo === true ? '-no-fundo' : ''}`
      if (neve !== null && !neves.has(qual) && pisoDe(peca) === f.piso && pieceDistance(peca, f.x, f.y) < f.raio) neves.set(qual, peca)
    }
    const r = f.raio * (1 - TORTO.amplitude)
    const shape: FloorShape = { kind: 'ellipse', cx: f.x, cy: f.y, rx: r, ry: r }
    const modifiers = { noise: { amplitude: f.raio * TORTO.amplitude, scale: f.raio * TORTO.escala, seed: SEMENTE_DO_TORTO } }
    return [...neves].map(([qual, { material, piso, camada, noFundo }]): FloorPiece => ({
      id: `calor-${f.id}-${qual}`, shape, op: 'add', material: 'neve-derretida', derrete: material, borda: 1, soPintura: true, modifiers, piso, camada, ...(noFundo === true ? { noFundo } : {}),
    }))
  })
  const lista = manchas.length === 0 ? floor : [...floor, ...manchas]
  prontos.set(floor, { chave, lista })
  return lista
}

/** O mesmo, já com o mapa que a tela desenha. */
export const chaoDoMapaComCalor = (map: Pick<MapData, 'props' | 'grid'>, floor: FloorPiece[]): FloorPiece[] => chaoComCalor(floor, map.props, map.grid)
