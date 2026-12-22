/**
 * IMPORTAR MAPA PRONTO (22/12/2026, item 27): um arquivo feito à mão, com origem fora do zero e a imagem grande demais (ela
 * encolhe, e a casa encolhe junto), entra pelo mesmo caminho do menu e volta do disco com a parede, o vão da porta e a luz no
 * px certo. E cada arquivo quebrado diz o que há de errado, sem deixar pasta para trás.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Token } from '../../types/map'

const disco = new Map<string, string | Uint8Array>()
const pastas = new Set<string>()
let escolhido: string | null = null
let tamanho: number | null = null

vi.mock('@tauri-apps/plugin-dialog', () => ({ open: vi.fn(async () => escolhido) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => true }))
vi.mock('@tauri-apps/api/path', () => ({
  appDataDir: async () => 'C:/dados',
  dirname: async (p: string) => p.slice(0, p.lastIndexOf('/')),
  join: async (...partes: string[]) => partes.join('/'),
}))
vi.mock('@tauri-apps/plugin-fs', () => ({
  exists: async (p: string) => pastas.has(p) || disco.has(p),
  mkdir: async (p: string) => void pastas.add(p),
  stat: async (p: string) => ({ size: tamanho ?? disco.get(p)?.length ?? 0 }),
  readTextFile: async (p: string) => disco.get(p),
  writeFile: async (p: string, bytes: Uint8Array) => void disco.set(p, bytes),
  writeTextFile: async (p: string, texto: string) => void disco.set(p, texto),
  rename: async (de: string, para: string) => {
    disco.set(para, disco.get(de) ?? '')
    disco.delete(de)
  },
  remove: async (p: string) => void disco.delete(p),
  readDir: async () => [],
}))

const { importarUvtt } = await import('./importarUvtt')
const { deserializeMap } = await import('../mapFile')
const { filterMapForPlayer } = await import('../fogFilter')
const { pointInRing } = await import('../floorContour')

/** Só a assinatura: quem abre a imagem de verdade é o navegador. */
const PNG = btoa(String.fromCharCode(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a))
const ORIGEM = { x: 2, y: 1 }
/** 8.200 px de largura: acima do teto do fundo. 100 casas cabem nele com 40 px cada. */
const PX_DO_ARQUIVO = 82
const CASA = 40
const ponto = (x: number, y: number) => ({ x: x + ORIGEM.x, y: y + ORIGEM.y })

/** Duas salas de 10 casas, com a parede do meio INTEIRA passando por baixo da porta, uma janela e uma lamparina. */
const arquivo = (troca: Record<string, unknown> = {}): Record<string, unknown> => ({
  format: 0.3,
  resolution: { map_origin: ORIGEM, map_size: { x: 100, y: 80 }, pixels_per_grid: PX_DO_ARQUIVO },
  line_of_sight: [
    [ponto(0, 0), ponto(20, 0), ponto(20, 10), ponto(0, 10), ponto(0, 0)],
    [ponto(10, 0), ponto(10, 10)],
    [ponto(-5, 40), ponto(5, 40)],
  ],
  portals: [
    { position: ponto(10, 5), bounds: [ponto(10, 4), ponto(10, 6)], rotation: 1.57, closed: true, freestanding: false },
    { position: ponto(15, 10), bounds: [ponto(14, 10), ponto(16, 10)], rotation: 0, closed: false, freestanding: false },
    { position: ponto(1, 1), bounds: [ponto(1, 1)], closed: true },
  ],
  lights: [{ position: ponto(15, 5), range: 4, intensity: 1, color: 'ffeccd8b', shadows: true }],
  image: PNG,
  ...troca,
})

async function importar(conteudo: unknown, nome = 'Casa do moleiro.dd2vtt') {
  disco.clear()
  pastas.clear()
  escolhido = `C:/baixados/${nome}`
  disco.set(escolhido, typeof conteudo === 'string' ? conteudo : JSON.stringify(conteudo))
  return importarUvtt()
}

beforeEach(() => {
  tamanho = null
  vi.stubGlobal('createImageBitmap', async () => ({ width: 100 * PX_DO_ARQUIVO, height: 80 * PX_DO_ARQUIVO }))
  const criar = document.createElement.bind(document)
  vi.spyOn(document, 'createElement').mockImplementation((tag: string) => {
    const el = criar(tag)
    if (el instanceof HTMLCanvasElement) {
      Object.assign(el, { getContext: () => ({ drawImage: () => undefined }), toBlob: (pronto: BlobCallback) => pronto(new Blob(['webp'])) })
    }
    return el
  })
})
afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('importar mapa pronto', () => {
  it('põe parede, porta, janela e luz no lugar, e a jogadora só passa o olho pela porta aberta', async () => {
    const importado = await importar(arquivo())
    if (importado === null || !importado.ok) throw new Error(`esperava o mapa: ${JSON.stringify(importado)}`)
    expect(importado.resumo).toBe('Mapa importado: 100 × 80 casas, 8 paredes, 1 porta, 1 janela, 1 luz. 1 peça torta ficou de fora.')

    const gravado = disco.get(importado.caminho)
    if (typeof gravado !== 'string') throw new Error('esperava o map.json no disco')
    const mapa = deserializeMap(gravado)
    expect(mapa).toMatchObject({ name: 'Casa do moleiro', width: 100, height: 80, grid: CASA, offFloor: 'free', floor: [], fundoDoJogador: { ligado: true } })
    expect(mapa.background.type).toBe('image')
    expect(disco.has(mapa.background.src)).toBe(true)

    // A parede do meio (x = 10 casas) parou nas beiras do vão, e a porta ocupa o vão.
    const noMeio = mapa.walls.filter((w) => w.x1 === 10 * CASA && w.x2 === 10 * CASA)
    expect(noMeio.map((w) => [w.y1 / CASA, w.y2 / CASA, w.door?.open ?? null]).sort()).toEqual([[0, 4, null], [4, 6, false], [6, 10, null]])
    expect(mapa.walls.filter((w) => w.janela === true).map((w) => [w.x1 / CASA, w.x2 / CASA, w.blocksMove])).toEqual([[14, 16, true]])
    // A que saía do mapa foi cortada na beira.
    expect(mapa.walls.filter((w) => w.y1 === 40 * CASA).map((w) => [w.x1, w.x2])).toEqual([[0, 5 * CASA]])
    expect(mapa.lights).toEqual([expect.objectContaining({ x: 15 * CASA, y: 5 * CASA, radius: 4 * CASA, color: '#eccd8b' })])

    const ana: Token = { id: 'ana', characterId: null, name: 'Ana', x: 5 * CASA, y: 5 * CASA, size: 1, image: null }
    const alemDaPorta = { x: 13 * CASA, y: 5 * CASA }
    const ve = (m: MapData) => filterMapForPlayer({ ...m, tokens: [ana] }, 'p1', { p1: ['ana'] }, 20 * CASA).vision.some((anel) => pointInRing(alemDaPorta, anel))
    const abrir = (m: MapData): MapData => ({ ...m, walls: m.walls.map((w) => (w.door === null ? w : { ...w, door: { ...w.door, open: true } })) })
    expect([ve(mapa), ve(abrir(mapa))]).toEqual([false, true])
  })

  it('arquivo quebrado diz o que há de errado e não deixa pasta', async () => {
    const resolucao = { map_origin: ORIGEM, map_size: { x: 100, y: 80 }, pixels_per_grid: PX_DO_ARQUIVO }
    const erros: unknown[] = []
    const tentar = async (conteudo: unknown) => {
      const r = await importar(conteudo)
      erros.push(r === null || r.ok ? r : r.erro)
      expect([...pastas]).toEqual([])
      expect(disco.size).toBe(1)
    }
    await tentar('{"resolution": {')
    await tentar(arquivo({ resolution: { pixels_per_grid: 70 } }))
    await tentar(arquivo({ resolution: { ...resolucao, pixels_per_grid: 0 } }))
    await tentar(arquivo({ resolution: { ...resolucao, map_size: { x: 900, y: 700 } } }))
    await tentar(arquivo({ image: '' }))
    await tentar(arquivo({ image: btoa('GIF89a nada disso') }))
    vi.stubGlobal('createImageBitmap', async () => Promise.reject(new DOMException('The source image could not be decoded.', 'InvalidStateError')))
    await tentar(arquivo())
    tamanho = 260 * 1024 * 1024
    await tentar(arquivo())
    expect(erros).toEqual([
      'Este arquivo não é um mapa .dd2vtt nem .uvtt: não deu para ler o conteúdo.',
      'Falta o tamanho do mapa neste arquivo.',
      'O tamanho da grade deste arquivo está torto.',
      'Este mapa tem 900 × 700 casas. O limite é 500 de cada lado.',
      'Este arquivo não traz a imagem do mapa. Exporte de novo com a imagem dentro.',
      'A imagem deste arquivo não é PNG, JPG nem WebP.',
      'A imagem deste arquivo está estragada e não abre. Exporte o mapa de novo.',
      'Este arquivo tem 260 MB. O limite é 200 MB.',
    ])
  })
})
