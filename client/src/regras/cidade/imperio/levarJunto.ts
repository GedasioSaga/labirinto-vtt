/**
 * O QUE VAI COM O MONUMENTO (P57): levado ou girado pelo mestre, ele leva o que o mestre pôs dentro dele, como a ilha leva o que há nela, e
 * cada porta continua aberta, trancada ou fechada como estava. A zona oculta que passa do terreno dele fica onde está, e o pedaço dela vai
 * junto. Pura.
 */
import type { MapData, RegionPoint, Wall } from '../../../types/map'
import type { MonumentoDoMapa } from '../../../types/mapa/imperio'
import { caixaDosPontos, comprimento, dentroDoContorno, type Ponto } from '../contas'
import { levarPonto } from '../mar/ilhas/mexida'
import { levarOQueHa, prendeOGiroAqui } from '../mar/ilhas/noMapa'
import type { LugarDaIlha } from '../mar/ilhas/oResto'
import { cantosDoMonumento } from './obstaculos'
import { ehPortaDeObra } from './portasDasObras'

/** De quantos em quantos pontos, por lado, se prova se uma zona esconde o monumento. */
const PROVAS = 24
/** O que esta volta em torno dele esconde é de outro: a zona que chega ali não sai do lugar. */
const EM_VOLTA = 2.5
/** A porta de antes, levada, cai a menos disto da nova, em casas. */
const MESMA_PORTA = 0.6

const emCada = (a: Ponto, b: Ponto, n: number): Ponto[] => Array.from({ length: n }, (_, k): Ponto => [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n])

function lugarDoMonumento(m: MonumentoDoMapa, grade: number): LugarDaIlha {
  const P = cantosDoMonumento(m)
  const naTela = (p: readonly Ponto[]): Ponto[] => p.map(([x, y]) => [x * grade, y * grade])
  const caixa = caixaDosPontos(naTela(P))
  const volta = cantosDoMonumento(m, EM_VOLTA)
  const passos = Array.from({ length: PROVAS }, (_, k) => (k + 0.5) / PROVAS)
  const [a, b, , d] = P
  return {
    grade, caixa,
    dentro: ({ x, y }) => dentroDoContorno(P, x / grade, y / grade),
    cabeNela: ({ minX, minY, maxX, maxY }) => minX >= caixa[0] - grade && minY >= caixa[1] - grade && maxX <= caixa[2] + grade && maxY <= caixa[3] + grade,
    provas: naTela([...P, ...passos.flatMap((u) => passos.map((v): Ponto => [a[0] + (b[0] - a[0]) * u + (d[0] - a[0]) * v, a[1] + (b[1] - a[1]) * u + (d[1] - a[1]) * v]))]),
    // Cada ponto da volta vale por uma terra vizinha.
    outras: volta.flatMap((p, i) => naTela(emCada(p, volta[(i + 1) % volta.length], PROVAS)).map((v) => [v, v, v])),
  }
}

/** Há nele algo do mestre que só anda reto? */
export const prendeOGiroDoMonumento = (map: MapData, id: number): boolean => {
  const m = map.cidade?.monumentos?.find((o) => o.id === id)
  return m !== undefined && prendeOGiroAqui(map, lugarDoMonumento(m, map.cidade?.grade ?? map.grid))
}

interface Mudanca { readonly era: MonumentoDoMapa; readonly e: MonumentoDoMapa }

/** Os que mudaram de lugar ou de rumo e continuam sendo o mesmo. O trocado por outro deixa tudo no chão. */
function osQueAndaram(antes: readonly MonumentoDoMapa[] = [], agora: readonly MonumentoDoMapa[] = []): Mudanca[] {
  if (antes === agora) return []
  const eram = new Map(antes.map((m) => [m.id, m]))
  return agora.flatMap((e) => {
    const era = eram.get(e.id)
    return era !== undefined && era.tipo === e.tipo && (era.x !== e.x || era.y !== e.y || era.giro !== e.giro) ? [{ era, e }] : []
  })
}

const passoDe = ({ era, e }: Mudanca, grade: number) => ({ x: era.x * grade, y: era.y * grade, dx: (e.x - era.x) * grade, dy: (e.y - era.y) * grade, giro: e.giro - era.giro })

/** O mapa com o que havia em cada monumento que andou já no lugar novo. */
export function comOQueHaNosMonumentos(map: MapData, agora: readonly MonumentoDoMapa[] | undefined): MapData {
  const grade = map.cidade?.grade ?? map.grid
  return osQueAndaram(map.cidade?.monumentos, agora).reduce((m, mudanca) => levarOQueHa(m, lugarDoMonumento(mudanca.era, grade), passoDe(mudanca, grade)), map)
}

const meio = (w: Wall): RegionPoint => ({ x: (w.x1 + w.x2) / 2, y: (w.y1 + w.y2) / 2 })

/** As portas novas de cada monumento que andou, com a porta de antes: aberta, trancada, com a chave dela. */
export function comAsPortasDeAntes(map: MapData, antes: MapData): MapData {
  const grade = map.cidade?.grade ?? map.grid
  const andaram = osQueAndaram(antes.cidade?.monumentos, map.cidade?.monumentos)
  if (andaram.length === 0) return map
  const [eram, trocas] = [antes.walls.filter((w) => ehPortaDeObra(w.id)), new Map<string, Wall>()]
  const novas = map.walls.filter((w) => ehPortaDeObra(w.id))
  for (const mudanca of andaram) {
    const [{ dentro }, leva] = [lugarDoMonumento({ ...mudanca.era, w: mudanca.era.w + 1, d: mudanca.era.d + 1 }, grade), levarPonto(passoDe(mudanca, grade))]
    for (const era of eram) {
      const onde = meio(era)
      if (!dentro(onde)) continue
      const [x, y] = leva([onde.x, onde.y])
      const e = novas.find((w) => comprimento(meio(w).x - x, meio(w).y - y) < MESMA_PORTA * grade)
      if (e !== undefined) trocas.set(e.id, { ...era, id: e.id, x1: e.x1, y1: e.y1, x2: e.x2, y2: e.y2 })
    }
  }
  return trocas.size === 0 ? map : { ...map, walls: map.walls.map((w) => trocas.get(w.id) ?? w) }
}
