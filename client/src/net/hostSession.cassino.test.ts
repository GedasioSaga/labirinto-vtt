import { beforeEach, describe, expect, it, vi } from 'vitest'
import { criarSorteio } from '../lib/jogosDeMesa/sorteio'
import { cassinoDaPeca } from '../minigames/cassino/tipos'
import type { MapData, Prop, Token } from '../types/map'
import type { HostResult } from './hostSession'

/**
 * O CASSINO, do pedido da jogadora ao mapa do mestre (`docs/planos/cassino-2026-12-26.md`), com a store de verdade: dois
 * cliques, duas janelas, a queda no meio do giro e o Ctrl+Z nunca criam nem somem com ficha; e o que é só do mestre não sai.
 */
// A prova é do jogo: vale com a chave do cassino ligada ou desligada na versão.
vi.mock('../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { applyItemsInScene, useAdventureStore } = await import('../stores/adventureStore')
const { useMapStore } = await import('../stores/mapStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { novoDesafio } = await import('../lib/desafios')
const { createHostSession } = await import('./hostSession')

const COTACAO = 10
const MOEDAS = 20
/** Um saldo que não se confunde com nenhum outro número do fio. */
const SALDO_DA_ANA = 424_242

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 225, size: 1, image: null, moedas: MOEDAS })
const MAQUINA: Prop = { id: 'maq', src: '', x: 225, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'cacaNiquelAntigo' }

function casino(cassino: MapData['cassino']): MapData {
  return {
    ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
    tokens: [ficha('ana', 225), ficha('bia', 275)],
    props: [MAQUINA],
    desafios: [{ ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'maq' }), minigame: { ...cassinoDaPeca('antigo'), nivel: 'impiedoso', premioItemId: 'item-secreto' } }],
    cassino,
  }
}

function sala(mapa: MapData) {
  useMapStore.getState().loadMap(mapa)
  let n = 0
  const quemE = new Map<string, string>()
  const fio: { para: string; texto: string }[] = []
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => (n += 1000), randomId: () => `id-${(n += 1)}`, sorteioDoCassino: criarSorteio(2612) })
  const mundo = () => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] })
  const vale = (r: HostResult) => {
    if (r.applyItems !== undefined) expect(applyItemsInScene(r.applyItems)).toBe(true)
    fio.push(...r.outbound.map(({ clientId, msg }) => ({ para: clientId, texto: JSON.stringify(msg) })))
    return r.outbound.map((saida) => ({ para: saida.clientId, msg: saida.msg }))
  }
  const entra = (quem: string, conexao: string) => {
    const saidas = vale(s.joinWithAccount(conexao, { code: 'PR12AB', conta: { id: `conta-${quem}`, nome: quem } }, mundo()))
    const [welcome] = saidas
    if (welcome?.msg.type !== 'welcome') throw new Error('esperava welcome')
    quemE.set(quem, welcome.msg.playerId)
    vale(s.assignToken(welcome.msg.playerId, quem))
    return saidas
  }
  const difunde = () => vale(s.broadcast(mundo()))
  const manda = (conexao: string, msg: Record<string, unknown>) => vale(s.handleMessage(conexao, JSON.stringify({ pinId: 'd1', tokenId: 'ana', ...msg }), mundo())).filter(({ msg: m }) => m.type.startsWith('cassino.'))
  const abre = (conexao: string) => {
    const aberta = manda(conexao, { type: 'cassino.pedir', pinId: 'd1' }).find(({ msg }) => msg.type === 'cassino.maquina')?.msg
    if (aberta?.type !== 'cassino.maquina') throw new Error('a máquina não abriu')
    return aberta
  }
  entra('ana', 'ana')
  entra('bia', 'bia')
  difunde()
  return { fio, manda, abre, entra, difunde, cai: (conexao: string) => vale(s.disconnect(conexao)) }
}

/** Tudo o que a Ana tem, em fichas: as da conta e as moedas da bolsa. */
function riqueza(): number {
  const { cassino, tokens } = useMapStore.getState().map
  return (cassino?.contas?.find(({ de }) => de === 'ana')?.compradas ?? 0) + (tokens.find(({ id }) => id === 'ana')?.moedas ?? 0) * COTACAO
}

beforeEach(() => useAdventureStore.getState().reset())

describe('o cassino no fio e no mapa', () => {
  it('dois cliques, duas janelas, a queda no meio do giro e o Ctrl+Z não criam nem somem com ficha', () => {
    const m = sala(casino({ modo: 'moedas' }))
    // Um passo no desfazer de antes de qualquer ficha: voltar a ele não pode devolver moeda gasta.
    useMapStore.getState().moveToken('bia', 275, 275)
    const { sessao, conta } = m.abre('ana')
    expect(conta).toMatchObject({ saldo: 0, bolsa: MOEDAS, modo: 'moedas' })

    const comprar = { type: 'cassino.comprar', sessao, vez: 1, moedas: 5 }
    const [primeira] = m.manda('ana', comprar)
    expect(m.manda('ana', comprar), 'o segundo clique ouve a mesma resposta').toEqual([primeira])
    expect(riqueza()).toBe(MOEDAS * COTACAO)

    const girar = { type: 'cassino.girar', sessao, vez: 2, valor: 1, linhas: 1 }
    const giro = m.manda('ana', girar)[0]?.msg
    if (giro?.type !== 'cassino.giro') throw new Error('não girou')
    const esperado = MOEDAS * COTACAO - 1 + giro.giro.premio
    expect(m.manda('ana', girar)[0]?.msg).toEqual(giro)
    expect(riqueza(), 'cobrou e pagou uma vez só').toBe(esperado)

    // Caiu com os rolos no ar, e voltou noutra janela: a mesma puxada, já paga. A janela velha não vale mais.
    m.cai('ana')
    const volta = m.entra('ana', 'janela-2').find(({ msg }) => msg.type === 'cassino.maquina')?.msg
    expect(volta).toMatchObject({ sessao, volta: true, vez: 2, ultimo: { vez: 2, giro: giro.giro }, conta: { saldo: 50 - 1 + giro.giro.premio } })
    expect(m.manda('ana', { ...girar, vez: 3 })).toEqual([])
    expect(riqueza()).toBe(esperado)

    useMapStore.getState().undo()
    expect(riqueza(), 'Ctrl+Z do mestre').toBe(esperado)
    useMapStore.getState().redo()
    expect(riqueza(), 'e o refazer').toBe(esperado)
    m.manda('janela-2', { type: 'cassino.vender', sessao, vez: 3, moedas: 999 })
    m.manda('janela-2', { type: 'cassino.vender', sessao, vez: 3, moedas: 4 })
    expect(riqueza(), 'trocar de volta não perde o troco').toBe(esperado)
    expect(useMapStore.getState().map.tokens.find(({ id }) => id === 'ana')?.moedas).toBe(19)
  })

  it('o mestre mexe na máquina com ela jogando: a aposta nova chega, sem o nível, e a recusa diz o que mudou', () => {
    const m = sala(casino({ contas: [{ de: 'ana', nome: 'ana', mentira: 100 }] }))
    const { sessao } = m.abre('ana')
    const mudar = (desafios: MapData['desafios']) => useMapStore.setState(({ map }) => ({ map: { ...map, desafios } }))
    const [desafio] = useMapStore.getState().map.desafios ?? []
    const daMaquina = () => m.difunde().flatMap(({ msg }) => (msg.type === 'cassino.maquina' ? [msg] : []))
    mudar([{ ...desafio, minigame: { ...cassinoDaPeca('antigo'), nivel: 'normal', apostaMinima: 5 } }])
    const girar = (vez: number, valor: number) => m.manda('ana', { type: 'cassino.girar', sessao, vez, valor, linhas: 1 })[0]?.msg
    expect(girar(1, 1)).toMatchObject({ type: 'cassino.recusado', motivo: 'aposta' })
    const [nova] = daMaquina()
    expect(nova).toMatchObject({ sessao, mudou: true, apostaMinima: 5, vez: 0 })
    expect(JSON.stringify(nova)).not.toContain('normal')
    expect(daMaquina(), 'uma vez só').toEqual([])
    expect(girar(1, 5)?.type).toBe('cassino.giro')

    mudar([])
    expect(girar(2, 5)).toMatchObject({ type: 'cassino.recusado', motivo: 'sumiu' })
  })

  it('o nível, a chance, o id do prêmio e as fichas da outra nunca saem; quem está perto só vê a máquina acesa e a festa', () => {
    const m = sala(casino({ contas: [{ de: 'ana', nome: 'ana', mentira: SALDO_DA_ANA }] }))
    const daBia = () => m.fio.filter(({ para }) => para === 'bia').map(({ texto }) => texto).join('\n')
    const { sessao } = m.abre('ana')
    m.fio.splice(0)
    m.difunde()
    expect(daBia(), 'acende para quem vê').toContain('"mobiliaVersao":"jogando"')
    let festa: string | undefined
    for (let vez = 1; vez < 2000 && festa === undefined; vez++) {
      m.manda('ana', { type: 'cassino.girar', sessao, vez, valor: 1, linhas: 1 })
      festa = m.fio.find(({ para, texto }) => para === 'bia' && texto.includes('"cassino.festa"'))?.texto
    }
    expect(Object.keys(JSON.parse(festa ?? '{}') as object).sort(), 'sem nome nem valor').toEqual(['emMs', 'forca', 'propId', 'som', 'tamanho', 'type'])
    m.abre('bia')
    m.difunde()
    const saldos = (useMapStore.getState().map.cassino?.contas ?? []).map(({ mentira }) => String(mentira))
    for (const segredo of [String(SALDO_DA_ANA), ...saldos, '"contas"', '"nome":"ana"']) expect(daBia(), segredo).not.toContain(segredo)
    const tudo = m.fio.map(({ texto }) => texto).join('\n')
    for (const segredo of ['nivel', 'impiedoso', 'item-secreto', 'premioItemId', 'devolucao', 'chance', 'pesos']) expect(tudo, segredo).not.toContain(segredo)
  })

  it('o mestre esconde a máquina com ela jogando: o que ele prepara ali não chega, nem na volta da queda, e a recusa é a de uma peça que saiu', () => {
    const depoisDe = (some: (map: MapData) => MapData) => {
      const m = sala(casino({ contas: [{ de: 'ana', nome: 'ana', mentira: 100 }] }))
      const { sessao } = m.abre('ana')
      m.fio.splice(0)
      useMapStore.setState((s) => ({ map: some(s.map) }))
      m.difunde()
      const gesto = m.manda('ana', { type: 'cassino.girar', sessao, vez: 1, valor: 1, linhas: 1 }).map(({ msg }) => msg)
      const pedido = m.manda('ana', { type: 'cassino.pedir', pinId: 'd1' }).map(({ msg }) => msg)
      m.cai('ana')
      m.entra('ana', 'ana-2')
      m.difunde()
      return { gesto, pedido, fio: m.fio.map(({ texto }) => texto).join('\n') }
    }
    const preparada = (map: MapData): MapData => ({
      ...map,
      props: map.props.map((prop) => ({ ...prop, secret: true })),
      desafios: map.desafios?.map((d) => (d.minigame.jogo === 'cassino' ? { ...d, minigame: { ...d.minigame, npc: 'Crupiê Fantasma', fala: 'Ninguém devia ler isto.', apostaMinima: 25 } } : d)),
    })
    const escondida = depoisDe(preparada)
    const tirada = depoisDe((map) => ({ ...map, props: [], desafios: [] }))
    for (const segredo of ['Crupiê Fantasma', 'Ninguém devia ler isto.']) expect(escondida.fio, segredo).not.toContain(segredo)
    expect(escondida.gesto).toEqual([{ type: 'cassino.recusado', pinId: 'd1', motivo: 'sumiu' }])
    expect([escondida.gesto, escondida.pedido], 'escondida e tirada se leem iguais').toEqual([tirada.gesto, tirada.pedido])
  })
})
