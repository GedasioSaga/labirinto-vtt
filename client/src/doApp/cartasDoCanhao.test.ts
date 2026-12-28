/**
 * A CARTA DO TIRO DO CANHÃO (25/12/2026): "Tiro de Bia: vale?" tira a vida da FICHA (a que as telas mostram), só de quem
 * está no lugar quando a bala cai e no piso do canhão, e o "Desfazer o tiro" devolve só o que saiu. A porta fechada em que a
 * bala bate abre arrombada na queda e volta no "Desfazer"; a secreta é parede. Os últimos 5 tiros aplicados continuam
 * podendo ser desfeitos depois que a carta sai da tela.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { novoPersonagem, numeroDaFicha, type Personagem } from '../lib/personagem'
import { SISTEMA_ONE_PIECE } from '../lib/sistemaOnePiece'
import { resolverCanhao } from '../regras/canhao'
import { personagensAtivos, useAdventureStore } from '../stores/adventureStore'
import { useCanhaoStore, type CartaDoTiro } from '../stores/canhaoStore'
import { useMapStore } from '../stores/mapStore'
import type { CanhaoDoObjeto } from '../types/mapa/objetos'
import type { DoorState, MapData, Token } from '../types/map'
import { abrirCartaNaQueda, decisoesDaCarta, passaPorCima, trocarParedeDaCarta } from './cartasDoCanhao'

const G = 50
const VIDA = 100
const POUCA_VIDA = 10
const QUEDA = { x: 10 * G, y: 5 * G }
const personagem = (id: string, vida: number): Personagem => {
  const base = novoPersonagem(SISTEMA_ONE_PIECE, 'npc', id)
  return { ...base, id, recursos: { ...base.recursos, hp: vida }, maximos: { hp: VIDA } }
}
const ficha = (id: string, x: number, extra: Partial<Token> = {}): Token => ({ id: `tok-${id}`, characterId: id, name: id, x, y: QUEDA.y, size: 1, image: null, ...extra })
const vida = (id: string) => numeroDaFicha(personagensAtivos(useAdventureStore.getState()).find((p) => p.id === id)?.recursos ?? {}, 'hp')

beforeEach(() => {
  vi.useFakeTimers()
  const aventura = useAdventureStore.getState()
  aventura.virarAventura(null)
  aventura.setSistemaDeRpg('one-piece')
  if (!useAdventureStore.getState().adicionarPersonagens([personagem('orc', VIDA), personagem('fraco', POUCA_VIDA), personagem('correu', VIDA), personagem('noPorao', VIDA)])) throw new Error('a aventura de teste não guardou as fichas')
  const map = createEmptyMap('m-canhao', 'Praia', 20, 10, G)
  useMapStore.getState().loadMap({
    ...map,
    props: [{ id: 'p-canhao', src: '', x: 2 * G, y: 5 * G, width: 100, height: 100, rotation: 0, linkedMapPath: null, mobilia: 'morteiroDeCerco' }],
    tokens: [ficha('orc', QUEDA.x), ficha('fraco', QUEDA.x + G), ficha('correu', QUEDA.x - G), ficha('noPorao', QUEDA.x, { piso: -1 })],
  })
  useCanhaoStore.setState({ cartas: [], tiros: [], desfaziveis: [] })
})

describe('a carta do tiro do canhão', () => {
  it('"Tiro de Bia: vale?": quem correu se salva, quem está noutro piso também; Aplicar tira a vida da ficha e Desfazer devolve só o que saiu', () => {
    const decidiu: string[] = []
    const caiu = vi.fn()
    const noChao = vi.fn()
    useCanhaoStore.setState({ caiu: noChao })
    const carta = () => useCanhaoStore.getState().cartas[0]
    const { aplicar, desfazer } = decisoesDaCarta((id, decisao) => decidiu.push(`${id} ${decisao}`))
    const canhao = resolverCanhao({ modelo: 'morteiro', lado: 'grupo', quem: 'todos', dano: 30 })
    abrirCartaNaQueda({ tiro: { id: 't1', peca: 'p-canhao', mapId: 'm-canhao', origem: { x: 2 * G, y: 5 * G }, quedas: [QUEDA] }, canhao, titulo: 'Tiro de Bia', ultimaQueda: 1.2, caiu, bala: { mapId: 'm-canhao', sceneId: null, tokenId: 'tok-correu', vaga: { id: 'v-bala', nome: 'Bala de canhão', quantidade: 3 } } })
    expect(carta()).toBeUndefined()
    expect(noChao, 'quem não vê nada do tiro só sente o chão na queda').not.toHaveBeenCalled()
    const { map, loadMap } = useMapStore.getState()
    loadMap({ ...map, tokens: map.tokens.map((t) => (t.id === 'tok-correu' ? { ...t, x: 18 * G } : t)) })
    vi.advanceTimersByTime(1300)

    expect(caiu).toHaveBeenCalledWith(['tok-orc', 'tok-fraco'])
    expect(noChao.mock.calls).toEqual([['t1']])
    const aberta = carta()
    if (aberta === undefined) throw new Error('a carta não abriu')
    expect(aberta).toMatchObject({ titulo: 'Tiro de Bia', estado: 'pendente', atingidos: [{ nome: 'orc', dano: 30 }, { nome: 'fraco', dano: 30 }] })
    expect([vida('orc'), vida('fraco')], 'nada sai sozinho').toEqual([VIDA, POUCA_VIDA])

    aplicar(aberta)
    expect([vida('orc'), vida('fraco'), vida('correu'), vida('noPorao')]).toEqual([VIDA - 30, 0, VIDA, VIDA])
    const aplicada = carta()
    if (aplicada === undefined) throw new Error('a carta aplicada sumiu')
    desfazer(aplicada)
    expect([vida('orc'), vida('fraco')], 'a ficha com 10 volta a 10, não a 30').toEqual([VIDA, POUCA_VIDA])
    expect(useMapStore.getState().map?.tokens.find((t) => t.id === 'tok-correu')?.mochila, 'a bala gasta volta, uma só').toEqual([{ id: 'v-bala', nome: 'Bala de canhão', quantidade: 1 }])
    expect(decidiu).toEqual(['t1 valeu', 't1 desfeito'])
    expect(carta()).toBeUndefined()
  })

  it('a porta fechada em que a bala bate abre arrombada e quem está logo atrás leva; Desfazer a tranca de novo; a secreta e a chave desligada, não', () => {
    const portaDe = (door: DoorState) => {
      const { map, loadMap } = useMapStore.getState()
      loadMap({ ...map, walls: [{ id: 'w-porta', x1: 8 * G, y1: 4 * G, x2: 8 * G, y2: 6 * G, blocksLight: true, blocksMove: true, door }], tokens: [ficha('orc', 8.6 * G)] })
    }
    const porta = () => useMapStore.getState().map.walls[0]?.door
    const { desfazer, naoVale } = decisoesDaCarta(() => undefined)
    const atirar = (id: string, extra: Partial<CanhaoDoObjeto> = {}, mapaDaBala?: (map: MapData) => MapData) => {
      const canhao = resolverCanhao({ modelo: 'muralha', lado: 'grupo', quem: 'todos', ...extra })
      abrirCartaNaQueda({ tiro: { id, peca: 'p-canhao', mapId: 'm-canhao', origem: { x: 2 * G, y: 5 * G }, quedas: [mapaDaBala === undefined ? { x: 7.85 * G, y: 5 * G } : QUEDA], rumos: [QUEDA] }, canhao, titulo: 'Seu tiro', ultimaQueda: 1, mapaDaBala })
      vi.advanceTimersByTime(1100)
      const carta = useCanhaoStore.getState().cartas[0]
      if (carta === undefined) throw new Error('a carta não abriu')
      return carta
    }
    const trancada: DoorState = { open: false, locked: true, kind: 'normal' }
    portaDe(trancada)
    const carta = atirar('t1')
    expect(porta()).toMatchObject({ open: true, locked: false, animacao: 'arrombada' })
    expect(carta).toMatchObject({ atingidos: [{ nome: 'orc' }], portas: [{ wallId: 'w-porta', antes: trancada }] })
    desfazer(carta)
    expect(porta()).toEqual(trancada)
    naoVale(atirar('t2'))
    expect(porta(), 'o tiro que não vale não arromba').toEqual(trancada)

    expect(atirar('t3', { arrombaPorta: false })).toMatchObject({ atingidos: [] })
    expect(porta()).toEqual(trancada)
    portaDe({ ...trancada, secret: true })
    const presa = atirar('t4')
    expect(presa).toMatchObject({ atingidos: [] })
    expect(porta()).toEqual({ ...trancada, secret: true })

    // A parede que ninguém na cena conhece não segura a bala, e a carta diz por que ela passou.
    const passou = atirar('t5', {}, (map) => ({ ...map, walls: [] }))
    expect([presa.passouPorEscondida, passou.passouPorEscondida, passou.naParede]).toEqual([undefined, true, undefined])
    expect(porta(), 'a que está nela fica como estava').toEqual({ ...trancada, secret: true })

    // A bala que parou na parede diz a distância, e o botão da carta é o "Para na parede" da ficha do objeto.
    expect(carta.naParede, 'a da porta arrombada').toBeUndefined()
    expect(presa.naParede).toEqual({ peca: 'p-canhao', casas: 5.85 })
    const canhao: CanhaoDoObjeto = { modelo: 'muralha', lado: 'grupo', quem: 'todos' }
    useMapStore.getState().darCanhaoAPeca('p-canhao', canhao)
    const daPeca = () => useMapStore.getState().map.props[0]?.canhao
    expect(passaPorCima(presa)).toBe(false)
    trocarParedeDaCarta(presa, true)
    expect([passaPorCima(presa), daPeca()]).toEqual([true, { ...canhao, paraNaParede: false }])
    trocarParedeDaCarta(presa, false)
    expect([passaPorCima(presa), daPeca()]).toEqual([false, canhao])
  })

  it('a carta sem nada a decidir (ninguém, ou só ficha sem vida) sai quando o mestre pega o canhão ou no tiro seguinte; a que espera o "Aplicar" fica', () => {
    const { abrirCarta, pegar } = useCanhaoStore.getState()
    const carta = (id: string, atingidos: CartaDoTiro['atingidos']): CartaDoTiro => ({ id, titulo: 'Tiro de Bia', atingidos, estado: 'pendente', tirada: [], daJogadora: true })
    abrirCarta(carta('espera', [{ id: 'a', nome: 'Orc', dano: 160, personagemId: 'p-orc' }]))
    abrirCarta(carta('sem-vida', [{ id: 'b', nome: 'Barril', dano: 160 }]))
    abrirCarta(carta('ninguem', []))
    pegar('p-canhao')
    expect(useCanhaoStore.getState().cartas.map((c) => c.id)).toEqual(['espera'])
  })

  it('o tiro seguinte tira a carta aplicada da tela, e os últimos 5 tiros continuam podendo ser desfeitos, um a um', () => {
    const decidiu: string[] = []
    const { aplicar, desfazer } = decisoesDaCarta((id, decisao) => decidiu.push(`${id} ${decisao}`))
    const canhao = resolverCanhao({ modelo: 'morteiro', lado: 'grupo', quem: 'todos', dano: 10 })
    const guardados = () => useCanhaoStore.getState().desfaziveis.map((c) => c.id)
    for (const id of ['t1', 't2', 't3', 't4', 't5', 't6', 't7']) {
      useCanhaoStore.getState().lancar({ id, modelo: 'morteiro', forma: 'arco', voo: 1, area: 2, quedas: [QUEDA], inicio: 0 })
      abrirCartaNaQueda({ tiro: { id, peca: 'p-canhao', mapId: 'm-canhao', origem: { x: 2 * G, y: 5 * G }, quedas: [QUEDA] }, canhao, titulo: 'Tiro de Bia', ultimaQueda: 1, caiu: () => undefined })
      vi.advanceTimersByTime(1100)
      const [carta] = useCanhaoStore.getState().cartas
      aplicar(carta)
    }
    // A última segue na carta; as de antes saíram da tela e não empilham.
    expect(useCanhaoStore.getState().cartas.map((c) => c.id)).toEqual(['t7'])
    expect(guardados()).toEqual(['t6', 't5', 't4', 't3', 't2'])
    expect(vida('orc')).toBe(VIDA - 70)
    // Fechar a carta aplicada também a guarda; a mais velha dá lugar.
    useCanhaoStore.getState().fecharCarta('t7')
    expect(guardados()).toEqual(['t7', 't6', 't5', 't4', 't3'])
    const doMeio = useCanhaoStore.getState().desfaziveis[2]
    expect(doMeio.atingidos).toEqual(expect.arrayContaining([expect.objectContaining({ nome: 'orc', dano: 10 })]))
    desfazer(doMeio)
    expect(vida('orc'), 'só o do meio volta').toBe(VIDA - 60)
    expect(guardados()).toEqual(['t7', 't6', 't4', 't3'])
    expect(decidiu.at(-1)).toBe('t5 desfeito')
  })
})
