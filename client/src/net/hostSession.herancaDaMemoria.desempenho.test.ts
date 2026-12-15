/**
 * MEMÓRIA POR FICHA NO TEMPO DE JOGO (degrau 3 do R0.4, 15/12/2026).
 *
 * O app de prova mostrou o mestre ficando mais lento com o tempo de mesa: a
 * herança da memória das fichas (`inheritFromTokens`, que chama
 * `mergeExploration`) foi de 135 para 1.719 ms a cada 10 s em 4 minutos
 * (`docs/desempenho/rotina-r04-app/RELATORIO.md`). Aqui a mesa do R0.4 (as 8
 * salas de `desempenho/mapaDaRotina.ts`, 30 fichas com vida, 5 jogadoras) roda
 * 4 minutos de relógio falso sem o app: as jogadoras andam como gente (um passo
 * a cada ~0,4 s), uma ficha com vida anda a cada tique de 200 ms (o que faz o
 * mestre refazer as vistas, como a multidão faz) e a difusão sai a cada tique.
 * A porta norte do pátio abre e fecha como no R0.4: pelo vão, cada passo dá um
 * anel de visão novo, e é isso que faz a memória crescer (com tudo fechado o
 * anel é a sala, sempre igual). Mede o tempo dentro de `mergeExploration` em
 * cada janela de 10 s.
 *
 * O mapa é montado aqui (mesmas salas e portas): o `mapaDaRotina.ts` lê o
 * `process.env` e fica fora do `tsc` do app.
 *
 * Teste de tempo: mora no projeto `desempenho` (`client/vitest.projetos.json`).
 */
import { describe, expect, it, vi } from 'vitest'
import { buildRoomFromDraft } from '../lib/drawingFactory'
import { addDoorOnWall, addRoom, addToken, createEmptyMap } from '../lib/mapFactory'
import type { MapData } from '../types/map'
import { createHostSession } from './hostSession'

/** Tempo e chamadas da janela; `aneis` é a maior memória de jogador vista (anéis/vértices), igual antes e depois do conserto. */
const medida = vi.hoisted(() => ({ ms: 0, chamadas: 0, aneis: '', maxV: 0 }))

vi.mock('../lib/exploration', async (original) => {
  const mod = await original<typeof import('../lib/exploration')>()
  return {
    ...mod,
    mergeExploration: (...args: Parameters<typeof mod.mergeExploration>) => {
      const t0 = performance.now()
      const r = mod.mergeExploration(...args)
      medida.ms += performance.now() - t0
      medida.chamadas += 1
      if (args[0].ringVertices > medida.maxV) {
        medida.maxV = args[0].ringVertices
        medida.aneis = `${args[0].rings.length}/${args[0].ringVertices}`
      }
      return r
    },
  }
})

const CODE = 'AB12CD'
const G = 64
const VISION = 30 * G
/** O tique da vida: a difusão sai 5 vezes por segundo. */
const TIQUE_MS = 200
/** Um passo de jogadora a cada 2 tiques (~0,4 s, o robô "como gente" do R0.4). */
const TIQUES_POR_PASSO = 2
const DURACAO_MS = 4 * 60_000
const JANELA_MS = 10_000
/** A porta norte do pátio abre e fecha 5 vezes por minuto, como o mestre faz no R0.4. */
const PORTA_MS = 6_000
/** A herança na última janela não passa disto vezes a da 2ª janela (a 1ª ainda está enchendo a memória). */
const CRESCIMENTO_MAXIMO = 2
/** Prazo do teste: as 1.200 difusões com 5 jogadoras levam ~10-30 s sob carga. */
const PRAZO_MS = 240_000

interface Sala {
  id: string
  x0: number
  y0: number
  x1: number
  y1: number
  porta: 'cima' | 'baixo' | 'todas'
  fichas: number
}

/** As salas e as fichas com vida de `desempenho/mapaDaRotina.ts`, em casas. */
const SALAS: readonly Sala[] = [
  { id: 'sala-patio', x0: 14, y0: 12, x1: 38, y1: 28, porta: 'todas', fichas: 9 },
  { id: 'sala-1', x0: 2, y0: 2, x1: 10, y1: 10, porta: 'baixo', fichas: 3 },
  { id: 'sala-2', x0: 15, y0: 2, x1: 23, y1: 10, porta: 'baixo', fichas: 3 },
  { id: 'sala-3', x0: 28, y0: 2, x1: 36, y1: 10, porta: 'baixo', fichas: 3 },
  { id: 'sala-4', x0: 41, y0: 2, x1: 49, y1: 10, porta: 'baixo', fichas: 3 },
  { id: 'sala-5', x0: 3, y0: 30, x1: 11, y1: 38, porta: 'cima', fichas: 3 },
  { id: 'sala-6', x0: 22, y0: 30, x1: 30, y1: 38, porta: 'cima', fichas: 3 },
  { id: 'sala-7', x0: 41, y0: 30, x1: 49, y1: 38, porta: 'cima', fichas: 3 },
]

interface Jogadora {
  clientId: string
  nome: string
  tokenId: string
  inicio: { col: number; lin: number }
  caixa: { x0: number; y0: number; x1: number; y1: number }
}

const centro = (col: number, lin: number) => ({ x: col * G + G / 2, y: lin * G + G / 2 })
const sala = (id: string): Sala => SALAS.find((s) => s.id === id) ?? SALAS[0]
const dentro = (s: Sala) => ({ x0: s.x0 + 1, y0: s.y0 + 1, x1: s.x1 - 2, y1: s.y1 - 2 })

/** As 5 jogadoras do R0.4: Ana e Bia perto do meio do pátio, Caio no pátio, Duda na sala 2, Eva na sala 6. */
function jogadoras(): Jogadora[] {
  const meio = { col: 26, lin: 20 }
  const perto = { x0: meio.col - 5, y0: meio.lin - 3, x1: meio.col + 5, y1: meio.lin + 3 }
  const j = (nome: string, inicio: { col: number; lin: number }, caixa: Jogadora['caixa']): Jogadora => ({ clientId: `c-${nome}`, nome, tokenId: `tok-${nome}`, inicio, caixa })
  return [
    j('ana', { col: meio.col - 4, lin: meio.lin - 1 }, perto),
    j('bia', { col: meio.col + 4, lin: meio.lin - 1 }, perto),
    j('caio', { col: meio.col, lin: meio.lin + 4 }, dentro(sala('sala-patio'))),
    j('duda', { col: 16, lin: 3 }, dentro(sala('sala-2'))),
    j('eva', { col: 23, lin: 31 }, dentro(sala('sala-6'))),
  ]
}

function mapaDaMesa(js: readonly Jogadora[]): { map: MapData; portaNorte: string } {
  let map = createEmptyMap('map_rotina', 'Rotina', 52, 40, G)
  map = {
    ...map,
    floor: [{ id: 'chao', shape: { kind: 'rect', cx: (52 * G) / 2, cy: (40 * G) / 2, w: 52 * G, h: 40 * G }, op: 'add', modifiers: {} }],
    fog: { mode: 'per-token', revealed: [] },
    visionCells: 30,
    periodoFixo: 'tarde',
  }
  for (const s of SALAS) {
    const paredes: [string, string, string, string] = [`${s.id}-cima`, `${s.id}-direita`, `${s.id}-baixo`, `${s.id}-esquerda`]
    const montada = buildRoomFromDraft(s.id, paredes, { x: s.x0 * G, y: s.y0 * G }, { x: s.x1 * G, y: s.y1 * G }, '#8d8470', undefined, s.id)
    map = addRoom(map, montada.region, montada.walls)
    const mx = ((s.x0 + s.x1) / 2) * G
    const my = ((s.y0 + s.y1) / 2) * G
    const portas: Array<[0 | 1 | 2 | 3, { x: number; y: number }]> = [
      [0, { x: mx, y: s.y0 * G }],
      [1, { x: s.x1 * G, y: my }],
      [2, { x: mx, y: s.y1 * G }],
      [3, { x: s.x0 * G, y: my }],
    ]
    for (const [lado, ponto] of portas) {
      if (s.porta === 'todas' || (s.porta === 'cima' && lado === 0) || (s.porta === 'baixo' && lado === 2)) map = addDoorOnWall(map, paredes[lado], ponto, G, 'double')
    }
    for (let i = 0; i < s.fichas; i += 1) {
      const p = centro(s.x0 + 2 + ((i * 2) % (s.x1 - s.x0 - 4)), s.y0 + 2 + Math.floor((i * 2) / (s.x1 - s.x0 - 4)) * 2)
      map = addToken(map, { id: `guarda-${s.id}-${i}`, characterId: null, name: `Guarda ${i}`, ...p, size: 1, image: null, npc: true, vida: { sala: s.id } })
    }
  }
  for (const j of js) map = addToken(map, { id: j.tokenId, characterId: null, name: j.nome, ...centro(j.inicio.col, j.inicio.lin), size: 1, image: null })
  const patio = sala('sala-patio')
  const norte = { x: ((patio.x0 + patio.x1) / 2) * G, y: patio.y0 * G }
  const porta = map.walls.find((w) => w.door !== null && Math.hypot((w.x1 + w.x2) / 2 - norte.x, (w.y1 + w.y2) / 2 - norte.y) < 2)
  if (porta === undefined) throw new Error('a porta norte do pátio não nasceu')
  return { map, portaNorte: porta.id }
}

function semente(seed: number): () => number {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function moverFicha(map: MapData, tokenId: string, x: number, y: number): MapData {
  return { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? { ...t, x, y } : t)) }
}

describe('herança da memória das fichas com o tempo de mesa', () => {
  it(
    'o tempo dentro de mergeExploration por 10 s não cresce com o tempo de jogo',
    () => {
      const js = jogadoras()
      const mesa = mapaDaMesa(js)
      let map = mesa.map
      let relogio = 0
      let n = 0
      const session = createHostSession({ code: CODE, visionRadius: VISION, now: () => relogio, randomId: () => `id-${(n += 1)}` })
      for (const j of js) {
        const welcome = session.handleMessage(j.clientId, { type: 'join', code: CODE, name: j.nome }, map).outbound[0]?.msg
        if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
        session.assignToken(welcome.playerId, j.tokenId)
      }
      session.broadcast(map)
      const rnd = semente(44)
      const alvos = new Map<string, { col: number; lin: number }>()
      const guardas = map.tokens.filter((t) => t.npc === true).map((t) => t.id)
      const janelas: Array<{ mergeMs: number; chamadas: number; difusaoMs: number; aneis: string }> = []
      let difusaoMs = 0
      medida.ms = 0
      medida.chamadas = 0
      let req = 0
      for (let tique = 1; tique * TIQUE_MS <= DURACAO_MS; tique += 1) {
        relogio = tique * TIQUE_MS
        if (tique % TIQUES_POR_PASSO === 0) {
          for (const j of js) {
            const ficha = map.tokens.find((t) => t.id === j.tokenId)
            if (ficha === undefined) throw new Error('ficha sumiu')
            const col = Math.floor(ficha.x / G)
            const lin = Math.floor(ficha.y / G)
            let alvo = alvos.get(j.tokenId)
            if (alvo === undefined || (alvo.col === col && alvo.lin === lin)) {
              alvo = { col: j.caixa.x0 + Math.floor(rnd() * (j.caixa.x1 - j.caixa.x0 + 1)), lin: j.caixa.y0 + Math.floor(rnd() * (j.caixa.y1 - j.caixa.y0 + 1)) }
              alvos.set(j.tokenId, alvo)
            }
            const para = centro(col + Math.sign(alvo.col - col), lin + Math.sign(alvo.lin - lin))
            req += 1
            const r = session.handleMessage(j.clientId, { type: 'token.move', reqId: `r${req}`, tokenId: j.tokenId, ...para }, map)
            if (r.applyMove === undefined) alvos.delete(j.tokenId)
            else map = moverFicha(map, r.applyMove.tokenId, r.applyMove.x, r.applyMove.y)
          }
        }
        if (relogio % PORTA_MS === 0) {
          const aberta = (relogio / PORTA_MS) % 2 === 1
          map = { ...map, walls: map.walls.map((w) => (w.id === mesa.portaNorte && w.door !== null ? { ...w, door: { ...w.door, open: aberta } } : w)) }
        }
        // A ficha com vida que anda neste tique (a multidão faz o mestre refazer as vistas a cada tique).
        const guarda = map.tokens.find((t) => t.id === guardas[tique % guardas.length])
        if (guarda !== undefined) map = moverFicha(map, guarda.id, guarda.x + (tique % 2 === 0 ? G : -G), guarda.y)
        const t0 = performance.now()
        session.broadcast(map)
        difusaoMs += performance.now() - t0
        if (relogio % JANELA_MS === 0) {
          janelas.push({ mergeMs: medida.ms, chamadas: medida.chamadas, difusaoMs, aneis: medida.aneis })
          medida.ms = 0
          medida.chamadas = 0
          difusaoMs = 0
        }
      }
      const linha = janelas.map((j, i) => `${(i + 1) * 10}s ${j.mergeMs.toFixed(0)}/${j.difusaoMs.toFixed(0)}ms(${j.chamadas} aneis ${j.aneis})`).join(' | ')
      console.info(`[heranca-da-memoria] merge/difusao por 10 s: ${linha}`)
      const segunda = janelas[1]
      const ultima = janelas[janelas.length - 1]
      if (segunda === undefined || ultima === undefined) throw new Error('janelas faltando')
      expect(ultima.chamadas).toBeGreaterThan(0)
      expect(ultima.mergeMs).toBeLessThanOrEqual(Math.max(segunda.mergeMs, 1) * CRESCIMENTO_MAXIMO)
    },
    PRAZO_MS,
  )
})
