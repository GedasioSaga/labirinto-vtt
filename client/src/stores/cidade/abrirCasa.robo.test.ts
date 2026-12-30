/**
 * ABRIR ESTA CASA (P31): o robô abre 200 casas de uma cidade de verdade, dos 12 modelos e em muitos giros. Cada uma tem de
 * virar casa no mesmo canto, com porta trancada na frente e chão, sem uma recusa, e um Ctrl+Z devolve o telhado.
 */
import { beforeAll, describe, expect, it, vi } from 'vitest'
import { cantosNoMundo } from '../../regras/cidade/abrirCasa'
import { mapaDaCidadeGrande } from '../../regras/cidade/cidadeGrande.testkit'
import { BAIRRO, CASAS_COMUNS, COR, GIRO, MODELO, MODELOS, N, telhaDaTinta, tintaDaCasa } from '../../regras/cidade/modelos'
import type { CasaLeve } from '../../types/mapa/cidade'
import { useMapStore } from '../mapStore'

vi.stubGlobal('Worker', undefined)
const { abrirCasa } = await import('./abrirCasa')

const G = 64
const QUANTAS = 200
const agora = () => useMapStore.getState()

/** Uma de cada modelo por vez, até ter as 200: todo modelo entra, em muitos giros. */
function escolher(casas: readonly CasaLeve[]): CasaLeve[] {
  const porModelo = MODELOS.slice(0, CASAS_COMUNS).map((_, m) => casas.filter((c) => c[MODELO] === m))
  return Array.from({ length: casas.length }, (_, i) => porModelo[i % CASAS_COMUNS][Math.floor(i / CASAS_COMUNS)]).filter((c) => c !== undefined).slice(0, QUANTAS)
}

/** Os modelos que têm espaço para mais de um cômodo; os outros são quarto, cozinha e mesa num só. */
const GRANDES = new Set(['5 x 8', '6 x 7', '6 x 8', '7 x 8', '8 x 6', '10 x 8'])

describe('abrir uma casa da cidade', () => {
  let escolhidas: CasaLeve[] = []
  beforeAll(() => {
    const map = mapaDaCidadeGrande(7, G)
    escolhidas = escolher(map.cidade?.casas ?? [])
    useMapStore.setState({ map, past: [], future: [] })
  })

  it('200 casas, 12 modelos, vários giros: todas abrem no mesmo canto, em até 1 s, e o Ctrl+Z devolve o telhado', async () => {
    expect(escolhidas.length).toBe(QUANTAS)
    expect(new Set(escolhidas.map((c) => c[MODELO])).size).toBe(CASAS_COMUNS)
    expect(new Set(escolhidas.map((c) => Math.round(c[GIRO] * 10))).size).toBeGreaterThan(20)
    const tempos: number[] = []
    /** As casas grandes que abriram num cômodo só. */
    const semComodos: number[] = []
    for (const c of escolhidas) {
      const antes = agora().map
      const inicio = performance.now()
      expect(await abrirCasa(c[N]), `casa ${c[N]}`).toBe(true)
      tempos.push(performance.now() - inicio)
      const { map } = agora()
      const aberta = map.cidade?.abertas?.find((a) => a.c === c)
      const sala = map.regions.find((r) => r.id === aberta?.sala)
      if (aberta === undefined || sala === undefined) throw new Error(`casa ${c[N]} sem sala`)
      expect(map.cidade?.casas.some((outra) => outra[N] === c[N])).toBe(false)
      const cantos = cantosNoMundo(c, G)
      const longe = Math.max(...sala.points.map((p, i) => Math.hypot(p.x - cantos[i].x, p.y - cantos[i].y)))
      expect(longe, `canto da casa ${c[N]}`).toBeLessThanOrEqual(1)

      // A porta da rua: uma aresta da frente, trancada, no quadrado do meio.
      const portas = map.walls.filter((w) => w.regionId === sala.id && w.door !== null)
      expect(portas.length, `portas da casa ${c[N]}`).toBeGreaterThan(0)
      expect(portas.every((w) => w.door?.locked === true && !w.door.open)).toBe(true)
      const [frente] = MODELOS[c[MODELO]]
      const t = ((frente >> 1) + 0.5) / frente
      const meio = { x: cantos[3].x + (cantos[2].x - cantos[3].x) * t, y: cantos[3].y + (cantos[2].y - cantos[3].y) * t }
      expect(Math.min(...portas.map((w) => Math.hypot((w.x1 + w.x2) / 2 - meio.x, (w.y1 + w.y2) / 2 - meio.y)))).toBeLessThanOrEqual(1)

      const [telha, cor] = telhaDaTinta(tintaDaCasa(map.cidade?.bairros.find((b) => b.id === c[BAIRRO])?.paleta ?? 'barro', c[COR]))
      expect([sala.room?.roof, sala.room?.modeloDoTeto ?? 'telhas']).toEqual([true, telha])
      expect(cor.toLowerCase()).toMatch(sala.room?.corDoTeto ?? /./)
      expect(map.props.length - antes.props.length, `móveis da casa ${c[N]}`).toBeGreaterThan(0)
      if (GRANDES.has(MODELOS[c[MODELO]].join(' x ')) && !map.walls.some((w) => w.planta?.casa === sala.id && w.regionId === undefined)) semComodos.push(c[N])

      agora().undo()
      expect(agora().map).toBe(antes)
      agora().redo()
    }
    expect(Math.max(...tempos)).toBeLessThan(1000)
    // Um canto torto demais para a planta ainda abre, num cômodo só: raro.
    expect(semComodos.length).toBeLessThanOrEqual(3)
    expect(agora().map.cidade?.abertas?.length).toBe(QUANTAS)
  }, 120_000)
})
