/**
 * O TREM NA MÃO DO MESTRE (28/12/2026, `stores/arrastarOTrem.ts`): arrastado pela linha, ele leva quem vai nele, volta inteiro num Ctrl+Z e
 * não entra em cima de outro. E a criatura grande debaixo do trem que para sai do trilho quando há campo livre ao lado.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { MapData, Token } from '../types/map'
import type { Trem } from '../types/mapa/trens'

vi.mock('@tauri-apps/plugin-fs', () => ({ exists: vi.fn(async () => false), readDir: vi.fn(async () => []), readTextFile: vi.fn(async () => '') }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p) }))

const { useMapStore } = await import('./mapStore')
const { TIQUE_DO_TREM_MS, useTrensStore, chaveDoTrem, quemVaiNoTrem } = await import('./trensStore')
const { pegarOTrem, preverOTrem, soltarOTrem } = await import('./arrastarOTrem')
const { createEmptyMap } = await import('../lib/mapFactory')
const { tremDoMapa } = await import('../regras/ferrovia/naCena')

const G = 50
/** No meio da casa: ali a criatura de três casas precisa andar quatro para sair do trilho. */
const Y = 20.5 * G
const trem = (id: string, pos: number, extra: Partial<Trem> = {}): Trem => ({ id, trilho: 'l', pos, sentido: 1, velocidade: 6, vagoes: [{ id: `${id}_a`, tipo: 'diesel' }, { id: `${id}_b`, tipo: 'minerio' }], ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null, ...extra })
/** Uma linha reta de 118 casas, com o túnel entre as casas 80 e 110. */
const patio = (trens: Trem[], tokens: Token[]): MapData => ({
  ...createEmptyMap('m', 'Pátio', 120, 40, G),
  trilhos: [{ id: 'l', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 119 }, (_, i) => ({ x: (i + 1) * G, y: Y })), trechos: [{ jeito: 'tunel', de: 80, ate: 110 }] }],
  trens,
  tokens,
})
const mapa = (): MapData => useMapStore.getState().map
const tiques = (n: number): void => void vi.advanceTimersByTime(n * TIQUE_DO_TREM_MS)
const vivo = (id: string) => {
  const este = useTrensStore.getState().trens.get(chaveDoTrem('', id))
  if (este === undefined) throw new Error(`o trem ${id} não abriu`)
  return este
}
function abrir(map: MapData): void {
  useTrensStore.getState().reset()
  useMapStore.getState().loadMap(map)
  tiques(1)
}
const daFicha = (id: string): Token | undefined => mapa().tokens.find((t) => t.id === id)
/** Pega o trem pelo meio da locomotiva e o solta `casas` adiante. */
function arrastar(id: string, casas: number) {
  const { x, y } = vivo(id).carros[0]
  const naMao = pegarOTrem(id, { x, y })
  if (naMao === null) throw new Error('não pegou')
  const ate = { x: x + casas * G, y: y + 2 * G }
  return { previa: preverOTrem(naMao, ate), porque: soltarOTrem(naMao, ate) }
}

describe('o trem arrastado pelo mestre', () => {
  beforeEach(() => vi.useFakeTimers({ now: 1_000_000 }))
  afterEach(() => {
    useMapStore.getState().loadMap(createEmptyMap('vazio', 'Vazio', 10, 10, G))
    useTrensStore.getState().reset()
    vi.useRealTimers()
  })

  it('leva quem vai nele no mesmo lugar do vagão, volta num Ctrl+Z e não entra em outro trem; e a criatura grande sai do trilho', () => {
    const carro = tremDoMapa(patio([trem('t', 30)], []), trem('t', 30))?.carros[1]
    if (carro === undefined) throw new Error('sem vagão')
    abrir(patio([trem('t', 30), trem('u', 60)], [ficha('ana', carro.x + 0.7 * G, carro.y + 0.4 * G), ficha('longe', 30 * G, 30 * G)]))
    const antes = mapa()
    const noCarro = () => quemVaiNoTrem(vivo('t'), mapa().tokens)
    const [lugar] = noCarro()
    expect(lugar?.tokenId).toBe('ana')

    // Dez casas adiante: a prévia não mexe no mapa, e ao soltar a Ana está no mesmo ponto do mesmo vagão.
    const foi = arrastar('t', 10)
    expect(foi.porque).toBeNull()
    expect(foi.previa?.cabe).toBe(true)
    tiques(2)
    expect(mapa().trens?.[0]?.pos).toBeCloseTo(40, 1)
    expect(vivo('t').carros[0].x - carro.x).toBeGreaterThan(10 * G)
    expect((daFicha('ana')?.x ?? 0) - (carro.x + 0.7 * G)).toBeCloseTo(10 * G, 0)
    expect(noCarro()[0]).toEqual({ ...lugar, frente: expect.closeTo(lugar?.frente ?? 0, 3), lado: expect.closeTo(lugar?.lado ?? 0, 3) })
    expect(daFicha('longe')).toEqual(antes.tokens[1])
    useMapStore.getState().undo()
    tiques(2)
    expect([mapa().trens, mapa().tokens]).toEqual([antes.trens, antes.tokens])
    expect(vivo('t').carros[1].x).toBeCloseTo(carro.x, 3)

    // Em cima do outro trem não entra, e nada vira passo do desfazer. Solto no mesmo lugar, também não.
    const passos = useMapStore.getState().past.length
    const emCima = arrastar('t', 28)
    expect([emCima.previa?.cabe, emCima.porque?.tipo]).toEqual([false, 'ocupada'])
    expect(arrastar('t', 0).porque).toBeNull()
    expect([mapa().trens, mapa().tokens, useMapStore.getState().past.length]).toEqual([antes.trens, antes.tokens, passos])

    // Para dentro do túnel, a passageira leva a marca dele; para fora, perde.
    abrir(patio([trem('t', 30)], [ficha('ana', carro.x, carro.y)]))
    arrastar('t', 68)
    expect(daFicha('ana')?.noTunel).toBe('t')
    arrastar('t', -60)
    expect(daFicha('ana')?.noTunel).toBeUndefined()

    // A criatura de três casas no trilho, com campo livre dos dois lados: oculta, o trem passa por ela, para em cima e ela sai para o lado.
    const irEParar = (tokens: Token[]): void => {
      abrir(patio([trem('t', 30)], tokens))
      useTrensStore.getState().acelerar('t')
      useTrensStore.getState().acelerar('t')
      for (let i = 0; i < 200 && vivo('t').carros[0].x < 52 * G; i += 1) tiques(1)
      useTrensStore.getState().frear('t')
      useTrensStore.getState().frear('t')
      tiques(30)
      expect(vivo('t').estado.v).toBe(0)
    }
    irEParar([])
    const [loco] = vivo('t').carros
    const daFrente = loco.x + loco.comprimento / 2
    const doVao = loco.x - loco.comprimento / 2 - G / 2
    // O guarda oculto encosta no lado do trem, sem nada do corpo debaixo dele: esse fica.
    const guarda = ficha('guarda', loco.x, Y + loco.largura / 2 + 0.4 * G, { hidden: true })
    const casos: [string, number, number][] = [
      ['debaixo do vagão', loco.x + 2 * G, 3],
      ['no vão entre dois vagões', doVao, 3],
      ['no vão, a de uma casa', doVao, 1],
      ['com o corpo debaixo da frente', daFrente + 1.1 * G, 3],
    ]
    for (const [onde, x, size] of casos) {
      irEParar([ficha('ogro', x, Y, { size, hidden: true }), guarda])
      expect.soft(quemVaiNoTrem(vivo('t'), mapa().tokens), onde).toEqual([])
      expect.soft(Math.abs((daFicha('ogro')?.y ?? Y) - Y), onde).toBeGreaterThanOrEqual((1.5 + size / 2) * G)
      expect.soft(daFicha('guarda'), onde).toEqual(guarda)
    }
  })
})
