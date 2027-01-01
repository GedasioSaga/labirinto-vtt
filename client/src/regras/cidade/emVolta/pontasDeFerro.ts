/** AS PONTAS DE FERRO de um mapa (P57): os espinhos, os para-raios e as plantas metálicas, de onde saem as faíscas da tempestade. Pura. */
import { lerBlocoDoQuintal } from '../blocoDoQuintal'
import { quintalQueSeVe } from '../doLugar/queSeVe'
import type { MapData } from '../../../types/map'
import type { BlocoDoQuintal } from '../../../types/mapa/cidade'

const TEM_PONTA = /^(puas|ourico\d|espinheiro\d|metalica\d|paraRaio)$/

const doBloco = new WeakMap<BlocoDoQuintal, readonly number[]>()
const daCidade = new WeakMap<readonly BlocoDoQuintal[], Float32Array>()
const NENHUMA = new Float32Array(0)

function lerOBloco(bloco: BlocoDoQuintal): readonly number[] {
  const lidas = doBloco.get(bloco)
  if (lidas !== undefined) return lidas
  const pontas = lerBlocoDoQuintal(bloco).flatMap((p) => (p.tipo === 'objeto' && TEM_PONTA.test(p.peca) ? [p.x, p.y] : []))
  doBloco.set(bloco, pontas)
  return pontas
}

/** x e y de cada ponta, em casas. Na tela da jogadora, só as do pedaço que ela conhece. */
export function pontasDeFerro({ cidade, quintalVisto }: Pick<MapData, 'cidade' | 'quintalVisto'>): Float32Array {
  const blocos = cidade === undefined ? quintalVisto : quintalQueSeVe(cidade)
  if (blocos === undefined) return NENHUMA
  const lidas = daCidade.get(blocos)
  if (lidas !== undefined) return lidas
  const pontas = new Float32Array(blocos.flatMap(lerOBloco))
  daCidade.set(blocos, pontas)
  return pontas
}
