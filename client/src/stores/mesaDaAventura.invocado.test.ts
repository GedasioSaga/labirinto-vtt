/**
 * G1 (laboratório §3.3, "nasce colado no dono"), a prova no mapa de verdade: a mesa do app acha a área livre encostada
 * no dono (`casaAoLadoDoDono`) e, quando a imagem do cartão é `midia:`, põe a foto no token depois que ela carrega
 * (`fotoDoInvocado`): antes o token nascido sozinho ficava com o disco de iniciais.
 */
import { describe, expect, it, vi } from 'vitest'
import { mapaDoAlcance } from '../lib/batalha/alcance/segmentos'
import type { PedidoDeDeslocamento } from '../lib/batalha/mesa'
import type { Region, Token, Wall } from '../types/map'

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

describe('a mesa do app: o empurrão que para na parede (28/12/2026)', () => {
  it('a parede da sala secreta fechada segura a ficha e sai marcada como escondida; a que as jogadoras conhecem, não', () => {
    /** O empurrão de 5 casas que a parede de x = 6 casas segura; `secreta`: ela é da sala que ninguém achou. */
    const empurrar = (secreta: boolean) => {
      const cantos = [[6, 0], [9, 0], [9, 5], [6, 5]].map(([col, row]) => ({ x: col * GRADE, y: row * GRADE }))
      const walls = cantos.map((p, i): Wall => ({ id: `w${i}`, x1: p.x, y1: p.y, x2: cantos[(i + 1) % 4].x, y2: cantos[(i + 1) % 4].y, blocksLight: true, blocksMove: true, door: null, regionId: 'sala' }))
      const sala: Region = { id: 'sala', points: cantos, tag: '', fillColor: '#000000', fillPattern: 'solid', data: {}, ...(secreta ? { secret: true } : {}) }
      useMapStore.setState({ map: { ...createEmptyMap(CENA, 'Colado', 16, 10, GRADE), tokens: [token('kael', 2, 2), token('rosa', 3, 2)], walls, regions: [sala] } })
      return mesaDaAventura.deslocarToken?.(CENA, 'rosa', { de: 'kael', rumo: 'longe', casas: 5 })
    }
    const aVista = empurrar(false)
    expect(aVista).toMatchObject({ casas: 2, parou: 'parede' })
    expect(aVista).not.toHaveProperty('paredeEscondida')
    expect(empurrar(true)).toEqual({ ...aVista, paredeEscondida: true })
  })
})

describe('a mesa do app: o deslocamento que só a tela dela deixa (28/12/2026)', () => {
  /** A parede atravessada em x = `col` casas. */
  const paredeEm = (col: number): Wall => ({ id: `w${col}`, x1: col * GRADE, y1: 0, x2: col * GRADE, y2: 10 * GRADE, blocksLight: true, blocksMove: true, door: null })
  const salto: PedidoDeDeslocamento = { de: { col: 5, row: 2 }, rumo: 'salto', casas: 4 }
  const peloChao: PedidoDeDeslocamento = { ...salto, rumo: 'ate' }
  const outra = token('outra', 5, 2)
  type Caso = { pedido: PedidoDeDeslocamento; walls?: Wall[]; tokens?: Token[]; naTela?: boolean; sai?: string; so: boolean }
  const CASOS: Record<string, Caso> = {
    'livre': { pedido: salto, so: false },
    'parede que ela não vê': { pedido: salto, walls: [paredeEm(4)], so: true },
    'parede à vista': { pedido: salto, walls: [paredeEm(4)], naTela: true, so: false },
    'ficha que ela não vê': { pedido: salto, tokens: [outra], so: true },
    'ficha à vista': { pedido: salto, tokens: [outra], naTela: true, so: false },
    'a ficha que já deixou a casa': { pedido: salto, tokens: [outra], sai: 'outra', so: false },
    'longe demais': { pedido: { ...salto, casas: 2 }, walls: [paredeEm(4)], so: false },
    'pelo chão, parede colada nela': { pedido: peloChao, walls: [paredeEm(3)], so: true },
    'pelo chão, anda parte e para': { pedido: peloChao, walls: [paredeEm(4)], so: false },
    'a referência fora da cena': { pedido: { ...salto, de: 'sumiu' }, walls: [paredeEm(4)], so: false },
  }
  it.each(Object.entries(CASOS))('%s', (_caso, { pedido, walls = [], tokens = [], naTela = false, sai, so }) => {
    const semNada = { ...createEmptyMap(CENA, 'Salto', 16, 10, GRADE), tokens: [token('kael', 2, 2)] }
    const doMestre = { ...semNada, walls, tokens: [...semNada.tokens, ...tokens] }
    useMapStore.setState({ map: doMestre })
    const dela = naTela ? doMestre : semNada
    const tela = { mapaDoAlcance: () => mapaDoAlcance(dela, 0), fichas: new Set(dela.tokens.map(({ id }) => id)) }
    expect(mesaDaAventura.soNaTelaDela?.(CENA, 'kael', pedido, tela, sai)).toBe(so)
    expect(mesaDaAventura.soNaTelaDela?.(CENA, 'kael', pedido, { mapaDoAlcance: () => null }), 'sem tela da cena').toBe(false)
    expect(useMapStore.getState().map, 'só lê').toBe(doMestre)
  })
})
