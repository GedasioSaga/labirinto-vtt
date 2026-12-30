/**
 * O TREM NA CENA (28/12/2026): os carros já no lugar, o tanto de cada um que se vê de fora do túnel e quem vai em cima. É o que o mestre
 * entrega à sala; quem corta para cada jogadora é `net/sessao/trensNaSessao.ts`. Pura.
 */
import type { MapData, RegionPoint, Token } from '../../types/map'
import type { Trem } from '../../types/mapa/trens'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { cabeNaLinha, PARTES_DO_CARRO, parteFora, pontasDoCarro, posicionar, sDentroDaLinha, type PoseDoVagao } from './composicao'
import { caminhoDoTrem } from './fila'
import type { PortasAbertas } from './estacao'
import { ENCOSTADA, folgaDoCarro } from './naFrente'
import { noPercurso, type Percurso } from './percurso'
import { fichasNoAr } from '../veiculo/noAr'
import { lugarMaisPerto, lugarNoTrem, tunelDaFicha, type LugarNoVagao } from './quemVai'

export interface QuemVai extends LugarNoVagao {
  tokenId: string
}

/** De que parte a que parte do carro (0 = traseira, `PARTES_DO_CARRO` = frente); `null` = nenhuma. */
type ParteDoCarro = readonly [number, number] | null

export interface CarroNaCena extends PoseDoVagao {
  /** O que uma jogadora pode ver dele: fora do túnel e da linha oculta. */
  parte: ParteDoCarro
  /** O que não tem morro por cima. */
  semMorro: ParteDoCarro
}

export interface TremNaCena {
  trem: Trem
  piso: number
  andando: boolean
  /** A hora do mestre em que os carros estavam aqui, em ms. */
  quando: number
  carros: readonly CarroNaCena[]
  bordo: readonly QuemVai[]
  /** Só no metrô: o de carga não tem portas, e é sempre 0. */
  portas: PortasAbertas
}

export const comAParteAVista = (percurso: Percurso, poses: readonly PoseDoVagao[]): CarroNaCena[] =>
  poses.map((pose) => {
    const semMorro = parteFora(percurso, percurso.tunel, pose)
    return { ...pose, semMorro, parte: percurso.escondido === percurso.tunel ? semMorro : parteFora(percurso, percurso.escondido, pose) }
  })

function foraDaParte(parte: ParteDoCarro, carro: PoseDoVagao, frente: number, grid: number): boolean {
  if (parte === null) return true
  const k = ((frente * grid) / carro.comprimento + 0.5) * PARTES_DO_CARRO
  return k < parte[0] || k > parte[1]
}

/** Este lugar do carro tem morro por cima? */
export const lugarNoTunel = (carro: CarroNaCena, frente: number, grid: number): boolean => foraDaParte(carro.semMorro, carro, frente, grid)

/** As jogadoras não têm como ver este lugar do trem: ele está oculto, ou ali é túnel ou linha oculta. */
export const lugarEscondido = ({ secret }: Pick<Trem, 'secret'>, carro: CarroNaCena, frente: number, grid: number): boolean => secret === true || foraDaParte(carro.parte, carro, frente, grid)

type TremParado = Pick<TremNaCena, 'trem' | 'piso' | 'carros'>
/** `escondido`: a ficha está num lugar do trem que as jogadoras não veem. */
type PodeIr = (t: Token, escondido: boolean) => boolean

/** Dentro do túnel só conta quem já ia no trem (`Token.noTunel`): a ficha em pé no morro não está no vagão. */
function contaNesteLugar(t: Token, { trem, carros }: TremParado, { vagao, frente }: LugarNoVagao, grid: number, podeIr: PodeIr): boolean {
  const carro = carros[vagao]
  const jaIa = t.noTunel === trem.id
  if (!jaIa && lugarNoTunel(carro, frente, grid)) return false
  // Quem já ia sabe do trem, a não ser que ele inteiro tenha ficado oculto.
  return podeIr(t, jaIa ? trem.secret === true : lugarEscondido(trem, carro, frente, grid))
}

/** Quem está em cima do trem PARADO. Sem `podeIr`, ninguém num lugar escondido: levada por um trem que não vê, a jogadora saberia dele. */
export function quemEstaEmCima(tokens: readonly Token[], trem: TremParado, grid: number, podeIr: PodeIr = (_t, escondido) => !escondido): QuemVai[] {
  return tokens.flatMap((t) => {
    const lugar = pisoDe(t) === trem.piso ? lugarNoTrem(trem.carros, t, grid) : null
    return lugar !== null && contaNesteLugar(t, trem, lugar, grid, podeIr) ? [{ tokenId: t.id, ...lugar }] : []
  })
}

/** Metade do lado da ficha, em px, para quem mede se o trem a pega. */
type RaioDaFicha = (t: Token) => number

/** O vão do engate, medido como um carro. */
function vaoEntre(daFrente: PoseDoVagao, deTras: PoseDoVagao): Pick<PoseDoVagao, 'x' | 'y' | 'ang' | 'comprimento' | 'largura'> {
  const [{ tx, ty }, { fx, fy }] = [pontasDoCarro(daFrente), pontasDoCarro(deTras)]
  return { x: (tx + fx) / 2, y: (ty + fy) / 2, ang: Math.atan2(ty - fy, tx - fx), comprimento: Math.hypot(tx - fx, ty - fy), largura: deTras.largura }
}

/**
 * Quem o trem PARADO pegou sem que o centro da ficha caia num vagão: a criatura grande com o corpo debaixo dele, e quem ficou no vão entre
 * dois carros. Ninguém daqui vai a bordo. O lugar é o do carro mais perto dela.
 */
export function quemEstaDebaixo(tokens: readonly Token[], trem: TremParado, grid: number, podeIr: PodeIr, raioDe: RaioDaFicha): QuemVai[] {
  const { carros, piso } = trem
  const vaos = carros.slice(1).map((carro, i) => vaoEntre(carros[i], carro))
  return tokens.flatMap((t) => {
    if (pisoDe(t) !== piso || lugarNoTrem(carros, t, grid) !== null) return []
    const ficha = { x: t.x, y: t.y, raio: raioDe(t) }
    const folga = (c: Parameters<typeof folgaDoCarro>[0]): number => folgaDoCarro(c, ficha)
    if ([...carros, ...vaos].every((c) => folga(c) > -ENCOSTADA * grid)) return []
    const vagao = carros.reduce((perto, c, i) => (folga(c) < folga(carros[perto]) ? i : perto), 0)
    const lugar = { vagao, ...lugarMaisPerto(carros[vagao], t, grid) }
    return contaNesteLugar(t, trem, lugar, grid, podeIr) ? [{ tokenId: t.id, ...lugar }] : []
  })
}

/** Onde o trem do mapa está; `null` = a linha dele não serve mais, ou ele não cabe nela. */
export function lugarDoTremNoMapa(map: Pick<MapData, 'trilhos' | 'grid'>, trem: Trem): { percurso: Percurso; s: number; rumo: 1 | -1 } | null {
  const percurso = caminhoDoTrem(map.trilhos, trem, map.grid)
  if (percurso === null || map.trilhos === undefined) return null
  const onde = noPercurso(percurso, map.trilhos, trem, map.grid)
  if (onde === null) return null
  return { percurso, rumo: onde.rumo, s: cabeNaLinha(percurso, trem.vagoes, map.grid) ? sDentroDaLinha(percurso, trem.vagoes, onde.s, onde.rumo, map.grid) : onde.s }
}

const carrosNoLugar = ({ percurso, s, rumo }: { percurso: Percurso; s: number; rumo: 1 | -1 }, trem: Trem, grid: number): CarroNaCena[] =>
  comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s, rumo, grid))

/** O trem parado, só pelo que o mapa diz: o da cena que o relógio não anda. */
export function tremDoMapa(map: MapData, trem: Trem): TremNaCena | null {
  const onde = lugarDoTremNoMapa(map, trem)
  if (onde === null) return null
  const parado = { trem, piso: onde.percurso.piso, andando: false, quando: 0, carros: carrosNoLugar(onde, trem, map.grid) }
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, map.grid), portas: 0 }
}

/** Quem vai em cada trem do mapa, contado uma vez por mapa: cada jogadora pergunta. */
const bordosDoMapa = new WeakMap<MapData, readonly (readonly QuemVai[])[]>()

/** Quem vai num vagão em que está uma destas fichas, elas inclusive, no lugar que o mapa guarda. */
export function quemVaiNoVagaoDelas(map: MapData, delas: ReadonlySet<string>): string[] {
  if (map.trens === undefined || map.trens.length === 0) return []
  let bordos = bordosDoMapa.get(map)
  if (bordos === undefined) {
    bordos = map.trens.map((trem) => tremDoMapa(map, trem)?.bordo ?? [])
    bordosDoMapa.set(map, bordos)
  }
  return bordos.flatMap((bordo) => {
    const vagoes = new Set(bordo.flatMap((quem) => (delas.has(quem.tokenId) ? [quem.vagao] : [])))
    return bordo.flatMap((quem) => (vagoes.has(quem.vagao) ? [quem.tokenId] : []))
  })
}

/** O que basta do mapa para saber onde o trem está. */
type MapaDoTrem = Pick<MapData, 'trens' | 'trilhos' | 'grid'>

/** Os carros de cada trem que tem gente no túnel, no lugar que o mapa guarda; sem túnel no percurso, nenhum. */
const carrosDoMapa = new WeakMap<MapaDoTrem, Map<string, readonly CarroNaCena[]>>()

function carrosComTunel(map: MapaDoTrem, tremId: string): readonly CarroNaCena[] {
  let porTrem = carrosDoMapa.get(map)
  if (porTrem === undefined) {
    porTrem = new Map()
    carrosDoMapa.set(map, porTrem)
  }
  let carros = porTrem.get(tremId)
  if (carros === undefined) {
    const trem = map.trens?.find((t) => t.id === tremId)
    const onde = trem === undefined ? null : lugarDoTremNoMapa(map, trem)
    carros = trem === undefined || onde === null || onde.percurso.tunel.length === 0 ? [] : carrosNoLugar(onde, trem, map.grid)
    porTrem.set(tremId, carros)
  }
  return carros
}

/**
 * O trem dentro de cujo túnel esta ficha está, com morro de verdade por cima dela. A marca sozinha não diz isso: a linha oculta também a
 * põe, e lá é céu aberto. O mapa guarda o trem e quem vai nele num passo só, então o vagão está debaixo dela também entre dois passos.
 */
export function morroPorCima(map: MapaDoTrem, t: Token): string | undefined {
  const tremId = tunelDaFicha(map, t)
  if (tremId === undefined) return undefined
  const carros = carrosComTunel(map, tremId)
  const lugar = lugarNoTrem(carros, t, map.grid)
  return lugar !== null && lugarNoTunel(carros[lugar.vagao], lugar.frente, map.grid) ? tremId : undefined
}

/**
 * ESTA FICHA ESTÁ DEBAIXO DA TERRA? A pergunta de tudo o que reage ao lugar de uma ficha. Dentro do túnel o x/y dela cai em cima do morro:
 * o que está no chão de todos (perigo, gás, poça, gatilho, sala, porta, pino, esteira) não a alcança, nem ela a ele. Do que vai no trem com
 * ela (o vagão, os colegas, a tocha), nada muda. Quem lê fichas do mapa usa daqui para baixo; ninguém relê a marca do trem por conta própria.
 */
export const debaixoDaTerra = (map: MapaDoTrem, t: Token): boolean => morroPorCima(map, t) !== undefined

/**
 * ESTA FICHA ESTÁ FORA DO CHÃO DE TODOS? Por baixo dele, no túnel do trem, ou por cima, no veículo que voa (`regras/veiculo/noAr.ts`): nada do
 * que está no chão a alcança, nem ela a ele. É a pergunta de quem reage a uma ficha; `debaixoDaTerra` fica para o que é só do túnel (o que ela vê).
 */
export const foraDoChao = (map: MapaDoTrem & Pick<MapData, 'tokens'>, t: Token): boolean => fichasNoAr(map).has(t.id) || debaixoDaTerra(map, t)

/** O mapa como o chão de todos o sente: sem as fichas que vão por baixo dele, nem as que voam. Todas no chão: o mesmo mapa. */
export function semQuemVaiNoTunel<M extends MapaDoTrem & Pick<MapData, 'tokens'>>(map: M): M {
  const tokens = map.tokens.filter((t) => !foraDoChao(map, t))
  return tokens.length === map.tokens.length ? map : { ...map, tokens }
}

/** Destas fichas, as que alcançam o que está no chão de todos: a mão de quem vai no túnel, ou no alto, não chega ao pino do morro. */
export function quemPisaNoChao(map: MapaDoTrem & Pick<MapData, 'tokens'>, ids: readonly string[] | undefined): ReadonlySet<string> {
  const fora = new Set(map.tokens.flatMap((t) => (foraDoChao(map, t) ? [t.id] : [])))
  return new Set((ids ?? []).filter((id) => !fora.has(id)))
}

/**
 * O passo de uma ficha no chão de todos, entre dois mapas da mesma cena. `null` = ela vai por baixo ou pelo ar, e não pisou em nada. `de: null` =
 * ela acaba de sair do túnel ou de descer: só conta o lugar em que apareceu, nunca o caminho.
 */
export function passoNoChao(antes: MapaDoTrem & Pick<MapData, 'tokens'>, agora: MapaDoTrem & Pick<MapData, 'tokens'>, anterior: Token, ficha: Token): { de: RegionPoint | null } | null {
  if (foraDoChao(agora, ficha)) return null
  return { de: foraDoChao(antes, anterior) ? null : anterior }
}

/**
 * As duas no mesmo vagão deste trem: entre elas só há vagão, sem pedra, mesmo na boca do túnel, com uma já lá dentro. Quem está em pé no
 * morro, em cima do vagão que passa por baixo, não vai nele.
 */
export function noMesmoVagao(map: MapaDoTrem, tremId: string, a: Token, b: Token): boolean {
  const carros = carrosComTunel(map, tremId)
  const vagaoDe = (t: Token): number | null => {
    const lugar = lugarNoTrem(carros, t, map.grid)
    return lugar !== null && (tunelDaFicha(map, t) === tremId || !lugarNoTunel(carros[lugar.vagao], lugar.frente, map.grid)) ? lugar.vagao : null
  }
  const dela = vagaoDe(a)
  return dela !== null && dela === vagaoDe(b)
}

/** Há morro entre as duas fichas: uma vai no trem por dentro do túnel e a outra não vai com ela. */
export const separadasPeloMorro = (map: MapaDoTrem, a: Token, b: Token): boolean => morroPorCima(map, a) !== morroPorCima(map, b)
