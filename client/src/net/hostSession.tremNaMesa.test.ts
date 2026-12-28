/**
 * O TREM NA TELA DA MESA (28/12/2026): a TV recebe os vagões pela vista do grupo. O trem que o grupo não vê não muda nada no fio dela,
 * nem a contagem: a mesa com ele e a mesa sem ele mandam as mesmas mensagens.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { posicionar } from '../regras/ferrovia/composicao'
import { comAParteAVista, quemEstaEmCima, type TremNaCena } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import type { MapData, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { createHostSession, type HostWorld, tableSceneKey } from './hostSession'
import type { HostMessage } from './protocol'

const G = 50
const CODIGO = 'TV12AB'
const CHAVE = 'chave-da-tv'
const linha = (extra: Partial<Trilho> = {}): Trilho => ({ id: 'linha_do_norte', nome: 'Rota do porto velho', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 64 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })), ...extra })
const TUNEL: Pick<Trilho, 'trechos'> = { trechos: [{ jeito: 'tunel', de: 21, ate: 45 }] }
const TREM: Trem = {
  id: 'trem_do_cobre',
  nome: 'Expresso da mina',
  trilho: 'linha_do_norte',
  pos: 0,
  sentido: 1,
  velocidade: 6,
  vagoes: [{ id: 'v_loco', tipo: 'diesel' }, { id: 'v_fechado', tipo: 'fechado' }],
}
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })
const mapa = (trilho: Trilho, fichas: Token[], extra: Partial<MapData> = {}): MapData => ({ ...createEmptyMap('m', 'Mapa', 70, 20, G), trilhos: [trilho], tokens: fichas, ...extra })
const anda = (de: number, ate: number): number[] => Array.from({ length: Math.round((ate - de) / 1.2) }, (_, i) => de + i * 1.2)

/** O trem com o truque da frente a `s` casas do começo da linha. */
function tremEm(map: MapData, s: number, trem: Trem): TremNaCena {
  const percurso = percursoDoTrem(map.trilhos, trem.trilho, G)
  if (percurso === null) throw new Error('sem percurso')
  const parado = { trem, piso: 0, andando: true, quando: Math.round(s * 1000), carros: comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s * G, 1, G)) }
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, G) }
}

interface Mesa {
  map: MapData
  /** Onde o trem está a cada tique, em casas; ausente = a mesa sem trem. */
  passos?: readonly number[]
  trem?: Trem
  /** A cena de trás: é lá que está a ficha do grupo. */
  longe?: MapData
}

/** O que cada conexão recebe, e o que recebe a segunda TV, que entra só no fim. */
function mesa({ map, passos, trem = TREM, longe }: Mesa) {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 400, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: () => 0.5, tableKey: CHAVE })
  const mundo = (casa?: number): HostWorld => ({
    open: { sceneId: 'c1', name: 'Pátio', map: casa === undefined ? map : { ...map, trens: [{ ...trem, pos: casa }] }, ...(casa === undefined ? {} : { trens: [tremEm(map, casa, trem)] }) },
    background: longe === undefined ? [] : [{ sceneId: 'c2', name: 'Longe', map: longe }],
  })
  const primeiro = passos?.[0]
  const [entrada] = s.handleMessage('ana', { type: 'join', code: CODIGO, name: 'Ana' }, mundo(primeiro)).outbound
  if (entrada?.msg.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrada.msg.playerId, 'ana')
  s.setTableScene(tableSceneKey(mundo().open))
  const tv = { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE } as const
  const saiu = [...s.handleMessage('tv', tv, mundo(primeiro)).outbound, ...s.broadcast(mundo(primeiro)).outbound]
  for (const casa of passos ?? []) {
    agora += 200
    saiu.push(...s.tremAndou(mundo(casa)).outbound, ...s.tremApitou(mundo(casa), 'c1', trem.id, true).outbound)
  }
  const ultimo = mundo(passos?.at(-1))
  saiu.push(...s.broadcast(ultimo).outbound)
  const de = (clientId: string): HostMessage[] => saiu.filter((o) => o.clientId === clientId).map((o) => o.msg)
  return { tv: de('tv'), ana: de('ana'), tarde: s.handleMessage('tv2', tv, ultimo).outbound.map((o) => o.msg) }
}

const vistas = (fio: readonly HostMessage[]) => fio.flatMap((m) => (m.type === 'trem.vista' ? [m] : []))

describe('o trem para quem está à mesa', () => {
  it('a TV recebe só o vagão que o grupo vê; o que ele não vê não deixa sinal nenhum nela', () => {
    const naLinha = ficha('ana', 20, 9)
    const escondidos: Record<string, Mesa> = {
      'o trem oculto': { map: mapa(linha(), [naLinha]), passos: anda(18, 40), trem: { ...TREM, secret: true } },
      'dentro do túnel': { map: mapa(linha(TUNEL), [ficha('ana', 34, 9)]), passos: anda(42, 44) },
      'na linha oculta': { map: mapa(linha({ secret: true }), [naLinha]), passos: anda(18, 40) },
      'na zona oculta': { map: mapa(linha(), [naLinha], { concealZones: [{ id: 'z', name: 'Depósito', points: [0, 70].flatMap((x) => [{ x: x * G, y: (x === 0 ? 3 : 8) * G }, { x: x * G, y: (x === 0 ? 8 : 3) * G }]), revealed: false }] }), passos: anda(18, 40) },
      'longe da vista': { map: mapa(linha(), [ficha('ana', 5, 9)]), passos: anda(40, 60) },
      'com o grupo noutra cena': { map: mapa(linha(), []), passos: anda(18, 40), longe: { ...mapa(linha(), [naLinha]), id: 'm2' } },
    }
    for (const [caso, com] of Object.entries(escondidos)) {
      const { tv, tarde } = mesa(com)
      const sem = mesa({ ...com, passos: undefined })
      expect(tv, caso).toEqual(sem.tv)
      expect(tarde, `${caso}, e a TV que entrou depois`).toEqual(sem.tarde)
    }

    // À vista do grupo: os dois vagões, sem nome nem id, sem túnel e sem apito. Quem vai em cima dele vai também na TV.
    const aberta = mesa({ map: mapa(linha(), [naLinha, ficha('bia', 14, 6)]), passos: anda(18, 26) })
    const naTv = vistas(aberta.tv)
    expect(naTv.length).toBeGreaterThan(5)
    expect(Math.max(...naTv.map((m) => m.v.length))).toBe(2)
    expect(naTv.some((m) => m.gente?.some(([id]) => id === 'bia'))).toBe(true)
    expect(vistas(aberta.ana).length).toBeGreaterThan(5)
    const texto = JSON.stringify(naTv)
    for (const segredo of ['Expresso', 'v_loco', TREM.id, 'linha_do_norte', 'tunel']) expect(texto, segredo).not.toContain(segredo)
    expect(aberta.tv.some((m) => m.type === 'trem.apito')).toBe(false)
    // A TV que entra no meio vê o trem na hora, com a cara de cada vagão.
    expect(vistas(aberta.tarde).map((m) => [m.v.length, m.novos?.length])).toEqual([[2, 2]])
    // Na boca do túnel, só o pedaço de fora do vagão que ainda não entrou.
    expect(vistas(mesa({ map: mapa(linha(TUNEL), [naLinha]), passos: [31.5] }).tv).at(-1)?.v.map((v) => v.slice(4, 6))).toEqual([[0, 14]])
  })
})
