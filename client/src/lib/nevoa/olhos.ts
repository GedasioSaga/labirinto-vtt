/**
 * OLHOS DO JOGADOR: as fichas que enxergam, o piso de cada grupo, as luzes acesas no período e as fichas próprias vistas em outro lugar.
 * Saiu do recorte do jogador (`lib/fogFilter.ts`) sem mudar comportamento
 * (Fase 3 do plano de arrumação).
 */
import type { MapData, Periodo, RegionPoint, Token, TokenContract } from '../../types/map'
import type { GroupViewer, OlharDaVisao, PlayerMapView } from './tiposDaVista'
import { periodoDoRaio } from './raio'
import { luzAcesaNoPeriodo } from '../periodo'
import { luzesDosItens } from '../luzDoItem'
import { DARK_SIGHT_CELLS, type Darkness } from '../darkness'
import { fichasNaCamadaDoJogador } from './escondidoDosJogadores'
import { pisoDe } from '../pisos'
import { isUsablePolygon } from './salaSecreta'
import { pointInPolygonInclusive, pointOnPolygonBorder } from '../roomNesting'
import { pointInRing, signedArea } from '../floorContour'
import { debaixoDaTerra } from '../../regras/ferrovia/naCena'

/**
 * LUZ QUE ACENDE SOZINHA (Luz L3): o mapa só com as luzes acesas no período
 * da cena do grupo (`luzAcesaNoPeriodo`). Vai ANTES de toda regra: a luz
 * apagada no período não ilumina, não revela ficha, não sai nem como ponto
 * de longe — como se não existisse. Nada apagado: o MESMO mapa (cache).
 */
export function soLuzesAcesas(map: MapData, viewers: readonly GroupViewer[]): MapData {
  const periodo = viewers.map((viewer) => periodoDoRaio(viewer.visionRadius)).find((p) => p !== undefined)
  const lembrado = comLuzesDosItens.get(map)
  if (lembrado !== undefined && lembrado.periodo === periodo) return lembrado.mapa
  const acesas = map.lights.filter((l) => luzAcesaNoPeriodo(l, map, periodo))
  // ITEM QUE ILUMINA (`lib/luzDoItem.ts`): a luz do item no chão e da vaga acesa entra aqui, antes do
  // piso e de toda regra de baixo — a "Cena escura", o teto, a zona e a ficha que leva valem para ela.
  const dosItens = luzesDosItens(map, { doJogador: true })
  if (dosItens.length === 0) return acesas.length === map.lights.length ? map : { ...map, lights: acesas }
  const mapa = { ...map, lights: [...acesas, ...dosItens] }
  comLuzesDosItens.set(map, { periodo, mapa })
  return mapa
}

/**
 * ITEM QUE ILUMINA: o mapa com as luzes dos itens, lembrado pelo mapa do mestre
 * (e o período). Sem isto cada recorte seria um mapa novo, e as caches que vêm
 * depois pela identidade do mapa (`mapaDoPiso`) refariam tudo a cada jogador.
 */
const comLuzesDosItens = new WeakMap<MapData, { periodo: Periodo | undefined; mapa: MapData }>()

/** Folga, em px de mundo, para o anel do olho caber no alcance (o contorno sai arredondado). */
const FOLGA_DO_ANEL_DO_OLHO_PX = 1

/** O alcance do olho de uma ficha: o raio dela; na cena escura, o do anel de perto (`darkVision`). */
export function raioDoOlho(raio: number, darkness: Darkness | null): number {
  return darkness !== null && darkness.sceneDark ? Math.min(raio, darkness.cell * DARK_SIGHT_CELLS) : raio
}

/**
 * Os olhares das fichas dele. `aneisPorFicha` tem o mesmo índice de `fichas`
 * e, achatado, é o começo de `vision` (o que vem depois, frestas e vislumbres,
 * é luz). De cada ficha, só o PRIMEIRO anel pode ser do olho: sem escuro é o
 * único; com escuro (`darkVision`) é o de perto ou a visão de sempre, e os de
 * luz vêm depois. Ele só conta se couber inteiro no alcance: é o que separa o
 * olho de um anel de luz quando o de perto não saiu.
 *
 * Fica de fora, como luz (sem queda, como era): o claro de fora das salas
 * escuras numa cena clara (`fillFromSeeds`), que `darkVision` devolve misturado
 * aos anéis de luz. Separar esse precisa de `lib/darkness.ts` dizer quantos
 * anéis são do olho.
 */
export function olharesDaVisao(fichas: readonly Token[], aneisPorFicha: readonly (readonly RegionPoint[][])[], alcanceDe: (ficha: Token) => number): OlharDaVisao[] {
  const olhares: OlharDaVisao[] = []
  let inicio = 0
  fichas.forEach((ficha, i) => {
    const aneis = aneisPorFicha[i]
    const primeiro = aneis[0]
    const raio = alcanceDe(ficha)
    const cabe = (p: RegionPoint): boolean => Math.hypot(p.x - ficha.x, p.y - ficha.y) <= raio + FOLGA_DO_ANEL_DO_OLHO_PX
    if (primeiro !== undefined && primeiro.length >= 3 && Number.isFinite(raio) && raio > 0 && primeiro.every(cabe)) {
      olhares.push({ x: ficha.x, y: ficha.y, raio, aneis: [inicio] })
    }
    inicio += aneis.length
  })
  return olhares
}

/** A visão e os olhares que a TELA dele desenha: os do chão de todos e a volta de quem vai no túnel (`PlayerMapView.noTunel`), nesta ordem. */
export function visaoDaTela({ vision, olhares, noTunel }: Pick<PlayerMapView, 'vision' | 'olhares' | 'noTunel'>): Pick<PlayerMapView, 'vision' | 'olhares'> {
  if (noTunel === undefined) return { vision, olhares }
  const doTunel = noTunel.olhares.map((o) => ({ ...o, aneis: o.aneis.map((i) => i + vision.length) }))
  return { vision: [...vision, ...noTunel.vision], olhares: [...(olhares ?? []), ...doTunel] }
}

/**
 * As fichas que são OLHOS do jogador neste mapa: dele, na camada visível, não
 * escondidas pelo mestre, em cima da terra (a do túnel do trem não olha o morro)
 * e sem acordo de ajudante "sem visão". É daqui que sai
 * a visão do recorte e é também quem pode entregar memória ao jogador
 * (MEMÓRIA POR FICHA, `net/hostSession.ts`): ficha que não é olho não herda
 * nem grava mapa.
 */
export function playerEyeTokens(
  map: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  loans?: ReadonlyMap<string, TokenContract>,
): Token[] {
  const owned = new Set(ownership[playerId] ?? [])
  return fichasNaCamadaDoJogador(map).filter((t) => owned.has(t.id) && !t.hidden && loans?.get(t.id)?.visao !== false && !debaixoDaTerra(map, t))
}

/**
 * PISOS NA MESMA CENA — o piso que o jogador vê nesta cena: o da primeira
 * ficha que é OLHO dele; sem olho (só ajudante sem visão), o da primeira ficha
 * dele; sem ficha nenhuma, o térreo. O recorte e a memória do host usam este
 * mesmo número (`net/hostSession.ts`), então nunca discordam.
 */
export function pisoDoJogador(
  map: MapData,
  playerId: string,
  ownership: Record<string, string[]>,
  loans?: ReadonlyMap<string, TokenContract>,
): number {
  return pisoDoGrupo(map, [{ tokenIds: ownership[playerId] ?? [] }], loans)
}

/**
 * TELA DA MESA com pisos: o piso do grupo é o do PRIMEIRO membro que tem
 * ficha (na ordem dos membros e, dentro dele, na ordem da posse), pela mesma
 * regra de `pisoDoJogador`. Um piso só por recorte: a TV nunca mistura dois
 * pisos, então nada de um piso vaza pelo recorte do outro.
 */
export function pisoDoGrupo(
  map: MapData,
  viewers: readonly Pick<GroupViewer, 'tokenIds'>[],
  loans?: ReadonlyMap<string, TokenContract>,
): number {
  // "Primeira" na ordem da posse (a ordem em que o mestre deu as fichas), não na do mapa.
  const ids = viewers.flatMap((viewer) => viewer.tokenIds)
  const olhos = new Map(
    fichasNaCamadaDoJogador(map)
      .filter((t) => !t.hidden && loans?.get(t.id)?.visao !== false)
      .map((t) => [t.id, t]),
  )
  const fichas = new Map(map.tokens.map((t) => [t.id, t]))
  for (const porOrdem of [olhos, fichas]) {
    for (const id of ids) {
      const ficha = porOrdem.get(id)
      if (ficha !== undefined) return pisoDe(ficha)
    }
  }
  return 0
}

/**
 * Folga, em casas, de "a ficha lá em cima está na visão de quem está
 * embaixo": a visão dele para na face da muralha, e quem está em cima pisa
 * no meio dela, até uma casa além da face.
 */
const FOLGA_DE_CIMA_CASAS = 1

/**
 * TERRENO ALTO: as fichas do recorte do piso de cima (`vistaDeOutroPiso` com
 * as paredes do piso de cima segurando o olhar) que a visão `visao` do
 * jogador, no piso dele, alcança — com a folga de uma casa além do raio da ficha.
 */
export function fichasNaVisaoDeBaixo(tokens: readonly Token[], visao: readonly RegionPoint[][], grid: number): Token[] {
  return tokens.filter((t) => {
    const folga = (Math.max(0, t.size) * grid) / 2 + FOLGA_DE_CIMA_CASAS * grid
    return visao.some((ring) => inOrOnRing({ x: t.x, y: t.y }, ring, folga))
  })
}

/**
 * MINHAS FICHAS EM OUTRAS CENAS — uma ficha do jogador numa cena que ele não
 * está vendo agora. Vai pela rede: só o id, o nome que o DONO lê e o nome da
 * Sala onde ela está ('' = sem Sala, ou Sala cujo nome o jogador não pode
 * ler). Nunca a cena (nome ou id) nem a posição.
 */
export interface OwnTokenElsewhere {
  tokenId: string
  name: string
  room: string
}

/**
 * As fichas do jogador no RECORTE `view` de uma cena, com a Sala de cada uma.
 * Lê só o que já saiu de `filterMapForPlayer`: ficha que o mestre escondeu
 * (oculta, camada Fichas escondida) não está no recorte e não entra; Sala
 * secreta, oculta, sob teto fechado ou ainda desconhecida não saiu nas regiões,
 * e nome escondido chega vazio — então nada aqui diz mais do que o jogador
 * veria se olhasse por esta ficha. Sala dentro de Sala: vale a menor. Fora de
 * `noChao` (`quemPisaNoChao`) ela vai no túnel do trem: a Sala de cima não é dela.
 */
export function ownTokensInView(view: PlayerMapView, ownedIds: readonly string[], noChao: ReadonlySet<string>): OwnTokenElsewhere[] {
  const owned = new Set(ownedIds)
  const namedRooms = view.map.regions.flatMap((r) => (r.room !== undefined && r.room.name !== '' && isUsablePolygon(r.points) ? [{ points: r.points, name: r.room.name }] : []))
  return view.map.tokens
    .filter((t) => owned.has(t.id))
    .map((t) => {
      const point = { x: t.x, y: t.y }
      let room = ''
      let roomArea = Number.POSITIVE_INFINITY
      for (const r of noChao.has(t.id) ? namedRooms : []) {
        if (!pointInPolygonInclusive(point, r.points) || pointOnPolygonBorder(point, r.points)) continue
        const area = Math.abs(signedArea(r.points))
        if (area >= roomArea) continue
        roomArea = area
        room = r.name
      }
      return { tokenId: t.id, name: t.name, room }
    })
}

/** Distância do ponto ao segmento. */
function distanceToSegment(p: RegionPoint, a: RegionPoint, b: RegionPoint): number {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const len2 = dx * dx + dy * dy
  const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len2))
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy))
}

/** Dentro do anel, ou colado na borda dele. */
export function inOrOnRing(p: RegionPoint, ring: RegionPoint[], tolerance: number): boolean {
  if (ring.length < 3) return false
  if (pointInRing(p, ring)) return true
  return ring.some((a, i) => {
    const b = ring[(i + 1) % ring.length]
    return b !== undefined && distanceToSegment(p, a, b) <= tolerance
  })
}
