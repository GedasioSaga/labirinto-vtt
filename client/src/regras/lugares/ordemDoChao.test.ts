import { describe, expect, it } from 'vitest'
import { pieceBounds, pieceDistance } from '../../lib/floorSdf'
import { createEmptyMap } from '../../lib/mapFactory'
import type { FloorPiece, MapData } from '../../types/map'
import { TAMANHOS_DO_LUGAR, TODOS_OS_LUGARES, type LugarNoMapa } from '../../types/mapa/lugares'
import { comOLugar } from './montar'

/**
 * O CHÃO QUE SE VÊ É O DA PLANTA, com um lugar no mapa ou com todos, os de passeio, os da indústria e os gelados. O mapa põe cada material na altura da peça mais nova dele, então o segundo
 * lugar podia cobrir de grama os pisos do primeiro, e a terra das baias, o gramado da pista.
 */

const GRADE = 50
/** Quanto de um lugar pode sair diferente da planta: a ponta de uma alameda que passa por baixo do piso em que ela chega. */
const DE_DIFERENCA = 0.03

/** A altura de cada material, como `formasDoTerreno` a conta: a peça mais nova dele. */
const alturas = (floor: readonly FloorPiece[]): Map<string, number> => new Map(floor.map((p, i) => [p.material ?? '', i]))

/** De cada cem casas do lugar, em quantas o material de cima não é o da planta (a última peça dela que passa ali). */
function trocado(map: MapData, lugar: LugarNoMapa, altura: ReadonlyMap<string, number>): { readonly parte: number; readonly quais: string } {
  const porId = new Map(map.floor.map((p) => [p.id, p]))
  const daPlanta = lugar.pecas.flatMap(({ tipo, id }) => (tipo === 'chao' ? (porId.get(id) ?? []) : [])).map((peca) => ({ peca, caixa: pieceBounds(peca) }))
  const pares = new Map<string, number>()
  let [casas, erradas] = [0, 0]
  for (let y = lugar.y + GRADE / 2; y < lugar.y + lugar.altura; y += GRADE) {
    for (let x = lugar.x + GRADE / 2; x < lugar.x + lugar.largura; x += GRADE) {
      const aqui = daPlanta.filter(({ peca, caixa: c }) => x > c.minX && x < c.maxX && y > c.minY && y < c.maxY && pieceDistance(peca, x, y) < 0).map(({ peca }) => peca.material ?? '')
      if (aqui.length === 0) continue
      casas += 1
      const naPlanta = aqui[aqui.length - 1]
      const visto = aqui.reduce((a, b) => ((altura.get(b) ?? -1) > (altura.get(a) ?? -1) ? b : a))
      if (visto === naPlanta) continue
      erradas += 1
      const par = `${visto} por cima de ${naPlanta}`
      pares.set(par, (pares.get(par) ?? 0) + 1)
    }
  }
  return { parte: erradas / casas, quais: [...pares].map(([par, n]) => `${par} (${n})`).join(', ') }
}

describe('o chão de um lugar pronto', () => {
  it.each(TAMANHOS_DO_LUGAR)('tamanho %s: aparece como na planta, sozinho e com todos os outros no mapa', (tamanho) => {
    let n = 0
    let map = createEmptyMap('lugares', 'Lugares', 60, 60, GRADE)
    for (const tipo of TODOS_OS_LUGARES) map = comOLugar(map, 0, { tipo, tamanho, semente: 5, cor: 'vinho', entrada: 0, gente: 'nenhuma' }, { alvo: { x: 1500, y: 1500 } }, () => `n${(n += 1)}`)?.map ?? map
    expect(map.lugares).toHaveLength(TODOS_OS_LUGARES.length)
    // Só o térreo: cada andar tem a pilha dele.
    map = { ...map, floor: map.floor.filter((p) => (p.piso ?? 0) === 0) }
    const ruins = (map.lugares ?? []).flatMap((lugar) => {
      const dele = new Set(lugar.pecas.map((p) => p.id))
      return ([['sozinho', map.floor.filter((p) => dele.has(p.id))], ['com os outros', map.floor]] as const).flatMap(([como, floor]) => { // as const: pares de nome e lista
        const { parte, quais } = trocado(map, lugar, alturas(floor))
        return parte > DE_DIFERENCA ? [`${lugar.tipo} ${como}: ${Math.round(parte * 100)}%: ${quais}`] : []
      })
    })
    expect(ruins).toEqual([])
  })

  it('o que o mestre pintou não some: a estrada por cima do campo dele continua por cima, e o lugar nasce por cima do campo', () => {
    const campo: FloorPiece = { id: 'campo', op: 'add', modifiers: {}, material: 'grama-calma', shape: { kind: 'rect', cx: 2000, cy: 2000, w: 4000, h: 4000 } }
    const estrada: FloorPiece = { id: 'estrada', op: 'add', modifiers: {}, material: 'terra', shape: { kind: 'corridor', points: [{ x: 100, y: 3800, width: 100 }, { x: 3900, y: 3800, width: 100 }] } }
    let n = 0
    const vazio = createEmptyMap('campo', 'Campo', 80, 80, GRADE)
    const posto = comOLugar({ ...vazio, floor: [campo, estrada] }, 0, { tipo: 'museu', tamanho: 'medio', semente: 5, cor: 'vinho', entrada: 0, gente: 'nenhuma' }, { alvo: { x: 1500, y: 1500 } }, () => `n${(n += 1)}`)
    const altura = alturas(posto?.map.floor ?? [])
    expect(altura.get('terra')).toBeGreaterThan(altura.get('grama-calma') ?? Infinity)
    expect(posto?.map.floor[0]).toBe(campo)
  })
})
