import { describe, expect, it } from 'vitest'
import { useMapStore } from './mapStore'
import * as mapFactory from '../lib/mapFactory'
import { mulberry32 } from '../lib/dados3d/acaso'
import { distanciaAoSegmento } from '../regras/interior/gradeDaSala'
import { casaPlanejada, type PortaDaRua } from '../regras/interior/planta/casaPlanejada.fixture'
import { ehChaoDeComodo } from '../regras/interior/planta/chaoDosComodos'
import { ladosDoContorno } from '../regras/interior/planta/encontroDasParedes'
import type { PlantaGerada } from '../regras/interior/planta/gerador'
import { GRADE_DE_PROVA as G, retangulo, salaDeProva } from '../regras/interior/salasDeProva.fixture'
import type { MapData, RegionPoint, Wall } from '../types/map'

/**
 * A CASA DIVIDIDA QUE MUDA DE TAMANHO (o conselho de 24/12/2026, item 4): ao soltar a alça as paredes voltam a encostar na
 * parede de fora e o quintal acompanha, num passo só do Ctrl+Z. A conta daqui não é a da regra: onde uma parede da planta
 * encostava no contorno velho, o caminho reto até o contorno novo tem de estar tapado por parede da planta.
 */

const s = () => useMapStore.getState()
const SALA = 'sala'
/** As de dentro: o portão e o resto do muro dele andam com a sala, como a parede do mestre. */
const daPlanta = (map: MapData): Wall[] => map.walls.filter((w) => w.planta?.casa === SALA && w.planta.deFora !== true)
const cantos = (map: MapData): RegionPoint[] => map.regions.find((r) => r.id === SALA)?.points ?? []
const noContorno = (p: RegionPoint, pontos: RegionPoint[]): boolean => ladosDoContorno(pontos).some((l) => distanciaAoSegmento(p, { x: l.x1, y: l.y1 }, { x: l.x2, y: l.y2 }) < 0.02 * G)

function dentro(p: RegionPoint, pontos: RegionPoint[]): boolean {
  const xs = pontos.map((q) => q.x)
  const ys = pontos.map((q) => q.y)
  return p.x > Math.min(...xs) && p.x < Math.max(...xs) && p.y > Math.min(...ys) && p.y < Math.max(...ys)
}

/** Quantas pontas que encostavam no contorno de `antes` deixam uma fresta até o de `depois`. */
function vaos(antes: MapData, depois: MapData): number {
  const [velho, novo] = [cantos(antes), cantos(depois)]
  const paredes = daPlanta(depois)
  let n = 0
  for (const w of daPlanta(antes)) {
    const comprimento = Math.hypot(w.x2 - w.x1, w.y2 - w.y1)
    for (const [p, outra] of [[{ x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 }], [{ x: w.x2, y: w.y2 }, { x: w.x1, y: w.y1 }]]) {
      if (!noContorno(p, velho) || w.locked === true) continue
      const passo = { x: ((p.x - outra.x) / comprimento) * (G / 8), y: ((p.y - outra.y) / comprimento) * (G / 8) }
      for (let k = 1; dentro({ x: p.x + passo.x * k, y: p.y + passo.y * k }, novo); k += 1) {
        const q = { x: p.x + passo.x * k, y: p.y + passo.y * k }
        if (paredes.some((o) => distanciaAoSegmento(q, { x: o.x1, y: o.y1 }, { x: o.x2, y: o.y2 }) < 1)) continue
        n += 1
        break
      }
    }
  }
  return n
}

const CONJUNTOS = new Map<string, readonly PlantaGerada[]>()

/** A casa `w` x `h` com a planta `k` posta, as paredes de fora presas à sala. */
function casaDividida(w: number, h: number, porta: PortaDaRua, k: number): void {
  const sala = salaDeProva({ nome: 'Casa', pontos: retangulo(w, h), portas: [porta] })
  s().loadMap({
    ...mapFactory.createEmptyMap('m', 'M', 60, 60, G),
    regions: sala.mapa.regions.map((r) => ({ ...r, room: { name: 'Casa', shape: 'rect' as const } })),
    walls: sala.mapa.walls.map((p) => ({ ...p, regionId: SALA, regionEdgeIndex: Number(/\d+/.exec(p.id)?.[0]) })),
  })
  const chave = `${w}x${h}`
  const plantas = CONJUNTOS.get(chave) ?? casaPlanejada('Casa', w, h, porta, 'medieval', 'medio', 1)?.conjunto ?? []
  CONJUNTOS.set(chave, plantas)
  const planta = plantas[k % plantas.length]
  if (planta === undefined) throw new Error('a casa de prova não tem planta')
  s().porPlanta({ salaId: SALA, planta, epoca: 'medieval', padrao: 'medio' }, 'planta:sala:1')
}

/** O gesto da alça: os movimentos ao vivo e o soltar, como `pixi/canvas/ponteiro/soltar.ts`. */
function arrastarOCanto(canto: 0 | 1 | 2 | 3, dx: number, dy: number): void {
  const antes = s().map
  const p = cantos(antes)[canto]
  for (const parte of [0.5, 1]) s().resizeRoomCornerLive(SALA, canto, p.x + dx * parte, p.y + dy * parte)
  s().reparentAfterMoveLive(antes, [SALA])
  s().plantaNoTamanhoNovoLive(antes, SALA)
  s().commitDragHistory(antes)
}

describe('a casa dividida que muda de tamanho', () => {
  it('100 redimensionadas sem um vão: o quintal acompanha, a parede do mestre não se mexe e o Ctrl+Z volta num passo', () => {
    const acaso = mulberry32(2412)
    const CASAS: readonly [number, number, PortaDaRua][] = [[18, 12, { aresta: 2, casa: 8 }], [14, 11, { aresta: 1, casa: 4 }], [21, 14, { aresta: 0, casa: 6 }], [16, 16, { aresta: 3, casa: 9 }], [24, 13, { aresta: 2, casa: 3 }]]
    let abertas = 0
    let quintais = 0
    for (let n = 0; n < 100; n += 1) {
      const [w, h, porta] = CASAS[n % CASAS.length]
      if (n % 10 < CASAS.length) casaDividida(w, h, porta, n)
      else s().undo()
      const travada = daPlanta(s().map).find((p) => p.door === null)
      const dele: Wall = { id: `dele-${n}`, x1: cantos(s().map)[0].x, y1: 400, x2: cantos(s().map)[0].x + 2 * G, y2: 400, blocksLight: true, blocksMove: true, door: null }
      s().loadMap({ ...s().map, walls: [...s().map.walls.map((p) => (p.id === travada?.id ? { ...p, locked: true } : p)), dele] })
      const antes = s().map
      const canto = ([0, 1, 2, 3] as const)[Math.floor(acaso() * 4)]
      const paraFora = { x: canto === 0 || canto === 3 ? -1 : 1, y: canto < 2 ? -1 : 1 }
      arrastarOCanto(canto, (acaso() * 6 - 1) * G * paraFora.x, (acaso() * 6 - 1) * G * paraFora.y)
      const depois = s().map
      expect(cantos(depois)).not.toEqual(cantos(antes))
      abertas += vaos(antes, depois)
      for (const id of [travada?.id, dele.id]) expect(depois.walls.find((p) => p.id === id)).toEqual(antes.walls.find((p) => p.id === id))
      for (const passo of depois.texturas ?? []) {
        if (passo.tipo !== 'balde' || passo.alvo.tipo !== 'area') continue
        const foraDoMuro = passo.alvo.pontos.filter((p) => !dentro(p, cantos(depois)) && !noContorno(p, cantos(depois)))
        expect(foraDoMuro, 'o chão pintado não sai para a rua').toEqual([])
        // A lajota da cozinha e do banheiro (o "Chão por cômodo", 24/12/2026) é de cômodo que pode não ter parede de fora.
        if (ehChaoDeComodo(passo, SALA)) continue
        quintais += 1
        expect(passo.alvo.pontos.some((p) => noContorno(p, cantos(depois))), 'o quintal vai até o muro').toBe(true)
      }
      expect(s().past.length).toBe(1)
      s().undo()
      expect(s().map).toEqual(antes)
      s().redo()
    }
    expect(abertas).toBe(0)
    expect(quintais).toBeGreaterThan(20)

    // No campo de número a casa passa por cada dígito: 2, 22 e 220 px dão o mesmo que ir direto a 2200.
    casaDividida(18, 12, { aresta: 2, casa: 8 }, 0)
    const antes = s().map
    for (const largura of [2, 22, 220, 26 * G]) s().resizeRoomDimensions(SALA, largura, 12 * G)
    expect(vaos(antes, s().map)).toBe(0)
    // São 100 casas inteiras: leva de 4 a 8 s com a máquina ocupada, e o limite padrão é 5.
  }, 60_000)
})
