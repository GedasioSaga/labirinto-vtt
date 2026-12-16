/**
 * SOM PELA PORTA (ideia 7), o vazamento: a Ana, no Corredor, recebe só o que a ficha dela ouviria. A Oficina tem
 * marteladas atrás da porta fechada (chega abafado); o Cofre é sala secreta com a porta ABERTA para o Corredor, e o
 * coração dele não chega (nem o texto, nem o lado, nem o id). O som do Corredor (onde ela está) chega, mas a sala não
 * leva o campo `som` na tela do mapa: o nome do arquivo e o "abafa" são só do mestre. O controle (o mestre deixa o
 * Cofre vazar) prova que o teste enxerga a diferença.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, SomDaSala, Token, Wall } from '../types/map'
import { arcosDoSom } from '../regras/somPelaPorta'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { mundoComSalasCaladas } from './somPelaPortaNoHost'

const CODE = 'SP12AB'
const G = 50
const ARQUIVO_SECRETO = `midia:${'a'.repeat(64)}.ogg`
const MARTELADAS: SomDaSala = { fonte: 'pronto:maquina', volume: 0.8, alcance: 20, texto: 'Marteladas' }
const PASSOS: SomDaSala = { fonte: ARQUIVO_SECRETO, volume: 0.3, alcance: 6, nome: 'segredo-do-mestre', abafa: 0.45, texto: 'Passos' }
const CORACAO: SomDaSala = { fonte: 'pronto:cristal', volume: 1, alcance: 20, texto: 'Coração batendo' }

const sala = (id: string, nome: string, x1: number, x2: number, som: SomDaSala, extra: Partial<Region> = {}): Region => ({
  id,
  points: [{ x: x1, y: 0 }, { x: x2, y: 0 }, { x: x2, y: 500 }, { x: x1, y: 500 }],
  tag: 'sala',
  fillColor: '#333333',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'rect', name: nome },
  som,
  ...extra,
})
const parede = (id: string, x: number, y1: number, y2: number, door: Wall['door'] = null): Wall => ({ id, x1: x, y1, x2: x, y2, blocksLight: true, blocksMove: true, door })
const porta = (open: boolean): Wall['door'] => ({ open, locked: false, kind: 'normal' })

function mapa(cofreVaza: boolean): MapData {
  const ana: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 10.5 * G, y: 2.5 * G, size: 1, image: null }
  const cofre = cofreVaza ? { ...CORACAO, vaza: { volume: 0.5 } } : CORACAO
  return {
    ...createEmptyMap('m-casa', 'Casa', 30, 10, G),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 15 * G, cy: 5 * G, w: 30 * G, h: 10 * G }, op: 'add', modifiers: {} }],
    regions: [sala('r-oficina', 'Oficina', 0, 300, MARTELADAS), sala('r-corredor', 'Corredor', 300, 900, PASSOS), sala('r-cofre', 'Cofre', 900, 1200, cofre, { secret: true })],
    walls: [
      parede('w-1', 300, 0, 200),
      parede('w-oficina', 300, 200, 300, porta(false)),
      parede('w-2', 300, 300, 500),
      parede('w-3', 900, 0, 200),
      parede('w-cofre', 900, 200, 300, porta(true)),
      parede('w-4', 900, 300, 500),
    ],
    tokens: [ana],
  } as MapData
}

function mesa(cofreVaza: boolean) {
  let n = 0
  const mundo: HostWorld = { open: { sceneId: 's-casa', name: 'Casa', map: mapa(cofreVaza) }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 1400, now: () => 0, randomId: () => `id-${(n += 1)}` })
  const entrada = s.handleMessage('c1', { type: 'join', code: CODE, name: 'Ana' }, mundo)
  const welcome = entrada.outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'tok-ana')
  const telas: HostResult[] = [entrada, s.broadcast(mundo)]
  return { s, mundo, telas }
}

function oQueEla(r: HostResult) {
  const msg = r.outbound.find((o) => o.clientId === 'c1')?.msg
  if (msg?.type !== 'somPelaPorta') throw new Error('esperava somPelaPorta')
  return msg.lista
}

describe('som pela porta: a jogadora recebe só o que a ficha dela ouviria', () => {
  it('chega a Oficina abafada e o Corredor; o Cofre secreto, de porta aberta, não chega; nada da sala nem do arquivo viaja', () => {
    const { s, mundo, telas } = mesa(false)
    const r = s.somPelaPorta(mundo)
    const lista = oQueEla(r)
    expect(lista.map((i) => i.texto).sort()).toEqual(['Marteladas', 'Passos'])
    const martelada = lista.find((i) => i.texto === 'Marteladas')
    expect(martelada?.abafado).toBe(true)
    expect(martelada?.lado).toBeDefined()
    // Nem no som, nem na tela do mapa: id e nome das salas, o cofre, o nome do arquivo e o "abafa".
    const doSom = JSON.stringify(r.outbound)
    for (const segredo of ['r-oficina', 'Oficina', 'r-corredor', 'r-cofre', 'Cofre', 'Coração', 'pronto:cristal', 'segredo-do-mestre', '"abafa"']) expect(doSom).not.toContain(segredo)
    const daTela = JSON.stringify(telas.map((t) => t.outbound))
    for (const segredo of ['Coração', 'pronto:cristal', 'segredo-do-mestre', '"abafa"', 'Marteladas', 'Passos']) expect(daTela).not.toContain(segredo)
    // Os arcos em volta da ficha dela só levam o lado e a força: um, o da Oficina (o Corredor, onde ela está, não tem lado).
    const arcos = arcosDoSom(lista)
    expect(arcos).toEqual([{ lado: martelada?.lado, arcos: expect.any(Number), abafado: true }])
    for (const arco of arcos) expect(Object.keys(arco).sort()).toEqual(['abafado', 'arcos', 'lado'])
    // Sem mudança, nada sai de novo.
    expect(s.somPelaPorta(mundo).outbound).toEqual([])
    // A pílula "Das salas" do mestre: pausadas, a lista vai vazia; o mundo de volta, chega tudo de novo.
    expect(oQueEla(s.somPelaPorta(mundoComSalasCaladas(mundo)))).toEqual([])
    expect(oQueEla(s.somPelaPorta(mundo)).map((i) => i.texto).sort()).toEqual(['Marteladas', 'Passos'])
  })

  it('controle: o mestre deixa o Cofre vazar, e chega baixo, abafado, sem lado e com o texto do vazamento', () => {
    const { s, mundo } = mesa(true)
    const vazou = oQueEla(s.somPelaPorta(mundo)).find((i) => i.texto === 'Algo atrás da parede')
    expect(vazou).toBeDefined()
    expect(vazou?.abafado).toBe(true)
    expect(vazou?.lado).toBeUndefined()
    expect(vazou?.som.volume).toBeLessThan(0.5)
    // Pela parede não há lado: o que vaza não ganha arco (foto 6 do protótipo), só a frase.
    expect(vazou === undefined ? null : arcosDoSom([vazou])).toEqual([])
  })
})
