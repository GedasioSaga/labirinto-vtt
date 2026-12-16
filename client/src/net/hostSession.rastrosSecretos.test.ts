import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Region, RegionPoint, Token } from '../types/map'
import type { MarcaDeRastro, RastrosDoMapa, TipoDeMarca } from '../types/mapa/rastros'
import type { RastrosNoFio } from '../regras/rastrosNoFio'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'

/**
 * RASTROS SEM VAZAR (mecânica 1 de `docs/planos/mecanicas-novas/PLANO.md`), no molde de
 * `hostSession.vidaSecreta.test.ts`: duas mesas com o mesmo relógio falso. As duas têm as marcas que a Ana vê; uma
 * tem também marcas novas a cada tique em sala secreta, em zona oculta, fora da vista, em outro piso, em outra cena e
 * de um tipo que o mestre desligou (o sangue). A mesa com elas difunde a cada tique; a sem elas, só quando o que a
 * Ana vê muda. As duas mandam as MESMAS mensagens nos MESMOS instantes, `rev` e `base` incluídos: a marca escondida
 * não aparece, não muda a idade das que se veem e não produz envio nenhum (o pulo entre dois patches segue 1).
 */

const CODE = 'RAST01'
const GRID = 50
const RADIUS = 700
const TIQUE_MS = 200
const TIQUES = 8
const INICIO = 1_000_000

type Caixa = { minX: number; minY: number; maxX: number; maxY: number }
const PRACA: Caixa = { minX: 50, minY: 50, maxX: 1150, maxY: 750 }
const COFRE: Caixa = { minX: 1150, minY: 300, maxX: 1350, maxY: 500 }
const BECO: Caixa = { minX: 1700, minY: 50, maxX: 1950, maxY: 750 }
const TENDA: Caixa = { minX: 900, minY: 100, maxX: 1100, maxY: 250 }

const retangulo = (b: Caixa): RegionPoint[] => [{ x: b.minX, y: b.minY }, { x: b.maxX, y: b.minY }, { x: b.maxX, y: b.maxY }, { x: b.minX, y: b.maxY }]
const sala = (id: string, caixa: Caixa, extra: Partial<Region> = {}): Region => ({ id, points: retangulo(caixa), tag: '', fillColor: '#1e8c8c', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: `Sala ${id}` }, ...extra })
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null })
const marca = (id: number, x: number, y: number, nasceu: number, extra: { tipo?: TipoDeMarca; piso?: number } = {}): MarcaDeRastro => ({ id, x, y, ang: 0.3, tipo: extra.tipo ?? 'pegada', nasceu, piso: extra.piso ?? 0, fichaId: 'f-ana' })
const chao = { id: 'chao', shape: { kind: 'rect' as const, cx: 1000, cy: 400, w: 2000, h: 800 }, op: 'add' as const, modifiers: {} }

const RASTROS: RastrosDoMapa = { ligado: true, duracaoMin: 20, pegadas: true, sangue: { ligado: false, limiarDaVida: 30 }, quem: 'jogadores' }

function praca(t: number): MapData {
  return {
    ...createEmptyMap('m-praca', 'Praça', 40, 16, GRID),
    floor: [chao],
    regions: [sala('r-praca', PRACA), sala('r-cofre', COFRE, { secret: true }), sala('r-beco', BECO)],
    concealZones: [{ id: 'z-tenda', name: 'Tenda do mestre', revealed: false, points: retangulo(TENDA) }],
    tokens: [t >= 3 ? ficha('f-ana', 720, 420) : ficha('f-ana', 700, 400), ficha('f-bia', 600, 500)],
    rastros: RASTROS,
  }
}
const OUTRA: MapData = { ...createEmptyMap('m-outra', 'Outra', 40, 16, GRID), floor: [chao], regions: [sala('r-salao', { minX: 50, minY: 50, maxX: 1950, maxY: 750 })], rastros: RASTROS }

/** As marcas à vista da Ana: duas desde o começo e uma terceira no tique 2. */
const aVista = (t: number): MarcaDeRastro[] => [marca(1, 650, 380, INICIO - 10_000), marca(2, 680, 390, INICIO - 8_000), ...(t >= 2 ? [marca(3, 700, 450, INICIO + 400)] : [])]

/** As escondidas: uma nova a cada tique, cada uma num segredo diferente (números entre os das que se veem). */
const ESCONDIDAS: Readonly<Record<string, (t: number) => { praca: MarcaDeRastro[]; outra: MarcaDeRastro[] }>> = {
  'sala secreta': (t) => ({ praca: Array.from({ length: t + 1 }, (_, i) => marca(100 + i, 1200 + 5 * i, 350, INICIO + 200 * i)), outra: [] }),
  'zona oculta': (t) => ({ praca: Array.from({ length: t + 1 }, (_, i) => marca(200 + i, 950 + 5 * i, 150, INICIO + 200 * i)), outra: [] }),
  'fora da vista': (t) => ({ praca: Array.from({ length: t + 1 }, (_, i) => marca(300 + i, 1750 + 10 * i, 300, INICIO + 200 * i)), outra: [] }),
  'outro piso': (t) => ({ praca: Array.from({ length: t + 1 }, (_, i) => marca(400 + i, 640 + 5 * i, 420, INICIO + 200 * i, { piso: 1 })), outra: [] }),
  'tipo que o mestre desligou': (t) => ({ praca: Array.from({ length: t + 1 }, (_, i) => marca(500 + i, 660 + 5 * i, 430, INICIO + 200 * i, { tipo: 'sangue' })), outra: [] }),
  'outra cena': (t) => ({ praca: [], outra: Array.from({ length: t + 1 }, (_, i) => marca(600 + i, 500 + 10 * i, 400, INICIO + 200 * i)) }),
}
const TODAS = (t: number) => {
  const partes = Object.values(ESCONDIDAS).map((parte) => parte(t))
  return { praca: partes.flatMap((p) => p.praca), outra: partes.flatMap((p) => p.outra) }
}

interface Envio { tique: number; clientId: string; msg: HostMessage }

/** A Ana avisa que lê os rastros; a Bia é a página antiga (avisa só o remendo e o grupo). */
function mesa(marcas: (t: number) => { praca: MarcaDeRastro[]; outra: MarcaDeRastro[] }, difunde: (t: number) => boolean): Envio[] {
  let agora = INICIO
  let n = 0
  const s = createHostSession({ code: CODE, visionRadius: RADIUS, now: () => agora, randomId: () => `id-${(n += 1)}`, patchMinSnapshotLength: 0 })
  const mundo = (t: number): HostWorld => {
    const m = marcas(t)
    return {
      open: { sceneId: 'praca', name: 'Praça', map: praca(t), ...(m.praca.length > 0 ? { rastros: m.praca } : {}) },
      background: [{ sceneId: 'outra', name: 'Outra', map: OUTRA, ...(m.outra.length > 0 ? { rastros: m.outra } : {}) }],
    }
  }
  const saida: Envio[] = []
  const guarda = (tique: number, res: HostResult): void => {
    for (const o of res.outbound) saida.push({ tique, clientId: o.clientId, msg: o.msg })
  }
  const inicio = mundo(0)
  for (const [clientId, nome, fichaId] of [['c-ana', 'Ana', 'f-ana'], ['c-bia', 'Bia', 'f-bia']] as const) {
    const res = s.handleMessage(clientId, { type: 'join', code: CODE, name: nome }, inicio)
    const welcome = res.outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    guarda(-1, res)
    s.assignToken(welcome.playerId, fichaId)
  }
  guarda(-1, s.handleMessage('c-ana', { type: 'view.patches', grupo: true, vida: true, rastros: true }, inicio))
  guarda(-1, s.handleMessage('c-bia', { type: 'view.patches', grupo: true }, inicio))
  guarda(-1, s.broadcast(inicio))
  for (let t = 0; t < TIQUES; t += 1) {
    agora += TIQUE_MS
    if (difunde(t)) guarda(t, s.broadcast(mundo(t)))
  }
  return saida
}

const SO_QUANDO_MUDA = (t: number): boolean => t === 2 || t === 3
const A_CADA_TIQUE = (): boolean => true
const rastrosDe = (saida: readonly Envio[], clientId: string): RastrosNoFio[] =>
  saida.flatMap((e) => (e.clientId === clientId && (e.msg.type === 'snapshot' || e.msg.type === 'patch') && e.msg.rastros != null ? [e.msg.rastros] : []))

describe('rastros: a jogadora só recebe as marcas que vê', () => {
  const semElas = mesa((t) => ({ praca: aVista(t), outra: [] }), SO_QUANDO_MUDA)

  it('controle: a Ana recebe as marcas à vista, sem número, ficha nem piso, e a página antiga nunca recebe o campo', () => {
    const daAna = rastrosDe(semElas, 'c-ana')
    expect(daAna.map((r) => r.m.length)).toEqual([2, 3])
    expect(daAna[1]?.m.map(([x, y]) => [x, y])).toEqual([[650, 380], [680, 390], [700, 450]])
    expect(daAna[0]?.m[0]).toEqual([650, 380, 3, 0, 10])
    expect(JSON.stringify(daAna)).not.toMatch(/f-ana|fichaId|piso|"id"/)
    expect(semElas.filter((e) => e.clientId === 'c-bia').map((e) => JSON.stringify(e.msg)).join('')).not.toContain('"rastros"')
  })

  it.each([...Object.keys(ESCONDIDAS), 'tudo junto'])('marca escondida (%s): as mesmas mensagens nos mesmos instantes, rev e base incluídos', (caso) => {
    const escondidas = ESCONDIDAS[caso] ?? TODAS
    const comElas = mesa((t) => {
      const e = escondidas(t)
      return { praca: [...e.praca.slice(0, 1), ...aVista(t), ...e.praca.slice(1)], outra: e.outra }
    }, A_CADA_TIQUE)
    expect(comElas.length).toBe(semElas.length)
    comElas.forEach((e, i) => expect(e, `mensagem ${i}`).toEqual(semElas[i]))
  })
})
