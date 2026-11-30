/**
 * G1 (laboratório §3.3, "nasce colado no dono"), a prova no mapa de verdade: a mesa do app acha a área livre encostada
 * no dono (`casaAoLadoDoDono`) e, quando a imagem do cartão é `midia:`, põe a foto no token depois que ela carrega
 * (`fotoDoInvocado`): antes o token nascido sozinho ficava com o disco de iniciais.
 */
import { describe, expect, it, vi } from 'vitest'
import type { Token } from '../types/map'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined),
  rename: vi.fn(async () => undefined),
  mkdir: vi.fn(async () => undefined),
  exists: vi.fn(async () => false),
  readTextFile: vi.fn(async () => {
    throw new Error('sem disco neste teste')
  }),
  readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })),
  remove: vi.fn(async () => undefined),
  copyFile: vi.fn(async () => undefined),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: vi.fn(async () => 'C:/appdata'),
  join: vi.fn(async (...parts: string[]) => parts.join('/')),
  dirname: vi.fn(async (path: string) => path.slice(0, path.lastIndexOf('/'))),
}))
const FOTO = 'data:image/png;base64,QUJD'
vi.mock('../lib/batalha/fotoDoCartao', () => ({ fotoDoCartao: vi.fn(async (imagem: string | null) => (imagem === 'midia:armadura.png' ? FOTO : null)) }))

const { useMapStore } = await import('./mapStore')
const { mesaDaAventura } = await import('./mesaDaAventura')
const { createEmptyMap } = await import('../lib/mapFactory')

const CENA = 'cena_do_colado'
/** O lado da casa do mapa de teste (px). */
const GRADE = 50
const token = (id: string, col: number, row: number, size = 1): Token => ({ id, characterId: null, name: id, x: (col + size / 2) * GRADE, y: (row + size / 2) * GRADE, size, image: null })

describe('a mesa do app: o invocado que nasce colado no dono (G1)', () => {
  it('a área 2x2 livre encostada no dono (a casa da Rosa ocupada fica de fora) e a foto midia: chega ao token', async () => {
    useMapStore.setState({ map: { ...createEmptyMap(CENA, 'Colado', 16, 10, GRADE), tokens: [token('kael', 2, 2), token('rosa', 1, 1)] } })
    // As áreas encostadas que pegam a casa da Rosa (1,1) não servem; a primeira livre, de cima para baixo, é a (2,0)-(3,1).
    expect(mesaDaAventura.casaAoLadoDoDono?.(CENA, 'kael', 2)).toEqual({ x: 3 * GRADE, y: 1 * GRADE })
    useMapStore.setState((estado) => ({ map: { ...estado.map, tokens: [...estado.map.tokens, token('armadura', 2, 0, 2)] } }))
    mesaDaAventura.fotoDoInvocado?.(CENA, 'armadura', 'midia:armadura.png')
    await vi.waitFor(() => expect(useMapStore.getState().map.tokens.find((candidato) => candidato.id === 'armadura')?.imageData).toBe(FOTO))
    // A foto que não carrega deixa o token como está (o disco de iniciais), sem erro.
    mesaDaAventura.fotoDoInvocado?.(CENA, 'kael', 'midia:sumiu.png')
    await new Promise((pronto) => setTimeout(pronto, 0))
    expect(useMapStore.getState().map.tokens.find((candidato) => candidato.id === 'kael')?.imageData).toBeUndefined()
  })
})
