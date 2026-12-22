/**
 * A VOLTA DA QUEDA NA MESA (goal de 22/12, bugs 20, 31 e 19): a rede pisca e a página volta sozinha, com a tela que
 * tinha. Para o mestre a conexão nova é uma tela limpa: ele manda o que vale agora e nunca diz o que acabou, e os
 * pedidos que esperavam a resposta dele morreram na queda. O que a página guardava disso ficava na tela para sempre.
 * Mestre e página de verdade dos dois lados (`mesaComQueda.fixture.ts`).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { objetoDeItem } from '../../lib/itemNoMapa'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import type { MapData, Region, Token } from '../../types/map'
import { mesaComQueda, type PaginaDaMesa } from './mesaComQueda.fixture'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })
const OFICINA: Region = {
  id: 'r-oficina', points: [{ x: 0, y: 0 }, { x: 1000, y: 0 }, { x: 1000, y: 500 }, { x: 0, y: 500 }], tag: 'sala', fillColor: '#333333', fillPattern: 'solid', data: {},
  room: { shape: 'rect', name: 'Oficina' }, som: { fonte: 'pronto:maquina', volume: 0.8, alcance: 20, texto: 'Marteladas' },
}
const { som: _calado, ...OFICINA_CALADA } = OFICINA
const CENA = 's-salao'

function salao(extra: Partial<MapData> = {}): HostWorld {
  const map: MapData = {
    ...createEmptyMap('m-salao', 'Salão', 30, 10, 50),
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
    tokens: [ficha('t-ana', 200), ficha('t-bia', 300), ficha('t-npc', 250)],
    ...extra,
  }
  return { open: { sceneId: CENA, name: 'Salão', map }, background: [] }
}

/** Tudo o que o mestre só manda aceso, aceso na tela da Ana; devolve o que cada coisa mostra. */
function mesaAcesa() {
  const mundo = salao({ regions: [OFICINA] })
  const m = mesaComQueda(mundo, { Ana: 't-ana', Bia: 't-bia' })
  const ana = m.pagina('Ana')
  const bia = m.pagina('Bia')
  m.entrega(m.s.sceneAlarm([CENA], 'A masmorra desaba!', mundo))
  m.entrega(m.s.setScenePaused(CENA, true, mundo))
  m.entrega(m.s.somPelaPorta(mundo))
  const pedido = m.s.secretCheck('Percepção', [m.idDe('Ana')])
  m.entrega(pedido)
  const teste = pedido.secretCheckId
  if (teste === undefined) throw new Error('o teste secreto não abriu')
  expect(bia.conexao.markDestination(400, 200)).toBe(true)
  expect(ana.conexao.startWait(5)).toBe(true)
  m.escoa()
  m.entrega({ outbound: [{ clientId: 'c-Ana-1', msg: { type: 'cronometro', lista: [{ id: 'k1', rotulo: 'Bomba', totalMs: 60_000, restanteMs: 30_000, rodando: true, estilo: 'digital' }] } }] })
  return { m, mundo, ana, bia, teste }
}

/** O que está aceso na tela dela, por nome. */
function aceso(pagina: PaginaDaMesa): string[] {
  const e = pagina.estado()
  const luzes: Record<string, boolean> = {
    alarme: e.alarm !== undefined,
    pausa: e.paused === true,
    'som pela porta': (e.somPelaPorta ?? []).length > 0,
    'teste secreto': e.secretCheck !== undefined,
    marca: (e.destinations ?? []).length > 0,
    espera: e.wait !== undefined,
    laser: e.laser !== undefined,
    cronômetro: (e.cronometros?.lista ?? []).length > 0,
  }
  return Object.keys(luzes).filter((nome) => luzes[nome])
}
const TUDO = ['alarme', 'pausa', 'som pela porta', 'teste secreto', 'marca', 'espera', 'cronômetro']

beforeEach(() => {
  vi.useFakeTimers()
  vi.setSystemTime(1_000_000)
})
afterEach(() => {
  vi.useRealTimers()
})

describe('a volta da queda: a tela fica como a mesa está agora', () => {
  it('o que o mestre encerrou com ela fora sai da tela dela', () => {
    const { m, mundo, ana, bia, teste } = mesaAcesa()
    m.entrega(m.s.laser({ type: 'laser', points: [{ x: 300, y: 300 }] }, mundo))
    expect(aceso(ana).sort()).toEqual([...TUDO, 'laser'].sort())

    ana.cai()
    // O prazo da espera dela passa, sem a página ter como saber.
    vi.setSystemTime(Date.now() + 6 * 60_000)
    m.entrega(m.s.endAlarm(mundo))
    m.entrega(m.s.setScenePaused(CENA, false, mundo))
    m.entrega(m.s.closeSecretCheck(teste))
    m.entrega(m.s.laser({ type: 'laser', off: true }, mundo))
    expect(bia.conexao.clearDestination()).toBe(true)
    mundo.open.map = { ...mundo.open.map, regions: [OFICINA_CALADA] }
    m.entrega(m.s.somPelaPorta(mundo))
    m.escoa()

    ana.volta()
    m.entrega(m.s.somPelaPorta(mundo))
    expect(ana.estado().reconnecting).toBeUndefined()
    expect(aceso(ana)).toEqual([])
  })

  it('o que ainda vale continua na tela, mandado de novo pelo mestre', () => {
    const { m, mundo, ana } = mesaAcesa()
    ana.cai()
    ana.volta()
    m.entrega(m.s.somPelaPorta(mundo))
    // O cronômetro é da ponte, que o manda de novo no segundo seguinte (`cronometroNaPonte.ts`).
    expect(aceso(ana).sort()).toEqual(TUDO.filter((nome) => nome !== 'cronômetro').sort())
  })

  it('a vista do prédio: a que o mestre desligou com ela fora sai, e a que vale vem de novo mesmo se ele não viu a queda', () => {
    const mundo = salao({ ladoDeFora: { paisagem: 'mar', altura: 'alta' } })
    const m = mesaComQueda(mundo, { Ana: 't-ana' })
    const ana = m.pagina('Ana')
    expect(ana.estado().vistaDoPredio?.fora?.paisagem).toBe('mar')

    ana.cai({ mestreViu: false })
    ana.volta()
    expect(ana.estado().vistaDoPredio?.fora?.paisagem).toBe('mar')

    ana.cai()
    mundo.open.map = salao().open.map
    ana.volta()
    expect(ana.estado().vistaDoPredio).toBeUndefined()
  })
})

describe('a volta da queda: o pedido que morreu com a conexão', () => {
  it('nada fica "aguardando": ela pode pedir de novo a ação, o item, a mão e o mapa', () => {
    const m = mesaComQueda(salao({ props: [objetoDeItem('chao-pocao', { x: 230, y: 200 }, 40, { nome: 'Poção' })] }), { Ana: 't-ana', Bia: 't-bia' })
    const ana = m.pagina('Ana')
    expect(ana.conexao.requestTokenAction('t-npc', 'acao', 'empurrar')).toBe(true)
    expect(ana.conexao.takePin('chao-pocao')).toBe(true)
    expect(ana.conexao.raiseHand('pergunta')).toBe(true)
    m.escoa()
    // Estes dois o mestre nem chega a ler: a rede cai com eles no fio.
    expect(ana.conexao.askMapPeers()).toBe(true)
    expect(ana.conexao.shareMap('Bia')).toBe(true)
    const { tokenAction, item, call, mapShare } = ana.estado()
    expect([tokenAction?.phase, item?.phase, call?.phase, mapShare?.phase]).toEqual(['waiting', 'sent', 'waiting', 'sending'])

    ana.cai()
    ana.volta()
    const depois = ana.estado()
    expect({ acao: depois.tokenAction, item: depois.item, mao: depois.call, colegas: depois.mapPeers, mapa: depois.mapShare }).toEqual({ acao: undefined, item: undefined, mao: undefined, colegas: undefined, mapa: undefined })
    expect(ana.conexao.requestTokenAction('t-npc', 'acao', 'empurrar')).toBe(true)
    expect(ana.conexao.raiseHand('pergunta')).toBe(true)
  })

  it('o mestre não viu a queda e o pedido segue na Caixa dele: a resposta que ele escreve chega a ela', () => {
    const m = mesaComQueda(salao(), { Ana: 't-ana', Bia: 't-bia' })
    const ana = m.pagina('Ana')
    expect(ana.conexao.requestTokenAction('t-npc', 'falar', 'quem mandou a carta?')).toBe(true)
    m.escoa()
    const pedido = m.resultados.flatMap((r) => (r.actionRequest === undefined ? [] : [r.actionRequest.requestId]))[0]
    if (pedido === undefined) throw new Error('o pedido não chegou ao mestre')
    ana.cai({ mestreViu: false })
    ana.volta()
    expect(m.s.isTokenActionPending(pedido)).toBe(true)
    m.entrega(m.s.answerTokenAction(pedido, true, 'Foi o barão.'))
    expect(ana.estado().tokenAction).toMatchObject({ phase: 'accepted', action: 'falar', targetName: 'nome-t-npc', reply: 'Foi o barão.' })
  })

  it('o mestre não viu a queda e ela pede outra coisa: a tela volta a mostrar o pedido que ele ainda tem', () => {
    const m = mesaComQueda(salao(), { Ana: 't-ana', Bia: 't-bia' })
    const ana = m.pagina('Ana')
    expect(ana.conexao.requestTokenAction('t-npc', 'falar', 'quem mandou a carta?')).toBe(true)
    m.escoa()
    ana.cai({ mestreViu: false })
    ana.volta()
    vi.advanceTimersByTime(3_000)
    expect(ana.conexao.requestTokenAction('t-npc', 'acao', 'empurrar')).toBe(true)
    m.escoa()
    expect(ana.estado().tokenAction).toMatchObject({ phase: 'waiting', action: 'falar' })
    const pedido = m.resultados.flatMap((r) => (r.actionRequest === undefined ? [] : [r.actionRequest.requestId]))
    expect(pedido).toHaveLength(1)
    m.entrega(m.s.answerTokenAction(pedido[0] ?? '', false))
    expect(ana.estado().tokenAction).toMatchObject({ phase: 'refused', action: 'falar' })
  })
})
