/**
 * A ÁREA DE GENTE (R1.1): a quantidade com a hora (Pouca 12, Média 24, Cheia 40; Dia 100%, Tarde 60%, Noite 10%)
 * e ninguém nasce à vista de um jogador.
 */
import { describe, expect, it } from 'vitest'
import type { AreaDeGente, MapData, Periodo } from '../../../types/map'
import { QUANTIDADE_DO_NIVEL } from '../../../types/mapa/genteDeFundo'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { mulberry32 } from '../../dados3d/acaso'
import { ficha, parede, sala } from '../../perigoPlanta.fixture'
import { createEmptyMap } from '../../mapFactory'
import { type Figurante, PASSO_DA_VIDA_MS } from '../tipos'
import { quantosNaHora } from './area'
import { vistaDosJogadores } from './aVista'
import { passoDaGente } from './passo'

const GRID = 50

/** Três salas grandes, lado a lado (40 x 20 casas cada uma não precisa: 20 x 16 já cabe a Cheia). */
function tresSalas(gente: AreaDeGente[]): MapData {
  return {
    ...createEmptyMap('m', 'Vila', 60, 16, GRID),
    walls: [parede('topo', 0, 0, 3000, 0), parede('fundo', 0, 800, 3000, 800), parede('a', 0, 0, 0, 800), parede('b', 1000, 0, 1000, 800), parede('c', 2000, 0, 2000, 800), parede('d', 3000, 0, 3000, 800)],
    regions: [sala('pouca', 'Beco', 0, 0, 1000, 800), sala('media', 'Feira', 1000, 0, 2000, 800), sala('cheia', 'Praça', 2000, 0, 3000, 800)],
    tokens: [],
    gente,
  }
}

describe('a área de gente', () => {
  it('Pouca, Média e Cheia com a hora: 12/24/40 de Dia, 7/14/24 de Tarde, 1/2/4 de Noite, na conta e nascidos', () => {
    const areas: AreaDeGente[] = (['pouca', 'media', 'cheia'] as const).map((nivel) => ({ id: `g-${nivel}`, sala: nivel, quantidade: QUANTIDADE_DO_NIVEL[nivel] }))
    const esperado: Record<Periodo, number[]> = { dia: [12, 24, 40], tarde: [7, 14, 24], noite: [1, 2, 4] }
    for (const periodo of ['dia', 'tarde', 'noite'] as const) {
      expect(areas.map((a) => quantosNaHora(a, periodo))).toEqual(esperado[periodo])
      const { figurantes } = passoDaGente({ sceneId: 'vila', map: tresSalas(areas), figurantes: [], proximoId: 1, agora: 0, dtMs: PASSO_DA_VIDA_MS, sorte: mulberry32(5), motor: motorImediato(), periodo })
      expect(areas.map((a) => figurantes.filter((f) => f.area === a.id).length), periodo).toEqual(esperado[periodo])
    }
    // A hora desligada vale o dia inteiro.
    expect(quantosNaHora({ id: 'g', sala: 's', quantidade: 24, porHora: { ligada: false, dia: 100, tarde: 60, noite: 10 } }, 'noite')).toBe(24)
  })

  it('ninguém nasce à vista: com a Ana no pátio, todos nascem atrás do muro e chegam andando; quem sobra da hora sai fora da vista', () => {
    // Pátio 0-1200 x 0-800; o muro em x=600 vai do topo até y=650 (a passagem fica embaixo). A Ana está a oeste.
    const map: MapData = {
      ...createEmptyMap('m', 'Vila', 24, 16, GRID),
      walls: [parede('topo', 0, 0, 1200, 0), parede('fundo', 0, 800, 1200, 800), parede('oeste', 0, 0, 0, 800), parede('leste', 1200, 0, 1200, 800), parede('muro', 600, 0, 600, 650)],
      regions: [sala('patio', 'Pátio', 0, 0, 1200, 800)],
      tokens: [ficha('ana', 300, 300)],
      gente: [{ id: 'g', sala: 'patio', quantidade: 24 }],
    }
    const aVista = vistaDosJogadores(map, new Set(['ana']))
    if (aVista === undefined) throw new Error('a Ana não olha')
    // A conta não é vazia: o oeste está à vista, o leste atrás do muro não.
    expect(aVista({ x: 400, y: 500 }, 0)).toBe(true)
    expect(aVista({ x: 900, y: 200 }, 0)).toBe(false)
    const motor = motorImediato()
    const sorte = mulberry32(9)
    let figurantes: readonly Figurante[] = []
    let proximoId = 1
    const nascidos = new Map<number, { x: number; y: number }>()
    let viramOOeste = 0
    for (let agora = 0; agora <= 120_000; agora += PASSO_DA_VIDA_MS) {
      const passo = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor, aVista })
      figurantes = passo.figurantes
      proximoId = passo.proximoId
      for (const f of figurantes) {
        if (!nascidos.has(f.id)) nascidos.set(f.id, { x: f.x, y: f.y })
        if (f.x < 600 && aVista(f, 0)) viramOOeste += 1
      }
    }
    expect(nascidos.size).toBe(24)
    expect([...nascidos.values()].filter((p) => aVista(p, 0))).toEqual([])
    // Nasceram longe, mas andam por toda a sala: a gente chega à vista dela andando.
    expect(viramOOeste).toBeGreaterThan(0)
    // A noite chega (10% de 24 = 2): quem está à vista fica, quem não está sai.
    const daNoite = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora: 120_200, dtMs: PASSO_DA_VIDA_MS, sorte, motor, aVista, periodo: 'noite' }).figurantes
    const vistosAntes = figurantes.filter((f) => aVista(f, 0)).map((f) => f.id)
    // Ficam os 2 da conta (quaisquer) e todo mundo que está à vista: ninguém some na frente dela.
    expect(daNoite.length).toBeGreaterThanOrEqual(Math.max(2, vistosAntes.length))
    expect(daNoite.length).toBeLessThanOrEqual(vistosAntes.length + 2)
    expect(daNoite.length).toBeLessThan(figurantes.length)
    for (const id of vistosAntes) expect(daNoite.some((f) => f.id === id)).toBe(true)
  })
})
