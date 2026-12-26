import { expect, it, vi } from 'vitest'
import { cassinoDaPeca } from '../minigames/cassino/tipos'
import type { MapData, Prop, Token } from '../types/map'

/**
 * A CHAVE DO CASSINO DESLIGADA (`regras/cassino/chave.ts`): os objetos ficam de enfeite, nada das fichas nem do jogo aparece
 * na tela do mestre ou no fio, e o mapa que já tinha máquina ligada e contas guarda tudo para quando ela voltar.
 */
vi.mock('../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: false }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { useMapStore } = await import('../stores/mapStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { desafiosAVista, novaPecaDoCassino } = await import('../lib/desafios')
const { deserializeMap, serializeMap } = await import('../lib/mapFile')
const { ORDEM_DOS_JOGOS } = await import('../minigames/registro')
const { createHostSession } = await import('./hostSession')

const maquina = (id: string, x: number): Prop => ({ id, src: '', x, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'cacaNiquelAntigo' })
const ANA: Token = { id: 'ana', characterId: null, name: 'ana', x: 225, y: 225, size: 1, image: null, moedas: 20 }

it('desligada, a máquina é só um móvel, nada do cassino vai no fio e o que o mapa guardava continua no arquivo', () => {
  const antes: MapData = {
    ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
    tokens: [ANA],
    props: [maquina('maq', 225)],
    desafios: [{ ...novaPecaDoCassino('d1', 'maq', 'antigo'), minigame: cassinoDaPeca('antigo') }],
    cassino: { modo: 'moedas', contas: [{ de: 'ana', nome: 'ana', compradas: 424_242 }] },
  }
  useMapStore.getState().loadMap(antes)
  useMapStore.getState().addProp(maquina('nova', 425))
  const { map } = useMapStore.getState()
  expect(map.props).toHaveLength(2)
  expect(map.desafios).toHaveLength(1)
  expect(desafiosAVista(map)).toEqual([])
  expect(ORDEM_DOS_JOGOS).not.toContain('cassino')

  let n = 0
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => (n += 1000), randomId: () => `id-${(n += 1)}` })
  const mundo = { open: { sceneId: 's', name: 'Salão', map }, background: [] }
  const fio = [...s.joinWithAccount('c1', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, mundo).outbound]
  const [welcome] = fio
  if (welcome?.msg.type !== 'welcome') throw new Error('esperava welcome')
  fio.push(...s.assignToken(welcome.msg.playerId, 'ana').outbound, ...s.broadcast(mundo).outbound)
  expect(fio.some(({ msg }) => msg.type === 'snapshot')).toBe(true)
  const pedido = s.handleMessage('c1', JSON.stringify({ type: 'cassino.pedir', pinId: 'd1' }), mundo).outbound
  expect(pedido.map(({ msg }) => msg.type)).toEqual(['cassino.recusado'])
  for (const segredo of ['"cassino"', '"d1"', '424242']) expect(JSON.stringify(fio)).not.toContain(segredo)

  const lido = deserializeMap(serializeMap(map))
  expect(lido.desafios).toEqual(map.desafios)
  expect(lido.cassino).toEqual(map.cassino)
})
