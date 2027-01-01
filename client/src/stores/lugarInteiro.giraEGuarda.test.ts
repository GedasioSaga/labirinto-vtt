/**
 * O LUGAR PRONTO PELA STORE: a base e a megaestrutura refeitas e giradas guardando o que o mestre mexeu, e a gente de um lugar que anda, gira, se copia e
 * volta no Ctrl+Z junto com ele. A conta peça a peça é de `regras/lugares/guardando/guardando.test.ts`.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Figurante } from '../lib/vida/tipos'
import type { MapData, Prop } from '../types/map'
import type { EscolhasDoLugar } from '../types/mapa/lugares'
import type { EscolhasDaBase } from '../types/mapa/marinha'
import type { EscolhasDaMega } from '../types/mapa/megaestruturas'

vi.mock('@tauri-apps/plugin-fs', () => ({
  writeTextFile: vi.fn(async () => undefined), rename: vi.fn(async () => undefined), mkdir: vi.fn(async () => undefined), exists: vi.fn(async () => false), readDir: vi.fn(async () => []),
  stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(async () => undefined), copyFile: vi.fn(async () => undefined), readTextFile: vi.fn(async () => { throw new Error('sem disco neste teste') }),
}))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (caminho: string) => caminho.slice(0, caminho.lastIndexOf('/'))) }))

const { useAdventureStore } = await import('./adventureStore')
const { useMapStore } = await import('./mapStore')
const { useVidaStore } = await import('./vidaStore')
const { escolhasDaBase } = await import('./ferramentaDaMarinha')
const { escolhasDaMega } = await import('./ferramentaDasMegas')
const { createEmptyMap } = await import('../lib/mapFactory')
const { deserializeMap, serializeMap } = await import('../lib/mapFile')
const { ESCOLHAS_DE_FABRICA } = await import('../regras/marinha/escolhas')
const { baseDeNovo } = await import('../regras/marinha/guardando')
const { plantaDaBase } = await import('../regras/marinha/planta')
const { comOTipoDeMega, MEGA_DE_FABRICA } = await import('../regras/megaestruturas/escolhas')
const { megaDeNovo } = await import('../regras/megaestruturas/guardando')
const { plantaDaMega } = await import('../regras/megaestruturas/planta')

const G = 50
const store = () => useMapStore.getState()
const mapa = (): MapData => store().map
function feito<T extends object>(volta: T | string | null): T {
  if (volta === null || typeof volta === 'string') throw new Error(`não fez: ${volta ?? 'nada'}`)
  return volta
}

interface Terreno {
  readonly id: string
  readonly x: number
  readonly y: number
  readonly largura: number
  readonly altura: number
}
interface Obra extends Terreno {
  readonly placa?: string
  readonly pecas: readonly { readonly tipo: string; readonly id: string }[]
}
type Ponto = { readonly x: number; readonly y: number }
/** Onde vai parar um ponto do lugar num quarto de volta. */
function girado(p: Ponto, era: Terreno, ficou: Terreno): Ponto {
  const [de, para] = [era, ficou].map((t) => ({ x: t.x + t.largura / 2, y: t.y + t.altura / 2 }))
  return { x: para.x - (p.y - de.y), y: para.y + (p.x - de.x) }
}
const longe = (a: Ponto, b: Ponto): number => Math.hypot(a.x - b.x, a.y - b.y)

const BASE: EscolhasDaBase = { ...ESCOLHAS_DE_FABRICA, tipo: 'simples', jeito: 'vigia', entorno: 'terra', semente: 77 }
const MEGA: EscolhasDaMega = { ...comOTipoDeMega(MEGA_DE_FABRICA, 'torreFabrica'), tamanho: 'pequena', semente: 77 }
const daLista = <T extends { readonly id: string }>(lista: readonly T[] | undefined, id: string): T => feito(lista?.find((o) => o.id === id) ?? null)
interface Jeito {
  readonly por: () => Obra
  readonly refazer: (id: string, muda: { readonly semente?: number; readonly entrada?: 1; readonly maior?: true }) => Obra
  readonly mexida: (id: string) => boolean
}
const OBRAS: Readonly<Record<'base' | 'mega', Jeito>> = {
  base: {
    por: () => feito(store().porBase(BASE, plantaDaBase(BASE), { x: 60 * G, y: 60 * G }, '')).base,
    refazer: (id, { maior, ...muda }) => {
      const base = daLista(mapa().basesDaMarinha, id)
      const era = escolhasDaBase(base)
      const agora: EscolhasDaBase = { ...era, ...muda, ...(maior === undefined ? {} : { tamanho: 'maior' }) }
      return feito(store().refazerBase(id, agora, plantaDaBase(agora), undefined, false, baseDeNovo(mapa(), base, plantaDaBase(era)))).base
    },
    mexida: (id) => store().baseMexida(id),
  },
  mega: {
    por: () => feito(store().porMega(MEGA, plantaDaMega(MEGA), { x: 60 * G, y: 60 * G }, '')).mega,
    refazer: (id, { maior, ...muda }) => {
      const mega = daLista(mapa().megaestruturas, id)
      const era = escolhasDaMega(mega)
      const agora: EscolhasDaMega = { ...era, ...muda, ...(maior === undefined ? {} : { tamanho: 'media' }) }
      return feito(store().refazerMega(id, agora, plantaDaMega(agora), undefined, false, megaDeNovo(mapa(), mega, plantaDaMega(era)))).mega
    },
    mexida: (id) => store().megaMexida(id),
  },
}

const gente = (): readonly Figurante[] => [...useVidaStore.getState().gente.values()].flat()
const daArea = (ids: ReadonlySet<string>): readonly Figurante[] => gente().filter((f) => ids.has(f.area))

describe('o lugar inteiro refeito, girado e levado', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    useAdventureStore.getState().reset()
    useVidaStore.getState().reset()
    store().loadMap(createEmptyMap('m', 'Mapa', 160, 160, G))
  })
  afterEach(() => {
    store().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
    useVidaStore.getState().reset()
    vi.useRealTimers()
  })

  // as const: os nomes da tabela acima.
  it.each(['base', 'mega'] as const)('%s: outro arranjo, outro tamanho e um quarto de volta; o puxado fica, o apagado não volta, e a intocada não conta como mexida', (qual) => {
    const { por, refazer, mexida } = OBRAS[qual]
    const { id } = por()
    const nova = refazer(id, { semente: 78 })
    expect(mexida(id), 'intocada, ela continua intocada').toBe(false)
    const soltos = nova.pecas.filter((p) => p.tipo === 'objeto' && p.id !== nova.placa)
    const [puxado, apagado] = [soltos[0].id, soltos[soltos.length - 1].id]
    const dele = (): Prop => daLista(mapa().props, puxado)
    store().moveProp(puxado, dele().x + 15, dele().y)
    store().loadMap({ ...mapa(), props: mapa().props.filter((p) => p.id !== apagado) })
    // as const: as mudanças que o painel oferece.
    for (const muda of [{ semente: 79 }, { semente: 4321 }, { maior: true }, { entrada: 1 }] as const) {
      const [era, estava] = [daLista<Terreno>(qual === 'base' ? mapa().basesDaMarinha : mapa().megaestruturas, id), dele()]
      const ficou = refazer(id, muda)
      const rotulo = JSON.stringify(muda)
      expect(dele().x >= ficou.x && dele().x <= ficou.x + ficou.largura && dele().y >= ficou.y && dele().y <= ficou.y + ficou.altura, `${rotulo}: o puxado está no terreno`).toBe(true)
      expect(mapa().props.some((p) => p.id === apagado), `${rotulo}: o apagado não volta`).toBe(false)
      expect(mexida(id), `${rotulo}: continua contando como mexida`).toBe(true)
      if ('entrada' in muda) expect(longe(dele(), girado(estava, era, ficou)), 'girado junto com ela').toBeLessThan(1)
      store().loadMap(deserializeMap(serializeMap(mapa())))
    }
  })

  it('os figurantes do circo vão junto ao levar, ao girar e ao copiar, e o Ctrl+Z os traz de volta; girar não muda o que conta como mexido', () => {
    const escolhas: EscolhasDoLugar = { tipo: 'circo', tamanho: 'medio', cor: 'vinho', entrada: 0, gente: 'cheia', semente: 7 }
    const { lugar } = feito(store().porLugar(escolhas, { x: 50 * G, y: 50 * G }))
    const { id } = lugar
    const circo = () => daLista(mapa().lugares, id)
    const solto = feito(lugar.pecas.find((p) => p.tipo === 'objeto' && p.id !== lugar.placa) ?? null)
    const prop = daLista<Prop>(mapa().props, solto.id)
    store().moveProp(prop.id, prop.x + 15, prop.y)
    vi.advanceTimersByTime(4000)
    const areas = new Set(circo().pecas.filter((p) => p.tipo === 'gente').map((p) => p.id))
    const antes = daArea(areas)
    expect(antes.length, 'o circo tem gente').toBeGreaterThan(3)
    /** O mais longe que alguém ficou de onde devia estar, em px. */
    const erro = (agora: readonly Figurante[], onde: (f: Figurante) => Ponto): number => Math.max(...antes.map((f, i) => longe(agora[i] ?? { x: Infinity, y: Infinity }, onde(f))))
    const mexidas = store().pecasMexidas(id)
    expect(mexidas).toBe(1)

    expect(store().levarInteiro({ qual: 'lugar', id }, { dx: 30, dy: 4 }, false)).toBe('foi')
    const levou = (f: Figurante): Ponto => ({ x: f.x + 30 * G, y: f.y + 4 * G })
    expect([erro(daArea(areas), levou), store().pecasMexidas(id)], 'levado').toEqual([0, mexidas])
    store().undo()
    expect(erro(daArea(areas), (f) => f), 'de volta no Ctrl+Z').toBeLessThan(0.01)

    const era = circo()
    const virado = feito(store().refazerLugar(id, { entrada: 1 }, undefined, false, 'guardando')).lugar
    expect(erro(daArea(areas), (f) => girado(f, era, virado)), 'girado').toBeLessThan(1)
    expect([store().pecasMexidas(id), longe(daLista<Prop>(mapa().props, solto.id), girado({ x: prop.x + 15, y: prop.y }, era, virado)) < 1], 'o que ele mexeu girou junto, e só isso conta').toEqual([mexidas, true])
    store().undo()

    const copia = feito(store().copiarInteiro({ qual: 'lugar', id }, { dx: 50, dy: 0 }))
    const novas = new Set(daLista(mapa().lugares, copia.id).pecas.filter((p) => p.tipo === 'gente').map((p) => p.id))
    expect(daArea(novas), 'a cópia já tem a gente dela').toHaveLength(antes.length)
    expect([erro(daArea(novas), (f) => ({ x: f.x + 50 * G, y: f.y })) < 0.01, erro(daArea(areas), (f) => f) < 0.01], 'cada um no mesmo ponto, e os do primeiro não saem').toEqual([true, true])
    store().undo()
    expect(gente().length, 'sem a cópia, a gente dela sai').toBe(antes.length)
  })
})
