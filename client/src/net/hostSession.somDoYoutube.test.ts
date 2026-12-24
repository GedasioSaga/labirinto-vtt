/**
 * SOM DO YOUTUBE NA SALA E NO OBJETO (23/12/2026), o segredo: o id do vídeo é a pista (quem o lê abre o vídeo e sabe o
 * que há ali), então ele só sai a quem está ouvindo, e sem o nome que o mestre deu. A Ana está no Corredor. O Cofre é
 * sala secreta de porta ABERTA para ele, com o som mais alto de todos: nada dele viaja, nem escondendo a vez dos outros.
 * Das salas que ela ouviria vai uma só, aquela onde ela está: a outra não toca nela. O objeto que ela vê mas não ouve vai calado.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Region, SomDaSala, Token, Wall } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

const CODE = 'YT12AB'
const G = 50
const VIDEO = { oficina: 'oficina_001', corredor: 'corredor_01', cofre: 'cofresecr_1', perto: 'objetoperto', longe: 'objetolonge' } as const

const doYoutube = (video: string, volume: number, alcance: number): SomDaSala => ({ fonte: `youtube:${video}`, volume, alcance, nome: `Nome do mestre ${video}`, corte: { inicioS: 12, fimS: 40 } })
const sala = (id: string, x1: number, x2: number, som: SomDaSala, extra: Partial<Region> = {}): Region => ({
  id,
  points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 500 }, { x: x1, y: 500 }],
  tag: 'sala',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: id },
  som,
  ...extra,
})
const parede = (id: string, x: number, y1: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: x, y1, x2: x, y2, blocksLight: true, blocksMove: true, door })
const porta = (open: boolean): Wall['door'] => ({ open, locked: false, kind: 'normal' })
const caixa = (id: string, x: number, som: SomDaSala): Prop => ({ id, src: '', x, y: 125, width: G, height: G, linkedMapPath: null, mobilia: 'caixa', som })

function mapa(cofre: Partial<Region> = { secret: true }): MapData {
  const ana: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 10.5 * G, y: 2.5 * G, size: 1, image: null }
  return {
    ...createEmptyMap('m-casa', 'Casa', 30, 10, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G, h: 10 * G }, op: 'add', modifiers: {} }],
    regions: [sala('r-oficina', 0, 300, doYoutube(VIDEO.oficina, 0.8, 20)), sala('r-corredor', 300, 900, doYoutube(VIDEO.corredor, 0.6, 6)), sala('r-cofre', 900, 1200, doYoutube(VIDEO.cofre, 1, 40), cofre)],
    walls: [
      parede('w-1', 300, 0, 200),
      parede('w-oficina', 300, 200, 300, porta(false)),
      parede('w-2', 300, 300, 500),
      parede('w-3', 900, 0, 200),
      parede('w-cofre', 900, 200, 300, porta(true)),
      parede('w-4', 900, 300, 500),
    ],
    props: [caixa('p-perto', 600, doYoutube(VIDEO.perto, 0.4, 4)), caixa('p-longe', 850, doYoutube(VIDEO.longe, 0.4, 2))],
    tokens: [ana],
  }
}

/** Tudo o que a rede levou à Ana, e a lista de sons das salas. */
function oQueSai(doMapa: MapData) {
  let n = 0
  const mundo: HostWorld = { open: { sceneId: 's-casa', name: 'Casa', map: doMapa }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 1400, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo)
  const welcome = entrada.outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tok-ana')
  const saidas: HostResult[] = [entrada, s.broadcast(mundo), s.somPelaPorta(mundo)]
  const lista = saidas.flatMap((r) => r.outbound.flatMap((o) => (o.msg.type === 'somPelaPorta' ? o.msg.lista : [])))
  return { fio: JSON.stringify(saidas.map((r) => r.outbound)), lista }
}

describe('o vídeo de uma sala ou de um objeto só sai a quem o ouve', () => {
  it('o do Cofre secreto (ou na zona oculta) não viaja nem toma a vez; vai um vídeo de sala só, sem nome; o objeto longe do ouvido vai calado', () => {
    const { fio, lista } = oQueSai(mapa())
    expect(lista.map((i) => i.som.fonte)).toEqual([`youtube:${VIDEO.corredor}`])
    expect(lista[0]?.som.corte).toEqual({ inicioS: 12, fimS: 40 })
    expect(fio).toContain(VIDEO.perto)
    expect(fio, 'o objeto longe chega, porque ela o vê').toContain('p-longe')
    for (const segredo of [VIDEO.cofre, VIDEO.oficina, VIDEO.longe, 'Nome do mestre', 'r-cofre']) expect(fio, segredo).not.toContain(segredo)

    // Na zona oculta, sem ser secreta: igual.
    const naZona = oQueSai({ ...mapa({}), concealZones: [{ id: 'z', name: 'Emboscada', points: [{ x: 890, y: -10 }, { x: 1210, y: -10 }, { x: 1210, y: 510 }, { x: 890, y: 510 }], revealed: false }] })
    expect(naZona.lista.map((i) => i.som.fonte)).toEqual([`youtube:${VIDEO.corredor}`])
    expect(naZona.fio).not.toContain(VIDEO.cofre)

    // O controle: sem segredo nenhum e com o Corredor calado (a sala onde ela está ganharia a vez), o Cofre é o mais alto
    // e é ele que vai, só mais baixo (o player não tem abafado).
    const semSegredo = mapa({})
    const aberto = oQueSai({ ...semSegredo, regions: semSegredo.regions.map((r) => (r.id === 'r-corredor' ? { ...r, som: undefined } : r)) })
    expect(aberto.lista.map((i) => i.som.fonte)).toEqual([`youtube:${VIDEO.cofre}`])
    expect(aberto.lista[0]?.abafado).toBeUndefined()
    expect(aberto.lista[0]?.som.volume).toBeLessThan(1)
    expect(aberto.fio).not.toContain('Nome do mestre')
  })
})
