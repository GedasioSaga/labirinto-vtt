/**
 * A MURALHA NO FIO (P32): a jogadora recebe só as peças que conhece, e nada conta a linha inteira, o portão escondido nem quem
 * mora na cidade. As situações da névoa vão todas na mesma prova: consertadas uma por vez, uma abre a outra.
 */
import { describe, expect, it } from 'vitest'
import { filterMapForPlayer } from '../lib/fogFilter'
import { createEmptyMap } from '../lib/mapFactory'
import { validateTokenMove } from '../lib/moveValidation'
import { caminho } from '../regras/cidade/cidadeGrande.testkit'
import type { GestoDaCidade } from '../regras/cidade/gestos'
import { ESCOLHAS_PADRAO } from '../regras/cidade/gestos'
import { MURALHA_PADRAO } from '../regras/cidade/muralha'
import { PORTAO, TORRE, TRECHO } from '../regras/cidade/modelos'
import { cenaDoMapa, comACidade, contaDoGesto } from '../regras/cidade/noMapa'
import type { MapData, RegionPoint } from '../types/map'
import type { CasaLeve } from '../types/mapa/cidade'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const RAIO = 400
const TV = 'mesa-tv'
type Lugar = readonly [x: number, y: number]

const ficha = (id: string, [x, y]: Lugar, piso?: number): MapData['tokens'][number] => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...(piso === undefined ? {} : { piso }) })
const comAna = (map: MapData, lugar: Lugar, piso?: number): MapData => ({ ...map, tokens: [ficha('ana', lugar, piso)] })
const abrirMesa = (): HostSession => {
  let n = 0
  return createHostSession({ code: 'CD12AB', visionRadius: RAIO, now: () => 0, randomId: () => `id-${(n += 1)}`, tableKey: TV, patchMinSnapshotLength: 0 })
}

/** Tudo o que a Ana e a TV recebem enquanto a mesa passa por estes mapas, um por passo; `emPedacos` = a Ana só com as mudanças. */
function fio(mapas: readonly MapData[], emPedacos: boolean): { readonly ana: HostMessage[]; readonly tv: HostMessage[] } {
  const s = abrirMesa()
  const entrada = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, mapas[0]).outbound
  const [welcome] = entrada.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  const daTv = s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Mesa', role: 'table', tableKey: TV }, mapas[0]).outbound
  if (emPedacos) s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  const tudo = [...entrada, ...daTv, ...mapas.flatMap((m) => s.broadcast(m).outbound)]
  const para = (quem: string): HostMessage[] => tudo.filter((o) => o.clientId === quem).map((o) => o.msg)
  return { ana: para('ana'), tv: para('tv') }
}
function ultimaTela(mensagens: readonly HostMessage[]): MapData {
  const telas = mensagens.flatMap((m) => (m.type === 'snapshot' ? [m.map] : []))
  if (telas.length === 0) throw new Error('esperava snapshot')
  return telas[telas.length - 1]
}
const tela = (...mapas: MapData[]): MapData => ultimaTela(fio(mapas, false).ana)
const daAna = (...mapas: MapData[]): HostMessage[] => fio(mapas, true).ana

const vazio: MapData = { ...createEmptyMap('m', 'Mapa', 70, 20, G), offFloor: 'free', floor: [caminho('rua', [[2, 9], [66, 9]], 2, G)] }
const casa = (n: number, [x, y]: Lugar): CasaLeve => [n, x, y, 0, 0, 0, 1, 1, 0]
const comCasas = (map: MapData, ...casas: CasaLeve[]): MapData => ({
  ...map,
  cidade: {
    grade: G, proximo: 90, casas, quintal: [],
    bairros: [{ id: 1, nome: 'Bairro dos ourives', contorno: [[40, 4], [60, 4], [60, 16], [40, 16]], semente: 77, escolhas: ESCOLHAS_PADRAO, paleta: 'barro', vazios: [], ruasDele: [], quemMora: { zona: 'zona-do-porto', porCasa: 4 } }],
  },
})
const puxar = (map: MapData, ...traco: Lugar[]): MapData => {
  const gesto: GestoDaCidade = { tipo: 'puxarMuralha', traco, medidas: MURALHA_PADRAO }
  return comACidade(map, contaDoGesto(cenaDoMapa(map), gesto))
}
const portao = (map: MapData, open: boolean, locked = false): MapData => ({ ...map, walls: map.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open, locked } })) })

const AQUI: Lugar = [10, 9]
const LONGE: Lugar = [40, 9]
const LA: Lugar = [44, 9]
/** O muro corre de norte a sul em x = 14, e a rua o cruza em y = 9: ali está o portão. */
const X_DO_MURO = 14
const quadrado = ([x, y]: Lugar, meioX: number, meioY = meioX): RegionPoint[] => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => ({ x: (x + a * meioX) * G, y: (y + b * meioY) * G }))

const pecas = (map: MapData): NonNullable<MapData['casasVistas']> => (map.casasVistas ?? []).filter((c) => c.m !== undefined)
const quantas = (map: MapData, tipo: number): number => pecas(map).filter((c) => c.m?.[0] === tipo).length
const portas = (map: MapData): MapData['walls'] => map.walls.filter((w) => w.door !== null)
const anda = (map: MapData, de: Lugar, ate: Lugar): boolean => validateTokenMove(comAna(map, de), { playerId: 'p1', tokenId: 'ana', x: ate[0] * G, y: ate[1] * G }, { p1: ['ana'] }).ok
/** Atravessa o muro na altura y? */
const cruza = (map: MapData, y: number): boolean => anda(map, [10, y], [18, y])
const ALTURAS = Array.from({ length: 40 }, (_, k) => 4 + k * 0.25)

/** Nada disto pode aparecer em mensagem nenhuma. */
const PROIBIDAS = /"(cidade|muralhas?|portoes|pecas|fechada|cadaTorre|quina|quemMora|zona|porCasa|praca|bairros?)":|zona-do-porto|ourives/

describe('a muralha no fio da jogadora', () => {
  it('as situações da névoa juntas: só a peça que ela viu, o portão como parede de verdade, e o da zona oculta não existe', () => {
    const soLa = comCasas(vazio, casa(3, LA))
    const murada = puxar(soLa, [X_DO_MURO, 1], [X_DO_MURO, 17.5])
    expect(murada.cidade?.muralhas?.[0].portoes).toHaveLength(1)
    const deUmaVez = (qual: string, com: readonly MapData[], sem: readonly MapData[]): void => {
      const [a, b] = [fio(com, true), fio(sem, true)]
      expect(a, qual).toEqual(b)
    }

    // À VISTA: o trecho, as torres e o portão, com a porta dele. De longe nada, nem que há muro.
    const aqui = tela(comAna(murada, AQUI))
    expect([quantas(aqui, PORTAO), quantas(aqui, TORRE) > 2, quantas(aqui, TRECHO) > 0, portas(aqui).length]).toEqual([1, true, true, 1])
    expect([pecas(tela(comAna(murada, LONGE))), portas(tela(comAna(murada, LONGE)))]).toEqual([[], []])
    // ATRÁS DE CASA: o pedaço tapado não vai.
    const comNaFrente = (...casas: CasaLeve[]): MapData => ({ ...murada, cidade: murada.cidade === undefined ? undefined : { ...murada.cidade, casas: [...casas, casa(3, LA)] } })
    const maisAoNorte = (map: MapData): number => Math.min(...pecas(map).map((c) => c.c[1]))
    expect(maisAoNorte(aqui)).toBeLessThan(5)
    expect(maisAoNorte(tela(comAna(comNaFrente(casa(1, [10, 6])), AQUI)))).toBeGreaterThan(5)

    // O PORTÃO: aberto passa; fechado e trancado barram, e a grade deixa ver o outro lado. O muro barra sempre, sem fresta.
    const alem = comNaFrente(casa(2, [17, 9]))
    const veAlem = (map: MapData): boolean => (tela(comAna(map, AQUI)).casasVistas ?? []).some((c) => c.m === undefined)
    expect([cruza(murada, 9), cruza(portao(murada, false), 9), cruza(portao(murada, false, true), 9)]).toEqual([true, false, false])
    expect([veAlem(alem), veAlem(portao(alem, false)), veAlem(portao(alem, false, true))]).toEqual([true, true, true])
    expect(ALTURAS.filter((y) => cruza(portao(murada, false), y))).toEqual([])
    expect([cruza(murada, 5), cruza(murada, 13)]).toEqual([false, false])

    // LEMBRANÇA: o portão mudado e a muralha apagada longe dela ficam como ela viu, até ela voltar.
    const aberta = (map: MapData): boolean | undefined => portas(map)[0]?.door?.open
    const fechado = portao(murada, false)
    expect(aberta(tela(comAna(murada, AQUI), comAna(murada, LONGE), comAna(fechado, LONGE)))).toBe(true)
    expect(aberta(tela(comAna(murada, AQUI), comAna(murada, LONGE), comAna(fechado, LONGE), comAna(fechado, AQUI)))).toBe(false)
    expect(pecas(tela(comAna(murada, AQUI), comAna(murada, LONGE), comAna(soLa, LONGE)))).toEqual(pecas(aqui))
    const voltou = tela(comAna(murada, AQUI), comAna(murada, LONGE), comAna(soLa, LONGE), comAna(soLa, AQUI))
    expect([pecas(voltou), portas(voltou)]).toEqual([[], []])

    // BORDA DO MAPA: a muralha que segue para fora acaba nela, na tela e no passo.
    const alemDaBorda = puxar(soLa, [X_DO_MURO, -14], [X_DO_MURO, 16])
    const naBorda = pecas(tela(comAna(alemDaBorda, [10, 4])))
    expect(naBorda.length).toBeGreaterThan(1)
    expect(naBorda.every((c) => c.c[1] >= 0)).toBe(true)

    // ZONA OCULTA. Morando nela, o fio é o da mesa sem muralha, e ela não segura.
    const zona = (points: RegionPoint[]): Partial<MapData> => ({ concealZones: [{ id: 'z', name: 'Cerco', points, revealed: false }] })
    const inteiraNaZona = zona(quadrado([X_DO_MURO, 9.5], 3, 8))
    // A segunda contorna o portão: ele sai com a muralha dele, mesmo com o meio à vista.
    const menosOPortao = zona([[11, 0], [17, 0], [17, 18], [11, 18], [11, 10], [16, 10], [16, 8], [11, 8]].map(([x, y]) => ({ x: x * G, y: y * G })))
    for (const cerco of [inteiraNaZona, menosOPortao]) for (const estado of [murada, fechado]) deUmaVez('mora na zona', [comAna({ ...estado, ...cerco }, AQUI)], [comAna({ ...soLa, ...cerco }, AQUI)])
    expect(ALTURAS.filter((y) => !cruza({ ...fechado, ...inteiraNaZona }, y))).toEqual([])
    // Só passando por ela: o muro fica inteiro e liso, e nada diz que há um portão, em que estado, nem as torres dele.
    const soNoPortao = zona(quadrado([X_DO_MURO, 9], 3))
    // A segunda é mais estreita que o vão: as pontas da porta ficam de fora dela.
    for (const cerco of [soNoPortao, zona(quadrado([X_DO_MURO, 9], 3, 1))]) {
      const lisa = tela(comAna({ ...murada, ...cerco }, AQUI))
      expect([quantas(lisa, PORTAO), quantas(lisa, TORRE), portas(lisa).length, lisa.walls.length]).toEqual([0, 2, 0, 0])
      deUmaVez('portão na zona', [comAna({ ...murada, ...cerco }, AQUI)], [comAna({ ...portao(murada, false, true), ...cerco }, AQUI)])
      expect(JSON.stringify(fio([comAna({ ...murada, ...cerco }, AQUI)], true))).not.toContain('portao-')
      expect(ALTURAS.filter((y) => cruza({ ...murada, ...cerco }, y))).toEqual([])
    }
    // O MESMO FIO do muro que nunca teve aquela rua: nem o tamanho dos pedaços em volta conta que ali há um portão. O outro fica.
    const comDuasRuas: MapData = { ...soLa, floor: [...soLa.floor, caminho('viela', [[2, 13.2], [66, 13.4]], 2, G)] }
    const traco: readonly Lugar[] = [[X_DO_MURO, 1], [X_DO_MURO, 17.5]]
    const duas = puxar(comDuasRuas, ...traco)
    const semEla = (rua: string): MapData => ({ ...puxar({ ...comDuasRuas, floor: comDuasRuas.floor.filter((p) => p.id !== rua) }, ...traco), floor: comDuasRuas.floor })
    const portaDaRua = (map: MapData, y: number): MapData['walls'][number] => {
      const achada = portas(map).find((w) => Math.abs((w.y1 + w.y2) / 2 - y * G) < G)
      if (achada === undefined) throw new Error(`sem portão em y = ${y}`)
      return achada
    }
    expect([portas(duas).length, portas(semEla('rua')).length]).toEqual([2, 1])
    const alisado = (qual: string, com: Partial<MapData>, sem: Partial<MapData>): void => {
      deUmaVez(qual, [comAna({ ...duas, ...com }, AQUI)], [comAna({ ...semEla('rua'), ...sem }, AQUI)])
      const lembrado = (depois: MapData, porem: Partial<MapData>): unknown => new Set(pecas(tela(comAna(duas, AQUI), comAna(duas, LONGE), comAna({ ...depois, ...porem }, LONGE))).map((c) => c.id))
      expect(lembrado(duas, com), `${qual}, na lembrança`).toEqual(new Set(pecas(tela(comAna(semEla('rua'), AQUI))).map((c) => c.id)))
    }
    const soNaRua = zona(quadrado([X_DO_MURO, 9], 3, 1))
    alisado('portão na zona', soNaRua, soNaRua)

    // PORTÃO SECRETO: o mesmo, sem zona nenhuma. Barra como o muro, aberto ou não, e volta quando o mestre o mostra.
    const comSegredo = (secret: boolean): MapData['walls'] => duas.walls.map((w) => (w.id === portaDaRua(duas, 9).id && w.door !== null ? { ...w, door: { ...w.door, secret } } : w))
    alisado('portão secreto', { walls: comSegredo(true) }, {})
    expect([cruza(duas, 9), cruza({ ...duas, walls: comSegredo(true) }, 9), cruza({ ...duas, walls: comSegredo(true) }, 13.3)]).toEqual([true, false, true])
    expect(portas(tela(comAna({ ...duas, walls: comSegredo(true) }, AQUI), comAna({ ...duas, walls: comSegredo(false) }, AQUI)))).toHaveLength(2)

    // Ligada depois, com ela longe, vale para a lembrança; desligada, o portão volta.
    const ligou = [comAna(murada, AQUI), comAna(murada, LONGE), comAna({ ...murada, ...soNoPortao }, LONGE)]
    expect([quantas(tela(...ligou), PORTAO), quantas(tela(...ligou), TORRE), portas(tela(...ligou)).length]).toEqual([0, 2, 0])
    expect(new Set(pecas(tela(...ligou, comAna(murada, LONGE))))).toEqual(new Set(pecas(aqui)))
    // SALA SECRETA fechada por cima: nada de lá vai, nem a porta.
    const secreta: MapData['regions'][number] = { id: 'r', points: quadrado([X_DO_MURO, 9.5], 3, 8), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }
    const naSecreta = tela(comAna({ ...murada, regions: [secreta] }, AQUI))
    expect([pecas(naSecreta), portas(naSecreta)]).toEqual([[], []])

    // CAMADA DOS TELHADOS escondida: a mesma mesa sem muralha, e o passo atravessa.
    const semTelhados: Partial<MapData> = { versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] }
    deUmaVez('camada', [comAna({ ...fechado, ...semTelhados }, AQUI)], [comAna({ ...soLa, ...semTelhados }, AQUI)])
    expect([cruza({ ...fechado, ...semTelhados }, 9), cruza({ ...fechado, ...semTelhados }, 5)]).toEqual([true, true])

    // NOITE: no escuro só a peça iluminada, e a luz do lado de lá não atravessa o muro. OUTRO ANDAR: nada.
    const escura: MapData = { ...murada, dark: true, lights: [{ id: 'poste', x: 17.5 * G, y: 13 * G, radius: 3 * G, color: '#ffcc66', intensity: 1 }] }
    expect(pecas(tela(comAna(escura, AQUI))).length).toBeLessThan(pecas(aqui).length)
    expect(pecas(tela(comAna({ ...escura, lights: [{ ...escura.lights[0], x: 12.5 * G }] }, AQUI))).length).toBeGreaterThan(pecas(tela(comAna(escura, AQUI))).length)
    expect(pecas(tela(comAna(murada, AQUI, 1)))).toEqual([])

    // A TV e a Visão de jogador saem do mesmo recorte. Nada do mestre em fio nenhum, nem quem mora nas casas.
    const passeio = [comAna(murada, AQUI), comAna(fechado, LONGE), comAna({ ...murada, ...soNoPortao }, AQUI), comAna(soLa, AQUI)]
    for (const emPedacos of [true, false]) expect(JSON.stringify(fio(passeio, emPedacos))).not.toMatch(PROIBIDAS)
    expect(JSON.stringify(fio([comAna(murada, AQUI)], false).tv)).not.toMatch(PROIBIDAS)
    const visao = filterMapForPlayer(comAna(murada, AQUI), 'p1', { p1: ['ana'] }, RAIO).map
    expect(pecas(visao)).toEqual(pecas(aqui))
    expect(JSON.stringify(visao)).not.toMatch(PROIBIDAS)
  }, 60_000)
})
