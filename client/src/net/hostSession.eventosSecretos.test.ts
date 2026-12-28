/**
 * O SEGREDO DOS EVENTOS DA CIDADE (Cidade viva, parte 2, B8): a jogadora vê a loja à vista fechar e as bancas que alcança com os olhos, e nada
 * que diga por quê. Nem o nome do evento, nem quais objetos são da feira, nem a zona saem na mensagem dela.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { sala } from '../lib/perigoPlanta.fixture'
import type { MapData, Prop, TipoMobilia, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'

const G = 40
const movel = (id: string, mobilia: TipoMobilia, x: number, y: number): Prop => ({ id, x, y, width: 2 * G, height: 2 * G, src: '', linkedMapPath: null, mobilia })
const ana = (x: number, y: number): Token => ({ id: 'ana', characterId: null, name: 'Ana', x, y, size: 1, image: null, moedas: 100, mochila: [{ id: 'v-pocao', nome: 'Poção', itemId: 'pocao', preco: 40, empilhavel: true, quantidade: 2 }] })

/** A loja com a lojista, a Ana no balcão, uma banca da feira ao lado dela e outra do lado de lá do mapa, longe da vista. */
function vila(): MapData {
  return {
    ...createEmptyMap('mapa', 'Vila', 40, 40, G),
    externa: true,
    regions: [sala('l', 'Armazém', 40, 40, 400, 400), sala('m', 'Largo', 40, 400, 1500, 1500)],
    props: [{ ...movel('balcao', 'balcao', 200, 170), height: G }, movel('cama', 'catre', 360, 120), movel('banca-perto', 'barraca', 300, 320), movel('banca-longe', 'barraca', 1300, 1300)],
    pins: [{ id: 'banca', x: 200, y: 200, kind: 'exclamacao', description: 'Armazém', image: null, loja: [{ id: 'corda', nome: 'Corda', preco: '30', estoque: 2 }] }],
    tokens: [ana(200, 230)],
    gente: [{ id: 'g', sala: 'm', quantidade: 0, zona: 'zona-do-largo' }],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'l' }, moradores: 1 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, banca: 'banca', boato: { texto: 'O moinho acende sozinho.' } }] },
    bancasDaFeira: [{ sala: 'm', pedidas: 2, ids: ['banca-perto', 'banca-longe'] }],
  }
}

function mesa() {
  let clock = 0
  let n = 0
  const s = createHostSession({ code: 'FEIRA1', visionRadius: 200, now: () => clock, randomId: () => `id-${(n += 1)}`, getPeriodo: () => 'dia' })
  let world: HostWorld = { open: { sceneId: 'cena', name: 'Vila', map: vila() }, background: [] }
  const entrou = s.handleMessage('c1', { type: 'join', code: 'FEIRA1', name: 'Ana' }, world).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'ana')
  return {
    pedir: (msg: unknown): HostResult => {
      clock += 300
      return s.handleMessage('c1', msg, world)
    },
    /** A cidade manda fechar (ou deixa abrir) as lojas desta cena, como o relógio da vida faz. */
    fechar: (lojasFechadas: boolean) => {
      const { lojasFechadas: _antes, ...open } = world.open
      world = { ...world, open: lojasFechadas ? { ...open, lojasFechadas: true } : open }
    },
    levar: (x: number, y: number) => void (world = { ...world, open: { ...world.open, map: { ...world.open.map, tokens: [ana(x, y)] } } }),
    /** O que a tela dela recebe agora; `null` = nada mudou para ela. */
    recebe: () => {
      const msg = s.broadcast(world).outbound.find((o) => o.clientId === 'c1')?.msg
      if (msg !== undefined && msg.type !== 'snapshot') throw new Error('esperava snapshot')
      return msg ?? null
    },
  }
}

it('no toque de recolher ela vê a loja à vista fechar e não compra, vende nem conversa; a que ela só lembra não muda', () => {
  const t = mesa()
  const aberta = t.recebe()
  expect(aberta?.map.pins[0]?.balcao).toEqual({ aberta: true })

  t.fechar(true)
  const fechada = t.recebe()
  expect(fechada?.map.pins[0]?.balcao).toEqual({ aberta: false })
  expect(t.pedir({ type: 'pin.buy', pinId: 'banca', itemId: 'corda', pedido: 'p1' }).outbound[0]?.msg).toEqual({ type: 'pin.buy.rejected', reason: 'unavailable' })
  expect(t.pedir({ type: 'balcao.vender', pinId: 'banca', vagaId: 'v-pocao', pedido: 'p2' }).outbound[0]?.msg).toEqual({ type: 'balcao.conversa', pinId: 'banca', recusa: 'closed' })
  expect(t.pedir({ type: 'balcao.falar', pinId: 'banca' }).outbound[0]?.msg).toEqual({ type: 'balcao.conversa', pinId: 'banca', recusa: 'closed' })

  // De longe, com a loja só lembrada, o toque que começa não chega até ela.
  t.fechar(false)
  t.levar(1000, 1000)
  expect(t.recebe()?.map.pins[0]?.balcao, 'o ponto continua no mapa lembrado').toEqual({ aberta: true })
  t.fechar(true)
  expect(t.recebe()).toBeNull()

  // Nada na mensagem diz o motivo, nem de quem são as bancas; a de longe ela nem recebe.
  expect(fechada?.map.props.map((p) => p.id)).toContain('banca-perto')
  const recado = JSON.stringify([aberta, fechada]).toLowerCase()
  expect(['banca-longe', 'feira', 'festa', 'recolher', 'fechadas', 'zona-do-largo', 'moradia'].filter((segredo) => recado.includes(segredo))).toEqual([])
})
