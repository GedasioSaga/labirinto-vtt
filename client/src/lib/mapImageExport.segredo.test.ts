/**
 * A IMAGEM EXPORTADA NÃO CONTA O SEGREDO (23/12/2026): sem "Incluir objetos só do mestre", a imagem da cena com porta
 * secreta, sala secreta e zona oculta é IGUAL à da mesma cena sem nada disso. Antes a porta secreta saía como porta, a
 * parede da sala vizinha sumia bem onde a secreta encosta, e a sala dentro da zona saía com o nome.
 */
import { describe, expect, it } from 'vitest'
import type { DoorState, FloorPiece, MapData, Region, Token, Wall } from '../types/map'
import { createEmptyMap } from './mapFactory'
import { mapForImageExport } from './mapImageExport'

const G = 50
const DOS_JOGADORES = { grid: false, masterOnly: false }

function retangulo(x1: number, y1: number, x2: number, y2: number) {
  return [
    { x: x1 * G, y: y1 * G },
    { x: x2 * G, y: y1 * G },
    { x: x2 * G, y: y2 * G },
    { x: x1 * G, y: y2 * G },
  ]
}

function sala(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Region> = {}): Region {
  return { id, points: retangulo(x1, y1, x2, y2), tag: '', fillColor: '#445566', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id }, ...extra }
}

function parede(id: string, x1: number, y1: number, x2: number, y2: number, extra: Partial<Wall> = {}): Wall {
  return { id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null, ...extra }
}

function contorno(regionId: string, x1: number, y1: number, x2: number, y2: number): Wall[] {
  return retangulo(x1, y1, x2, y2).map((a, i, p) => {
    const b = p[(i + 1) % p.length]
    return { id: `${regionId}-${i}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door: null, regionId }
  })
}

function porta(extra: Partial<DoorState> = {}): DoorState {
  return { open: false, locked: false, kind: 'normal', ...extra }
}

function cena(patch: Partial<MapData>): MapData {
  return { ...createEmptyMap('m', 'Cripta do Farol', 30, 20, G), ...patch }
}

/** As paredes pelo que se vê: o id não aparece na imagem. */
function desenhoDasParedes(map: MapData): string[] {
  return map.walls
    .map(({ id: _id, regionId: _sala, ...w }) => {
      const [a, b] = [`${w.x1},${w.y1}`, `${w.x2},${w.y2}`].sort()
      return `${a} ${b} ${JSON.stringify(w.door)}`
    })
    .sort()
}

describe('a imagem para os jogadores não conta o segredo', () => {
  it('porta secreta, sala secreta encostada e sala na zona oculta: a imagem é a da cena sem elas', () => {
    const salao = sala('Salão', 2, 2, 10, 8)
    const paredesDoSalao = contorno('Salão', 2, 2, 10, 8)
    const corredor: FloorPiece = { id: 'chao', op: 'add', shape: { kind: 'rect', cx: 14 * G, cy: 15 * G, w: 24 * G, h: 2 * G }, modifiers: {} }
    // O chão grande, com o centro bem na sala secreta: ele é da casa inteira e fica.
    const chao: FloorPiece = { id: 'casa', op: 'add', shape: { kind: 'rect', cx: 11.5 * G, cy: 5 * G, w: 19 * G, h: 7 * G }, modifiers: {} }
    const semSegredo = cena({ regions: [salao], walls: [...paredesDoSalao, parede('oficina', 14, 2, 20, 2)], floor: [chao, corredor] })
    const comSegredo = cena({
      regions: [salao, sala('Cofre', 10, 3, 13, 7, { secret: true }), sala('Covil', 17, 12, 21, 18)],
      walls: [
        ...paredesDoSalao,
        ...contorno('Cofre', 10, 3, 13, 7),
        ...contorno('Covil', 17, 12, 21, 18),
        parede('oficina-a', 14, 2, 16, 2),
        parede('oficina-porta', 16, 2, 17, 2, { door: porta({ secret: true }) }),
        parede('oficina-b', 17, 2, 20, 2),
      ],
      floor: [chao, corredor],
      concealZones: [{ id: 'emboscada', name: 'Emboscada', revealed: false, points: retangulo(16, 11, 22, 19) }],
    })
    const [com, sem] = [mapForImageExport(comSegredo, DOS_JOGADORES), mapForImageExport(semSegredo, DOS_JOGADORES)]
    expect(desenhoDasParedes(com)).toEqual(desenhoDasParedes(sem))
    expect(com.regions).toEqual(sem.regions)
    expect(com.floor).toEqual(sem.floor)
  })

  it('poça, plataforma e abismo escondidos não saem; a porta trancada, a ficha e a sala perdem o que é do mestre', () => {
    const guarda: Token = { id: 'guarda', characterId: null, name: 'Assassino', publicName: 'Mordomo', x: 4 * G, y: 4 * G, size: 1, image: null, vigia: { direcao: 0, abertura: 90, alcance: 4 } }
    const poca = (id: string, x: number, y: number, extra: object = {}) => ({ id, x: x * G, y: y * G, raio: 1, liquido: 'agua' as const, ...extra })
    const plataforma = (id: string, x: number, extra: object = {}) => ({ id, x: x * G, y: 5 * G, largura: 2 * G, altura: 2 * G, paradas: [0, 1], atual: 0, segundos: 3, aparencia: 'madeira' as const, ...extra })
    const imagem = mapForImageExport(
      cena({
        regions: [sala('Salão', 2, 2, 10, 8, { room: { shape: 'rect', name: 'Salão', faccao: 'Culto', dentroVeFora: true } }), { ...sala('Lama', 14, 10, 16, 12), room: undefined, custoDeAndar: 2 }, sala('Cofre', 10, 3, 14, 8, { secret: true })],
        walls: [parede('trancada', 2, 8, 3, 8, { door: porta({ locked: true }) })],
        tokens: [guarda],
        pocas: [poca('fora', 4, 6), poca('secreta', 5, 6, { secret: true }), poca('no-cofre', 12, 5)],
        plataformas: [plataforma('fora', 6), plataforma('secreta', 3, { secret: true }), plataforma('no-cofre', 11)],
        abismos: [
          { id: 'fora', pontos: retangulo(3, 11, 5, 13) },
          { id: 'no-cofre', pontos: retangulo(11, 4, 13, 6) },
        ],
        conveyors: [{ id: 'esteira', roomId: 'Salão', direction: 'leste', stepCells: 1 }],
        gatilhos: [{ id: 'armadilha', kind: 'armadilha', regionId: 'Salão', revealed: false }],
      }),
      DOS_JOGADORES,
    )
    expect(imagem.pocas?.map((p) => p.id)).toEqual(['fora'])
    expect(imagem.plataformas?.map((p) => p.id)).toEqual(['fora'])
    expect(imagem.abismos).toHaveLength(1)
    expect(imagem.walls[0].door).toEqual(porta())
    expect(imagem.tokens[0]).toMatchObject({ name: 'Mordomo' })
    expect(imagem.tokens[0].vigia).toBeUndefined()
    expect(imagem.regions[0].room).toEqual({ shape: 'rect', name: 'Salão' })
    expect([imagem.conveyors, imagem.gatilhos]).toEqual([undefined, []])
    // A marca do terreno difícil é do mestre: a área sai na imagem sem o custo que a desenha.
    expect(imagem.regions.map((r) => r.custoDeAndar)).toEqual([undefined, undefined])
  })

  it('a textura da sala vizinha fica; a da sala secreta sai', () => {
    const balde = (id: string, pontos: Region['points']) => ({ id, tipo: 'balde' as const, textura: 'tijolo', forca: 1, alvo: { tipo: 'area' as const, pontos } })
    const imagem = mapForImageExport(
      cena({
        regions: [sala('Salão', 2, 2, 10, 8), sala('Cofre', 10, 3, 13, 7, { secret: true })],
        walls: [...contorno('Salão', 2, 2, 10, 8), ...contorno('Cofre', 10, 3, 13, 7)],
        texturas: [balde('do-salao', retangulo(2, 2, 10, 8)), balde('do-cofre', retangulo(10, 3, 13, 7))],
      }),
      DOS_JOGADORES,
    )
    expect(imagem.texturas?.map((t) => t.id)).toEqual(['do-salao'])
  })
})
