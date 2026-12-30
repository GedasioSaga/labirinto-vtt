/**
 * A CIDADE PRONTA NO FIO (P35): a obra, o desfazer, a troca e a cidade em pedaços, com as situações da névoa todas na mesma prova.
 * A mesa com a cidade inteira manda, letra por letra, o que manda a mesa que só tem o que a ficha alcança.
 */
import { describe, expect, it } from 'vitest'
import { cacheDoRecorte } from '../lib/cacheDoRecorte'
import { pieceBounds } from '../lib/floorSdf'
import { cenaDoMapa } from '../regras/cidade/noMapa'
import { mapaDeCapim } from '../regras/cidade/cidadeGrande.testkit'
import { ESCOLHAS_DA_CIDADE } from '../regras/cidade/pronta/escolhas'
import { lugarDaCidade, terrenoDaObra } from '../regras/cidade/pronta/lugar'
import { comALeva, comecarAObra } from '../regras/cidade/pronta/obra'
import { plantaDaCidade } from '../regras/cidade/pronta/planta'
import type { MapData } from '../types/map'
import { createHostSession, type HostSession } from './hostSession'
import type { HostMessage } from './protocol'
import { NO_PEDACO } from './sessao/cidadeEmPedacos'
import { applyViewPatch, type PlayerViewContent } from './viewPatch'

const G = 64
/** Até onde a ficha enxerga, em casas. */
const RAIO = 8
type Lugar = readonly [x: number, y: number]

/** O mapa a cada leva da obra: o primeiro só tem a grama, o último, a cidade inteira. */
function obraDe(casas: number, semente: number): readonly MapData[] {
  const vazio: MapData = { ...mapaDeCapim(60, G), floor: [] }
  const lugar = lugarDaCidade(vazio, casas, ESCOLHAS_DA_CIDADE)
  if (lugar.tipo !== 'nasce') throw new Error('a cidade não coube')
  const mapas: MapData[] = [{ ...terrenoDaObra(vazio, lugar, 'chao-novo').map, offFloor: 'free' }]
  const obra = comecarAObra(cenaDoMapa(mapas[0]), plantaDaCidade(lugar.casas, ESCOLHAS_DA_CIDADE, semente, lugar.lados), lugar.origem)
  for (let anda = true; anda; ) {
    anda = obra.passo()
    mapas.push(comALeva(mapas[mapas.length - 1], obra.leva(), G))
  }
  return mapas
}

const comAna = (map: MapData, [x, y]: Lugar): MapData => ({ ...map, tokens: [{ id: 'ana', characterId: null, name: 'ana', x: x * G, y: y * G, size: 1, image: null }] })

/** Só o que está perto destes lugares, com outro nome, outra semente e sem dizer que foi o botão: nada disso pode mudar o que ela recebe. */
function soOPerto(map: MapData, lugares: readonly Lugar[]): MapData {
  const ALCANCE = RAIO * 3
  const perto = (x0: number, y0: number, x1 = x0, y1 = y0): boolean => lugares.some(([x, y]) => x1 >= x - ALCANCE && x0 <= x + ALCANCE && y1 >= y - ALCANCE && y0 <= y + ALCANCE)
  const floor = map.floor.filter((f) => {
    if (f.shape.kind !== 'corridor') return true
    const b = pieceBounds(f)
    return perto(b.minX / G, b.minY / G, b.maxX / G, b.maxY / G)
  })
  const { cidade } = map
  if (cidade === undefined) return { ...map, floor }
  const { pronta: _doBotao, ...resto } = cidade
  return {
    ...map,
    floor,
    walls: map.walls.filter((w) => perto(w.x1 / G, w.y1 / G)),
    cidade: {
      ...resto,
      proximo: 9_999_999,
      casas: cidade.casas.filter(([, x, y]) => perto(x, y)),
      bairros: cidade.bairros.map((b) => ({ ...b, nome: 'Outro nome', semente: b.semente + 1000 })),
      muralhas: cidade.muralhas?.map((m) => ({ ...m, pecas: m.pecas.filter(([, x, y]) => perto(x, y)) })),
    },
  }
}

function abrirMesa(primeiro: MapData): { s: HostSession; id: string; volta: string } {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO * G, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const [welcome] = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, primeiro).outbound.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return { s, id: welcome.playerId, volta: welcome.resumeToken }
}

/** Tudo o que sai para ela, com o id opaco de cada trecho trocado pela ordem em que apareceu. */
function fio(mapas: readonly MapData[]): string[] {
  const { s } = abrirMesa(mapas[0])
  s.handleMessage('ana', { type: 'view.patches' }, mapas[0])
  const ids = new Map<string, string>()
  return mapas.map((m) =>
    JSON.stringify(s.broadcast(m).outbound).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (id) => {
      const nome = ids.get(id) ?? `trecho-${ids.size}`
      ids.set(id, nome)
      return nome
    }),
  )
}

/** A página dela: o que ela tem na tela depois destas mensagens. */
function naPagina(antes: PlayerViewContent | null, mensagens: readonly HostMessage[]): PlayerViewContent | null {
  return mensagens.reduce<PlayerViewContent | null>((tela, m) => {
    if (m.type === 'snapshot') return m
    if (m.type !== 'patch' || tela === null) return tela
    return applyViewPatch(tela, m)
  }, antes)
}

/** Ao lado da praça. */
const centroDe = ({ width, height }: MapData): Lugar => [width / 2 + 9, height / 2]
const LONGE: Lugar = [12, 12]
/** As duas provas refazem a cidade muitas vezes: num PC ocupado passam dos 5 s de sempre. */
const TETO_DA_PROVA_MS = 60_000

describe('a cidade pronta para a jogadora', () => {
  it('na obra, no desfazer, na troca e com lugar escondido, sai só o que ela alcança, igual à mesa que não tem o resto', () => {
    const [obra, outra] = [obraDe(700, 7), obraDe(700, 8)]
    const [inteira, outraInteira] = [obra, outra].map((mapas) => mapas[mapas.length - 1])
    const CENTRO = centroDe(inteira)
    // A casa que nasce em cima da ficha.
    const nela = inteira.cidade?.casas.find(([, x, y]) => Math.hypot(x - CENTRO[0], y - CENTRO[1]) < 40)
    if (nela === undefined) throw new Error('sem casa perto do centro')
    const NA_CASA: Lugar = [nela[1], nela[2]]
    const passeio = Array.from({ length: 12 }, (_, i): Lugar => [CENTRO[0] + i, CENTRO[1] + (i % 3)])
    const quadrado = (lado: number) => [[-lado, -lado], [lado, -lado], [lado, lado], [-lado, lado]].map(([dx, dy]) => ({ x: (CENTRO[0] + dx) * G, y: (CENTRO[1] + dy) * G }))
    const zona: Partial<MapData> = { concealZones: [{ id: 'z', name: 'Cerco', points: quadrado(6), revealed: false }] }
    const secreta: Partial<MapData> = { regions: [{ id: 'r', points: quadrado(6), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }] }
    const semTelhados: Partial<MapData> = { versaoDasCamadas: 2, ocultasDoJogador: ['telhados'] }
    const mapas = [
      ...obra.map((m) => comAna(m, LONGE)),
      comAna(obra[0], NA_CASA),
      ...obra.map((m) => comAna(m, NA_CASA)),
      ...passeio.map((p) => comAna(inteira, p)),
      ...obra.slice(-6).map((m) => comAna({ ...m, ...zona }, CENTRO)),
      ...obra.slice(-6).map((m) => comAna({ ...m, ...secreta }, CENTRO)),
      ...obra.slice(-6).map((m) => comAna({ ...m, ...semTelhados }, CENTRO)),
      comAna(obra[0], LONGE),
      comAna(outraInteira, LONGE),
      comAna(outraInteira, CENTRO),
      comAna(obra[0], CENTRO),
    ]
    const lugares = [LONGE, NA_CASA, ...passeio, CENTRO]
    const doPerto = fio(mapas.map((m) => soOPerto(m, lugares)))
    // A inteira pergunta ponto a ponto, sem o atalho das quadras: a mesma prova diz que o atalho não come nada.
    cacheDoRecorte.ligado = false
    try {
      expect(fio(mapas)).toEqual(doPerto)
    } finally {
      cacheDoRecorte.ligado = true
    }
    expect(fio(mapas)).toEqual(doPerto)
    // Longe dela a obra não manda nada depois da primeira tela.
    expect(new Set(doPerto.slice(2, obra.length))).toEqual(new Set(['[]']))
  }, TETO_DA_PROVA_MS)

  it('a planta revelada chega em pedaços, do mais perto para o mais longe, e a soma é a tela inteira', () => {
    const mapas = obraDe(2000, 7)
    const inteira = mapas[mapas.length - 1]
    const CENTRO = centroDe(inteira)
    const map = comAna(inteira, CENTRO)
    const antiga = abrirMesa(map)
    antiga.s.revealPlan(antiga.id, map)
    const deUmaVez = naPagina(null, antiga.s.broadcast(map).outbound.map((o) => o.msg))?.map
    expect(antiga.s.telasPorCompletar()).toEqual([])
    expect(deUmaVez?.casasVistas?.length).toBeGreaterThan(NO_PEDACO.casas)
    const ids = (lista: readonly { readonly id: string }[] | undefined): string[] => (lista ?? []).map((item) => item.id).sort()
    const longeDela = (tela: MapData | undefined): number[] => (tela?.casasVistas ?? []).map(({ c }) => Math.hypot(c[0] - CENTRO[0], c[1] - CENTRO[1]))

    const { s, id, volta } = abrirMesa(map)
    s.handleMessage('ana', { type: 'view.patches' }, map)
    let tela = naPagina(null, s.broadcast(map).outbound.map((o) => o.msg))
    const completar = (so = 'ana'): number[] => {
      const quantas = [tela?.map.casasVistas?.length ?? 0]
      while (s.telasPorCompletar().length > 0) {
        tela = naPagina(tela, s.broadcast(map, { so }).outbound.map((o) => o.msg))
        quantas.push(tela?.map.casasVistas?.length ?? 0)
      }
      return quantas
    }
    const confere = (quantas: readonly number[]): void => {
      expect(quantas.length).toBeGreaterThan(1)
      quantas.slice(1).forEach((n, i) => expect(n - quantas[i]).toBeLessThanOrEqual(NO_PEDACO.casas))
      for (const campo of ['casasVistas', 'quintalVisto', 'floor'] as const) expect(ids(tela?.map[campo]), campo).toEqual(ids(deUmaVez?.[campo]))
    }
    s.revealPlan(id, map)
    tela = naPagina(tela, s.broadcast(map).outbound.map((o) => o.msg))
    const primeiras = longeDela(tela?.map)
    confere(completar())
    const todas = longeDela(tela?.map).sort((a, b) => a - b)
    expect(Math.max(...primeiras)).toBeLessThanOrEqual(todas[primeiras.length - 1] + RAIO * 2)

    // Caiu e voltou: a mensagem de entrada também vem em pedaços.
    const entrada = s.handleMessage('ana-de-volta', { type: 'join', code: 'CD12AB', name: 'ana', resume: volta }, map).outbound.map((o) => o.msg)
    tela = naPagina(null, entrada)
    expect(tela?.map.casasVistas).toHaveLength(NO_PEDACO.casas)
    s.handleMessage('ana-de-volta', { type: 'view.patches' }, map)
    confere(completar('ana-de-volta'))
  }, TETO_DA_PROVA_MS)
})
