/**
 * A CIDADE COM MAR NO FIO (P46), com as situações da névoa todas na mesma prova. A lista:
 * 1 praia com outra ilha fora do alcance; 2 bote entre ilhas e por baixo da ponte; 3 na ponte, e o passo para fora dela; 4 farol longe
 * à noite; 5 zona oculta sobre uma ilha, sobre o meio da ponte e sobre um trecho de costa; 6 borda do mapa; 7 cena escura; 8 duas
 * jogadoras em ilhas diferentes; 9 ponte trocada longe dela; 10 tela da mesa; 11 Visão de jogador; 12 camadas Chão e Telhados
 * escondidas; 13 obra nascendo, desfazer e troca; 14 mesa retomada e planta revelada; 15 sala secreta na ilha; 16 imagem dos
 * jogadores; 17 batalha na ponte; 18 cidade branca e azul, com moinho longe e perto: as duas cores vão com o que ela conhece da cidade,
 * o vento, só com um moinho que ela viu, e as escolhas do mestre, nunca; 19 o Chão regravado sem mudar nada.
 *
 * A mesa com o arquipélago inteiro manda, letra por letra, o que manda a mesa que só tem o que a ficha alcança.
 */
import { describe, expect, it } from 'vitest'
import { aguaNoPiso, aguaQueBarraNoPonto, provaDaAguaDoRecorte } from '../lib/agua/regra'
import { filterMapForPlayer } from '../lib/fogFilter'
import { pieceBounds } from '../lib/floorSdf'
import { mapForImageExport } from '../lib/mapImageExport'
import { LADO_DO_BLOCO, lugarDoBloco } from '../regras/cidade/blocoDoQuintal'
import { dentroDoContorno } from '../regras/cidade/contas'
import { VENTO_DE_FABRICA } from '../regras/cidade/estilo'
import { branca, cidadeErguida, comIlhas, GRADE as G, levasDaCidade } from '../regras/cidade/mar/mar.testkit'
import { linhaPorTipo } from '../regras/cidade/mar/linhaPorTipo'
import { ehChaoNaAgua } from '../regras/cidade/mar/obraDaRua'
import { obraNoPonto } from '../regras/cidade/mar/pisoDasObras'
import { RAIO_DO_MOINHO } from '../regras/cidade/terreno'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import type { CamadaId, FloorPiece, MapData, Prop, Token } from '../types/map'
import type { TipoDaObra } from '../types/mapa/cidadeDoMar'
import { createHostSession, type HostSession } from './hostSession'

/** Até onde a ficha enxerga, em casas. */
const RAIO = 8
const ALCANCE = RAIO * 3
const SEMENTE = 11
const CHAVE_DA_TV = 'chave-da-tela'
type Lugar = readonly [x: number, y: number]
type Caixa = readonly [x0: number, y0: number, x1: number, y1: number]

const pontosDe = (xy: readonly number[]): Lugar[] => xy.flatMap((x, i): Lugar[] => (i % 2 === 0 ? [[x / G, xy[i + 1] / G]] : []))
const noMeio = (a: Lugar, b: Lugar, t: number): Lugar => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const longeDe = ([ax, ay]: Lugar, [bx, by]: Lugar): number => Math.hypot(ax - bx, ay - by)
const naCaixa = ([x0, y0, x1, y1]: Caixa, x: number, y: number): boolean => x >= x0 && x <= x1 && y >= y0 && y <= y1
const cantos = ([x0, y0, x1, y1]: Caixa) => [[x0, y0], [x1, y0], [x1, y1], [x0, y1]].map(([x, y]) => ({ x: x * G, y: y * G }))

const ficha = (id: string, [x, y]: Lugar): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null })
const com = (map: MapData, onde: Lugar, extra: Partial<MapData> = {}): MapData => ({ ...map, offFloor: 'free', ...extra, tokens: [ficha('ana', onde)] })

const ladoALado = (map: MapData, areas: (xy: readonly number[]) => boolean, peca: (b: Caixa, f: FloorPiece) => boolean, casa: (x: number, y: number) => boolean): MapData => ({
  ...map,
  aguas: map.aguas?.map((a) => ({ ...a, ilhas: a.ilhas?.filter(areas), bancos: a.bancos?.filter(areas) })),
  floor: map.floor.filter((f) => {
    const { minX, minY, maxX, maxY } = pieceBounds(f)
    return f.shape.kind !== 'corridor' || peca([minX / G, minY / G, maxX / G, maxY / G], f)
  }),
  walls: map.walls.filter((w) => casa(w.x1 / G, w.y1 / G)),
  props: map.props.filter((p) => casa(p.x / G, p.y / G)),
  ...(map.cidade === undefined ? {} : { cidade: { ...map.cidade, casas: map.cidade.casas.filter(([, x, y]) => casa(x, y)) } }),
})

/** Só o que está perto destes lugares, e o resto da cidade dito de outro jeito: nome, semente, o que há no mar, a escolha do mestre em cada travessia. */
function soOPerto(map: MapData, lugares: readonly Lugar[]): MapData {
  const perto = (x0: number, y0: number, x1 = x0, y1 = y0): boolean => lugares.some(([x, y]) => x1 >= x - ALCANCE && x0 <= x + ALCANCE && y1 >= y - ALCANCE && y0 <= y + ALCANCE)
  const anelPerto = (xy: readonly number[]): boolean => {
    const anel = pontosDe(xy)
    return anel.some(([x, y]) => perto(x, y)) || lugares.some(([x, y]) => dentroDoContorno(anel, x, y))
  }
  const so = ladoALado(map, anelPerto, (b) => perto(...b), perto)
  const blocoPerto = (id: string): boolean => {
    const [i, j] = (lugarDoBloco(id) ?? [0, 0]).map((v) => v * LADO_DO_BLOCO)
    return perto(i, j, i + LADO_DO_BLOCO, j + LADO_DO_BLOCO)
  }
  const [estilo, moinhos] = [so.cidade?.estilo, so.cidade?.moinhos]
  const moinhosPerto = moinhos?.lugares.filter(([, x, y]) => perto(x, y)) ?? []
  return {
    ...so,
    // O farol se vê de longe, com o que há no caminho: a prova dele é outra, abaixo.
    lights: [],
    floor: so.floor.map((f) => (f.obra === undefined ? f : { ...f, obra: { ...f.obra, travessia: f.obra.travessia === undefined ? 'nada' : undefined } })),
    ...(so.cidade === undefined ? {} : { cidade: { ...so.cidade, proximo: 9_999_999, bairros: so.cidade.bairros.map((b) => ({ ...b, nome: 'Outro nome', semente: b.semente + 1000 })), mar: undefined, pronta: undefined,
      quintal: so.cidade.quintal.filter((b) => blocoPerto(b.id)), estilo: estilo === undefined ? undefined : { ...estilo, flores: 0.1, palmeiras: 0.9, sino: false },
      moinhos: moinhos === undefined || moinhosPerto.length === 0 ? undefined : { ...moinhos, tamanho: 1.3, lugares: moinhosPerto } } }),
  }
}

/** A mesma cidade sem a ilha desta caixa: nem a terra, nem a areia, nem o que há nela. A ponte que vem de fora fica. */
function semAIlha(map: MapData, caixa: Caixa): MapData {
  const fora = (x: number, y: number): boolean => !naCaixa(caixa, x, y)
  return ladoALado(map, (xy) => pontosDe(xy).some(([x, y]) => fora(x, y)), ([x0, y0, x1, y1]) => fora(x0, y0) || fora(x1, y1), fora)
}

function abrirMesa(map: MapData, nomes: readonly string[] = ['ana'], visionRadius = RAIO * G): HostSession {
  let n = 0
  const s = createHostSession({ code: 'CD12AB', visionRadius, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, tableKey: CHAVE_DA_TV })
  for (const nome of nomes) {
    const [welcome] = s.handleMessage(nome, { type: 'join', code: 'CD12AB', name: nome }, map).outbound.map((o) => o.msg)
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, nome)
    s.handleMessage(nome, { type: 'view.patches' }, map)
  }
  return s
}

/** Tudo o que sai para ela, com o id opaco de cada trecho trocado pela ordem em que apareceu. */
function fio(mapas: readonly MapData[]): string[] {
  const s = abrirMesa(mapas[0])
  const ids = new Map<string, string>()
  return mapas.map((m) =>
    JSON.stringify(s.broadcast(m).outbound).replace(/[0-9a-f]{8}-[0-9a-f-]{27}/g, (id) => {
      const nome = ids.get(id) ?? `trecho-${ids.size}`
      ids.set(id, nome)
      return nome
    }),
  )
}

interface NaLinhaDaObra {
  readonly tipo: TipoDaObra
  readonly pontos: readonly { readonly x: number; readonly y: number }[]
  readonly largura: number
}
function obrasDe(map: MapData): NaLinhaDaObra[] {
  const entre = (a: { x: number; y: number }, b: { x: number; y: number }, t: number) => ({ x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t })
  return map.floor.flatMap(({ obra, shape }) => {
    if (obra === undefined || shape.kind !== 'corridor') return []
    return linhaPorTipo(shape.points.map(({ x, y }) => ({ x: x / G, y: y / G })), obra.trechos.map(([t, a, b]) => [t, a / G, b / G]), entre)
      .flatMap(({ tipo, pontos }) => (tipo === null ? [] : [{ tipo, pontos, largura: shape.points[0].width / G }]))
  })
}

function meioDe(pontos: NaLinhaDaObra['pontos']): Lugar {
  const linha = pontos.map(({ x, y }): Lugar => [x, y])
  let falta = linha.slice(1).reduce((s, p, i) => s + longeDe(linha[i], p), 0) / 2
  for (let i = 1; i < linha.length; i += 1) {
    const l = longeDe(linha[i - 1], linha[i])
    if (l >= falta) return noMeio(linha[i - 1], linha[i], falta / l)
    falta -= l
  }
  return linha[0]
}

/** Os lugares da prova, tirados da própria cidade. */
function lugaresDe(map: MapData) {
  const ponte = obrasDe(map).find((o) => o.tipo === 'pedra' || o.tipo === 'madeira')
  if (ponte === undefined) throw new Error('sem ponte')
  const { pontos } = ponte
  const [a, b]: Lugar[] = [pontos[0], pontos[pontos.length - 1]].map(({ x, y }): Lugar => [x, y])
  const MEIO = meioDe(pontos)
  const normal: Lugar = [-(b[1] - a[1]) / longeDe(a, b), (b[0] - a[0]) / longeDe(a, b)]
  const aoLado = (casas: number): Lugar => [MEIO[0] + normal[0] * casas, MEIO[1] + normal[1] * casas]
  const PRAIA = noMeio(a, b, -2.5 / longeDe(a, b))
  /** Uma ilha longe da ponte, que cabe inteira numa caixa. */
  const ilhas = (map.aguas?.[0].ilhas ?? []).map(pontosDe).filter((anel) => !anel.some((p) => longeDe(p, MEIO) < ALCANCE * 1.5))
  const longe = ilhas.sort((p, q) => q.length - p.length)[0]
  if (longe === undefined) throw new Error('sem ilha longe')
  const [xs, ys] = [longe.map((p) => p[0]), longe.map((p) => p[1])]
  const caixa: Caixa = [Math.min(...xs) - 3, Math.min(...ys) - 3, Math.max(...xs) + 3, Math.max(...ys) + 3]
  const C: Lugar = [(caixa[0] + caixa[2]) / 2, (caixa[1] + caixa[3]) / 2]
  return { ponte, MEIO, PRAIA, OUTRA_PONTA: noMeio(a, b, 1 + 2.5 / longeDe(a, b)), aoLado, C, caixa }
}

/** As duas provas refazem a cidade muitas vezes: num PC ocupado passam dos 5 s de sempre. */
const TETO_DA_PROVA_MS = 120_000

describe('a cidade com mar para a jogadora', () => {
  it('a pé, de bote, na obra, no escuro, na borda e com lugar escondido, sai só o que ela alcança, igual à mesa que não tem o resto', () => {
    const escolhas = comIlhas({ quantas: 7, ligacao: 'pontes' })
    const [obra, outra] = [levasDaCidade(branca(escolhas, 4), SEMENTE), cidadeErguida(escolhas, SEMENTE + 1)]
    const inteira = obra[obra.length - 1]
    const { MEIO, PRAIA, OUTRA_PONTA, aoLado, C, caixa } = lugaresDe(inteira)
    const quadrado = ([x, y]: Lugar, lado: number) => cantos([x - lado, y - lado, x + lado, y + lado])
    const zona = (points: { x: number; y: number }[]): Partial<MapData> => ({ concealZones: [{ id: 'z', name: 'Cerco', points, revealed: false }] })
    const secreta: Partial<MapData> = { regions: [{ id: 'r', points: quadrado(PRAIA, 5), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, secret: true, room: { shape: 'rect', name: 'Porão' } }] }
    const naPonte = [0, 0.25, 0.5, 0.75, 1].map((t) => noMeio(PRAIA, OUTRA_PONTA, t))
    // De bote, por baixo da ponte; e pelo mar até o meio da outra ilha.
    const deBote = [-9, -5, -2, 0, 2, 5, 9].map(aoLado)
    const ateAOutra = Array.from({ length: 8 }, (_, i) => noMeio(aoLado(9), C, (i + 1) / 8))
    const BORDA: Lugar = [2, 2]
    const mapas = [
      ...obra.map((m) => com(m, PRAIA)),
      ...naPonte.map((p) => com(inteira, p)),
      ...deBote.map((p) => com(inteira, p)),
      ...ateAOutra.map((p) => com(inteira, p)),
      ...[BORDA, [inteira.width - 2, 2] as const].map((p) => com(inteira, p)),
      com(inteira, MEIO, { dark: true }),
      ...[zona(quadrado(MEIO, 3)), zona(quadrado(PRAIA, 4)), secreta].flatMap((extra) => naPonte.map((p) => com(inteira, p, extra))),
      ...(['chao', 'telhados'] satisfies CamadaId[]).map((id) => com(inteira, PRAIA, { versaoDasCamadas: 2, ocultasDoJogador: [id] })),
      com(obra[0], PRAIA),
      com(outra, PRAIA),
      com(outra, C),
    ]
    const lugares = [...naPonte, ...deBote, ...ateAOutra, BORDA, [inteira.width - 2, 2] as const]
    const doPerto = fio(mapas.map((m) => soOPerto(m, lugares)))
    const semLuzes = mapas.map((m): MapData => ({ ...m, lights: [] }))
    const daCidade = fio(semLuzes)
    expect(daCidade).toEqual(doPerto)
    // O mestre regrava o Chão a cada passo sem mudar nada: não sai uma letra a mais.
    expect(fio(semLuzes.map((m) => ({ ...m, floor: m.floor.map((f) => ({ ...f })) })))).toEqual(daCidade)
    // Na praia ela não sabe das ilhas longe: a cada leva só sai o que muda perto dela.
    expect(soOPerto(inteira, [PRAIA]).aguas?.[0].ilhas?.length ?? 0).toBeLessThan(inteira.aguas?.[0].ilhas?.length ?? 0)

    // O estilo: no canto vazio do mapa, nada; ao lado de um moinho, as duas cores e o vento. As escolhas do mestre não saem em lugar nenhum.
    const estiloEm = (p: Lugar) => {
      const map = com(inteira, p)
      const tela = abrirMesa(map).broadcast(map).outbound.map((o) => o.msg).find((m) => m.type === 'snapshot')
      return tela?.type === 'snapshot' ? tela.map.estiloDasCasas : 'sem tela'
    }
    const [, mx, my, tam] = inteira.cidade?.moinhos?.lugares[0] ?? [0, 0, 0, 0]
    expect(estiloEm([mx + RAIO_DO_MOINHO * tam + 1, my])).toEqual({ tintas: { parede: 'branca', cor: 'azul', pier: 'pedra' }, vento: VENTO_DE_FABRICA })
    expect(estiloEm(BORDA)).toBeUndefined()
    expect(doPerto.join()).not.toMatch(/"(cupulas|palmeiras|lugares|moinhos)"/)

    // A ilha dentro da zona oculta: a mesa em que ela não existe manda o mesmo, e a imagem dos jogadores também.
    const [comEla, semEla] = [inteira, semAIlha(inteira, caixa)].map((m) => [aoLado(9), ...ateAOutra].map((p) => com(m, p, zona(cantos(caixa)))))
    expect(semEla[0].aguas?.[0].ilhas?.length).toBeLessThan(comEla[0].aguas?.[0].ilhas?.length ?? 0)
    expect(fio(comEla)).toEqual(fio(semEla))
    const imagem = (m: MapData) => (({ aguas, floor, props, cidade }) => ({ aguas, floor, props, casas: cidade?.casas }))(mapForImageExport(m, { grid: false, masterOnly: false }))
    expect(imagem(comEla[0])).toEqual(imagem(semEla[0]))

    // O farol que ela não alcança: de dia, nada dele; à noite, só o ponto aceso.
    const [luz] = inteira.lights
    const doFarol = (periodoFixo: 'dia' | 'noite') => Array.from({ length: 8 }, (_, i) => {
      const longe: Lugar = [luz.x / G + Math.cos(i * Math.PI / 4) * RAIO * 2, luz.y / G + Math.sin(i * Math.PI / 4) * RAIO * 2]
      const map = com(inteira, longe, { externa: true, periodoFixo })
      const tela = abrirMesa(map).broadcast(map).outbound.map((o) => o.msg).find((m) => m.type === 'snapshot')
      return tela?.type === 'snapshot' ? [tela.map.props.some((p) => p.mobilia === 'farol'), tela.map.lights.map((l) => [l.x, l.y, l.radius])] : 'sem tela'
    })
    const [NADA, SO_O_PONTO] = [[], [[luz.x, luz.y, 0]]].map((luzes) => [false, luzes])
    expect(new Set(doFarol('dia').map((t) => JSON.stringify(t)))).toEqual(new Set([JSON.stringify(NADA)]))
    expect(doFarol('noite')).toContainEqual(SO_O_PONTO)
    for (const visto of doFarol('noite')) expect([NADA, SO_O_PONTO]).toContainEqual(visto)

    // Duas jogadoras, cada uma na sua ilha: cada uma recebe o que receberia sozinha na mesa que só tem o que está perto dela.
    const mapaDela = (map: MapData, nomes: readonly string[], quem: string): unknown => {
      const msg = abrirMesa(map, nomes).broadcast(map).outbound.find((o) => o.clientId === quem && o.msg.type === 'snapshot')?.msg
      return msg?.type === 'snapshot' ? msg.map : null
    }
    const duas: MapData = { ...com(inteira, PRAIA, { lights: [] }), tokens: [ficha('ana', PRAIA), ficha('bia', C)] }
    for (const [quem, onde] of [['ana', PRAIA], ['bia', C]] as const) {
      const sozinha = { ...soOPerto(inteira, [onde]), offFloor: 'free' as const, tokens: [ficha(quem, onde)] }
      const recebe = mapaDela(duas, ['ana', 'bia'], quem)
      expect(recebe, quem).not.toBeNull()
      expect(recebe, quem).toEqual(mapaDela(sozinha, [quem], quem))
    }

    // A tela da mesa mostra o que o grupo vê, com o lugar escondido fora dela.
    const naTv = (map: MapData): unknown => {
      const s = abrirMesa(map)
      const mundo = { open: { sceneId: 'c', name: 'Mar', map }, background: [] }
      s.handleMessage('tv', { type: 'join', code: 'CD12AB', name: 'Tela', role: 'table', tableKey: CHAVE_DA_TV }, mundo)
      s.setTableScene('c')
      return s.broadcast(mundo).outbound.filter((o) => o.clientId === 'tv').map((o) => o.msg)
    }
    expect(JSON.stringify(naTv(comEla[4]))).toContain('"faixas"')
    expect(naTv(comEla[4])).toEqual(naTv(semEla[4]))

    // A mesa que voltou e a planta revelada: a ilha da zona oculta continua fora dela.
    const voltando = (map: MapData): unknown => {
      let n = 0
      const s = createHostSession({ code: 'CD12AB', visionRadius: RAIO * G, now: () => 0, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
      const [welcome] = s.handleMessage('ana', { type: 'join', code: 'CD12AB', name: 'ana' }, map).outbound.map((o) => o.msg)
      if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
      s.assignToken(welcome.playerId, 'ana')
      s.revealPlan(welcome.playerId, map)
      const revelada = s.broadcast(map).outbound.map((o) => o.msg)
      return [revelada, s.handleMessage('ana-de-volta', { type: 'join', code: 'CD12AB', name: 'ana', resume: welcome.resumeToken }, map).outbound.map((o) => o.msg)]
    }
    expect(JSON.stringify(voltando(comEla[0]))).toContain('"faixas"')
    expect(voltando(comEla[0])).toEqual(voltando(semEla[0]))
  }, TETO_DA_PROVA_MS)

  it('o passo para fora da ponte é o da água que ela vê, a ilha escondida responde como mar, e a batalha segura onde o mestre segura', () => {
    const inteira = cidadeErguida(comIlhas({ quantas: 7, ligacao: 'pontes' }), SEMENTE)
    const { ponte, MEIO, PRAIA, OUTRA_PONTA, aoLado, C, caixa } = lugaresDe(inteira)
    const passo = (map: MapData, onde: Lugar, ate: Lugar, raio = RAIO): string => {
      const agora = com(map, onde)
      const s = abrirMesa(agora, ['ana'], raio * G)
      s.broadcast(agora)
      const [r] = s.handleMessage('ana', { type: 'token.move', reqId: 'm', tokenId: 'ana', x: ate[0] * G, y: ate[1] * G }, agora).outbound.map((o) => o.msg)
      return r?.type === 'token.move.rejected' ? r.reason : (r?.type ?? 'nada')
    }
    expect(passo(inteira, PRAIA, MEIO, 30), 'a ponte é chão').toBe('token.move.accepted')
    expect(passo(inteira, MEIO, aoLado(ponte.largura / 2 + 1.5)), 'a água ao lado dela').toBe('agua')
    // A zona sobre o meio não come a ponte, que sai do outro lado dela; a que vai do meio até a borda do mapa come, e ali o passo é o do mar.
    const zona = (caixaDela: Caixa): Partial<MapData> => ({ concealZones: [{ id: 'z', name: 'Cerco', points: cantos(caixaDela), revealed: false }] })
    const ANTES_DO_MEIO = noMeio(PRAIA, MEIO, 0.6)
    const [mx, my] = MEIO
    const [rx, ry] = [OUTRA_PONTA[0] - mx, OUTRA_PONTA[1] - my]
    const { width, height } = inteira
    const ateABorda: Caixa = Math.abs(rx) > Math.abs(ry) ? (rx > 0 ? [mx - 1, 0, width, height] : [0, 0, mx + 1, height]) : ry > 0 ? [0, my - 1, width, height] : [0, 0, width, my + 1]
    for (const [caixaDela, inteiraNaTela] of [[[mx - 2, my - 2, mx + 2, my + 2], true], [ateABorda, false]] as const) {
      const map = { ...inteira, ...zona(caixaDela) }
      const naTela = obraNoPonto(filterMapForPlayer(com(map, ANTES_DO_MEIO), 'ana', { ana: ['ana'] }, RAIO * G).map.floor, 0, G)?.({ x: MEIO[0] * G, y: MEIO[1] * G }) ?? null
      expect(naTela !== null, 'a ponte na tela dela').toBe(inteiraNaTela)
      expect(passo(map, ANTES_DO_MEIO, MEIO) === 'token.move.accepted', 'o passo').toBe(inteiraNaTela)
    }
    // O bote na beira da zona anda para dentro da ilha que ela não conhece como se só houvesse mar.
    const DO_LADO: Lugar = [caixa[0] - 2, C[1]]
    const deBote = (map: MapData, casas: number): string => {
      const bote: Prop = { id: 'bote', src: '', x: DO_LADO[0] * G, y: DO_LADO[1] * G, width: 3 * G, height: 1.5 * G, linkedMapPath: null, mobilia: 'bote' }
      const agora = objetoViraVeiculo({ ...com(map, DO_LADO), props: [...map.props, bote] }, 'bote', 'casco')
      const aBordo: MapData = { ...agora, tokens: agora.tokens.map((t) => (t.veiculo === undefined ? t : { ...t, veiculo: { ...t.veiculo, passageiros: ['ana'] } })) }
      const s = abrirMesa(aBordo)
      s.broadcast(aBordo)
      const [r] = s.handleMessage('ana', { type: 'token.move', reqId: 'm', tokenId: 'ana', x: (DO_LADO[0] + casas) * G, y: DO_LADO[1] * G }, aBordo).outbound.map((o) => o.msg)
      return r?.type === 'token.move.rejected' ? r.reason : (r?.type ?? 'nada')
    }
    const RUMOS = [2, 4, 6, 8]
    const [comEla, semEla] = [inteira, semAIlha(inteira, caixa)].map((m) => RUMOS.map((d) => deBote({ ...m, ...zona(caixa) }, d)))
    expect(comEla).toEqual(semEla)
    expect(RUMOS.map((d) => deBote(inteira, d)), 'sem zona, a praia segura o bote').toContain('fora_da_agua')

    // A batalha na ponte: a tela dela segura casa por casa o que o mestre segura.
    const agora = com(inteira, MEIO)
    const dela = filterMapForPlayer(agora, 'ana', { ana: ['ana'] }, RAIO * G).map
    const [prova, mestre] = [provaDaAguaDoRecorte(dela, 0), aguaQueBarraNoPonto(agora, 0)]
    const diferentes: Lugar[] = []
    for (let dx = -5; dx <= 5; dx += 0.5) {
      for (let dy = -5; dy <= 5; dy += 0.5) {
        const p = { x: (MEIO[0] + dx) * G, y: (MEIO[1] + dy) * G }
        if ((prova?.({ x: MEIO[0] * G, y: MEIO[1] * G }, p) ?? null) !== null && mestre(p) === null && Math.hypot(dx, dy) <= ponte.largura / 2) diferentes.push([dx, dy])
      }
    }
    expect(diferentes).toEqual([])
    // O bote passa por baixo da ponte; o cais e o quebra-mar são pedra até o fundo.
    const daAgua = aguaNoPiso(agora, 0)
    for (const { tipo, pontos } of obrasDe(inteira).filter((o) => ehChaoNaAgua(o.tipo))) {
      const [x, y] = meioDe(pontos)
      if (tipo === 'cais' || tipo === 'quebramar') expect(daAgua?.({ x: x * G, y: y * G }), tipo).toBe(false)
      if (tipo === 'pedra' || tipo === 'madeira') expect(daAgua?.({ x: x * G, y: y * G }), tipo).toBe(true)
    }
  }, TETO_DA_PROVA_MS)
})
