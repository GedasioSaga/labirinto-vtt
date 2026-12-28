/**
 * O RELÓGIO DO TREM (28/12/2026, `trensStore.ts`): sem ninguém em cima o mapa não muda a cada tique; com gente, a ficha e o trem são
 * gravados juntos, e nem a pausa, nem o Ctrl+Z, nem gravar e reabrir no meio da viagem deixam alguém para trás.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Token } from '../types/map'
import type { Trem } from '../types/mapa/trens'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { useMapStore } = await import('./mapStore')
const { useBatalhaStore } = await import('./batalhaStore')
const { TIQUE_DO_TREM_MS, useTrensStore, chaveDoTrem } = await import('./trensStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { deserializeMap, serializeMap } = await import('../lib/mapFile')
const { lugarNoTrem } = await import('../regras/ferrovia/quemVai')

const G = 50
const TREM: Trem = {
  id: 't',
  trilho: 'l',
  pos: 24,
  sentido: 1,
  velocidade: 6,
  vagoes: [
    { id: 'a', tipo: 'diesel' },
    { id: 'b', tipo: 'minerio' },
  ],
}
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })

function patio(tokens: Token[], pos = TREM.pos): MapData {
  const volta = Array.from({ length: 100 }, (_, i) => ({ x: (40 + 30 * Math.cos((i / 100) * 2 * Math.PI)) * G, y: (20 + 15 * Math.sin((i / 100) * 2 * Math.PI)) * G }))
  return { ...createEmptyMap('m', 'Pátio', 80, 40, G), trilhos: [{ id: 'l', tipo: 'carga', bitola: 1.4, pontos: volta, fechada: true }], trens: [{ ...TREM, pos }], tokens }
}

const mapa = (): MapData => useMapStore.getState().map
const vivo = () => {
  const trem = useTrensStore.getState().trens.get(chaveDoTrem('', 't'))
  if (trem === undefined) throw new Error('o trem não abriu')
  return trem
}
const tiques = (n: number): void => void vi.advanceTimersByTime(n * TIQUE_DO_TREM_MS)
/** Em que vagão a ficha está, pelos carros de agora. */
const vagaoDe = (id: string): number | undefined => {
  const t = mapa().tokens.find((f) => f.id === id)
  return t === undefined ? undefined : lugarNoTrem(vivo().carros, t, G)?.vagao
}

describe('o relógio do trem', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }))
  afterEach(() => {
    // Sem trem em cena nenhuma o relógio desliga ainda no relógio falso; ligado, o próximo teste herdaria um que não anda.
    useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
    useTrensStore.getState().reset()
    vi.useRealTimers()
  })

  it('o mapa só muda por quem vai em cima, e ninguém fica para trás na pausa, na batalha, no desfazer nem ao reabrir', () => {
    // Vazio: 20 tiques (4 s) andando não tocam no mapa.
    useMapStore.getState().loadMap(patio([ficha('longe', 40, 20)]))
    tiques(1)
    useTrensStore.getState().acelerar('t')
    useTrensStore.getState().acelerar('t')
    const antes = mapa()
    const deOnde = vivo().estado.andou
    tiques(20)
    expect(vivo().estado.andou - deOnde).toBeGreaterThan(6)
    expect(mapa().tokens).toBe(antes.tokens)

    // Com a Bia no vagão de minério: ela vai, no mesmo lugar dele, e o mapa muda no máximo a cada dois tiques.
    useMapStore.getState().loadMap(patio([]))
    tiques(1)
    const { x, y } = vivo().carros[1]
    useMapStore.getState().applyPlayerChange((m) => ({ ...m, tokens: [{ ...ficha('bia', 0, 0), x: x + 30, y }] }))
    let gravadas = 0
    const parar = useMapStore.subscribe((s, p) => {
      if (s.map.tokens !== p.map.tokens) gravadas += 1
    })
    useTrensStore.getState().acelerar('t')
    useTrensStore.getState().acelerar('t')
    tiques(25)
    parar()
    expect(vagaoDe('bia')).toBe(1)
    expect(Math.hypot((mapa().tokens[0]?.x ?? 0) - x, (mapa().tokens[0]?.y ?? 0) - y)).toBeGreaterThan(5 * G)
    expect(gravadas).toBeGreaterThan(8)
    expect(gravadas).toBeLessThanOrEqual(13)

    // A pausa e a batalha param o trem na hora; ao voltar ele arranca, e ela segue nele.
    const pausas: [string, () => void, () => void][] = [
      ['pausa', () => useTrensStore.getState().definirPausadas(new Set(['m'])), () => useTrensStore.getState().definirPausadas(new Set())],
      ['batalha', () => useBatalhaStore.getState().ligar('m'), () => useBatalhaStore.getState().desligar('m')],
    ]
    for (const [nome, parar_, voltar] of pausas) {
      parar_()
      tiques(1)
      const onde = vivo().estado.s
      tiques(10)
      expect(vivo().estado.s, nome).toBe(onde)
      expect(vagaoDe('bia'), nome).toBe(1)
      voltar()
      tiques(10)
      expect(vivo().estado.s, nome).not.toBe(onde)
      expect(vagaoDe('bia'), nome).toBe(1)
    }

    // O mestre põe uma sala no meio da viagem e desfaz: ninguém volta para o trilho.
    useMapStore.getState().mudarTrem('t', (t) => ({ ...t, nome: 'Expresso' }))
    tiques(6)
    useMapStore.getState().undo()
    tiques(6)
    expect(mapa().trens?.[0]?.nome).toBeUndefined()
    expect(vagaoDe('bia')).toBe(1)
    expect(vivo().bordo.map((p) => p.tokenId)).toEqual(['bia'])

    // Gravar e reabrir no meio da viagem.
    const arquivo = deserializeMap(serializeMap(mapa()))
    useTrensStore.getState().reset()
    useMapStore.getState().loadMap(arquivo)
    tiques(1)
    expect(vivo().estado.v).toBe(0)
    expect(vagaoDe('bia')).toBe(1)
  })
})
