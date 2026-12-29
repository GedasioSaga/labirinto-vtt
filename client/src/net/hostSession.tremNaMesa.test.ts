/**
 * O TREM NA TELA DA MESA (28/12/2026): a TV recebe os vagões pela vista do grupo. O trem que o grupo não vê não muda nada no fio dela,
 * nem a contagem: a mesa com ele e a mesa sem ele mandam as mesmas mensagens. E o aviso do trem que vem chega só a quem está no trilho,
 * uma vez, e nunca conta de um trem que ela não pode ver.
 */
import { describe, expect, it } from 'vitest'
import { strokeCells } from '../lib/concealBrush'
import { createEmptyMap } from '../lib/mapFactory'
import { quemAvisar } from '../regras/ferrovia/aviso'
import { pontasNoPercurso, posicionar } from '../regras/ferrovia/composicao'
import { comAParteAVista, quemEstaEmCima, type TremNaCena } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import { tremParado } from '../regras/ferrovia/trem'
import type { MapData, Region, Token, Trilho } from '../types/map'
import { useTrensStore } from '../stores/trensStore'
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
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, G), portas: 0 }
}

/** O que o relógio do mestre diz da sala com o trem aqui, a toda. */
function avisosEm(map: MapData, s: number, trem: Trem, vez = 1) {
  const percurso = percursoDoTrem(map.trilhos, trem.trilho, G)
  if (percurso === null) throw new Error('sem percurso')
  const { carros, bordo } = tremEm(map, s, trem)
  const noChao = map.tokens.filter((t) => !bordo.some((p) => p.tokenId === t.id)).map((t) => ({ id: t.id, x: t.x, y: t.y, raio: G / 2 }))
  return quemAvisar(percurso, trem, carros, { ...tremParado(s * G, 1), v: trem.velocidade, marcha: 2 }, noChao, G).map((f) => ({ ...f, vez }))
}

/** De quantos segundos antes de o trem encostar nela é o aviso, com o trem parado em `s`. */
function quantoFalta(map: MapData, s: number, trem: Trem, x: number): number {
  const percurso = percursoDoTrem(map.trilhos, trem.trilho, G)
  if (percurso === null) throw new Error('sem percurso')
  return (x - 1 - 0.9 - pontasNoPercurso(posicionar(percurso, trem.vagoes, s * G, 1, G), 1).nariz / G) / trem.velocidade
}

interface Mesa {
  map: MapData
  /** Onde o trem está a cada tique, em casas; ausente = a mesa sem trem. */
  passos?: readonly number[]
  trem?: Trem
  /** Um segundo trem, e onde ele está quando o primeiro está em `casa`. */
  outro?: { trem: Trem; em: (casa: number) => number }
  /** A cena de trás: é lá que está a ficha do grupo. */
  longe?: MapData
  /** O mestre ligou o som do trem na TV. */
  somNaTv?: true
}

/** O que cada conexão recebe, e o que recebe a segunda TV, que entra só no fim. */
function mesa({ map, passos, trem = TREM, outro, longe, somNaTv }: Mesa) {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: CODIGO, visionRadius: 400, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: () => 0.5, tableKey: CHAVE })
  const trensEm = (casa: number) => [{ trem, casa }, ...(outro === undefined ? [] : [{ trem: outro.trem, casa: outro.em(casa) }])]
  const mundo = (casa?: number): HostWorld => ({
    open: {
      sceneId: 'c1',
      name: 'Pátio',
      map: casa === undefined ? map : { ...map, trens: trensEm(casa).map((t) => ({ ...t.trem, pos: t.casa })) },
      ...(casa === undefined ? {} : { trens: trensEm(casa).map((t) => tremEm(map, t.casa, t.trem)) }),
    },
    background: longe === undefined ? [] : [{ sceneId: 'c2', name: 'Longe', map: longe }],
    ...(somNaTv === undefined ? {} : { somDoTremNaTv: somNaTv }),
  })
  const primeiro = passos?.[0]
  const [entrada] = s.handleMessage('ana', { type: 'join', code: CODIGO, name: 'Ana' }, mundo(primeiro)).outbound
  if (entrada?.msg.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrada.msg.playerId, 'ana')
  const [daBia] = s.handleMessage('bia', { type: 'join', code: CODIGO, name: 'Bia' }, mundo(primeiro)).outbound
  if (daBia?.msg.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(daBia.msg.playerId, 'bia')
  s.setTableScene(tableSceneKey(mundo().open))
  const tv = { type: 'join', code: CODIGO, name: 'Mesa', role: 'table', tableKey: CHAVE } as const
  const saiu = [...s.handleMessage('tv', tv, mundo(primeiro)).outbound, ...s.broadcast(mundo(primeiro)).outbound]
  const avisouEm: number[] = []
  for (const casa of passos ?? []) {
    agora += 200
    // Como no relógio: cada trem tem a `vez` dele, e a repete enquanto a chegada dura.
    const aviso = trensEm(casa).flatMap((t, i) => s.tremAvisou(mundo(casa), { sceneId: 'c1', tremId: t.trem.id, fichas: avisosEm(map, t.casa, t.trem, i + 1) }).outbound)
    if (aviso.length > 0) avisouEm.push(casa)
    saiu.push(...aviso)
    saiu.push(...s.tremAndou(mundo(casa)).outbound, ...s.tremApitou(mundo(casa), 'c1', trem.id, true).outbound)
  }
  const ultimo = mundo(passos?.at(-1))
  saiu.push(...s.broadcast(ultimo).outbound)
  const de = (clientId: string): HostMessage[] => saiu.filter((o) => o.clientId === clientId).map((o) => o.msg)
  return { tv: de('tv'), ana: de('ana'), bia: de('bia'), avisouEm, tarde: s.handleMessage('tv2', tv, ultimo).outbound.map((o) => o.msg) }
}

const avisos = (fio: readonly HostMessage[]) => fio.filter((m) => m.type === 'trem.aviso')
const vistas = (fio: readonly HostMessage[]) => fio.flatMap((m) => (m.type === 'trem.vista' ? [m] : []))

describe('o trem para quem está à mesa', () => {
  it('a TV recebe só o vagão que o grupo vê; o que ele não vê não deixa sinal nenhum nela', () => {
    const naLinha = ficha('ana', 20, 9)
    const escondidos: Record<string, Mesa> = {
      'o trem oculto': { map: mapa(linha(), [naLinha]), passos: anda(18, 40), trem: { ...TREM, secret: true } },
      'dentro do túnel': { map: mapa(linha(TUNEL), [ficha('ana', 34, 9)]), passos: anda(42, 44) },
      'na linha oculta': { map: mapa(linha({ secret: true }), [naLinha]), passos: anda(18, 40) },
      'na zona oculta': { map: mapa(linha(), [naLinha], { concealZones: [{ id: 'z', name: 'Depósito', points: [0, 70].flatMap((x) => [{ x: x * G, y: (x === 0 ? 3 : 8) * G }, { x: x * G, y: (x === 0 ? 8 : 3) * G }]), revealed: false }] }), passos: anda(18, 40) },
      'com o terreno escondido deles': { map: mapa(linha(), [naLinha], { ocultasDoJogador: ['terreno'] }), passos: anda(18, 40) },
      'longe da vista': { map: mapa(linha(), [ficha('ana', 5, 9)]), passos: anda(40, 60) },
      'com o grupo noutra cena': { map: mapa(linha(), []), passos: anda(18, 40), longe: { ...mapa(linha(), [naLinha]), id: 'm2' } },
    }
    for (const [caso, com] of Object.entries(escondidos)) {
      const { tv, tarde, ana } = mesa(com)
      const sem = mesa({ ...com, passos: undefined })
      expect(tv, caso).toEqual(sem.tv)
      expect(tarde, `${caso}, e a TV que entrou depois`).toEqual(sem.tarde)
      expect(vistas(ana), `${caso}, e a jogadora`).toEqual([])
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

    // SAIA DO TRILHO. A Ana está nele e o trem vem da esquerda: um aviso só, dois segundos antes, e nem a Bia, ao lado, nem a TV o recebem.
    const QUE_AVISA: Trem = { ...TREM, aviso: { antesS: 2, tremor: 35 }, efeitos: { apito: 80 } }
    const noTrilho = ficha('ana', 45, 6)
    const aoLado = ficha('bia', 45, 9)
    const chegando = { map: mapa(linha(), [noTrilho, aoLado]), passos: anda(18, 39) }
    const avisada = mesa({ ...chegando, trem: QUE_AVISA })
    expect(avisos(avisada.ana)).toEqual([{ type: 'trem.aviso', lado: 6, tremor: 35, apito: 80 }])
    expect([...avisos(avisada.bia), ...avisos(avisada.tv)]).toEqual([])
    const falta = quantoFalta(chegando.map, avisada.avisouEm[0] ?? NaN, QUE_AVISA, 45)
    expect(falta).toBeGreaterThan(1.7)
    expect(falta).toBeLessThanOrEqual(2)

    // O que ela não pode ver não a avisa: o fio dela é o mesmo do trem que não avisa ninguém.
    const caixa = (x1: number, x2: number) => [[x1, 3], [x2, 3], [x2, 8], [x1, 8]].map(([x, y]) => ({ x: x * G, y: y * G }))
    const sala = (room: Partial<NonNullable<Region['room']>>, extra: Partial<Region> = {}): Region => ({ id: 'sala', points: caixa(2, 40), tag: '', fillColor: '#333333', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Galpão', ...room }, ...extra })
    const NA_ZONA: Partial<MapData> = { concealZones: [{ id: 'z', name: 'Depósito', points: caixa(2, 40), revealed: false }] }
    const calados: Record<string, Mesa> = {
      'o trem oculto': { ...chegando, trem: { ...QUE_AVISA, secret: true } },
      'dentro do túnel': { map: mapa(linha(TUNEL), [ficha('ana', 48, 6), aoLado]), passos: anda(30, 42), trem: QUE_AVISA },
      'a linha oculta': { map: mapa(linha({ secret: true }), [noTrilho, aoLado]), passos: anda(18, 39), trem: QUE_AVISA },
      'a zona oculta': { map: mapa(linha(), [noTrilho, aoLado], NA_ZONA), passos: anda(18, 34), trem: QUE_AVISA },
      'a sala secreta': { map: mapa(linha(), [noTrilho, aoLado], { regions: [sala({}, { secret: true })] }), passos: anda(18, 34), trem: QUE_AVISA },
      'o telhado fechado': { map: mapa(linha(), [noTrilho, aoLado], { regions: [sala({ roof: true })] }), passos: anda(18, 34), trem: QUE_AVISA },
    }
    for (const [caso, com] of Object.entries(calados)) {
      const { aviso: _sem, ...mudo } = com.trem ?? QUE_AVISA
      expect(mesa(com).ana, caso).toEqual(mesa({ ...com, trem: mudo }).ana)
    }
    // Saindo da zona, o trem já à vista ainda avisa. E na linha que o mestre abriu com o pincel ele nunca esteve escondido.
    expect(avisos(mesa({ map: mapa(linha(), [noTrilho, aoLado], NA_ZONA), passos: anda(18, 42), trem: QUE_AVISA }).ana)).toHaveLength(1)
    const NO_PINCEL: Partial<MapData> = { concealZones: NA_ZONA.concealZones?.map((zona) => ({ ...zona, unveiledCells: strokeCells([{ x: 2 * G, y: 6 * G }, { x: 40 * G, y: 6 * G }], 2 * G) })) }
    expect.soft(avisos(mesa({ map: mapa(linha(), [noTrilho, aoLado], NO_PINCEL), passos: anda(18, 34), trem: QUE_AVISA }).ana)).toHaveLength(1)

    // Dois trens para cima dela, um de cada lado: um aviso de cada um, e não um a cada tique.
    const deLa: Trilho = { id: 'linha_do_sul', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 57 }, (_, i) => ({ x: (60 - i) * G, y: 6.4 * G })) }
    const soALocomotiva = { ...QUE_AVISA, vagoes: QUE_AVISA.vagoes.slice(0, 1) }
    const osDois = mesa({
      map: { ...mapa(linha(), [ficha('ana', 32, 6)]), trilhos: [linha(), deLa] },
      passos: anda(14, 26),
      trem: soALocomotiva,
      outro: { trem: { ...soALocomotiva, id: 'trem_do_sul', trilho: 'linha_do_sul' }, em: (casa) => casa - 3 },
    })
    expect(avisos(osDois.ana).map((m) => m.type === 'trem.aviso' && m.lado)).toEqual([6, 2])
  })

  it('a TV nasce muda; com o som ligado ela ouve o trem que o grupo vê, e do escondido nada', () => {
    expect(useTrensStore.getState().somNaTv).toBe(false)
    const forcas = (fio: readonly HostMessage[]) => vistas(fio).flatMap((m) => m.novos ?? []).map((cara) => cara[4].slice(2))
    const apitos = (fio: readonly HostMessage[]) => fio.filter((m) => m.type === 'trem.apito')
    const aVista: Mesa = { map: mapa(linha(), [ficha('ana', 20, 9)]), passos: anda(18, 26), trem: { ...TREM, efeitos: { som: 70, apito: 80 } } }
    const muda = mesa(aVista)
    expect([new Set(forcas(muda.tv).flat()), apitos(muda.tv)]).toEqual([new Set([0]), []])
    const comSom = mesa({ ...aVista, somNaTv: true })
    expect(new Set(forcas(comSom.tv).map(String))).toEqual(new Set(['70,80']))
    const deUm = vistas(comSom.tv).flatMap((m) => m.v.map(([n]) => n))
    expect(apitos(comSom.tv).length).toBeGreaterThan(3)
    expect(apitos(comSom.tv).every((m) => m.type === 'trem.apito' && 'n' in m && deUm.includes(m.n))).toBe(true)
    // O apito do mestre no trem escondido chega à jogadora perto dele só pela força; à TV, que é de todos, nem isso.
    const escondido: Mesa = { ...aVista, map: mapa(linha(TUNEL), [ficha('ana', 34, 9)]), passos: anda(42, 44), somNaTv: true }
    expect(mesa(escondido).tv).toEqual(mesa({ ...escondido, passos: undefined }).tv)
  })
})
