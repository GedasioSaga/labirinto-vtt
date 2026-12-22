/**
 * BORDAS VIVAS no recorte do jogador (item 6, `lib/nevoa/bordasParaJogador.ts`): vão as peças que ele conhece, contadas sem
 * o segredo. O rio secreto não pode aparecer nem pela falta: o mato que ele empurraria nasce como se ele não existisse.
 */
import { describe, expect, it } from 'vitest'
import { lerBloco, pecasDasBordas } from '../regras/bordas/pecas'
import type { Agua, Drawing, MapData, Region, Token, Wall } from '../types/map'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const G = 64
const ponto = (x: number, y: number) => ({ x: x * G, y: y * G })
const RAIO = 8 * G
const ANA: Token = { id: 'ana', characterId: null, name: 'Ana', x: 6 * G, y: 4 * G, size: 1, image: null }
const POSSE = { p1: ['ana'] }
const TRILHA: Drawing = { id: 'trilha', kind: 'path', points: [ponto(0, 6), ponto(30, 6)], color: '#8a6a45', width: G }
const SECRETOS = {
  rio: { id: 'rio', tipo: 'rio', pontos: [ponto(8, -1), ponto(9, 5), ponto(8, 13)], cor: '#3f86a8', largura: 1.5, secret: true } satisfies Agua,
  desvio: { id: 'desvio', kind: 'path', points: [ponto(3, 6), ponto(4, 0)], color: '#8a6a45', width: G, secret: true } satisfies Drawing,
  sala: { id: 'cofre', points: [ponto(11, 7), ponto(14, 7), ponto(14, 10), ponto(11, 10)], tag: 'region', fillColor: '#8a7a64', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: '' } } satisfies Region,
  paredes: [[11, 7, 14, 7], [14, 7, 14, 10], [14, 10, 11, 10], [11, 10, 11, 7]].map(
    ([x1, y1, x2, y2], i): Wall => ({ id: `cofre-${i}`, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, regionId: 'cofre', regionEdgeIndex: i }),
  ),
}

/** Campo aberto com uma trilha; a ficha vê umas 8 casas. */
function cena(comSegredo: boolean): MapData {
  return {
    ...createEmptyMap('m-bordas', 'Campo', 30, 12, G),
    bordas: { beira: { ligado: true, valor: 100 }, semente: 7 },
    tokens: [ANA],
    drawings: comSegredo ? [TRILHA, SECRETOS.desvio] : [TRILHA],
    aguas: comSegredo ? [SECRETOS.rio] : [],
    regions: comSegredo ? [SECRETOS.sala] : [],
    walls: comSegredo ? SECRETOS.paredes : [],
  }
}

describe('bordas vivas no recorte (item 6)', () => {
  it('o mapa com e sem rio, trilha e sala secretos manda a mesma lista, só do que ele conhece', () => {
    const { map: dela } = filterMapForPlayer(cena(true), 'p1', POSSE, RAIO)
    const { map: semSegredo } = filterMapForPlayer(cena(false), 'p1', POSSE, RAIO)
    const pecas = (dela.bordasVistas ?? []).flatMap((b) => lerBloco(b, G))
    // A sala secreta fechada não entrega o que nasceria dentro dela; fora dali, tudo igual.
    const foraDoCofre = (m: MapData) => (m.bordasVistas ?? []).flatMap((b) => lerBloco(b, G)).filter((p) => !(p.x > 11 * G && p.x < 14 * G && p.y > 7 * G && p.y < 10 * G))
    expect(foraDoCofre(dela)).toEqual(foraDoCofre(semSegredo))
    // Não é igual por estar vazio, nem por mandar o mapa inteiro.
    expect(pecas.length).toBeGreaterThan(10)
    expect(Math.max(...pecas.map((p) => Math.hypot(p.x - ANA.x, p.y - ANA.y)))).toBeLessThan(10 * G)
    // O mestre, que vê o rio, tem outro mato.
    expect(pecasDasBordas(cena(true))).not.toEqual(pecasDasBordas(cena(false)))
    // A semente e a regra ficam com ele.
    expect(JSON.stringify(dela)).not.toMatch(/"semente"|"beira"/)
  })
})
