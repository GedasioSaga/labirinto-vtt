/** A ESTAÇÃO NA MÃO (01/01/2027): o clique na plataforma abre a ficha dela, e o arrasto a leva pela linha, num Ctrl+Z só. */
import { beforeEach, expect, it, vi } from 'vitest'
import type { MapData } from '../../types/map'
import type { Estacao } from '../../types/mapa/estacoes'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { useMapStore } = await import('../../stores/mapStore')
const { useFerramentaDosTrilhos } = await import('../../stores/ferramentaDosTrilhos')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { trilhoPorCima } = await import('../../lib/terrenoNaSelecao')
const { pecasDaEstacao } = await import('../../regras/ferrovia/plataforma')
const { criarArrastoDaEstacao } = await import('./arrastoDaEstacao')

const G = 50
const CENTRAL: Estacao = { id: 'e', nome: 'Central', trilho: 'l', pos: 40, lado: 1, esperaS: 5 }
const s = () => useMapStore.getState()
const estacao = (map: MapData = s().map): Estacao | undefined => map.estacoes?.[0]

beforeEach(() => {
  s().loadMap({
    ...createEmptyMap('m', 'Pátio', 120, 40, G),
    trilhos: [{ id: 'l', tipo: 'metro', bitola: 1.1, pontos: Array.from({ length: 119 }, (_, i) => ({ x: (i + 1) * G, y: 20.5 * G })) }],
    estacoes: [CENTRAL],
  })
})

it('o clique na plataforma abre a ficha da estação; arrastar a leva pela linha, do mesmo lado, num Ctrl+Z só; o Esc a devolve', () => {
  const antes = s().map
  const naBeira = pecasDaEstacao(CENTRAL, antes.trilhos, G)?.pedacos[3].meio
  if (naBeira === undefined) throw new Error('sem plataforma')
  expect(trilhoPorCima(antes, 0, naBeira, null)).toMatchObject({ id: 'l', estacao: 'e', travada: null })

  const previas: (number | null)[] = []
  const arrasto = criarArrastoDaEstacao(4, (e) => previas.push(e?.pos ?? null))
  const tela = { x: 200, y: 200 }
  expect(arrasto.apertar('e', naBeira, tela)).toBe(true)
  expect(s().selection).toEqual([{ kind: 'trilho', id: 'l' }])
  expect(useFerramentaDosTrilhos.getState().estacao).toBe('e')
  // Só o toque não a tira do lugar.
  arrasto.mover({ x: naBeira.x + 1, y: naBeira.y }, { x: 201, y: 200 })
  arrasto.soltar()
  expect(s().map).toBe(antes)

  // Vinte casas adiante e três para fora: ela fica na linha, e no meio do arrasto o mapa é o de antes.
  const ate = { x: naBeira.x + 20 * G, y: naBeira.y + 3 * G }
  arrasto.apertar('e', naBeira, tela)
  arrasto.mover(ate, { x: 1200, y: 350 })
  expect(previas.at(-1)).toBeCloseTo(60, 1)
  expect(s().map).toBe(antes)
  arrasto.soltar()
  expect(estacao()?.pos).toBeCloseTo(60, 1)
  expect([estacao()?.trilho, estacao()?.lado, previas.at(-1)]).toEqual(['l', 1, null])
  s().undo()
  expect(estacao()?.pos).toBe(40)

  arrasto.apertar('e', naBeira, tela)
  arrasto.mover(ate, { x: 1200, y: 350 })
  arrasto.cancelar()
  arrasto.soltar()
  expect(estacao()?.pos).toBe(40)
})
