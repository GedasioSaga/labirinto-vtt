/**
 * O QUE ESTÁ PRESO NUM MURO: a torre, o portão e o canhão que o mestre pôs ou tirou à mão guardam o LADO do muro e onde ficam nele. Puxar
 * um ponto leva junto o que está preso ali; pôr ou tirar um ponto troca os lados, e aqui cada um acha o lado novo pelo lugar que tem no
 * mapa. Puro.
 */
import type { LugarNoMuro } from '../../types/mapa/cidade'
import { comprimento, entre, milesimo, mistura, type Ponto } from '../cidade/contas'
import { linhaDaMuralha } from '../cidade/terreno'
import type { Muro } from './tipos'

type TracoDoMuro = Pick<Muro, 'p' | 'fechada'>

/** O ponto do mapa em que este lugar está, e para onde o lado dele aponta. */
export function noLugarDoMuro(muro: TracoDoMuro, [lado, parte]: LugarNoMuro): { readonly em: Ponto; readonly rumo: number } {
  const linha = linhaDaMuralha(muro)
  const k = Math.min(lado, linha.length - 2)
  const [[ax, ay], [bx, by]] = [linha[k], linha[k + 1]]
  return { em: [mistura(ax, bx, parte), mistura(ay, by, parte)], rumo: Math.atan2(by - ay, bx - ax) }
}

/** O lugar do muro mais perto deste ponto, e a que distância. */
export function lugarPertoDoMuro(muro: TracoDoMuro, [x, y]: Ponto): { readonly lugar: LugarNoMuro; readonly d: number } {
  const linha = linhaDaMuralha(muro)
  let melhor: { readonly lugar: LugarNoMuro; readonly d: number } = { lugar: [0, 0], d: Infinity }
  for (let k = 0; k + 1 < linha.length; k += 1) {
    const [[ax, ay], [bx, by]] = [linha[k], linha[k + 1]]
    const [dx, dy] = [bx - ax, by - ay]
    const parte = milesimo(entre(((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy || 1), 0, 1))
    const d = comprimento(x - ax - dx * parte, y - ay - dy * parte)
    if (d < melhor.d) melhor = { lugar: [k, parte], d }
  }
  return melhor
}

type Presos = Partial<Pick<Muro, 'tiradas' | 'postas' | 'portoes' | 'canhoes'>>
/** O que estava preso em `antes`, nos lados de `depois`. Com os mesmos lados, nada a trocar. O que estava no pedaço que a volta aberta perdeu sai com ele. */
export function presosNoMuro(antes: Muro, depois: Muro): Presos {
  const lados = ({ p, fechada }: TracoDoMuro): number => p.length - (fechada ? 0 : 1)
  if (lados(antes) === lados(depois)) return {}
  const abriu = antes.fechada && !depois.fechada
  const novo = (lugar: LugarNoMuro): readonly LugarNoMuro[] => {
    if (abriu) return lugar[0] < lados(depois) ? [lugar] : []
    return antes.p.length === depois.p.length ? [lugar] : [lugarPertoDoMuro(depois, noLugarDoMuro(antes, lugar).em).lugar]
  }
  const { tiradas, postas, portoes, canhoes } = depois
  return {
    ...(tiradas === undefined ? {} : { tiradas: tiradas.flatMap(novo) }), ...(postas === undefined ? {} : { postas: postas.flatMap(novo) }), ...(portoes === undefined ? {} : { portoes: portoes.flatMap(novo) }),
    ...(canhoes === undefined ? {} : { canhoes: canhoes.flatMap(({ peca, em }) => novo(em).map((lugar) => ({ peca, em: lugar }))) }),
  }
}
