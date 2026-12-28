import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { cassinoDaPeca } from '../../minigames/cassino/tipos'
import { DURACAO_DO_SORTEIO_MS, TODOS_PRONTOS_MS } from '../../regras/cassino/keno/ritmo'
import type { MapData, Prop, Token } from '../../types/map'

/**
 * O KENO PELO CONVITE DO MESTRE (27/12/2026), com a ponte e as páginas de verdade: quem toca em "Jogar" está na mesa na hora, e
 * não só na primeira cartela. Sem isso, a primeira a confirmar fechava a rodada em 1,5 s com as outras ainda marcando.
 */
vi.mock('../../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { applyItemsInScene, useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { novoDesafio } = await import('../../lib/desafios')
const { ponteComPaginas } = await import('./ponteComPaginas.fixture')

const CARTELA = { numeros: [1, 2, 3], valor: 1 }
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: id, x, y: 225, size: 1, image: null })
const PAINEL: Prop = { id: 'painel', src: '', x: 225, y: 175, width: 150, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'painelDeKeno' }
const salao = (): MapData => ({
  ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
  tokens: [ficha('Ana', 225), ficha('Bia', 275)],
  props: [PAINEL],
  desafios: [{ ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'painel' }), minigame: cassinoDaPeca('keno') }],
})

let fechar: (() => Promise<void>) | undefined

/** As duas na sala, com o convite do mestre na tela. */
async function asDuasChamadas() {
  useMapStore.getState().loadMap(salao())
  const noPainelDoMestre = new Map<string, string>()
  const m = await ponteComPaginas(() => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] }), {
    applyItems: applyItemsInScene,
    // Como no app: uma mensagem por vez, e a resposta nunca chega no meio do gesto.
    enviosEmFila: true,
    onCassinoChange: (pecas) => {
      noPainelDoMestre.clear()
      for (const { nome, status } of pecas) noPainelDoMestre.set(nome, status)
    },
  })
  fechar = () => m.bridge.stop()
  const entra = (nome: string) => {
    const pagina = m.pagina(nome)
    pagina.abre()
    const dela = m.bridge.players().find(({ name }) => name === nome)
    if (dela === undefined) throw new Error(`${nome} não entrou`)
    m.bridge.assignToken(dela.playerId, nome)
    return {
      ...pagina,
      joga: () => pagina.conexao.entrarNoCassino(),
      confirma: () => expect(pagina.conexao.apostarNoKeno(CARTELA)).toBe(true),
      mesa: () => pagina.estado().cassino?.keno?.mesa,
      sorteio: () => pagina.estado().cassino?.keno?.sorteio,
    }
  }
  const passa = (ms: number) => vi.advanceTimersByTimeAsync(ms)
  const [ana, bia] = [entra('Ana'), entra('Bia')]
  await passa(0)
  expect(m.bridge.chamarParaOCassino('d1')).toEqual({ ok: true, chamadas: 2 })
  await passa(0)
  expect([...noPainelDoMestre.values()]).toEqual(['convidada', 'convidada'])
  for (const { estado } of [ana, bia]) expect(estado().cassino?.perguntando).toBe(true)
  return { ana, bia, noPainelDoMestre, passa }
}

beforeEach(() => {
  useAdventureStore.getState().reset()
  vi.useFakeTimers()
})
afterEach(async () => {
  await fechar?.()
  fechar = undefined
  vi.useRealTimers()
})

it('as duas chamadas tocam em "Jogar" e estão na mesa: a cartela de uma não fecha a rodada da outra', async () => {
  const { ana, bia, noPainelDoMestre, passa } = await asDuasChamadas()
  ana.joga()
  // A rede dela piscou bem na hora do toque: o mestre fica sabendo na volta.
  bia.cai()
  bia.joga()
  bia.volta()
  await passa(0)
  expect([...noPainelDoMestre.values()], 'o mestre lê as duas dentro').toEqual(['jogando', 'jogando'])
  for (const { mesa } of [ana, bia]) expect(mesa()).toMatchObject({ naMesa: 2, prontos: 0 })

  ana.confirma()
  await passa(TODOS_PRONTOS_MS * 4)
  expect(bia.sorteio(), 'a Bia ainda está marcando').toBeUndefined()
  for (const { mesa } of [ana, bia]) expect(mesa()).toMatchObject({ naMesa: 2, prontos: 1 })

  bia.confirma()
  await passa(TODOS_PRONTOS_MS)
  for (const { sorteio } of [ana, bia]) expect(sorteio()?.minha).toMatchObject(CARTELA)
})

it('quem fechou sem apostar, quem caiu e quem não aceitou não seguram a rodada; e as bolas esperam o sim', async () => {
  for (const jeito of ['fechou', 'caiu', 'não aceitou'] as const) {
    const { ana, bia, passa } = await asDuasChamadas()
    ana.joga()
    if (jeito !== 'não aceitou') bia.joga()
    await passa(0)
    if (jeito === 'fechou') bia.conexao.fecharCassino()
    if (jeito === 'caiu') bia.cai()
    ana.confirma()
    await passa(TODOS_PRONTOS_MS)
    expect(ana.sorteio()?.minha, jeito).toMatchObject(CARTELA)
    if (jeito === 'não aceitou') {
      await passa(DURACAO_DO_SORTEIO_MS / 2)
      expect(bia.sorteio(), 'nada toca atrás do convite').toBeUndefined()
      bia.joga()
      await passa(0)
      expect(bia.sorteio(), 'entrou no meio, e vê as mesmas bolas').toMatchObject({ bolas: ana.sorteio()?.bolas, parado: false })
    }
    await fechar?.()
  }
})
