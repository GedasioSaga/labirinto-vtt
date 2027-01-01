/**
 * A ÁGUA, AS PONTES E OS MUROS DO CONSTRUTOR NO FIO DA JOGADORA. As situações vão todas juntas, porque consertadas uma por vez uma abre a outra:
 *  1. água, ponte, muro e canhão à vista;            2. a água, o nome e o canhão que ela ainda não viu;
 *  3. água secreta e peça de chão escondida;         4. torre tirada, torre posta e canhão tirado depois de vistos, com ela longe e de volta;
 *  5. portão comum, trancado e secreto posto à mão;  6. zona oculta e sala secreta por cima do muro;
 *  7. camadas Chão e Telhados escondidas dela;       8. a TV da mesa, a Visão de jogador e as mudanças aos pedaços.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'

import { PECA_DO_CANHAO, canhoesEmCimaDoMuro } from '../regras/cidade/canhoesNaMuralha'
import type { Ponto } from '../regras/cidade/contas'
import { travessiasDa } from '../regras/cidade/mar/travessias'
import { PORTAO, TORRE } from '../regras/cidade/modelos'
import { construtorNoMapa } from '../regras/construtor/cidadeNaMao.testkit'
import { abrirDoMapa } from '../regras/construtor/combinar'
import type { GestoDoConstrutor } from '../regras/construtor/gestos'
import { pecasNoMuro, porNoMuro, tirarDoMuro } from '../regras/construtor/muroNaMao'
import { ateOFim } from '../regras/construtor/prontas'
import type { Muro } from '../regras/construtor/tipos'
import type { MapData, RegionPoint } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
const TV = 'mesa-tv'
const AQUI: Ponto = [10, 9]
const LONGE: Ponto = [40, 9]
/** O muro corre de norte a sul aqui, e a rua o cruza em y = 9. */
const X_DO_MURO = 14

/** Uma rua de lado a lado, o rio e o muro perto dela, e outro rio e outro muro onde ela nunca esteve. */
function cidade(nomes = true): MapData {
  const mesa = construtorNoMapa({ ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free' })
  mesa.faz({ tipo: 'puxarRua', linha: [[2, 9], [66, 9]], jeito: { largura: 2 } })
  const poe = (gesto: GestoDoConstrutor, tabela: 'aguas' | 'muros', nome: string, conhecida: boolean): void => {
    const id = Math.max(...registros(mesa.faz(gesto), tabela))
    if (!nomes || nome === '') return
    mesa.faz({ tipo: 'darNome', tabela, id, nome })
    if (conhecida) mesa.faz({ tipo: 'darAConhecer', tabela, id, conhecida })
  }
  poe({ tipo: 'desenharAgua', qual: 'rio', linha: [[6, 1], [6, 19]], jeito: { raio: 1 } }, 'aguas', 'Rio das Redes', true)
  poe({ tipo: 'desenharAgua', qual: 'rio', linha: [[52, 1], [52, 19]], jeito: { raio: 1 } }, 'aguas', 'Rio da Emboscada', true)
  poe({ tipo: 'porMuro', linha: [[X_DO_MURO, 1], [X_DO_MURO, 17.5]] }, 'muros', 'Muralha do Cedro', true)
  poe({ tipo: 'porMuro', linha: [[60, 1], [60, 17.5]] }, 'muros', 'Muralha do Exílio', false)
  return mesa.map()
}
const registros = (map: MapData, tabela: 'aguas' | 'muros'): readonly number[] => [...ateOFim(abrirDoMapa(map)).cidade.mesa.t[tabela].keys()]
const muroEm = (map: MapData, x: number): Muro => {
  const muro = [...ateOFim(abrirDoMapa(map)).cidade.mesa.t.muros.values()].find((m) => m.p[0][0] === x)
  if (muro === undefined) throw new Error(`sem muro em ${x}`)
  return muro
}
function comNoMuro(map: MapData, x: number, oQue: 'torre' | 'portao' | 'canhao', y: number): MapData {
  const muro = muroEm(map, x)
  const r = porNoMuro(map, muro, oQue, [x + 1, y], `novo-${oQue}-${x}`)
  if (!('partes' in r)) throw new Error(JSON.stringify(r))
  return construtorNoMapa(map).faz({ tipo: 'mudarMuro', id: muro.id, partes: r.partes })
}
function semNoMuro(map: MapData, x: number, oQue: 'torre' | 'canhao', y: number): MapData {
  const muro = muroEm(map, x)
  const peca = pecasNoMuro(map, muro).filter((p) => p.oQue === oQue && !p.presa).sort((a, b) => Math.abs(a.y - y) - Math.abs(b.y - y))[0]
  const r = tirarDoMuro(muro, peca)
  if (!('partes' in r)) throw new Error(JSON.stringify(r))
  return construtorNoMapa(map).faz({ tipo: 'mudarMuro', id: muro.id, partes: r.partes })
}

const comAna = (map: MapData, [x, y]: Ponto): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: y * G, size: 1, image: null }] })
const abrirMesa = (): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: TV, patchMinSnapshotLength: 0 })
}
/** Tudo o que a Ana e a TV recebem enquanto a mesa passa por estes mapas; `emPedacos` = a Ana só com as mudanças. */
function fio(mapas: readonly MapData[], emPedacos = false): { readonly ana: readonly HostMessage[]; readonly tv: readonly HostMessage[] } {
  const s = abrirMesa()
  const entrada = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound
  const [welcome] = entrada.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const daTv = s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Mesa', role: 'table', tableKey: TV }, mapas[0]).outbound
  if (emPedacos) s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  const tudo = [...entrada, ...daTv, ...mapas.flatMap((m) => s.broadcast(m).outbound)]
  const para = (quem: string): readonly HostMessage[] => tudo.filter((o) => o.clientId === quem).map((o) => o.msg)
  return { ana: para('ana'), tv: para('tv') }
}
const tela = (...mapas: readonly MapData[]): MapData => {
  const ultima = fio(mapas).ana.flatMap((m) => (m.type === 'snapshot' ? [m.map] : [])).at(-1)
  if (ultima === undefined) throw new Error('esperava a tela')
  return ultima
}

const nomes = (map: MapData): readonly string[] => (map.nomesVistos ?? []).map((n) => n.nome).sort()
const doMuro = (map: MapData, tipo: number): number => (map.casasVistas ?? []).filter((c) => c.m?.[0] === tipo).length
const portas = (map: MapData): MapData['walls'] => map.walls.filter((w) => w.door !== null)
const canhoes = (map: MapData): number => map.props.filter((p) => p.mobilia === PECA_DO_CANHAO).length
const quadrado = ([x, y]: Ponto, meioX: number, meioY: number): RegionPoint[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meioX) * G, y: (y + b * meioY) * G }))

/** Nada disto sai da máquina do mestre, em mensagem nenhuma. */
const PROIBIDAS = /"(cidade|construtor|elo|muralhas?|portoes|portoesPostos|tiradas|postas|canhoes|naAgua|paraNaAgua|trancada|conhecida|fechada|cadaTorre|quina)":/
const SO_DO_MESTRE = /Exílio|Emboscada/

describe('a água e os muros do Construtor no fio', () => {
  const base = comNoMuro(comNoMuro(cidade(), X_DO_MURO, 'canhao', 4), 60, 'canhao', 4)
  const perto = comAna(base, AQUI)

  it('à vista ela recebe a água, a ponte, o muro e o canhão em cima dele, com os nomes que conhece, e nada do que está longe', () => {
    const dela = tela(perto)

    expect([nomes(dela), dela.aguas?.length, doMuro(dela, PORTAO), doMuro(dela, TORRE) > 0, canhoes(dela), canhoesEmCimaDoMuro(dela, dela.props).length]).toEqual([['Muralha do Cedro', 'Rio das Redes'], 1, 1, true, 1, 1])
    // A ponte do rio de longe não vai: nem a peça dela, nem onde fica na rua.
    expect(dela.floor.flatMap((p) => travessiasDa(p.obra))).toHaveLength(1)
    for (const emPedacos of [false, true]) {
      const { ana, tv } = fio([perto, comAna(base, [11, 9]), perto], emPedacos)
      for (const mensagens of [ana, tv]) {
        expect(JSON.stringify(mensagens)).not.toMatch(PROIBIDAS)
        expect(JSON.stringify(mensagens)).not.toMatch(SO_DO_MESTRE)
      }
      expect(JSON.stringify(ana)).not.toContain('novo-canhao-60')
    }
    const visao = filterMapForPlayer(perto, 'p1', { p1: ['ana'] }, RAIO).map
    expect([nomes(visao), canhoes(visao)]).toEqual([nomes(dela), 1])
    expect(JSON.stringify(visao)).not.toMatch(PROIBIDAS)
  }, 60_000)

  it('trancar, dar nome sem contar e mexer onde ela nunca foi não muda uma letra do que ela recebe', () => {
    const mesa = construtorNoMapa(base)
    const [dela, longeDela] = [muroEm(base, X_DO_MURO), muroEm(base, 60)]
    const [rio] = registros(base, 'aguas')
    mesa.faz({ tipo: 'mudarAgua', id: rio, partes: { trancada: true } })
    mesa.faz({ tipo: 'mudarMuro', id: dela.id, partes: { trancada: true } })
    mesa.faz({ tipo: 'darNome', tabela: 'muros', id: longeDela.id, nome: 'Outro Exílio' })
    const mexido = semNoMuro(semNoMuro(mesa.map(), 60, 'torre', 15), 60, 'canhao', 4)
    for (const emPedacos of [false, true]) expect(fio([comAna(mexido, AQUI)], emPedacos).ana).toEqual(fio([perto], emPedacos).ana)

    // O muro bem na frente dela: o nome que ela não conhece é igual a nome nenhum.
    const semContar = (nome: string): MapData => {
      const outra = construtorNoMapa(base)
      outra.faz({ tipo: 'darAConhecer', tabela: 'muros', id: dela.id, conhecida: false })
      return comAna(outra.faz({ tipo: 'darNome', tabela: 'muros', id: dela.id, nome }), AQUI)
    }
    expect(nomes(tela(semContar('Muro do Traidor')))).toEqual(['Rio das Redes'])
    expect(fio([semContar('Muro do Traidor')]).ana).toEqual(fio([semContar('')]).ana)
  }, 60_000)

  it('água secreta, zona oculta, sala secreta e camada escondida calam a coisa e o nome dela juntos', () => {
    const secreta: MapData = { ...base, aguas: (base.aguas ?? []).map((a) => ({ ...a, secret: true })) }
    expect([nomes(tela(comAna(secreta, AQUI))), tela(comAna(secreta, AQUI)).aguas ?? []]).toEqual([['Muralha do Cedro'], []])

    const zona: Partial<MapData> = { concealZones: [{ id: 'z', name: 'Cerco', points: quadrado([X_DO_MURO, 9.5], 3, 9.5), revealed: false }] }
    const sala: MapData['regions'][number] = { id: 'r', points: quadrado([X_DO_MURO, 9.5], 3, 9), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }
    for (const cerco of [zona, { regions: [sala] }]) {
      const coberta = tela(comAna({ ...base, ...cerco }, AQUI))
      expect([nomes(coberta), doMuro(coberta, TORRE), portas(coberta).length, canhoes(coberta)]).toEqual([['Rio das Redes'], 0, 0, 0])
    }

    const semChao = tela(comAna({ ...base, versaoDasCamadas: 2, ocultasDoJogador: ['chao'] }, AQUI))
    expect(nomes(semChao)).toEqual(['Muralha do Cedro'])
    const semTelhados = tela(comAna({ ...base, versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] }, AQUI))
    expect([nomes(semTelhados), doMuro(semTelhados, TORRE)]).toEqual([[], 0])
  }, 60_000)

  it('o que ele põe e tira longe dela só muda na tela quando ela volta a ver', () => {
    const torres = doMuro(tela(perto), TORRE)
    const semTorre = semNoMuro(base, X_DO_MURO, 'torre', 1)
    const semCanhao = semNoMuro(base, X_DO_MURO, 'canhao', 4)
    const longe = comAna(base, LONGE)
    expect(doMuro(tela(perto, longe, comAna(semTorre, LONGE)), TORRE)).toBe(torres)
    expect(doMuro(tela(perto, longe, comAna(semTorre, LONGE), comAna(semTorre, AQUI)), TORRE)).toBe(torres - 1)
    expect(canhoes(tela(perto, longe, comAna(semCanhao, LONGE), comAna(semCanhao, AQUI)))).toBe(0)
  }, 60_000)

  it('o portão posto à mão chega como porta; secreto, o muro é liso e igual ao que nunca teve portão ali', () => {
    const comPortao = comNoMuro(base, X_DO_MURO, 'portao', 14.5)
    const posto = portas(comPortao).find((w) => Math.abs((w.y1 + w.y2) / 2 - 14.5 * G) < G && Math.abs(w.x1 - X_DO_MURO * G) < G)
    expect(posto).toBeDefined()
    expect([portas(tela(comAna(comPortao, AQUI))).length, doMuro(tela(comAna(comPortao, AQUI)), PORTAO)]).toEqual([2, 2])
    const secreto: MapData = { ...comPortao, walls: comPortao.walls.map((w) => (w.id === posto?.id && w.door !== null ? { ...w, door: { ...w.door, secret: true } } : w)) }
    for (const emPedacos of [false, true]) expect(fio([comAna(secreto, AQUI)], emPedacos).ana).toEqual(fio([perto], emPedacos).ana)
  }, 60_000)
})
