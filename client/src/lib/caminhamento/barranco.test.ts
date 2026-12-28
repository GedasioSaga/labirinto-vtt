/**
 * O NPC E O BARRANCO (28/12/2026): quem anda sozinho dá a volta na terra, passa só pela rampa (ou pela ponta do risco),
 * para quieto quando não há caminho e sai de cima dela quando o mestre o deixou lá. Quem escala e quem voa segue a ficha
 * do jogador. A prova é o traço de cada tique contra a terra desenhada (as linhas sem folga), não contra a conta do motor.
 */
import { describe, expect, it } from 'vitest'
import { geosDoBarranco, segmentosQueSeguram } from '../barranco'
import { segmentsIntersect } from '../collision'
import { mulberry32 } from '../dados3d/acaso'
import { createEmptyMap } from '../mapFactory'
import { darPassoDaPatrulha, ligarPatrulha, moverPatrulhas, PASSO_DA_PATRULHA_MS, type PatrulhasAndando } from '../patrulhaAndando'
import { sala } from '../perigoPlanta.fixture'
import { passoDaGente } from '../vida/gente/passo'
import { type Figurante, PASSO_DA_VIDA_MS } from '../vida/tipos'
import type { BarrancoDoMapa, MapData, QuadradoAlto, RegionPoint, Token } from '../../types/map'
import type { MovimentoDaFicha } from '../../types/mapa/movimento'
import { motorImediato } from './tiqueDosNpcs'

const GRID = 64
const LADO = 24
const MINUTO_MS = 60_000

const casa = (x: number, y: number): RegionPoint => ({ x: (x + 0.5) * GRID, y: (y + 0.5) * GRID })

/** O platô de `x0` a `x1` e de `y0` a `y1`, em casas, com uma rampa perto de cada ponto de `rampas` (em casas). */
function plato(x0: number, y0: number, x1: number, y1: number, rampas: readonly RegionPoint[] = []): BarrancoDoMapa {
  const quadrados: QuadradoAlto[] = []
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) quadrados.push({ x, y, alturas: ['medio'] })
  return { quadrado: GRID, origem: { x: 0, y: 0 }, riscos: [], quadrados, rampas: rampas.map((r, i) => ({ id: `rampa-${i}`, x: r.x * GRID, y: r.y * GRID })) }
}

/** Um risco que corta o mapa inteiro, de fora a fora: só a rampa passa. */
function corte(de: RegionPoint, ate: RegionPoint, rampas: readonly RegionPoint[]): BarrancoDoMapa {
  const noMapa = (p: RegionPoint): RegionPoint => ({ x: p.x * GRID, y: p.y * GRID })
  return { ...plato(0, 0, 0, 0, rampas), riscos: [{ id: 'corte', pontos: [noMapa(de), noMapa(ate)], lado: 1 }] }
}

function cena(barranco: BarrancoDoMapa, pontos: readonly RegionPoint[], movimento?: MovimentoDaFicha): MapData {
  const [aqui = casa(0, 0)] = pontos
  const guarda: Token = { id: 'npc', characterId: null, name: 'NPC', ...aqui, size: 1, image: null, npc: true, patrulha: { pontos: [...pontos], atual: 0 }, ...(movimento === undefined ? {} : { movimento }) }
  return { ...createEmptyMap('m', 'M', LADO, LADO, GRID), barranco, tokens: [guarda] }
}

/** Quais linhas da terra o traço cruza. */
function terraCruzada(map: MapData, de: RegionPoint, ate: RegionPoint): string[] {
  const segmentos = segmentosQueSeguram(geosDoBarranco(map.barranco, 0, map.grid))
  return segmentos.filter((s) => segmentsIntersect(de, ate, { x: s.ax, y: s.ay }, { x: s.bx, y: s.by })).map((s) => s.linha)
}

interface Ronda {
  trilha: RegionPoint[]
  /** O ponto da ronda a que chegou, na ordem. */
  chegadas: number[]
  avisos: Set<string>
  terra: string[]
}

/** A ronda ligada por `ms`, como o editor roda: um tique a cada 200 ms, com a posição no pixel. */
function rondar(inicio: MapData, ms: number): Ronda {
  let map = inicio
  let andando: PatrulhasAndando = ligarPatrulha(new Map(), map, 'npc', 0)
  const ronda: Ronda = { trilha: [], chegadas: [], avisos: new Set(), terra: [] }
  for (let agora = 0; agora <= ms; agora += PASSO_DA_PATRULHA_MS) {
    const antes = map.tokens[0]
    const passo = darPassoDaPatrulha(map, andando, agora)
    const movimentos = passo.movimentos.map((m) => ({ ...m, x: Math.round(m.x), y: Math.round(m.y) }))
    map = moverPatrulhas(map, movimentos)
    andando = passo.andando
    for (const m of movimentos) if (m.atual !== undefined) ronda.chegadas.push(m.atual)
    const aviso = andando.get('npc')?.aviso
    if (aviso !== undefined) ronda.avisos.add(aviso.motivo)
    const depois = map.tokens[0]
    if (antes === undefined || depois === undefined) throw new Error('a ficha saiu do mapa')
    ronda.trilha.push({ x: depois.x, y: depois.y })
    if (antes.x !== depois.x || antes.y !== depois.y) ronda.terra.push(...terraCruzada(map, antes, depois))
  }
  return ronda
}

const comprimento = (trilha: readonly RegionPoint[]): number => trilha.slice(1).reduce((soma, p, i) => soma + Math.hypot(p.x - (trilha[i]?.x ?? p.x), p.y - (trilha[i]?.y ?? p.y)), 0)

describe('o NPC e o barranco', () => {
  it.each([
    // A rampa olha para o sul; o NPC está ao norte do platô e tem de dar a volta.
    ['rampa reta', plato(8, 8, 16, 16, [{ x: 12, y: 16 }]), casa(12, 3), casa(12, 12)],
    ['rampa reta fora do alinho das casas', plato(8, 8, 16, 16, [{ x: 11.6, y: 16 }]), casa(12, 3), casa(12, 12)],
    ['rampa em diagonal', corte({ x: -3, y: -3 }, { x: 27, y: 27 }, [{ x: 12, y: 12 }]), casa(18, 5), casa(5, 18)],
    ['rampa em diagonal, meia casa ao lado', corte({ x: -3, y: -2.5 }, { x: 27, y: 27.5 }, [{ x: 8.3, y: 8.8 }]), casa(18, 5), casa(5, 18)],
  ])('%s: chega pela rampa e volta, sem um passo pela terra', (_nome, barranco, de, para) => {
    const ronda = rondar(cena(barranco, [de, para]), 2 * MINUTO_MS)
    expect(ronda.chegadas.slice(0, 2)).toEqual([1, 0])
    expect(ronda.terra).toEqual([])
  })

  it('sem rampa: desiste com o motivo e fica quieto, sem tremer', () => {
    const de = casa(12, 3)
    const ronda = rondar(cena(plato(8, 8, 16, 16), [de, casa(12, 12)]), MINUTO_MS)
    expect([...ronda.avisos]).toEqual(['sem-caminho'])
    expect(ronda.trilha.every((p) => p.x === de.x && p.y === de.y)).toBe(true)
  })

  it('quem escala e quem voa vão reto por cima dele', () => {
    const [de, para] = [casa(12, 3), casa(12, 12)]
    for (const jeito of ['escalar', 'voar'] as const) {
      const ronda = rondar(cena(plato(8, 8, 16, 16), [de, para], { jeito }), 20_000)
      const ate = ronda.trilha.slice(0, ronda.trilha.findIndex((p) => p.x === para.x && p.y === para.y) + 1)
      expect(comprimento(ate)).toBeGreaterThan(0)
      expect(comprimento(ate)).toBeLessThan(9 * GRID)
    }
  })

  it('o guarda na beira do platô: sai do posto colado na terra e volta a ele, sempre pela rampa', () => {
    // O posto fica a um quarto de casa da beira: dentro da margem, onde o jogador não para.
    const posto = { x: 12.5 * GRID, y: 8.3 * GRID }
    const ronda = rondar(cena(plato(8, 8, 16, 16, [{ x: 12, y: 16 }]), [posto, casa(12, 4)]), 2 * MINUTO_MS)
    expect(ronda.chegadas.slice(0, 2)).toEqual([1, 0])
    expect(ronda.terra).toEqual([])
  })

  it('solto em cima da terra: sai pelo lado mais perto e chega ao outro só pela rampa', () => {
    // A parede do sul do platô tem meia casa de terra, da beira (y = 16) ao pé (y = 16,5).
    const map = cena(plato(8, 8, 16, 16, [{ x: 9.5, y: 16 }]), [casa(14, 19), casa(14, 13)])
    const solto = (y: number): MapData => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, x: 14 * GRID, y: y * GRID })) })
    const doAlto = rondar(solto(16.1), MINUTO_MS)
    const doBaixo = rondar(solto(16.4), MINUTO_MS)
    expect(doAlto.chegadas.length).toBeGreaterThan(1)
    expect(doBaixo.chegadas.length).toBeGreaterThan(1)
    expect(doAlto.terra).toEqual(['beira'])
    expect(doBaixo.terra).toEqual(['pe'])
  })

  it('a gente de uma sala cortada por um barranco: um minuto sem ninguém cruzar a terra', () => {
    const praca = sala('praca', 'Praça', 2 * GRID, 2 * GRID, 22 * GRID, 22 * GRID)
    const map: MapData = {
      ...createEmptyMap('m', 'M', LADO, LADO, GRID),
      barranco: plato(8, 8, 16, 16, [{ x: 12, y: 16 }]),
      regions: [praca],
      gente: [{ id: 'g', sala: 'praca', quantidade: 40 }],
    }
    const motor = motorImediato()
    const sorte = mulberry32(11)
    let figurantes: readonly Figurante[] = []
    let proximoId = 1
    let andaram = 0
    const terra: string[] = []
    for (let agora = 0; agora <= MINUTO_MS; agora += PASSO_DA_VIDA_MS) {
      const antes = new Map(figurantes.map((f) => [f.id, f]))
      const passo = passoDaGente({ sceneId: 'm', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor })
      figurantes = passo.figurantes
      proximoId = passo.proximoId
      for (const f of figurantes) {
        const de = antes.get(f.id)
        if (de === undefined || (de.x === f.x && de.y === f.y)) continue
        andaram += 1
        terra.push(...terraCruzada(map, de, f))
      }
    }
    expect(figurantes).toHaveLength(40)
    expect(andaram).toBeGreaterThan(1000)
    expect(terra).toEqual([])
  })
})
