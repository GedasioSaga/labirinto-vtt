/**
 * O MESTRE ARRASTANDO UMA FICHA (0.6.39, frente de velocidade): cada passo refaz
 * o recorte de cada jogador. O recorte responde pelos índices
 * (`faixasDoPoligono.ts`, `porBloco`) e tem de mandar exatamente o que mandava
 * lendo tudo: com o cache desligado (`cacheDoRecorte`), cada pergunta volta à
 * conta de origem, e as duas vistas são comparadas inteiras.
 *
 * O custo é contado em leituras de vértice, não em ms.
 */
import { describe, expect, it } from 'vitest'
import type { Agua, Drawing, MapData, PinceladaDeTextura, Region, RegionPoint, Token, TracoDePenhasco, Wall } from '../types/map'
import { cacheDoRecorte } from './cacheDoRecorte'
import { createExploration, type Exploration, markRings } from './exploration'
import { filterMapForPlayer } from './fogFilter'
import { createEmptyMap } from './mapFactory'

const GRADE = 40
const LADO = 4000
const RAIO = 700
const POSSE = { p1: ['heroi'], p2: ['colega'] }

function sorteio(semente: number): () => number {
  let s = semente
  return () => {
    s = (s * 1103515245 + 12345) % 2147483648
    return s / 2147483648
  }
}

const P = (x: number, y: number): RegionPoint => ({ x, y })
const ret = (x: number, y: number, w: number, h: number): RegionPoint[] => [P(x, y), P(x + w, y), P(x + w, y + h), P(x, y + h)]
const volta = (n: number, cx: number, cy: number, raio: (i: number) => number): RegionPoint[] =>
  Array.from({ length: n }, (_, i) => P(cx + Math.cos((i / n) * Math.PI * 2) * raio(i), cy + Math.sin((i / n) * Math.PI * 2) * raio(i)))

const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x, y, size: 1, image: null })
const sala = (id: string, points: RegionPoint[], room: Partial<Region['room'] & object> = {}, extra: Partial<Region> = {}): Region => ({
  id,
  points,
  tag: '',
  fillColor: '#345',
  fillPattern: 'solid',
  data: {},
  room: { shape: 'polygon', name: `nome-${id}`, ...room },
  ...extra,
})
/** As paredes do contorno, com uma porta aberta na primeira. */
const paredesDe = (r: Region): Wall[] =>
  r.points.map((a, i) => {
    const b = r.points[(i + 1) % r.points.length]
    return { id: `${r.id}-p${i}`, x1: a.x, y1: a.y, x2: b.x, y2: b.y, blocksLight: true, blocksMove: true, door: i === 0 ? { kind: 'single', open: true, locked: false } : null, regionId: r.id, regionEdgeIndex: i } as Wall // `as`: só os campos que o recorte lê; a porta de teste não precisa dos opcionais
  })
const pintado = (id: string, points: RegionPoint[]): Drawing => ({ id, kind: 'polygon', points, color: '#654', width: 2, filled: true, fillAlpha: 1 })

/** Uma vila sorteada com tudo o que esconde: teto, cômodo, sala secreta e zona oculta (uma com pedaço pintado). */
function vila(semente: number): MapData {
  const sorte = sorteio(semente)
  const onde = (): number => 200 + sorte() * (LADO - 900)
  const torto = (n: number, raio: number): RegionPoint[] => volta(n, onde() + raio, onde() + raio, () => raio * (0.6 + 0.4 * sorte()))
  const regioes: Region[] = [
    ...Array.from({ length: 12 }, (_, i) => sala(`casa${i}`, ret(onde(), onde(), 200 + sorte() * 300, 200 + sorte() * 300), { roof: true })),
    ...Array.from({ length: 4 }, (_, i) => sala(`torre${i}`, torto(36, 220), { roof: true })),
    ...Array.from({ length: 5 }, (_, i) => sala(`comodo${i}`, torto(30, 200), { comodo: true })),
    ...Array.from({ length: 5 }, (_, i) => sala(`comum${i}`, torto(28, 260))),
    ...Array.from({ length: 4 }, (_, i) => sala(`secreta${i}`, i % 2 === 0 ? torto(26, 150) : ret(onde(), onde(), 240, 160), {}, { secret: true })),
  ]
  const aguas: Agua[] = [
    { id: 'lago', tipo: 'lago', cor: '#4b87a8', pontos: torto(14, 500) },
    { id: 'mar', tipo: 'mar', cor: '#4b87a8', reto: true, pontos: ret(0, 3200, LADO, 780) },
    { id: 'rio', tipo: 'rio', cor: '#4b87a8', pontos: Array.from({ length: 9 }, (_, i) => P(i * 500, 1500 + sorte() * 900)) },
    { id: 'secreta', tipo: 'lago', cor: '#4b87a8', pontos: torto(10, 200), secret: true },
  ]
  const riscos: TracoDePenhasco[] = Array.from({ length: 8 }, (_, i) => ({
    id: `risco${i}`,
    modo: i === 5 ? 'apagar' : 'riscar',
    raio: 40,
    pontos: Array.from({ length: 7 }, (__, k) => P(onde() * 0.2 + k * 450, 400 + i * 420 + sorte() * 200)),
  }))
  const tintas: PinceladaDeTextura[] = Array.from({ length: 10 }, (_, i) => ({
    id: `tinta${i}`,
    tipo: 'pincel',
    textura: 'grama',
    forca: 1,
    raio: 60,
    pontos: Array.from({ length: 12 }, () => P(onde(), onde())),
  }))
  const zonaPintada = ret(1800, 1800, 500, 400)
  return {
    ...createEmptyMap('m', 'Vila', LADO / GRADE, LADO / GRADE, GRADE),
    regions: regioes,
    walls: regioes.flatMap(paredesDe),
    drawings: [...Array.from({ length: 14 }, (_, i) => pintado(`mancha${i}`, torto(90, 300))), { ...pintado('oculta', torto(40, 200)), secret: true }],
    concealZones: [
      { id: 'mata', name: 'Mata', revealed: false, points: torto(44, 350) },
      { id: 'cripta', name: 'Cripta', revealed: false, points: zonaPintada, unveiledCells: ['46,46', '47,46', '46,47', '48,47'] },
    ],
    pins: Array.from({ length: 20 }, (_, i) => ({ id: `pino${i}`, kind: 'exclamacao' as const, x: onde(), y: onde(), description: '', image: null })),
    lights: Array.from({ length: 6 }, (_, i) => ({ id: `luz${i}`, x: onde(), y: onde(), radius: 200, color: '#fff', intensity: 1 })),
    aguas,
    penhascos: riscos,
    texturas: tintas,
    tokens: [ficha('heroi', 2000, 2000), ficha('colega', 2100, 1900), ...Array.from({ length: 12 }, (_, i) => ficha(`npc${i}`, onde(), onde()))],
  }
}

const andando = (map: MapData, id: string, x: number, y: number): MapData => ({ ...map, tokens: map.tokens.map((t) => (t.id === id ? { ...t, x, y } : t)) })

function semCache<T>(f: () => T): T {
  cacheDoRecorte.ligado = false
  try {
    return f()
  } finally {
    cacheDoRecorte.ligado = true
  }
}

describe('o recorte pelos índices é o recorte que lê tudo', () => {
  for (const semente of [1, 2, 3]) {
    it(`vila ${semente}: 12 lugares, sem memória e com a memória de quem andou`, { timeout: 60_000 }, () => {
      const base = vila(semente)
      const sorte = sorteio(semente + 100)
      const memoria: Exploration = createExploration({ width: LADO, height: LADO, grid: GRADE })
      let conhecidas = 0
      for (let k = 0; k < 12; k += 1) {
        const map = andando(base, 'heroi', 200 + sorte() * (LADO - 400), 200 + sorte() * (LADO - 400))
        for (const explorado of [undefined, memoria]) {
          const agora = filterMapForPlayer(map, 'p1', POSSE, RAIO, explorado)
          const antes = semCache(() => filterMapForPlayer(map, 'p1', POSSE, RAIO, explorado))
          expect(JSON.stringify(agora)).toBe(JSON.stringify(antes))
          conhecidas += agora.map.drawings.length + agora.map.regions.length + (agora.map.penhascos?.length ?? 0) + (agora.map.aguas?.length ?? 0)
        }
        markRings(memoria, filterMapForPlayer(map, 'p1', POSSE, RAIO).vision)
      }
      // A vila precisa aparecer na tela: vista vazia é sempre igual.
      expect(conhecidas).toBeGreaterThan(100)
      expect(memoria.rings.length).toBeGreaterThan(3)
    })
  }
})

describe('CUSTO de um passo da ficha', () => {
  it('a mancha que contorna o jogador sem ele a ver por dentro não é lida inteira por raio da visão', () => {
    // Um "C" de 600 vértices em volta da sala fechada onde a ficha anda: a caixa dele cobre a visão inteira, e nenhum raio entra nele.
    const n = 300
    const arco = (r: number): RegionPoint[] => Array.from({ length: n }, (_, i) => P(2000 + Math.cos(0.3 + (i / n) * 5.7) * r, 2000 + Math.sin(0.3 + (i / n) * 5.7) * r))
    let leituras = 0
    const contados = [...arco(900), ...arco(700).reverse()].map((p) => ({
      x: p.x,
      get y() {
        leituras += 1
        return p.y
      },
    }))
    const quarto = sala('quarto', volta(80, 2000, 2000, () => 400))
    const map: MapData = {
      ...createEmptyMap('m', 'C', LADO / GRADE, LADO / GRADE, GRADE),
      regions: [quarto],
      walls: paredesDe(quarto).map((w) => ({ ...w, door: null })),
      drawings: [pintado('c', contados)],
      tokens: [ficha('heroi', 2000, 2000)],
    }
    filterMapForPlayer(map, 'p1', POSSE, RAIO)
    leituras = 0
    const { map: visto, vision } = filterMapForPlayer(andando(map, 'heroi', 2040, 2010), 'p1', POSSE, RAIO)
    expect(visto.drawings).toEqual([])
    const raios = vision.reduce((soma, anel) => soma + anel.length, 0)
    expect(raios).toBeGreaterThan(60)
    // Antes, cada raio lia o desenho inteiro, e mais de uma vez. Agora lê só as arestas na altura dele.
    expect(leituras / raios).toBeLessThan(contados.length / 2)
  })
})
