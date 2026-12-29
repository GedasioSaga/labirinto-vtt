/**
 * O TREM NO FIO (28/12/2026): a jogadora recebe só o vagão que vê. O trem no túnel, na linha oculta, na zona oculta ou longe não manda
 * nada, nem ao passar: a mesa com ele e a mesa sem ele mandam as mesmas mensagens.
 */
import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { PARTES_DO_CARRO, posicionar } from '../regras/ferrovia/composicao'
import { comAParteAVista, quemEstaEmCima, type TremNaCena } from '../regras/ferrovia/naCena'
import { percursoDoTrem } from '../regras/ferrovia/percurso'
import { lugarNoMapa } from '../regras/ferrovia/quemVai'
import type { MapData, Token, Trilho } from '../types/map'
import type { Trem } from '../types/mapa/trens'
import { createHostSession, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'
import { parseTremDoMestre } from './protocoloDoTrem'

const G = 50
const RAIO = 400
const linha = (extra: Partial<Trilho> = {}): Trilho => ({ id: 'linha_do_norte', nome: 'Rota do porto velho', tipo: 'carga', bitola: 1.4, pontos: Array.from({ length: 64 }, (_, i) => ({ x: (i + 1) * G, y: 6 * G })), ...extra })
const TUNEL: Pick<Trilho, 'trechos'> = { trechos: [{ jeito: 'tunel', de: 21, ate: 45 }] }
const TREM: Trem = {
  id: 'trem_do_cobre',
  nome: 'Expresso da mina',
  trilho: 'linha_do_norte',
  pos: 0,
  sentido: 1,
  velocidade: 6,
  vagoes: [
    { id: 'v_loco', tipo: 'diesel' },
    { id: 'v_fechado', tipo: 'fechado', cor: '#336699' },
  ],
}
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, ...extra })

/** O trem com o truque da frente a `s` casas do começo da linha. */
function tremEm(map: MapData, s: number, trem: Trem = TREM, andando = true): TremNaCena {
  const percurso = percursoDoTrem(map.trilhos, trem.trilho, G)
  if (percurso === null) throw new Error('sem percurso')
  const parado = { trem, piso: 0, andando, quando: Math.round(s * 1000), carros: comAParteAVista(percurso, posicionar(percurso, trem.vagoes, s * G, 1, G)) }
  return { ...parado, bordo: quemEstaEmCima(map.tokens, parado, G), portas: 0 }
}

interface Mesa {
  map: MapData
  /** Onde o trem está a cada tique, em casas; ausente = a mesa sem trem. */
  passos?: readonly number[]
  trem?: Trem
  /** As fichas dela. */
  delas?: readonly string[]
  batalha?: boolean
}

/** Tudo o que o cliente da Ana recebe, da entrada ao último tique, e a sessão para o que vier depois. */
function mesa({ map, passos, trem = TREM, delas = ['ana'], batalha = false }: Mesa) {
  let n = 0
  let agora = 0
  const s = createHostSession({ code: 'TR12AB', visionRadius: RAIO, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0, sorteDaGente: () => 0.5, getBatalha: () => batalha })
  const mundo = (casa: number | undefined, mapa = map, andando = true): HostWorld => ({
    open: { sceneId: null, name: 'Mapa', map: casa === undefined ? mapa : { ...mapa, trens: [{ ...trem, pos: casa }] }, ...(casa === undefined ? {} : { trens: [tremEm(mapa, casa, trem, andando)] }) },
    background: [],
  })
  const [primeiro] = passos ?? []
  const entrada = s.handleMessage('c1', { type: 'join', code: 'TR12AB', name: 'Ana' }, mundo(primeiro)).outbound
  const [welcome] = entrada.map((o) => o.msg)
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.handleMessage('c1', { type: 'view.patches' }, mundo(primeiro))
  for (const id of delas) s.assignToken(welcome.playerId, id)
  const fio = [...entrada, ...s.broadcast(mundo(primeiro)).outbound]
  for (const casa of passos ?? []) {
    agora += 200
    fio.push(...s.tremAndou(mundo(casa)).outbound, ...s.tremApitou(mundo(casa), '', trem.id, false).outbound)
  }
  fio.push(...s.broadcast(mundo(passos?.at(-1))).outbound)
  const manda = (msg: Parameters<typeof s.handleMessage>[1], casa: number, andando: boolean) => {
    agora += 1000
    return s.handleMessage('c1', msg, mundo(casa, map, andando))
  }
  return { fio: fio.map((o) => o.msg), manda }
}

/** As vistas como a página dela as lê do fio. */
const vistas = (fio: readonly HostMessage[]) =>
  fio.flatMap((m) => {
    if (m.type !== 'trem.vista') return []
    const lida = parseTremDoMestre(JSON.parse(JSON.stringify(m)))
    expect(lida, 'a página lê o que o mestre mandou').toEqual({ novos: [], gente: [], ...m })
    return [m]
  })
const anda = (de: number, ate: number): number[] => Array.from({ length: Math.round((ate - de) / 1.2) }, (_, i) => de + i * 1.2)

function mapa(trilho: Trilho, ana: Token, extra: Partial<MapData> = {}, outras: Token[] = []): MapData {
  return { ...createEmptyMap('m', 'Mapa', 70, 20, G), trilhos: [trilho], tokens: [ana, ...outras], ...extra }
}

describe('o trem no fio da jogadora', () => {
  it('só sai o vagão que ela vê; o do túnel, o da linha oculta e o da zona oculta não mandam nada, e quem vai lá dentro some junto', () => {
    const naLinha = ficha('ana', 20, 9)
    const noMorro = ficha('ana', 34, 9)
    const escondidos: Record<string, Mesa> = {
      'dentro do túnel, embaixo dela': { map: mapa(linha(TUNEL), noMorro), passos: anda(42, 44) },
      'na linha oculta': { map: mapa(linha({ secret: true }), naLinha), passos: anda(18, 40) },
      'o trem oculto': { map: mapa(linha(), naLinha), passos: anda(18, 40), trem: { ...TREM, secret: true } },
      'na zona oculta': { map: mapa(linha(), naLinha, { concealZones: [{ id: 'z', name: 'Depósito', points: [0, 70].flatMap((x) => [{ x: x * G, y: (x === 0 ? 3 : 8) * G }, { x: x * G, y: (x === 0 ? 8 : 3) * G }]), revealed: false }] }), passos: anda(18, 40) },
      'longe da vista': { map: mapa(linha(), ficha('ana', 5, 9)), passos: anda(40, 60) },
    }
    for (const [caso, com] of Object.entries(escondidos)) expect(mesa(com).fio, caso).toEqual(mesa({ map: com.map }).fio)

    // À vista: os dois vagões, sem o nome, a linha nem os ids.
    const aberta = mesa({ map: mapa(linha(), naLinha), passos: anda(18, 26) })
    const vistos = vistas(aberta.fio)
    expect(vistos.length).toBeGreaterThan(5)
    expect(Math.max(...vistos.map((m) => m.v.length))).toBe(2)
    expect(aberta.fio.some((m) => m.type === 'trem.apito')).toBe(true)
    const texto = JSON.stringify(aberta.fio)
    for (const segredo of ['Expresso', 'v_loco', TREM.id, 'linha_do_norte', '"trens"']) expect(texto, segredo).not.toContain(segredo)

    // Entrando no túnel: o vagão que ainda está de fora, e dele só o pedaço de fora. O de dentro não é nem contado.
    const boca = vistas(mesa({ map: mapa(linha(TUNEL), naLinha), passos: [31.5] }).fio).at(-1)
    expect(boca?.v).toHaveLength(1)
    expect(boca?.v[0]?.slice(4, 6)).toEqual([0, 14])
    expect(boca?.novos?.map(([, tipo]) => tipo)).toEqual(['fechado'])

    // A Bia no vagão de dentro do morro não vai à Ana, que está em cima dele; fora do túnel, vai, e a Ana sabe em que vagão.
    const carga = tremEm(mapa(linha(TUNEL), noMorro), 44).carros[1]
    const la = lugarNoMapa(carga, { frente: 1, lado: 0 }, G)
    const bia = (noTunel?: string): Token => ({ ...ficha('bia', 0, 0), ...la, ...(noTunel === undefined ? {} : { noTunel }) })
    expect(JSON.stringify(mesa({ map: mapa(linha(TUNEL), noMorro, {}, [bia(TREM.id)]), passos: [44] }).fio)).not.toContain('bia')
    const comBia = mesa({ map: mapa(linha(), noMorro, {}, [bia()]), passos: [44] })
    expect(vistas(comBia.fio).at(-1)?.gente).toEqual([['bia', expect.any(Number), 64, 0]])

    // Do vagão parado se sobe e se desce; do que anda, não.
    const pedido = mesa({ map: mapa(linha(), ficha('ana', 20, 8)), passos: [22] })
    const n = vistas(pedido.fio).at(-1)?.v[0]?.[0] ?? 0
    expect(pedido.manda({ type: 'trem.subir', tokenId: 'ana', n }, 22, true).outbound.map((o) => o.msg)).toEqual([{ type: 'trem.recusa', reason: 'andando' }])
    const subiu = pedido.manda({ type: 'trem.subir', tokenId: 'ana', n }, 22, false).applyMove
    expect(subiu).toMatchObject({ tokenId: 'ana' })
    expect(Math.abs((subiu?.y ?? 0) - 6 * G)).toBeLessThan(1.5 * G)
    const aBordo = mesa({ map: mapa(linha(), ficha('ana', 20, 6)), passos: [22] })
    const passo = { type: 'token.move', reqId: 'r1', tokenId: 'ana', x: 20 * G, y: 9 * G } as const
    expect(aBordo.manda(passo, 22, true).outbound.map((o) => o.msg)).toEqual([{ type: 'token.move.rejected', reqId: 'r1', reason: 'no_trem' }])
    expect(aBordo.manda({ type: 'trem.descer', tokenId: 'ana' }, 22, true).outbound.map((o) => o.msg)).toEqual([{ type: 'trem.recusa', reason: 'andando' }])
    expect(Math.abs((aBordo.manda({ type: 'trem.descer', tokenId: 'ana' }, 22, false).applyMove?.y ?? 6 * G) - 6 * G)).toBeGreaterThanOrEqual(2 * G)

    // O trem oculto passando por baixo dela não a prende: a recusa contaria que há um trem ali.
    const semSaber = mesa({ map: mapa(linha(), ficha('ana', 20, 6)), passos: [22], trem: { ...TREM, secret: true } })
    expect(JSON.stringify(semSaber.manda(passo, 22, true).outbound)).not.toContain('no_trem')

    // O trem foi apagado (ou desfeito) com a Bia no túnel: a marca dele não vale mais, e a Ana volta a vê-la.
    const semTrem = mesa({ map: mapa(linha(TUNEL), noMorro, {}, [bia('trem_apagado')]) })
    expect(JSON.stringify(semTrem.fio)).toContain('bia')
  })

  it('no túnel, só a passageira sabe que há pedra em volta, e não vê quem está no morro; na batalha não se sobe nem se desce pelo botão', () => {
    const fechado = tremEm(mapa(linha(TUNEL), ficha('ana', 34, 9)), 44).carros[1]
    const la = lugarNoMapa(fechado, { frente: 1, lado: 0 }, G)
    const aBordo = (id: string, extra: Partial<Token> = {}): Token => ({ ...ficha(id, 0, 0), ...la, ...extra })
    // A menos de três casas dela: é até onde a passageira enxerga lá dentro.
    const noMorro = ficha('caio', 33, 8.5)
    const fioDe = (extra: Partial<Mesa> & Pick<Mesa, 'map'>) => mesa({ passos: [44], ...extra }).fio
    const tunelDe = (fio: readonly HostMessage[]) => vistas(fio).map((m) => m.tunel)

    // Ela no vagão, dentro do morro: pedra em volta, e o Caio, em pé no morro, não chega.
    const dentro = fioDe({ map: mapa(linha(TUNEL), aBordo('ana', { noTunel: TREM.id }), {}, [noMorro]) })
    expect(tunelDe(dentro).at(-1)).toBe(1)
    expect(JSON.stringify(dentro)).not.toContain('caio')
    // Com o morro dentro de uma zona oculta, a pedra continua lá, mesmo para quem está ao lado da zona.
    const zona = { id: 'z', name: 'Mina', points: [30, 40].flatMap((x) => [{ x: x * G, y: (x === 30 ? 3 : 8) * G }, { x: x * G, y: (x === 30 ? 8 : 3) * G }]), revealed: false }
    expect(JSON.stringify(fioDe({ map: mapa(linha(TUNEL), aBordo('ana', { noTunel: TREM.id }), { concealZones: [zona] }, [noMorro]) }))).not.toContain('caio')
    // Com uma ficha dela do lado de fora, ela vê o capim e o Caio. A escondida não é olho dela.
    const outra = ficha('duda', 30, 9)
    const comDuas = { map: mapa(linha(TUNEL), aBordo('ana', { noTunel: TREM.id }), {}, [noMorro, outra]), delas: ['ana', 'duda'] }
    expect(tunelDe(fioDe(comDuas)).every((t) => t === undefined)).toBe(true)
    expect(JSON.stringify(fioDe(comDuas))).toContain('caio')
    expect(tunelDe(fioDe({ ...comDuas, map: { ...comDuas.map, tokens: comDuas.map.tokens.map((t) => (t.id === 'duda' ? { ...t, hidden: true } : t)) } })).at(-1)).toBe(1)
    // Na boca do túnel, o colega do mesmo vagão, duas casas atrás e ainda de fora, continua com ela; o Caio, em pé no morro, não chega.
    const naBoca = tremEm(mapa(linha(TUNEL), noMorro), 34).carros[1]
    const noVagao = (id: string, frente: number, extra: Partial<Token> = {}): Token => ({ ...ficha(id, 0, 0), ...lugarNoMapa(naBoca, { frente, lado: 0 }, G), ...extra })
    const deFora = ((naBoca.parte?.[1] ?? 0) / PARTES_DO_CARRO - 0.5) * (naBoca.comprimento / G)
    const boca = JSON.stringify(fioDe({ map: mapa(linha(TUNEL), noVagao('ana', deFora + 0.8, { noTunel: TREM.id }), {}, [noVagao('bia', deFora - 1.2), ficha('caio', 24, 8.5)]), passos: [34] }))
    expect(boca).toContain('"tunel":1')
    expect(boca).toContain('bia')
    expect(boca).not.toContain('caio')
    // Em cima do morro não chega nada; na linha oculta sem morro, e fora do túnel, não há pedra.
    expect(JSON.stringify(fioDe({ map: mapa(linha(TUNEL), ficha('ana', 34, 9), {}, [aBordo('bia', { noTunel: TREM.id })]) }))).not.toContain('tunel')
    for (const [trilho, extra] of [[linha({ secret: true }), { noTunel: TREM.id }], [linha(), {}]] as const) {
      const ceuAberto = JSON.stringify(fioDe({ map: mapa(trilho, aBordo('ana', extra), {}, [noMorro]) }))
      expect(ceuAberto).not.toContain('"tunel":')
      expect(ceuAberto, 'a céu aberto ela vê quem está ao lado da linha').toContain('caio')
    }

    const recusa = [{ type: 'trem.recusa', reason: 'batalha' }]
    const perto = mesa({ map: mapa(linha(), ficha('ana', 20, 8)), passos: [22], batalha: true })
    const n = vistas(perto.fio).at(-1)?.v[0]?.[0] ?? 0
    const subir = perto.manda({ type: 'trem.subir', tokenId: 'ana', n }, 22, false)
    expect([subir.applyMove, subir.outbound.map((o) => o.msg)]).toEqual([undefined, recusa])
    const descer = mesa({ map: mapa(linha(), ficha('ana', 20, 6)), passos: [22], batalha: true }).manda({ type: 'trem.descer', tokenId: 'ana' }, 22, false)
    expect([descer.applyMove, descer.outbound.map((o) => o.msg)]).toEqual([undefined, recusa])
  })
})
