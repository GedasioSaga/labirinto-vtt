/**
 * O SUSTO DA ÁREA (R1.2): a gente corre para longe do susto e volta aos poucos; em 60 s todos voltaram, e enquanto
 * isso ninguém nasce. Com o susto desligado na área, ninguém corre.
 */
import { describe, expect, it } from 'vitest'
import type { AreaDeGente, MapData } from '../../../types/map'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { parede, sala } from '../../perigoPlanta.fixture'
import { createEmptyMap } from '../../mapFactory'
import { type Figurante, PASSO_DA_VIDA_MS, VELOCIDADE_DA_FUGA } from '../tipos'
import { passoDaGente } from './passo'
import { assustarGente } from './susto'

const GRID = 50
const ORIGEM = { x: 600, y: 400 }

function patio(area: AreaDeGente): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 24, 16, GRID),
    walls: [parede('topo', 0, 0, 1200, 0), parede('fundo', 0, 800, 1200, 800), parede('oeste', 0, 0, 0, 800), parede('leste', 1200, 0, 1200, 800)],
    regions: [sala('patio', 'Pátio', 0, 0, 1200, 800)],
    tokens: [],
    gente: [area],
  }
}

/** A gente já andando há 30 s, para o susto pegar cada um num ponto qualquer. */
function genteAndando(map: MapData, sorte: () => number, motor: ReturnType<typeof motorImediato>): { figurantes: readonly Figurante[]; proximoId: number } {
  let figurantes: readonly Figurante[] = []
  let proximoId = 1
  for (let agora = 0; agora < 30_000; agora += PASSO_DA_VIDA_MS) {
    const passo = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor })
    figurantes = passo.figurantes
    proximoId = passo.proximoId
  }
  return { figurantes, proximoId }
}

const distanciaMedia = (lista: readonly Figurante[]): number => lista.reduce((s, f) => s + Math.hypot(f.x - ORIGEM.x, f.y - ORIGEM.y), 0) / lista.length

describe('o susto da área', () => {
  it('corre para longe a 4 casas/s, ninguém nasce no susto, volta aos poucos e em 60 s todos voltaram', () => {
    const map = patio({ id: 'g', sala: 'patio', quantidade: 24 })
    const motor = motorImediato()
    const sorte = mulberry32(21)
    const inicio = genteAndando(map, sorte, motor)
    expect(inicio.figurantes).toHaveLength(24)
    const comeco = 30_000
    const ouviram = new Set(inicio.figurantes.map((f) => f.id))
    // Um sai antes do susto (virou ficha): a área fica com 23 e quer 24.
    let figurantes: readonly Figurante[] = assustarGente({ map, figurantes: inicio.figurantes.slice(1), origem: ORIGEM, ouviram, agora: comeco, duracaoMs: 60_000, sorte, aosPoucos: true })
    let proximoId = inicio.proximoId
    const voltas = figurantes.map((f) => f.fogeAte ?? 0)
    expect(Math.min(...voltas)).toBeGreaterThanOrEqual(comeco + 0.3 * 60_000)
    expect(Math.max(...voltas)).toBeLessThanOrEqual(comeco + 60_000)
    // Aos poucos: as voltas não são todas no mesmo instante.
    expect(new Set(voltas.map((v) => Math.round(v / 1000))).size).toBeGreaterThan(5)
    const antes = distanciaMedia(figurantes)
    let depoisDe3s = 0
    let maiorPasso = 0
    for (let agora = comeco + PASSO_DA_VIDA_MS; agora <= comeco + 61_000; agora += PASSO_DA_VIDA_MS) {
      const de = new Map(figurantes.map((f) => [f.id, f]))
      const passo = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor })
      figurantes = passo.figurantes
      proximoId = passo.proximoId
      for (const f of figurantes) {
        const d = de.get(f.id)
        if (d !== undefined) maiorPasso = Math.max(maiorPasso, Math.hypot(f.x - d.x, f.y - d.y))
      }
      if (agora === comeco + 3000) depoisDe3s = distanciaMedia(figurantes)
      // Ninguém nasce enquanto alguém da área foge.
      if (agora < comeco + 0.3 * 60_000) expect(figurantes.length, `${agora - comeco} ms`).toBe(23)
    }
    expect(depoisDe3s).toBeGreaterThan(antes + GRID)
    // Corre (mais rápido que o passeio de 1,2 a 1,44 casa/s), nunca muito além da fuga (o empurrão entre vizinhos soma um pouco).
    expect(maiorPasso).toBeGreaterThan(2 * GRID * (PASSO_DA_VIDA_MS / 1000))
    expect(maiorPasso).toBeLessThanOrEqual(1.25 * VELOCIDADE_DA_FUGA * GRID * (PASSO_DA_VIDA_MS / 1000))
    // Em 60 s todos voltaram: ninguém foge, e a área voltou a 24.
    expect(figurantes.filter((f) => f.fogeAte !== undefined && f.fogeAte > comeco + 61_000)).toEqual([])
    expect(figurantes).toHaveLength(24)
  })

  it('susto desligado na área: ninguém corre', () => {
    const map = patio({ id: 'g', sala: 'patio', quantidade: 12, susto: { ligado: false, volta: 60 } })
    const motor = motorImediato()
    const sorte = mulberry32(4)
    const { figurantes } = genteAndando(map, sorte, motor)
    const depois = assustarGente({ map, figurantes, origem: ORIGEM, ouviram: new Set(figurantes.map((f) => f.id)), agora: 30_000, duracaoMs: 60_000, sorte, aosPoucos: true })
    expect(depois.filter((f) => f.fogeAte !== undefined)).toEqual([])
    depois.forEach((f, i) => expect(f).toBe(figurantes[i]))
  })
})
