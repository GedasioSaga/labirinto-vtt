/**
 * O GUARDA FALA EM BALÃO (28/12/2026): estranha, corre e alcança, cada frase uma vez, na ordem, e o balão some sozinho. O
 * relógio é o da mesa (`vidaStore`), com a Furtividade ligada; o recorte é o que cada jogadora recebe.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Token } from '../types/map'
import type { VidaDaFicha } from '../types/mapa/vida'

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

const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useVidaStore } = await import('./vidaStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { filterMapForPlayer } = await import('../lib/fogFilter')

const GRID = 50
const TIQUE_MS = 200

const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })

/** O Tomé olha para a Cris, a 5 casas dele, num pátio sem nada no meio. */
function patio(vida: VidaDaFicha): MapData {
  return {
    ...createEmptyMap('m', 'Pátio', 20, 10, GRID),
    tokens: [ficha('tome', 125, 225, { npc: true, vida: { jeito: 'guarda', ...vida } }), ficha('cris', 375, 225)],
    vidaDaCena: { furtividade: { ligada: true } },
  }
}

/** A Cris vai e volta uma casa, à vista dele, até ele correr: a ficha parada quase não enche a suspeita. */
function andarDaCris(tique: number): void {
  if (['corre', 'alcancou'].includes(fase() ?? '')) return
  useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: m.tokens.map((t) => (t.id === 'cris' ? { ...t, x: tique % 2 === 0 ? 375 : 325 } : t)) }))
}

const fase = () => useVidaStore.getState().fichas.get('tome')?.guarda?.fase
const tome = () => useMapStore.getState().map.tokens.find((t) => t.id === 'tome')

/** A mesa por `ms`: a fala do Tomé a cada mudança (`null` = calado) e a fase em que ele terminou. */
function mesaPor(vida: VidaDaFicha, ms: number): { falas: (string | null)[]; causas: Set<string | undefined>; fase: string | undefined } {
  useMapStore.getState().loadMap(patio(vida))
  useVidaStore.getState().definirFichasDosJogadores(new Set(['cris']))
  const falas: (string | null)[] = []
  const causas = new Set<string | undefined>()
  for (let t = 0; t < ms; t += TIQUE_MS) {
    andarDaCris(t / TIQUE_MS)
    vi.advanceTimersByTime(TIQUE_MS)
    const fala = tome()?.fala ?? null
    if (fala !== (falas.at(-1) ?? null)) falas.push(fala)
    const por = tome()?.falaPor
    if (fala !== null) causas.add(por?.tipo === 'ficha' ? por.tokenId : por?.tipo)
  }
  return { falas, causas, fase: fase() }
}

describe('o guarda fala em balão', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAdventureStore.getState().reset()
    useVidaStore.getState().reset()
  })
  afterEach(() => {
    // Sem vida em cena nenhuma o relógio desliga ainda no relógio falso; ligado, o próximo teste herdaria um que não anda.
    useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, GRID))
    useVidaStore.getState().reset()
    vi.useRealTimers()
  })

  it('estranha, corre e alcança: cada frase uma vez, na ordem, e o balão some; vazia não sai, e sem falas ele fica calado', () => {
    const deFabrica = mesaPor({ falas: { ligada: true } }, 40_000)
    expect(deFabrica.falas.filter((f) => f !== null)).toEqual(['Quem está aí?', 'Parado aí!', 'Te peguei!'])
    expect(deFabrica.falas.at(-1)).toBeNull()
    expect(deFabrica.fase).toBe('alcancou')
    expect([...deFabrica.causas], 'a fala diz de quem é a causa').toEqual(['cris'])
    expect(tome(), 'calado, a causa sai junto').not.toHaveProperty('falaPor')
    expect(useMapStore.getState().past, 'fora do Ctrl+Z').toHaveLength(0)

    useVidaStore.getState().reset()
    const doMestre = mesaPor({ falas: { ligada: true, estranha: 'Alto lá!', corre: '' } }, 40_000)
    expect(doMestre.falas.filter((f) => f !== null)).toEqual(['Alto lá!', 'Te peguei!'])

    for (const vida of [{}, { falas: { ligada: false, corre: 'Volte aqui!' } }]) {
      useVidaStore.getState().reset()
      const calado = mesaPor(vida, 40_000)
      expect(calado.fase).toBe('alcancou')
      expect(calado.falas).toEqual([])
    }
  })

  it('a dona da ficha vista lê; quem vê só o guarda recebe o guarda calado; quem não vê o guarda não recebe nada', () => {
    const guarda = ficha('tome', 250, 250, { npc: true, fala: 'Parado aí!', falaPor: { tipo: 'ficha', tokenId: 'cris' }, vida: { jeito: 'guarda', falas: { ligada: true, corre: 'FRASE_DA_FICHA' } } })
    const map: MapData = { ...createEmptyMap('m', 'Pátio', 20, 10, GRID), tokens: [guarda, ficha('cris', 450, 250), ficha('ana', 100, 250), ficha('bia', 950, 250)] }
    const donas = { pCris: ['cris'], pAna: ['ana'], pBia: ['bia'] }
    const vistaDe = (quem: string) => filterMapForPlayer(map, quem, donas, 300)
    const guardaNa = (quem: string) => vistaDe(quem).map.tokens.find((t) => t.id === 'tome')
    expect(guardaNa('pCris')?.fala).toBe('Parado aí!')
    expect(guardaNa('pAna'), 'a Ana vê o guarda').toBeDefined()
    expect(guardaNa('pAna'), 'e não vê quem ele viu').not.toHaveProperty('fala')
    expect(guardaNa('pBia')).toBeUndefined()
    // A mesa sem fala nenhuma manda à Ana e à Bia exatamente o mesmo.
    const { fala: _fala, falaPor: _causa, ...calado } = guarda
    const semFala: MapData = { ...map, tokens: map.tokens.map((t) => (t.id === 'tome' ? calado : t)) }
    for (const quem of ['pAna', 'pBia']) expect(JSON.stringify(vistaDe(quem).map)).toBe(JSON.stringify(filterMapForPlayer(semFala, quem, donas, 300).map))
    for (const quem of Object.keys(donas)) {
      const fio = JSON.stringify(vistaDe(quem))
      expect(fio).not.toContain('falaPor')
      expect(fio).not.toContain('FRASE_DA_FICHA')
    }
  })

  it('o barulho que ele vai ver também o faz falar: lê quem vê o guarda e ouviu; o que ninguém ouviu só o mestre lê, sem gastar a frase', () => {
    const donas = { pCris: ['cris'], pDuda: ['duda'] }
    // As duas veem o guarda. Os olhos dele não têm a quem estranhar: só o barulho o chama.
    const abrir = (vida: VidaDaFicha) => {
      useVidaStore.getState().reset()
      const map = patio(vida)
      useMapStore.getState().loadMap({ ...map, tokens: [...map.tokens, ficha('duda', 125, 375)] })
      useVidaStore.getState().definirFichasDosJogadores(new Set())
      vi.advanceTimersByTime(2 * TIQUE_MS)
    }
    const barulho = (jogadoresQueOuviram: string[]) => {
      useVidaStore.getState().barulho({ x: 475, y: 225 }, { alcance: 17, jogadoresQueOuviram, modo: 'ouvem' })
      vi.advanceTimersByTime(2 * TIQUE_MS)
    }
    const vistaDe = (quem: string) => filterMapForPlayer(useMapStore.getState().map, quem, donas, 300)
    const le = (quem: string) => {
      const guarda = vistaDe(quem).map.tokens.find((t) => t.id === 'tome')
      return guarda === undefined ? 'sem o guarda' : (guarda.fala ?? 'calado')
    }

    abrir({ falas: { ligada: true } })
    barulho([])
    expect(tome()?.fala, 'o mestre lê').toBe('Quem está aí?')
    expect([le('pCris'), le('pDuda')], 'ninguém na mesa ouviu').toEqual(['calado', 'calado'])
    barulho(['pCris'])
    expect([le('pCris'), le('pDuda')], 'a Cris ouviu este; a Duda não').toEqual(['Quem está aí?', 'calado'])
    expect(JSON.stringify(vistaDe('pCris'))).not.toContain('ouviram')
    vi.advanceTimersByTime(6000)
    expect(tome()).not.toHaveProperty('fala')
    expect(tome(), 'o balão some, com a causa').not.toHaveProperty('falaPor')

    abrir({ falas: { ligada: true, estranha: '' } })
    barulho(['pCris'])
    expect(useVidaStore.getState().fichas.get('tome')?.vaiVer, 'ele vai ver').toBeDefined()
    expect(tome(), 'e, com a frase vazia, calado').not.toHaveProperty('fala')
  })
})
