/**
 * A FICHA NA MÃO DO MESTRE: o arrasto que passa por parede (o Ctrl numa ficha; o de várias, que não confere parede) leva a
 * ficha por lugares onde ela não anda. Enquanto a mão segura, as telas da mesa continuam com ela onde estava antes de
 * atravessar: conta só o lugar onde o mestre a solta. O mapa dele, o Ctrl+Z e o Esc não mudam.
 *
 * Só as fichas que o arrasto leva ficam no lugar, com a tocha e o pino presos nelas; o resto da mesa segue andando. Só vale
 * quando uma delas é de jogador: o NPC arrastado continua a andar na tela de quem o vê.
 *
 * Quem segura é `fatiaDosArrastos.ts`; quem solta, o começo e o fim de todo gesto (`segurarNoArrasto`, em
 * `pixi/canvas/ponteiro/arrastoDaFicha.ts`); quem lê, as pontes das telas (`mundoComAsFichasNaMao`, por fora do `hostWorldOf`)
 * e o que a mesa fica conhecendo pelo lugar da ficha (`mapaComAsFichasNaMao`, em `doApp/casasNoApp.ts`).
 */
import { create } from 'zustand'
import { describeBlockedMove } from '../../lib/moveValidation'
import { mapaDoPiso, pisoDe } from '../../lib/pisos'
import type { HostWorld } from '../../net/hostSession'
import { paredesDoChaoParaAFicha } from '../../regras/movimento/paredes'
import type { MapData, Token } from '../../types/map'
import { gestoEmCurso } from './gesto'

type Lugar = Pick<Token, 'x' | 'y' | 'rotation'>
type Lugares = ReadonlyMap<string, Lugar>

const NENHUM: Lugares = new Map()

/** Onde a mesa ainda vê cada ficha que o arrasto leva. Vazio = ela vê o lugar de verdade. */
export const useNaMaoDoMestreStore = create<{ lugares: Lugares }>()(() => ({ lugares: NENHUM }))

/** As fichas que o passo levou, como estavam antes dele. */
function levadas(antes: MapData, depois: MapData): Token[] {
  if (antes.tokens === depois.tokens) return []
  const agora = new Map(depois.tokens.map((t) => [t.id, t]))
  return antes.tokens.filter((t) => {
    const nova = agora.get(t.id)
    return nova !== undefined && (nova.x !== t.x || nova.y !== t.y)
  })
}

/** O arrasto de várias não confere parede: este passo passou uma ficha por algo que a seguraria? A parede que anda junto não conta. */
function atravessou(antes: MapData, depois: MapData): boolean {
  const agora = new Map(depois.tokens.map((t) => [t.id, t]))
  const paradas = new Set(depois.walls)
  return levadas(antes, depois).some((t) => {
    const paredes = mapaDoPiso(antes, pisoDe(t)).walls.filter((w) => paradas.has(w))
    return describeBlockedMove(t, agora.get(t.id) ?? t, paredesDoChaoParaAFicha(paredes, antes, t), antes.grid) !== null
  })
}

/**
 * Um passo do arrasto, antes de entrar no mapa. `livre` = o Ctrl do mestre, que passa por tudo; `'conferir'` = o arrasto de
 * várias, que só conta quando passa por parede. Depois de atravessar, segura até soltar.
 */
export function segurarOCaminho(antes: MapData, depois: MapData, livre: boolean | 'conferir'): void {
  const { lugares } = useNaMaoDoMestreStore.getState()
  if (lugares.size === 0 && !(livre === 'conferir' ? atravessou(antes, depois) : livre)) return
  const novas = levadas(antes, depois).filter((t) => !lugares.has(t.id))
  if (novas.length > 0) useNaMaoDoMestreStore.setState({ lugares: new Map([...lugares, ...novas.map(({ id, x, y, rotation }): [string, Lugar] => [id, { x, y, rotation }])]) })
}

export function soltarAsFichasDaMao(): void {
  if (useNaMaoDoMestreStore.getState().lugares.size > 0) useNaMaoDoMestreStore.setState({ lugares: NENHUM })
}

/** O mesmo mapa e a mesma mão dão o mesmo objeto: a sessão guarda contas por mapa, e quem marca as casas parte de outro. */
const feitos = new WeakMap<MapData, { readonly lugares: Lugares; readonly pronto: MapData }>()

function comElasNoLugar(mapa: MapData, lugares: Lugares): MapData {
  const feito = feitos.get(mapa)
  if (feito?.lugares === lugares) return feito.pronto
  const recuo = new Map<string, { dx: number; dy: number }>()
  const tokens = mapa.tokens.map((t) => {
    const lugar = lugares.get(t.id)
    if (lugar === undefined) return t
    recuo.set(t.id, { dx: lugar.x - t.x, dy: lugar.y - t.y })
    return { ...t, ...lugar }
  })
  const comEla = <T extends { x: number; y: number }>(preso: T, a: string | undefined): T => {
    const passo = a === undefined ? undefined : recuo.get(a)
    return passo === undefined ? preso : { ...preso, x: preso.x + passo.dx, y: preso.y + passo.dy }
  }
  const pronto = { ...mapa, tokens, lights: mapa.lights.map((l) => comEla(l, l.attachedTokenId)), pins: mapa.pins.map((p) => comEla(p, p.presoA)) }
  feitos.set(mapa, { lugares, pronto })
  return pronto
}

/** O mapa aberto como a mesa o vê com o arrasto em curso. `deJogador`: as fichas que alguém da mesa segura; `null` = todas contam. */
export function mapaComAsFichasNaMao(mapa: MapData, deJogador: ReadonlySet<string> | null): MapData {
  const { lugares } = useNaMaoDoMestreStore.getState()
  if (lugares.size === 0 || !gestoEmCurso()) return mapa
  if (deJogador !== null && ![...lugares.keys()].some((id) => deJogador.has(id))) return mapa
  return comElasNoLugar(mapa, lugares)
}

/** O mundo das telas da mesa com o arrasto em curso. */
export function mundoComAsFichasNaMao(mundo: HostWorld, deJogador: ReadonlySet<string> | null): HostWorld {
  const map = mapaComAsFichasNaMao(mundo.open.map, deJogador)
  return map === mundo.open.map ? mundo : { ...mundo, open: { ...mundo.open, map } }
}
