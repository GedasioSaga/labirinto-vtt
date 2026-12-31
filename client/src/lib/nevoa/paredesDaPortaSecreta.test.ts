import { describe, expect, it } from 'vitest'
import camadas from '../../types/mapa/camadas.ts?raw'
import paredes from '../../types/mapa/paredes.ts?raw'
import pisos from '../../types/mapa/pisos.ts?raw'
import { createHostSession } from '../../net/hostSession'
import type { HostMessage } from '../../net/protocol'
import type { DoorState, MapData, Region, Wall } from '../../types/map'
import { filterMapForPlayer } from '../fogFilter'
import { createEmptyMap, revealSecretPassage, setWallDoor } from '../mapFactory'

/**
 * O DISFARCE DA PORTA SECRETA É A PAREDE DE VERDADE (23/12/2026). Com material na parede, o trecho disfarçado saía sem
 * ele: um vão com batentes no meio do tijolo. A régua aqui é uma só: a mesa com o segredo manda à jogadora as mesmas
 * paredes (e a mesma visão) que a mesa com a parede lisa.
 */
const G = 64
const SECRETA: DoorState = { open: false, locked: true, kind: 'normal', secret: true }

type Ponto = readonly [number, number]

function parede(id: string, [x1, y1]: Ponto, [x2, y2]: Ponto, extra: Partial<Wall> = {}): Wall {
  return { id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function sala(id: string, pontos: readonly Ponto[], extra: Partial<Region> = {}): Region {
  return { id, points: pontos.map(([x, y]) => ({ x: x * G, y: y * G })), tag: '', fillColor: '#2b2b2b', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id }, ...extra }
}

const COFRE = sala('r-cofre', [[4, 1], [9, 1], [9, 4], [4, 4]], { secret: true })
const SALAO = sala('r-salao', [[3, 4], [14, 4], [14, 12], [3, 12]])
const DO_COFRE: Partial<Wall> = { regionId: 'r-cofre', regionEdgeIndex: 2 }
const DO_SALAO: Partial<Wall> = { regionId: 'r-salao', regionEdgeIndex: 0 }

function cena(walls: Wall[], regions: Region[] = [COFRE]): MapData {
  return { ...createEmptyMap('m', 'Pátio', 25, 14, G), walls, regions, tokens: [{ id: 't', characterId: null, name: 'Lara', x: 7 * G, y: 7 * G, size: 1, image: null }] }
}

const noFio = (map: MapData) => filterMapForPlayer(map, 'p', { p: ['t'] }, 900)
/** As paredes do pacote sem o id, numa ordem só. */
const semId = (walls: readonly Wall[]): string[] => walls.map(({ id: _id, ...w }) => JSON.stringify(Object.entries(w).sort())).sort()

/** Os nomes dos campos da parede, lidos do próprio tipo: campo novo entra aqui sozinho. */
function camposDaParede(): string[] {
  return ([[paredes, 'Wall'], [pisos, 'NoPiso'], [camadas, 'NaCamada']] as const).flatMap(([texto, tipo]) => {
    const corpo = texto.slice(texto.indexOf(`export interface ${tipo} `)).split(/^\}/m)[0]
    return [...corpo.matchAll(/^ {2}(\w+)\??:/gm)].map((achado) => achado[1])
  })
}

/** Um valor fora do padrão para cada campo que a vizinha pode ter. */
const DA_VIZINHA: Partial<Wall> = {
  blocksMove: false, wallKind: 'interior', regionId: 'r-salao', regionEdgeIndex: 0, thickness: 'thick', lineStyle: 'straight', locked: true, naImagem: true, feitio: 'linha', material: 'tijolo',
  color: '#aa3311', desenhoId: 'd1', planta: { casa: 'r-salao', assinatura: 'x' }, alturaDaSombra: 3, piso: 0, camada: 'decoracao',
}
/** Os que a vizinha do disfarce não tem: a posição, o id, e a parede que não é lisa (porta, janela, invisível, que deixa ver). A curva é conta do mestre. */
const FORA_DA_CARA = ['id', 'x1', 'y1', 'x2', 'y2', 'blocksLight', 'door', 'hidden', 'janela', 'janelaDePerto', 'grade', 'curva']

describe('a porta secreta e a parede da sala secreta chegam como a parede de verdade', () => {
  it('SEGURANÇA: campo a campo, o trecho é o da parede lisa (campo novo da parede entra na conta)', () => {
    expect(camposDaParede().sort()).toEqual([...FORA_DA_CARA, ...Object.keys(DA_VIZINHA)].sort())
    const caras: Partial<Wall>[] = [...Object.entries(DA_VIZINHA).map(([campo, valor]) => ({ [campo]: valor })), DA_VIZINHA]
    for (const cara of caras) {
      for (const daPorta of [{}, DO_COFRE, cara]) {
        const comSegredo = noFio(cena([parede('a', [3, 4], [7, 4], cara), parede('p', [7, 4], [8, 4], { ...daPorta, door: SECRETA }), parede('b', [8, 4], [14, 4], cara)], [COFRE, SALAO]))
        const lisa = noFio(cena([parede('a', [3, 4], [14, 4], cara)], [COFRE, SALAO]))
        expect({ cara, daPorta, walls: comSegredo.map.walls }).toEqual({ cara, daPorta, walls: lisa.map.walls })
        expect(comSegredo.vision).toEqual(lisa.vision)
      }
    }
  })

  it('SEGURANÇA: vizinhas iguais, diferentes, de um lado, em curva, na diagonal e na quina dão as paredes da mesa sem o segredo', () => {
    for (const material of ['tijolo', undefined] as const) {
      const cara: Partial<Wall> = material === undefined ? {} : { material }
      const outra: Partial<Wall> = { material: 'castelo' }
      const porta = (de: Ponto, ate: Ponto, extra: Partial<Wall> = {}): Wall => parede('p', de, ate, { ...extra, door: SECRETA })
      const lado = (id: string, de: Ponto, ate: Ponto, aresta: number): Wall => parede(id, de, ate, { ...cara, regionId: 'r-salao', regionEdgeIndex: aresta })
      const voltaDoSalao = [lado('l', [14, 4], [14, 12], 1), lado('s', [14, 12], [3, 12], 2), lado('o', [3, 12], [3, 4], 3)]
      const casos: { nome: string; com: Wall[]; sem: Wall[]; regioes?: Region[] }[] = [
        {
          nome: 'diferentes',
          com: [parede('a', [3, 4], [7, 4], cara), porta([7, 4], [8, 4], DO_COFRE), parede('b', [8, 4], [14, 4], outra)],
          sem: [parede('a', [3, 4], [8, 4], cara), parede('b', [8, 4], [14, 4], outra)],
        },
        {
          nome: 'o lado da sala secreta inteiro no corredor de paredes soltas',
          com: [parede('a', [3, 4], [4, 4], cara), parede('c1', [4, 4], [7, 4], DO_COFRE), porta([7, 4], [8, 4], DO_COFRE), parede('c2', [8, 4], [9, 4], DO_COFRE), parede('b', [9, 4], [14, 4], cara)],
          sem: [parede('a', [3, 4], [14, 4], cara)],
        },
        {
          nome: 'só de um lado, a porta encostada na quina da sala',
          com: [parede('a', [3, 4], [13, 4], { ...cara, ...DO_SALAO }), porta([13, 4], [14, 4], DO_SALAO), ...voltaDoSalao],
          sem: [lado('a', [3, 4], [14, 4], 0), ...voltaDoSalao],
          regioes: [COFRE, SALAO],
        },
        {
          nome: 'o lado da sala dela feito só pela sala secreta',
          com: [parede('c1', [3, 4], [7, 4], DO_COFRE), porta([7, 4], [8, 4], DO_COFRE), parede('c2', [8, 4], [14, 4], DO_COFRE), ...voltaDoSalao],
          sem: [lado('a', [3, 4], [14, 4], 0), ...voltaDoSalao],
          regioes: [sala('r-cofre', [[3, 1], [14, 1], [14, 4], [3, 4]], { secret: true }), SALAO],
        },
        ...[{}, DO_COFRE].flatMap((vinculo) => [
          {
            nome: 'em curva',
            com: [parede('a', [3, 5], [6, 4.4], cara), porta([6, 4.4], [8, 4.2], vinculo), parede('b', [8, 4.2], [11, 4.6], cara)],
            sem: [parede('a', [3, 5], [6, 4.4], cara), parede('p', [6, 4.4], [8, 4.2], cara), parede('b', [8, 4.2], [11, 4.6], cara)],
            regioes: [sala('r-cofre', [[6, 1], [8, 1], [8, 4.2], [6, 4.4]], { secret: true })],
          },
          {
            nome: 'na diagonal',
            com: [parede('a', [3, 6], [6, 4], cara), porta([6, 4], [7.5, 3], vinculo), parede('b', [7.5, 3], [10.5, 1], cara)],
            sem: [parede('a', [3, 6], [10.5, 1], cara)],
            regioes: [sala('r-cofre', [[6, 1], [7.5, 1], [7.5, 3], [6, 4]], { secret: true })],
          },
          {
            nome: 'de quina a quina',
            com: [parede('a', [4, 12], [4, 4], cara), porta([4, 4], [9, 4], vinculo), parede('b', [9, 4], [9, 12], cara)],
            sem: [parede('a', [4, 12], [4, 4], cara), parede('p', [4, 4], [9, 4], cara), parede('b', [9, 4], [9, 12], cara)],
          },
        ]),
      ]
      for (const { nome, com, sem, regioes } of casos) {
        const segredo = noFio(cena(com, regioes))
        const lisa = noFio(cena(sem, regioes))
        expect({ nome, material, walls: semId(segredo.map.walls) }).toEqual({ nome, material, walls: semId(lisa.map.walls) })
        expect({ nome, vision: segredo.vision }).toEqual({ nome, vision: lisa.vision })
        expect(segredo.visibleDoorIds).toEqual([])
      }
    }
  })

  it('revelada e aberta, a porta e os dois pedaços da parede chegam na hora, sem a parede emendada por cima; o mapa de papel também não deixa buraco', () => {
    const tijolo: Partial<Wall> = { material: 'tijolo' }
    const secreto = cena([parede('a', [3, 4], [7, 4], tijolo), parede('p', [7, 4], [8, 4], { ...DO_COFRE, door: SECRETA }), parede('b', [8, 4], [14, 4], tijolo)])
    let n = 0
    const mesa = createHostSession({ code: 'PSEC02', visionRadius: 900, now: () => 0, randomId: () => `id-${(n += 1)}` })
    const entrou = mesa.handleMessage('c1', { type: 'join', code: 'PSEC02', name: 'Lara' }, secreto).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    mesa.assignToken(entrou.playerId, 't')
    const tela = (map: MapData): Wall[] => {
      const msg = mesa.broadcast(map).outbound.find((m: { msg: HostMessage }) => m.msg.type === 'snapshot')?.msg
      if (msg?.type !== 'snapshot') throw new Error('esperava snapshot')
      return msg.map.walls
    }
    const resumo = (walls: Wall[]) => walls.map((w) => [w.id, w.x1 / G, w.x2 / G, w.material, w.door?.open ?? null])

    expect(resumo(tela(secreto))).toEqual([['a', 3, 14, 'tijolo', null]])
    // A ficha vai para longe, e o mestre revela sem ela ver: fica o que ela lembra, sem buraco no pedaço da direita.
    const longe = (map: MapData): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, x: 22 * G, y: 1 * G })) })
    mesa.broadcast(longe(secreto))
    mesa.revealPlan(entrou.playerId, longe(secreto))
    const revelado = revealSecretPassage(secreto, 'p')
    const lembradas = resumo(tela(longe(revelado)))
    expect(lembradas).toContainEqual(['a', 3, 7, 'tijolo', null])
    expect(lembradas).toContainEqual(['b', 8, 14, 'tijolo', null])
    // De volta, ela vê a porta; aberta, a porta abre no mesmo recorte.
    expect(resumo(tela(revelado))).toEqual([['a', 3, 7, 'tijolo', null], ['p', 7, 8, undefined, false], ['b', 8, 14, 'tijolo', null]])
    expect(resumo(tela(setWallDoor(revelado, 'p', { open: true, locked: false, kind: 'normal' }))).map(([id, , , , open]) => [id, open])).toEqual([['a', null], ['p', true], ['b', null]])
  })
})
