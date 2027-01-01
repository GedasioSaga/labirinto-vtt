/**
 * PÔR, LEVAR E TIRAR, UM A UM, O QUE VAI NO MURO: a torre, o portão e o canhão. Daqui sai só o que muda no registro do muro. A tela manda a
 * operação (`mexerNoMuro`), e a conta corre onde o muro está (`noLugar.ts`): dois cliques seguidos valem os dois. Puro.
 */
import type { MapData, Wall } from '../../types/map'
import type { LugarNoMuro, MuralhaDoMapa } from '../../types/mapa/cidade'
import { comprimento, type Ponto } from '../cidade/contas'
import { andadoAteCadaQuina, andadoNoMuro, RAIO_DO_TORREAO, torresDaMuralha } from '../cidade/muralha'
import { paredeDoPortao } from '../cidade/portoes'
import { linhaDaMuralha } from '../cidade/terreno'
import { ladoDoCanhao, objetoDoCanhao } from './canhoesDoMuro'
import { lugarPertoDoMuro, noLugarDoMuro } from './noMuro'
import type { Muro } from './tipos'

export type OQueVaiNoMuro = 'torre' | 'portao' | 'canhao'
export interface PecaNoMuro {
  readonly oQue: OQueVaiNoMuro
  /** Em casas da grade. */
  readonly x: number
  readonly y: number
  readonly lugar: LugarNoMuro
  /** A porta do portão, ou o objeto do canhão. */
  readonly id?: string
  /** Não anda sozinha: a torre que aperta um portão, e o portão que a rua abriu. */
  readonly presa: boolean
  /** Foi ele que a pôs. */
  readonly posta: boolean
}
/** O que a mão pediu. `peca` = como ela estava na tela: quem faz a acha de novo no muro de agora. */
export type PedidoNoMuro =
  | { readonly faz: 'por'; readonly oQue: OQueVaiNoMuro; readonly em: Ponto; readonly novoId: string }
  | { readonly faz: 'tirar'; readonly peca: PecaNoMuro }
  | { readonly faz: 'levar'; readonly peca: PecaNoMuro; readonly em: Ponto }
/** O que fazer com o pedido: mudar o registro, pôr ou tirar a porta do mapa, ou dizer por que não. */
export type RespostaDoMuro =
  | { readonly partes: Partial<Pick<Muro, 'tiradas' | 'postas' | 'portoes' | 'canhoes'>> }
  | { readonly volta: Wall }
  | { readonly tiraPorta: string }
  | { readonly frase: string }

/** Quanto o clique pode cair fora da pedra, em casas. */
const PERTO_DA_PEDRA = 4
/** Duas coisas iguais mais juntas que isto são a mesma, em casas. */
const MESMO_LUGAR: Readonly<Record<OQueVaiNoMuro, number>> = { torre: 3, portao: 5, canhao: 1.6 }
const JA_HA: Readonly<Record<OQueVaiNoMuro, string>> = { torre: 'Já há uma torre aqui.', portao: 'Já há um portão aqui.', canhao: 'Já há um canhão aqui.' }
const FORA_DO_MURO = 'Clique em cima do muro.'
const NA_AGUA = 'Aqui o muro para na água. Clique onde há pedra.'
const TORRE_DO_PORTAO = 'Esta torre segura o portão. Tire o portão primeiro.'
const PORTAO_DA_RUA = 'Este portão é da rua que passa aqui. Puxe a rua, e ele vai junto.'
const NA_PASSAGEM = 'A torre não cabe na passagem. Escolha um lugar ao lado dela.'
const SAIU = 'Isto não está mais no muro.'
/** A torre calculada de novo pode andar um fio; mais que isto, em casas, é outra. */
const A_MESMA = 1

type Mapa = Pick<MapData, 'cidade' | 'grid' | 'props' | 'walls'>
const muralhaDe = ({ cidade }: Mapa, { id }: Muro): MuralhaDoMapa | undefined => cidade?.muralhas?.find((m) => m.id === id)
const gradeDe = ({ cidade, grid }: Mapa): number => cidade?.grade ?? grid
const longe = ([x, y]: Ponto, [a, b]: Ponto): number => comprimento(x - a, y - b)
/** O vão do portão, com as torres que o apertam. */
const naPassagem = ([, x, y, , vao]: MuralhaDoMapa['portoes'][number], em: Ponto): boolean => longe([x, y], em) < vao / 2 + RAIO_DO_TORREAO
/** O que está no muro agora, na ordem em que a mão pega: o canhão por cima do portão, e ele por cima da torre. */
export function pecasNoMuro(map: Mapa, muro: Muro): readonly PecaNoMuro[] {
  const m = muralhaDe(map, muro)
  if (m === undefined) return []
  const grade = gradeDe(map)
  const naPedra = (x: number, y: number): LugarNoMuro => lugarPertoDoMuro(muro, [x, y]).lugar
  const portas = new Set(m.portoes.map(([id]) => id))
  const vivas = new Set(map.walls.flatMap(({ id }) => (portas.has(id) ? [id] : [])))
  const posto = (x: number, y: number): boolean => (muro.portoes ?? []).some((l) => longe(noLugarDoMuro(muro, l).em, [x, y]) < 1)
  // Sem a porta, a passagem da rua continua ali, e as torres dela já não seguram nada: saem uma a uma.
  const seguraPorta = (x: number, y: number): boolean => m.portoes.some((p) => vivas.has(p[0]) && naPassagem(p, [x, y]))
  return [
    ...(muro.canhoes ?? []).flatMap((canhao): PecaNoMuro[] => {
      const prop = objetoDoCanhao(map, muro, canhao, grade)
      return prop === null ? [] : [{ oQue: 'canhao', id: prop.id, x: prop.x / grade, y: prop.y / grade, lugar: canhao.em, presa: false, posta: true }]
    }),
    ...m.portoes.filter(([id]) => vivas.has(id)).map(([id, x, y]): PecaNoMuro => ({ oQue: 'portao', id, x, y, lugar: naPedra(x, y), presa: !posto(x, y), posta: posto(x, y) })),
    ...torresDaMuralha(m).map(({ x, y, de }): PecaNoMuro => ({ oQue: 'torre', x, y, lugar: naPedra(x, y), presa: de === 'portao' && seguraPorta(x, y), posta: de === 'mao' })),
  ]
}

export function porNoMuro(map: Mapa, muro: Muro, oQue: OQueVaiNoMuro, clique: Ponto, novoId: string): RespostaDoMuro {
  const { lugar, d } = lugarPertoDoMuro(muro, clique)
  if (d > muro.largura / 2 + PERTO_DA_PEDRA) return { frase: FORA_DO_MURO }
  const m = muralhaDe(map, muro)
  const s = andadoNoMuro(andadoAteCadaQuina(linhaDaMuralha(muro)), lugar)
  if (m?.naAgua?.some(([de, ate]) => s > de && s < ate) === true) return { frase: NA_AGUA }
  const { em } = noLugarDoMuro(muro, lugar)
  if (pecasNoMuro(map, muro).some((p) => p.oQue === oQue && longe([p.x, p.y], em) < MESMO_LUGAR[oQue])) return { frase: JA_HA[oQue] }
  if (oQue === 'canhao') return { partes: { canhoes: [...(muro.canhoes ?? []), { peca: novoId, em: lugar, lado: ladoDoCanhao(muro, lugar, clique) }] } }
  if (oQue === 'portao') {
    // A rua continua passando por aqui: volta a porta que ele tirou.
    const livre = m === undefined ? undefined : m.portoes.find(([, x, y]) => longe([x, y], em) < MESMO_LUGAR.portao)
    const porta = m === undefined || livre === undefined ? null : paredeDoPortao(m, livre[0], gradeDe(map))
    return porta === null ? { partes: { portoes: [...(muro.portoes ?? []), lugar] } } : { volta: porta }
  }
  const tiradas = muro.tiradas ?? []
  const ficam = tiradas.filter((l) => longe(noLugarDoMuro(muro, l).em, em) >= MESMO_LUGAR.torre)
  // No lugar de uma que ele tirou, volta a da conta.
  if (ficam.length < tiradas.length) return { partes: { tiradas: ficam } }
  return m?.portoes.some((p) => naPassagem(p, em)) === true ? { frase: NA_PASSAGEM } : { partes: { postas: [...(muro.postas ?? []), lugar] } }
}

/** A lista sem o lugar mais perto deste. */
function semO(muro: Muro, lugares: readonly LugarNoMuro[] = [], { x, y }: PecaNoMuro): readonly LugarNoMuro[] {
  const ds = lugares.map((l) => longe(noLugarDoMuro(muro, l).em, [x, y]))
  const k = ds.indexOf(Math.min(...ds))
  return lugares.filter((_, i) => i !== k)
}

export function tirarDoMuro(muro: Muro, peca: PecaNoMuro): RespostaDoMuro {
  if (peca.oQue === 'canhao') return { partes: { canhoes: (muro.canhoes ?? []).filter((c) => c.peca !== peca.id) } }
  if (peca.oQue === 'portao') return peca.posta ? { partes: { portoes: semO(muro, muro.portoes, peca) } } : { tiraPorta: peca.id ?? '' }
  if (peca.presa) return { frase: TORRE_DO_PORTAO }
  return { partes: peca.posta ? { postas: semO(muro, muro.postas, peca) } : { tiradas: [...(muro.tiradas ?? []), peca.lugar] } }
}

export function levarNoMuro(map: Mapa, muro: Muro, peca: PecaNoMuro, para: Ponto): RespostaDoMuro {
  if (peca.presa) return { frase: peca.oQue === 'torre' ? TORRE_DO_PORTAO : PORTAO_DA_RUA }
  const { lugar, d } = lugarPertoDoMuro(muro, para)
  if (d > muro.largura / 2 + PERTO_DA_PEDRA * 2) return { frase: FORA_DO_MURO }
  const { em } = noLugarDoMuro(muro, lugar)
  if (pecasNoMuro(map, muro).some((p) => p.oQue === peca.oQue && (p.x !== peca.x || p.y !== peca.y) && longe([p.x, p.y], em) < MESMO_LUGAR[peca.oQue])) return { frase: JA_HA[peca.oQue] }
  if (peca.oQue === 'canhao') return { partes: { canhoes: (muro.canhoes ?? []).map((c) => (c.peca === peca.id ? { ...c, em: lugar, lado: ladoDoCanhao(muro, lugar, para) } : c)) } }
  if (peca.oQue === 'portao') return { partes: { portoes: [...semO(muro, muro.portoes, peca), lugar] } }
  if (muralhaDe(map, muro)?.portoes.some((p) => naPassagem(p, em)) === true) return { frase: NA_PASSAGEM }
  return { partes: peca.posta ? { postas: [...semO(muro, muro.postas, peca), lugar] } : { tiradas: [...(muro.tiradas ?? []), peca.lugar], postas: [...(muro.postas ?? []), lugar] } }
}

/** O pedido da mão, em cima do muro como ele está agora. */
export function atenderNoMuro(map: Mapa, muro: Muro, pedido: PedidoNoMuro): RespostaDoMuro {
  if (pedido.faz === 'por') return porNoMuro(map, muro, pedido.oQue, pedido.em, pedido.novoId)
  const { oQue, id, x, y } = pedido.peca
  const peca = pecasNoMuro(map, muro).find((p) => p.oQue === oQue && (id === undefined ? longe([p.x, p.y], [x, y]) < A_MESMA : p.id === id))
  if (peca === undefined) return { frase: SAIU }
  return pedido.faz === 'tirar' ? tirarDoMuro(muro, peca) : levarNoMuro(map, muro, peca, pedido.em)
}
