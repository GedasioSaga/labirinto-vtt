/**
 * A RUA COMO ELA A VIU: o mestre muda uma rua, e a jogadora continua com a de antes em cada casa que ela não viu de novo, do mesmo jeito
 * que o mar (`aguaLembrada.ts`). A rua é comprida: ver uma ponta dela não conta como está a outra. Por isso a lembrança é casa por casa
 * da linha, e não da peça inteira.
 *
 * Uma rua mexida guarda as versões que ela viu, cada uma com as casas em que ainda vale, e as casas da versão de agora que ela ainda não
 * sabe. Rua que não mudou não guarda nada, e segue pela regra de sempre (`recallItems`, `trechosConhecidos`). Pura.
 */
import { numeroDaCelula } from '../agua/celulasDoRecorte'
import { pieceBounds } from '../floorSdf'
import type { FloorPiece, RegionPoint } from '../../types/map'
import type { OndeConhece } from './ondeConhece'
import { clippedIslandId } from './recorteNaZona'
import { amostrasDosPontos, parteDoTrecho, trechosDaRua, type PontoDaRua, type Trecho } from './ruaEmTrechos'

interface VersaoDaRua {
  readonly peca: FloorPiece
  /** Separa o id dos pedaços de duas versões da mesma rua. */
  readonly n: number
  /** As casas em que ela ainda a lembra. `true` = a rua de agora passa ali igual. */
  readonly casas: ReadonlyMap<number, boolean>
}

export interface RuaMexida {
  readonly antigas: readonly VersaoDaRua[]
  readonly n: number
  /** As casas em que a rua de agora não sai: `false` = ela ainda não viu; `true` = uma versão antiga já a mostra igual. */
  readonly caladas: ReadonlyMap<number, boolean>
}

export interface RuasLembradas {
  /** O Chão inteiro do último recorte, na ordem dele, também com o que a zona oculta tapa: outro no recorte seguinte, e algo mudou. */
  readonly ultimo: ReadonlyMap<string, FloorPiece>
  readonly mexidas: ReadonlyMap<string, RuaMexida>
  /** Os ids do Chão com os que saíram e ela ainda lembra, no lugar em que estavam. `null` = a ordem do próprio Chão. */
  readonly ordem: readonly string[] | null
}

const NENHUMA: ReadonlyMap<string, RuaMexida> = new Map()
/** Em px: a rua que andou menos que isto está no mesmo lugar. */
const MESMO_LUGAR = 2
/** Pontos por casa na conta de por quais ela passa: a linha recortada depois não cai fora delas. */
const PASSOS_POR_CASA = 4
/** Em px: o arredondamento do pedaço cortado não troca de casa. */
const VIZINHOS = [[0, 0], [1, 1], [-1, -1], [1, -1], [-1, 1]] as const // as const: os cinco pares exatos

const casaDe = (x: number, y: number, grid: number): number => numeroDaCelula(Math.floor(x / grid), Math.floor(y / grid))
const noMeio = (a: PontoDaRua, b: PontoDaRua, t = 0.5): PontoDaRua => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t, width: a.width + (b.width - a.width) * t })

interface NaCasa {
  readonly tipo: Trecho['tipo']
  readonly p: PontoDaRua
}
interface CasaDaRua {
  readonly pontos: NaCasa[]
  /** O eixo e as duas beiras: é por eles que a casa conta como vista ou conhecida. */
  readonly amostras: RegionPoint[]
}

const casasDeCada = new WeakMap<FloorPiece, { readonly grid: number; readonly casas: ReadonlyMap<number, CasaDaRua> }>()

/** Por que casas a rua passa. */
function casasDaRua(peca: FloorPiece, grid: number): ReadonlyMap<number, CasaDaRua> {
  const antes = casasDeCada.get(peca)
  if (antes?.grid === grid) return antes.casas
  const casas = new Map<number, CasaDaRua>()
  for (const { tipo, pontos } of trechosDaRua(peca, grid)) {
    const fina = pontos.flatMap((b, i): PontoDaRua[] => {
      if (i === 0) return [b]
      const a = pontos[i - 1]
      const n = Math.max(1, Math.ceil((Math.hypot(b.x - a.x, b.y - a.y) / grid) * PASSOS_POR_CASA))
      return Array.from({ length: n }, (_, k) => noMeio(a, b, (k + 1) / n))
    })
    const amostras = amostrasDosPontos(fina)
    fina.forEach((p, i) => {
      const numero = casaDe(p.x, p.y, grid)
      const casa = casas.get(numero) ?? { pontos: [], amostras: [] }
      casa.pontos.push({ tipo, p })
      casa.amostras.push(...amostras.slice(i * 3, i * 3 + 3))
      casas.set(numero, casa)
    })
  }
  casasDeCada.set(peca, { grid, casas })
  return casas
}

/** Tudo da peça que não é o lugar: outro material, e é outra rua. */
function cara({ shape: _lugar, obra: _agua, ...resto }: FloorPiece): string {
  return JSON.stringify(resto)
}

function longeDoTrecho({ x, y }: PontoDaRua, a: PontoDaRua, b: PontoDaRua): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y]
  const l2 = dx * dx + dy * dy
  const t = l2 === 0 ? 0 : Math.max(0, Math.min(1, ((x - a.x) * dx + (y - a.y) * dy) / l2))
  return Math.hypot(a.x + dx * t - x, a.y + dy * t - y)
}

/** A rua `peca` passa por este ponto com a mesma largura e a mesma obra? */
function passaIgual(peca: FloorPiece, { tipo, p }: NaCasa, grid: number): boolean {
  return trechosDaRua(peca, grid).some((t) => t.tipo === tipo && t.pontos.some((b, i) => i > 0 && Math.abs(b.width - p.width) < MESMO_LUGAR && longeDoTrecho(p, t.pontos[i - 1], b) < MESMO_LUGAR))
}

/** Nesta casa as duas ruas são a mesma, para quem olha. */
function igualNaCasa(uma: FloorPiece, outra: FloorPiece, casa: number, grid: number): boolean {
  return [[uma, outra], [outra, uma]].every(([a, b]) => (casasDaRua(a, grid).get(casa)?.pontos ?? []).every((p) => passaIgual(b, p, grid)))
}

/** Para quem olha é a mesma rua, pedaço por pedaço, mesmo que o mestre a tenha refeito ou escolhido outra travessia nela. */
export const mesmaRua = (uma: FloorPiece | null, outra: FloorPiece | null, grid: number): boolean =>
  uma === outra || (uma !== null && outra !== null && JSON.stringify(trechosDaRua(uma, grid).map(({ peca }) => peca)) === JSON.stringify(trechosDaRua(outra, grid).map(({ peca }) => peca)))

type VaiAli = (p: PontoDaRua) => boolean
const valeEm = (casas: ReadonlyMap<number, unknown>, grid: number): VaiAli => ({ x, y }) => VIZINHOS.some(([dx, dy]) => casas.has(casaDe(x + dx, y + dy, grid)))

/** Os pedaços do trecho que valem e em que ela conhece algum ponto. O que acaba no meio dele para entre os dois pontos. */
function pedacosDela(trecho: Trecho, vai: VaiAli, conhece: (p: RegionPoint) => boolean): { readonly inteiro: boolean; readonly de: number; readonly pontos: readonly PontoDaRua[] }[] {
  const { pontos } = trecho
  const vao = pontos.map(vai)
  const conheceAlgum = (de: number, ate: number): boolean => trecho.amostras.slice(de * 3, ate * 3 + 3).some(conhece)
  if (!vao.includes(false)) return conheceAlgum(0, pontos.length - 1) ? [{ inteiro: true, de: 0, pontos }] : []
  return vao.flatMap((foi, de) => {
    if (!foi || vao[de - 1] === true) return []
    let ate = de
    while (vao[ate + 1] === true) ate += 1
    if (!conheceAlgum(de, ate)) return []
    const comAsPontas = [...(de > 0 ? [noMeio(pontos[de - 1], pontos[de])] : []), ...pontos.slice(de, ate + 1), ...(ate < pontos.length - 1 ? [noMeio(pontos[ate], pontos[ate + 1])] : [])]
    return [{ inteiro: false, de, pontos: comAsPontas }]
  })
}

export interface OlharNasRuas {
  /** O Chão da cena, ainda com o que a zona oculta tapa. */
  readonly floor: readonly FloorPiece[]
  readonly lembrado: RuasLembradas | undefined
  /** As peças de Chão que ela já conhecia. `undefined` = não há lembrança nenhuma. */
  readonly conhecidas: { readonly has: (id: string) => boolean } | undefined
  readonly grid: number
  /** A rua que sai em trechos (`ruasQueSaemEmTrechos`). */
  readonly emTrechos: (peca: FloorPiece) => boolean
  /** O que ela já viu ou vê, também onde o mestre esconde algo agora. */
  readonly conhece: (p: RegionPoint) => boolean
  /** `false` é certeza de que ela não conhece nada na caixa. */
  readonly talvez: OndeConhece | undefined
  readonly aVista: (p: RegionPoint) => boolean
  /** Ela guarda esta peça, também a que já saiu do Chão. */
  readonly lembra: (id: string) => boolean
  /** Algum pedaço desta peça do Chão de agora sai para ela, sem contar o que ela ainda não viu mudar. */
  readonly naTela: (peca: FloorPiece) => boolean
  /** A lembrança das peças inteiras já tem a rua como ela é agora: só então a regra de sempre volta a responder por ela. */
  readonly emDia: (id: string, nova: FloorPiece | null) => boolean
}

/** A rua mudou de `velha` para `nova` (`null` = não há): o que ela já conhecia fica, e o que há de novo espera ela ver. */
function aoMudar(antes: RuaMexida | undefined, velha: FloorPiece | null, nova: FloorPiece | null, { grid, conhece }: OlharNasRuas): RuaMexida | undefined {
  const n = antes?.n ?? 0
  const tinha = new Set<number>()
  if (velha !== null) {
    const calada = valeEm(antes?.caladas ?? new Map(), grid)
    for (const trecho of trechosDaRua(velha, grid)) for (const { pontos } of pedacosDela(trecho, (p) => !calada(p), conhece)) for (const casa of casasDosPontos(pontos, grid)) tinha.add(casa)
  }
  const versoes = [...(antes?.antigas ?? []), ...(velha === null || tinha.size === 0 ? [] : [{ peca: velha, n, casas: new Map([...tinha].map((casa) => [casa, false])) }])]
  const mesmaCara = new Map(versoes.map((v) => [v.n, nova !== null && cara(v.peca) === cara(nova)]))
  const antigas = versoes.map((v): VersaoDaRua => ({ ...v, casas: new Map([...v.casas.keys()].map((casa) => [casa, nova !== null && mesmaCara.get(v.n) === true && igualNaCasa(v.peca, nova, casa, grid)])) }))
  const jaMostram = new Set(antigas.flatMap(({ casas }) => [...casas].flatMap(([casa, igual]) => (igual ? [casa] : []))))
  const caladas = new Map<number, boolean>()
  if (nova !== null) for (const [casa, { amostras }] of casasDaRua(nova, grid)) if (jaMostram.has(casa) || amostras.some(conhece)) caladas.set(casa, jaMostram.has(casa))
  if (antigas.length === 0 && caladas.size === 0) return undefined
  // Desfeito: a de agora é, ponto por ponto, a única que ela lembra.
  const [unica] = antigas
  if (antigas.length === 1 && nova !== null && [...caladas.values()].every((coberta) => coberta) && mesmaRua(unica.peca, nova, grid)) return unica.n === 0 ? undefined : { antigas: [], n: unica.n, caladas: new Map() }
  return { antigas, n: antigas.reduce((maior, v) => Math.max(maior, v.n + 1), 0), caladas }
}

function casasDosPontos(pontos: readonly PontoDaRua[], grid: number): number[] {
  return pontos.flatMap((b, i) => {
    if (i === 0) return [casaDe(b.x, b.y, grid)]
    return Array.from({ length: PASSOS_POR_CASA }, (_, k) => noMeio(pontos[i - 1], b, (k + 1) / PASSOS_POR_CASA)).map((p) => casaDe(p.x, p.y, grid))
  })
}

/** O que ela vê agora deixa de ser lembrança. `undefined` = já sabe de tudo. */
function aoOlhar(id: string, rua: RuaMexida, nova: FloorPiece | null, { grid, aVista, emDia }: OlharNasRuas): RuaMexida | undefined {
  let viu = false
  const semAsVistas = (peca: FloorPiece, casas: ReadonlyMap<number, boolean>): ReadonlyMap<number, boolean> => {
    const ficam = [...casas].filter(([casa, igual]) => igual || casasDaRua(peca, grid).get(casa)?.amostras.some(aVista) !== true)
    if (ficam.length === casas.size) return casas
    viu = true
    return new Map(ficam)
  }
  const antigas = rua.antigas.flatMap((v): VersaoDaRua[] => {
    const casas = semAsVistas(v.peca, v.casas)
    return casas === v.casas ? [v] : casas.size === 0 ? [] : [{ ...v, casas }]
  })
  const caladas = nova === null ? rua.caladas : semAsVistas(nova, rua.caladas)
  const falta = antigas.some(({ casas }) => [...casas.values()].includes(false)) || [...caladas.values()].includes(false)
  if (!falta && (viu || antigas.length === 0) && emDia(id, nova)) return undefined
  return viu ? { ...rua, antigas, caladas } : rua
}

/** Os ids de agora com os que saíram e ela lembra, cada um depois da peça que ela conhece e vinha antes dele: a ordem só conta o que é dela. */
function comOsQueSairam(antes: readonly string[], agora: readonly string[], lembra: (id: string) => boolean, conhecida: (id: string) => boolean): readonly string[] | null {
  const ficaram = new Set(agora)
  if (!antes.some((id) => !ficaram.has(id) && lembra(id))) return null
  const depoisDe = new Map<string | null, string[]>()
  let ancora: string | null = null
  for (const id of antes) {
    if (!ficaram.has(id)) {
      if (lembra(id)) depoisDe.set(ancora, [...(depoisDe.get(ancora) ?? []), id])
    } else if (conhecida(id)) ancora = id
  }
  return [...(depoisDe.get(null) ?? []), ...agora.flatMap((id) => [id, ...(depoisDe.get(id) ?? [])])]
}

const porId = (floor: readonly FloorPiece[]): ReadonlyMap<string, FloorPiece> => new Map(floor.map((p) => [p.id, p]))

/** O que ela lembra das ruas depois deste olhar. Nada mudou: a mesma lembrança. `undefined` = não há rua de cidade, nem a lembrança de uma. */
export function ruasParaJogador(olhar: OlharNasRuas): RuasLembradas | undefined {
  const { floor, conhecidas, emTrechos, grid, conhece, lembra, naTela, talvez } = olhar
  const deAgora = porId(floor)
  if (!floor.some(emTrechos) && (olhar.lembrado === undefined || (olhar.lembrado.mexidas.size === 0 && ![...olhar.lembrado.ultimo.values()].some(emTrechos)))) return undefined
  // Sem lembrança (a tela da mesa, a mesa retomada), valem as ruas de agora. A primeira rua do mapa que ela já conhecia é nova para ela.
  if (olhar.lembrado === undefined && conhecidas === undefined) return { ultimo: deAgora, mexidas: NENHUMA, ordem: null }
  const lembrado: RuasLembradas = olhar.lembrado ?? { ultimo: porId(floor.filter((p) => conhecidas?.has(p.id) === true)), mexidas: NENHUMA, ordem: null }
  const deAntes = lembrado.ultimo
  const mudou = deAntes.size !== floor.length || [...deAntes.values()].some((p, i) => p !== floor[i])
  const outraOrdem = mudou && (deAntes.size !== floor.length || [...deAntes.keys()].some((id, i) => id !== floor[i].id))
  if (!mudou && lembrado.mexidas.size === 0) return lembrado
  const ruaDe = (p: FloorPiece | undefined): FloorPiece | null => (p !== undefined && emTrechos(p) ? p : null)
  const mexidas = new Map(lembrado.mexidas)
  const longe = (peca: FloorPiece | null): boolean => peca === null || talvez?.(pieceBounds(peca)) === false
  if (mudou) {
    for (const id of new Set([...deAntes.keys(), ...deAgora.keys()])) {
      const [velha, nova] = [ruaDe(deAntes.get(id)), ruaDe(deAgora.get(id))]
      if (velha === nova || (longe(velha) && longe(nova) && !mexidas.has(id)) || mesmaRua(velha, nova, olhar.grid)) continue
      const rua = aoMudar(mexidas.get(id), velha, nova, olhar)
      if (rua === undefined) mexidas.delete(id)
      else mexidas.set(id, rua)
    }
  }
  let igual = !mudou
  for (const [id, rua] of mexidas) {
    const depois = aoOlhar(id, rua, ruaDe(deAgora.get(id)), olhar)
    if (depois === rua) continue
    igual = false
    if (depois === undefined) mexidas.delete(id)
    else mexidas.set(id, depois)
  }
  if (igual) return lembrado
  const guarda = (id: string): boolean => (mexidas.get(id)?.antigas.length ?? 0) > 0 || lembra(id)
  const conhecida = (id: string): boolean => {
    if (guarda(id)) return true
    const peca = deAgora.get(id)
    if (peca === undefined || longe(peca) || !naTela(peca)) return false
    const mexida = mexidas.get(id)
    return mexida === undefined || [...casasDaRua(peca, grid)].some(([casa, { amostras }]) => !mexida.caladas.has(casa) && amostras.some(conhece))
  }
  const ordem = outraOrdem ? comOsQueSairam(lembrado.ordem ?? [...deAntes.keys()], floor.map((p) => p.id), guarda, conhecida) : lembrado.ordem
  return { ultimo: deAgora, mexidas: mexidas.size === 0 ? NENHUMA : mexidas, ordem }
}

const comOutroId = new WeakMap<FloorPiece, Map<string, FloorPiece>>()
/** O mesmo pedaço com o id da versão dele, sempre no mesmo objeto. */
function comId(peca: FloorPiece, id: string): FloorPiece {
  const prontas = comOutroId.get(peca) ?? new Map<string, FloorPiece>()
  const pronta = prontas.get(id) ?? { ...peca, id }
  prontas.set(id, pronta)
  comOutroId.set(peca, prontas)
  return pronta
}

export interface CorteDasRuas {
  readonly grid: number
  readonly conhece: (p: RegionPoint) => boolean
  /** A peça sem o que a zona oculta de hoje tapa. */
  readonly cortar: (peca: FloorPiece) => readonly FloorPiece[]
}

/** Os pedaços da rua mexida que ela tem: os das versões que lembra e, por cima, os da de agora que já viu. */
export function pedacosDaRuaMexida(rua: RuaMexida, nova: FloorPiece | null, { grid, conhece, cortar }: CorteDasRuas): FloorPiece[] {
  const daVersao = (peca: FloorPiece, n: number, vai: VaiAli): FloorPiece[] =>
    cortar(peca).flatMap((p) =>
      trechosDaRua(p, grid).flatMap((trecho, i) => {
        const id = n === 0 ? trecho.peca.id : clippedIslandId(`${p.id}|trecho|${n}`, i + 1)
        return pedacosDela(trecho, vai, conhece).map(({ inteiro, de, pontos }) => (inteiro ? comId(trecho.peca, id) : parteDoTrecho(trecho, pontos, clippedIslandId(`${id}|parte`, de + 1))))
      }),
    )
  const calada = valeEm(rua.caladas, grid)
  return [...rua.antigas.flatMap((v) => daVersao(v.peca, v.n, valeEm(v.casas, grid))), ...(nova === null ? [] : daVersao(nova, rua.n, (p) => !calada(p)))]
}

/** O Chão que sai para ela, com as ruas mexidas no lugar delas e cada peça na ordem em que ela o viu. `saidas`: o das outras peças. */
export function chaoComAsRuas(saidas: readonly { readonly id: string; readonly pecas: readonly FloorPiece[] }[], ruas: RuasLembradas | undefined, daRua: (id: string, rua: RuaMexida) => readonly FloorPiece[]): FloorPiece[] {
  if (ruas === undefined || (ruas.mexidas.size === 0 && ruas.ordem === null)) return saidas.flatMap(({ pecas }) => pecas)
  const { ultimo, mexidas, ordem } = ruas
  const lugar = new Map((ordem ?? [...ultimo.keys()]).map((id, i) => [id, i]))
  // O pedaço que a zona oculta cortou tem outro id: fica logo depois de quem vinha antes dele.
  let antes = -1
  const postas = saidas.map(({ id, pecas }) => {
    antes = lugar.get(id) ?? antes
    return { onde: antes, pecas }
  })
  const mudadas = [...mexidas].map(([id, rua]) => ({ onde: lugar.get(id) ?? lugar.size, pecas: daRua(id, rua) }))
  return [...postas, ...mudadas].sort((a, b) => a.onde - b.onde).flatMap(({ pecas }) => pecas)
}

/** A lembrança de duas jogadoras numa só: a rua que a primeira guarda de antes fica até ser vista, e a segunda só acrescenta as dela. */
export function ruasSomadas(antiga: RuasLembradas | undefined, nova: RuasLembradas | undefined): RuasLembradas | undefined {
  if (antiga === undefined || nova === undefined) return antiga ?? nova
  return nova.mexidas.size === 0 ? antiga : { ...antiga, mexidas: new Map([...nova.mexidas, ...antiga.mexidas]), ordem: antiga.ordem ?? nova.ordem }
}
