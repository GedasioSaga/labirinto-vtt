/**
 * O PASSO DA GENTE DE FUNDO (R0.1): 80 figurantes andando 10 minutos simulados nunca
 * atravessam parede nem saem da sala; a cena segura o teto de 80; quem está perto empurra.
 */
import { describe, expect, it } from 'vitest'
import type { AreaDeGente, MapData, Region, Wall } from '../../../types/map'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { segmentsIntersect } from '../../collision'
import { mulberry32 } from '../../dados3d/acaso'
import { ficha, parede, porta, sala } from '../../perigoPlanta.fixture'
import { createEmptyMap } from '../../mapFactory'
import { type Figurante, PASSO_DA_VIDA_MS, TETO_DE_GENTE_POR_CENA } from '../tipos'
import { quantosAgoraNaSala } from './area'
import { passoDaGente } from './passo'

const GRID = 50
const DEZ_MINUTOS_MS = 10 * 60 * 1000

/**
 * Três salas (grade de 50 px):
 *   Pátio 0-600 x 0-500, com um muro no meio (x=300, y 100-350)
 *   Feira 600-1200 x 0-500        (porta FECHADA para o Pátio em x=600, y 200-250)
 *   Adega 600-1200 x 500-900      (porta ABERTA para a Feira em y=500, x 800-850)
 */
const PATIO = sala('patio', 'Pátio', 0, 0, 600, 500)
const FEIRA = sala('feira', 'Feira', 600, 0, 1200, 500)
const ADEGA = sala('adega', 'Adega', 600, 500, 1200, 900)

const PAREDES: Wall[] = [
  parede('topo', 0, 0, 1200, 0),
  parede('esq', 0, 0, 0, 500),
  parede('baixo-patio', 0, 500, 600, 500),
  parede('x600-a', 600, 0, 600, 200),
  parede('porta-patio-feira', 600, 200, 600, 250, porta(false)),
  parede('x600-b', 600, 250, 600, 900),
  parede('y500-a', 600, 500, 800, 500),
  parede('porta-feira-adega', 800, 500, 850, 500, porta(true)),
  parede('y500-b', 850, 500, 1200, 500),
  parede('dir', 1200, 0, 1200, 900),
  parede('fundo', 600, 900, 1200, 900),
  parede('muro-do-patio', 300, 100, 300, 350),
]

function mapa(gente: AreaDeGente[]): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 24, 18, GRID),
    walls: PAREDES,
    regions: [PATIO, FEIRA, ADEGA],
    tokens: [ficha('guarda', 175, 225), ficha('vendedor', 900, 250), ficha('dono', 1000, 700)],
    gente,
  }
}

function caixa(r: Region): { x1: number; y1: number; x2: number; y2: number } {
  const xs = r.points.map((p) => p.x)
  const ys = r.points.map((p) => p.y)
  return { x1: Math.min(...xs), y1: Math.min(...ys), x2: Math.max(...xs), y2: Math.max(...ys) }
}

/** A parede barra o passo (a porta aberta não: passar por ela já é sair da sala). */
function barra(w: Wall): boolean {
  return w.blocksMove && (w.door === null || !w.door.open)
}

describe('o passo da gente de fundo', () => {
  it('80 figurantes em 10 min simulados: 0 parede atravessada, 0 fora da sala, e o teto da cena segura 80', () => {
    // As áreas pedem 100: a cena fica em 80.
    const areas: AreaDeGente[] = [
      { id: 'g-patio', sala: 'patio', quantidade: 40 },
      { id: 'g-feira', sala: 'feira', quantidade: 30 },
      { id: 'g-adega', sala: 'adega', quantidade: 30 },
    ]
    const map = mapa(areas)
    const salaDaArea = new Map(areas.map((a) => [a.id, caixa([PATIO, FEIRA, ADEGA].find((r) => r.id === a.sala) ?? PATIO)]))
    const motor = motorImediato()
    const sorte = mulberry32(7)
    let figurantes: readonly Figurante[] = []
    let proximoId = 1
    const paredesAtravessadas: { parede: string; de: { x: number; y: number }; para: { x: number; y: number } }[] = []
    let foraDaSala = 0
    let maiorCena = 0
    let andaram = 0
    for (let agora = 0; agora <= DEZ_MINUTOS_MS; agora += PASSO_DA_VIDA_MS) {
      const antes = new Map(figurantes.map((f) => [f.id, { x: f.x, y: f.y }]))
      const passo = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor })
      figurantes = passo.figurantes
      proximoId = passo.proximoId
      maiorCena = Math.max(maiorCena, figurantes.length)
      for (const f of figurantes) {
        const c = salaDaArea.get(f.area)
        if (c === undefined || f.x < c.x1 || f.x > c.x2 || f.y < c.y1 || f.y > c.y2) foraDaSala += 1
        const de = antes.get(f.id)
        if (de === undefined || (de.x === f.x && de.y === f.y)) continue
        andaram += 1
        for (const w of PAREDES) {
          if (barra(w) && segmentsIntersect(de, f, { x: w.x1, y: w.y1 }, { x: w.x2, y: w.y2 })) paredesAtravessadas.push({ parede: w.id, de, para: { x: f.x, y: f.y } })
        }
      }
    }
    expect(maiorCena).toBe(TETO_DE_GENTE_POR_CENA)
    expect(figurantes).toHaveLength(TETO_DE_GENTE_POR_CENA)
    // O painel diz a mesma conta, sala por sala: a soma é a gente da cena, e não os 100 que elas pedem.
    expect(areas.map((a) => quantosAgoraNaSala(map, a.sala, 'dia', new Map()))).toEqual(areas.map((a) => figurantes.filter((f) => f.area === a.id).length))
    expect(paredesAtravessadas).toEqual([])
    expect(foraDaSala).toBe(0)
    // A prova não vale com a gente parada: em 10 min cada um anda muitas vezes.
    expect(andaram).toBeGreaterThan(TETO_DE_GENTE_POR_CENA * 100)
    // Todas as salas recebem gente, inclusive a do muro no meio.
    expect(new Set(figurantes.map((f) => f.area))).toEqual(new Set(['g-patio', 'g-feira', 'g-adega']))
  })

  it('dois figurantes no mesmo lugar se empurram para longe, sem sair da sala', () => {
    const map = mapa([{ id: 'g-feira', sala: 'feira', quantidade: 2 }])
    const parado = (id: number, x: number): Figurante => ({
      id,
      area: 'g-feira',
      x,
      y: 150,
      ang: 0,
      angAlvo: null,
      vel: 1.2,
      alvo: null,
      caminho: null,
      proximo: 0,
      aguardando: false,
      // Esperando o tempo todo: só o empurrão os move.
      esperaAte: Number.POSITIVE_INFINITY,
      desisteEm: 0,
    })
    let figurantes: readonly Figurante[] = [parado(1, 700), parado(2, 702)]
    const motor = motorImediato()
    const sorte = mulberry32(3)
    for (let agora = 0; agora < 2000; agora += PASSO_DA_VIDA_MS) {
      figurantes = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId: 3, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor }).figurantes
    }
    const [a, b] = figurantes
    if (a === undefined || b === undefined) throw new Error('sumiu um figurante')
    expect(Math.hypot(a.x - b.x, a.y - b.y)).toBeGreaterThan(0.4 * GRID)
    for (const f of figurantes) expect(f.x).toBeGreaterThan(600)
  })
})
