import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { comOLugar } from '../regras/lugares/montar'
import { plataformaDaSala } from '../regras/usoDaPlataforma'
import type { MapData, Token } from '../types/map'
import { createHostSession, type HostWorld } from './hostSession'

/**
 * O ELEVADOR DO ARRANHA-CÉU pelo PACOTE REAL, no lugar como a versão publicada o põe (sem sala gravada na plataforma): o painel de cada
 * andar o comanda; a jogadora em cima dele escolhe o andar e vai junto; a do lado o chama; e nada do outro andar chega a quem não está lá.
 */

const CODE = 'AB12CD'
const G = 50

function torre(): MapData {
  let n = 0
  const vazio = createEmptyMap('cena', 'Cena', 60, 60, G)
  const posto = comOLugar(vazio, 0, { tipo: 'arranhaCeu', tamanho: 'medio', cor: 'azul', entrada: 0, gente: 'cheia', semente: 918273, estado: 'funcionando', hora: 'dia' }, { em: [8, 8] }, () => `peca-${(n += 1)}`)
  if (posto === null) throw new Error('o arranha-céu não coube')
  return posto.map
}

function mesa(inicial: MapData) {
  let map = inicial
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Torre', map }, background: [] })
  let k = 0
  const s = createHostSession({ code: CODE, visionRadius: 2000, now: () => Date.now(), randomId: () => `id-${(k += 1)}` })
  const telas = new Map<string, MapData>()
  const fio = new Map<string, string[]>()
  const difunde = (): void => {
    for (const { clientId, msg } of s.broadcast(mundo()).outbound) {
      fio.set(clientId, [...(fio.get(clientId) ?? []), JSON.stringify(msg)])
      if (msg.type === 'snapshot') telas.set(clientId, JSON.parse(JSON.stringify(msg.map)))
    }
  }
  for (const quem of ['ana', 'bia']) {
    const chegou = s.handleMessage(quem, { type: 'join', code: CODE, name: quem }, mundo()).outbound[0]?.msg
    if (chegou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(chegou.playerId, quem)
  }
  difunde()
  return {
    agora: () => map,
    elevador: () => map.plataformas?.[0],
    pisoDe: (id: string) => map.tokens.find((t) => t.id === id)?.piso ?? 0,
    vista: (quem: string) => telas.get(quem)?.plataformasVistas?.[0],
    pecas: (quem: string) => (telas.get(quem)?.props ?? []).map((p) => p.mobilia),
    fio: (quem: string) => (fio.get(quem) ?? []).join('\n'),
    /** O pedido dela pelo que a tela dela mostra. */
    pede(quem: string, piso: number): void {
      const { x, y } = map.plataformas?.[0] ?? { x: 0, y: 0 }
      const { applyNaPeca, outbound } = s.handleMessage(quem, { type: 'plataforma.ir', x, y, piso }, mundo())
      expect(outbound, 'a recusa e o aceite não respondem nada').toEqual([])
      if (applyNaPeca !== undefined) map = applyNaPeca.mudar(map)
      difunde()
    },
    muda(mudar: (m: MapData) => MapData): void {
      map = mudar(map)
      difunde()
    },
  }
}

describe('o elevador do arranha-céu', () => {
  beforeEach(() => void vi.useFakeTimers({ toFake: ['Date'], now: 1_000_000 }))
  afterEach(() => void vi.useRealTimers())

  it('o painel de cada andar o comanda; a de dentro escolhe o andar, a do lado chama, e nada do outro andar chega antes', () => {
    const lugar = torre()
    /** O que só existe no 2º andar. */
    const noTerreo = new Set(lugar.props.filter((p) => p.piso === undefined).map((p) => p.mobilia))
    const laEmCima = [...new Set(lugar.props.filter((p) => p.piso === 2 && !noTerreo.has(p.mobilia)).map((p) => p.mobilia))]
    const gaiola = lugar.plataformas?.[0]
    if (gaiola === undefined) throw new Error('o arranha-céu nasceu sem elevador')
    const meio = { x: gaiola.x + gaiola.largura / 2, y: gaiola.y + gaiola.altura / 2 }
    // O painel da Sala, em cada andar que ele serve.
    const salas = lugar.regions.filter((r) => plataformaDaSala(lugar.plataformas, r)?.id === gaiola.id)
    expect(salas.map((r) => r.piso ?? 0).sort()).toEqual([0, 1, 2])

    const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
    // A Ana na gaiola, a Bia na frente dela.
    const m = mesa({ ...lugar, tokens: [ficha('ana', meio.x, meio.y), ficha('bia', meio.x, gaiola.y + gaiola.altura + G)] })
    expect(m.vista('ana')).toMatchObject({ estado: 'aqui', chama: [0, 1, 2] })

    m.pede('ana', 2)
    expect([m.elevador()?.atual, m.pisoDe('ana'), m.pisoDe('bia')], 'só quem está em cima vai').toEqual([2, 2, 0])
    expect(m.elevador()?.viagem).toEqual({ de: 0, inicio: 1_000_000, ms: 5_000 })
    expect(m.vista('ana')).toMatchObject({ estado: 'aqui', viagem: { fase: 'chega', sentido: 'sobe' } })
    expect(m.pecas('ana').filter((peca) => laEmCima.includes(peca)), 'a sala de cima, já em volta dela').not.toEqual([])
    expect(m.vista('bia')).toMatchObject({ estado: 'vao', viagem: { fase: 'sai' }, chama: [0, 1, 2] })

    // No meio da viagem ele não atende. Depois, com a Ana fora da gaiola, vem vazio para a Bia.
    m.pede('bia', 0)
    expect(m.elevador()?.atual).toBe(2)
    vi.setSystemTime(1_010_000)
    m.muda((map) => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'ana' ? { ...t, y: gaiola.y + gaiola.altura + G } : t)) }))
    m.pede('bia', 1)
    expect(m.elevador()?.atual, 'do lado do poço ela só chama para o andar dela').toBe(2)
    m.pede('bia', 0)
    expect([m.elevador()?.atual, m.pisoDe('ana')]).toEqual([0, 2])
    expect(m.vista('bia')).toMatchObject({ estado: 'aqui', viagem: { fase: 'chega', sentido: 'desce' } })

    // O que a Bia recebeu o tempo todo: nada do andar de cima, nem onde ele está quando não está no dela.
    for (const segredo of [...laEmCima.map((peca) => `"${peca}"`), '"atual"', '"paradas"', '"jogadorChama"', gaiola.id]) expect(m.fio('bia'), segredo).not.toContain(segredo)

    // Longe da gaiola, do outro lado da parede, ou com o mestre sem deixar: sem botão, e o pedido não vale.
    vi.setSystemTime(1_020_000)
    m.muda((map) => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'bia' ? { ...t, x: meio.x - 6 * G } : t)) }))
    expect(m.vista('bia')?.chama).toBeUndefined()
    m.pede('bia', 1)
    expect(m.elevador()?.atual).toBe(0)
    m.muda((map) => ({ ...map, tokens: map.tokens.map((t) => (t.id === 'bia' ? { ...t, x: meio.x, y: gaiola.y - 1.2 * G } : t)) }))
    m.pede('bia', 1)
    expect(m.elevador()?.atual, 'pela parede dos fundos').toBe(0)
    m.muda((map) => ({ ...map, plataformas: map.plataformas?.map(({ jogadorChama: _, ...p }) => p), tokens: map.tokens.map((t) => (t.id === 'bia' ? { ...t, x: meio.x, y: meio.y } : t)) }))
    expect(m.vista('bia')?.chama).toBeUndefined()
    m.pede('bia', 1)
    expect(m.elevador()?.atual).toBe(0)
  })
})
