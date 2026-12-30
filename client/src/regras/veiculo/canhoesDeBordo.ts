/**
 * OS CANHÕES DE BORDO (30/12/2026): cada canhão desenhado no casco do dirigível de guerra é um canhão de verdade, com a recarga dele e uma
 * pessoa em cada. Nenhum fica gravado: nascem na leitura, a partir da ficha, no lugar em que a arte os pinta, e giram com o casco. Quem pergunta
 * por um canhão pergunta aqui (`acharCanhao`), e daí em diante ele é uma peça como as do chão. Um ajuste só vale para todos
 * (`corpo.objeto.canhao`). Pura, igual no mestre e na jogadora.
 */
import { estaDestruido } from '../../lib/mobilia/destrocos'
import { canhoesDoCasco, formaDoDirigivel, LADO_DOS_CANHOES_PX, PX_DO_CASCO_POR_CASA } from '../../lib/mobilia/dirigivel'
import type { MapData, Prop, Token } from '../../types/map'
import type { CanhaoDoObjeto } from '../../types/mapa/objetos'
import { alturaDaFicha } from '../movimento/altura'
import { emGraus, medidasDoCorpo, pontoDoCorpo, temCorpo, type FichaComCorpo } from './corpo'

export const LADOS_DO_CASCO = ['esquerda', 'direita'] as const
export type LadoDoCasco = (typeof LADOS_DO_CASCO)[number]

/** O canhão de bordo de fábrica: ligado, do grupo, e quem está a bordo usa. */
const DE_FABRICA: CanhaoDoObjeto = { modelo: 'muralha', lado: 'grupo', quem: 'todos' }
export const canhaoDoCasco = (objeto: Pick<Prop, 'canhao'>): CanhaoDoObjeto => objeto.canhao ?? DE_FABRICA

/** O canhão que está no ar: a altura soma no alcance e passa por cima dos muros (`canhaoDaPeca`, `regras/canhao.ts`). Só existe na memória. */
export interface CanhaoDeBordo extends Prop {
  readonly alturaDoTiro: number
}

/** O casco no tamanho em que nasce, em casas: a ficha esticada leva os canhões junto. */
const CASCO = { comprimento: 14, largura: 7 }
/** Do eixo do casco ao meio do canhão, e o tamanho dele, em casas: a boca cai na ponta do cano desenhado. */
const MEIO_DO_CANO_PX = 27
const DO_EIXO_CASAS = (LADO_DOS_CANHOES_PX + MEIO_DO_CANO_PX) / PX_DO_CASCO_POR_CASA
const CANO_CASAS = { comprimento: 1.1, largura: 0.55 }

const MARCA = '~canhao-'
const idDoCanhao = (nave: string, lado: LadoDoCasco, n: number): string => `${nave}${MARCA}${lado === 'esquerda' ? 'e' : 'd'}${n}`

function doLado(token: Pick<Token, 'id' | 'piso' | 'movimento'> & FichaComCorpo, grid: number, lado: LadoDoCasco): CanhaoDeBordo[] {
  const { objeto } = token.corpo
  const lugares = canhoesDoCasco(objeto.mobilia, formaDoDirigivel(objeto)?.helices ?? 0)
  if (lugares.length === 0) return []
  const { comprimento, largura } = medidasDoCorpo(token, grid)
  const aoLongo = comprimento / CASCO.comprimento
  const deTraves = largura / CASCO.largura
  const giro = token.rotation ?? 0
  const sinal = lado === 'direita' ? 1 : -1
  return lugares.map((px, i) => ({
    id: idDoCanhao(token.id, lado, i + 1),
    src: '',
    mobilia: 'canhao',
    ...pontoDoCorpo(token, giro, (px / PX_DO_CASCO_POR_CASA) * aoLongo, sinal * DO_EIXO_CASAS * deTraves),
    width: CANO_CASAS.comprimento * deTraves,
    height: CANO_CASAS.largura * aoLongo,
    rotation: emGraus(giro + (lado === 'direita' ? 0 : 180)),
    linkedMapPath: null,
    canhao: canhaoDoCasco(objeto),
    alturaDoTiro: alturaDaFicha(token),
    ...(token.piso === undefined ? {} : { piso: token.piso }),
  }))
}

/** Os canhões desta ficha, como peças no mapa. Quem não tem canhão de bordo: nenhum, e o destruído também não: os dele estão soltos no chão. */
export const canhoesDeBordo = (token: Token, grid: number): CanhaoDeBordo[] => (temCorpo(token) && !estaDestruido(token.corpo.objeto) ? LADOS_DO_CASCO.flatMap((lado) => doLado(token, grid, lado)) : [])

/** A nave a que este canhão pertence; `null` = é uma peça do mapa, ou a nave saiu dele. */
export function naveDoCanhao(map: Pick<MapData, 'tokens'>, canhaoId: string): (Token & FichaComCorpo) | null {
  const corte = canhaoId.lastIndexOf(MARCA)
  const nave = corte < 0 ? undefined : map.tokens.find((t) => t.id === canhaoId.slice(0, corte))
  return nave !== undefined && temCorpo(nave) ? nave : null
}

/** O 1º canhão livre deste lado, do meio do casco para as pontas; `null` = todos ocupados. */
export function livreDoLado(token: Token, grid: number, lado: LadoDoCasco, ocupado: (canhaoId: string) => boolean): CanhaoDeBordo | null {
  if (!temCorpo(token) || estaDestruido(token.corpo.objeto)) return null
  const doMeio = (p: Prop): number => Math.hypot(p.x - token.x, p.y - token.y)
  return doLado(token, grid, lado).sort((a, b) => doMeio(a) - doMeio(b)).find((p) => !ocupado(p.id)) ?? null
}

const guardados = new WeakMap<MapData, MapData>()

/** O mapa com os canhões de bordo entre os objetos, para quem percorre canhões. Só para ler: quem grava grava no mapa de verdade. */
export function comCanhoesDeBordo(map: MapData): MapData {
  const pronto = guardados.get(map)
  if (pronto !== undefined) return pronto
  const deBordo = map.tokens.flatMap((t) => canhoesDeBordo(t, map.grid))
  const novo = deBordo.length === 0 ? map : { ...map, props: [...map.props, ...deBordo] }
  guardados.set(map, novo)
  guardados.set(novo, novo)
  return novo
}

/** O canhão com este id: a peça do mapa, ou o de bordo. */
export const acharCanhao = (map: MapData, id: string): Prop | undefined => map.props.find((p) => p.id === id) ?? comCanhoesDeBordo(map).props.find((p) => p.id === id)
