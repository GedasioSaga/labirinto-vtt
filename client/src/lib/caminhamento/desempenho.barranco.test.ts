/**
 * DESEMPENHO DO NPC NO MAPA DE BARRANCOS (28/12/2026), com a meta escrita antes do código:
 * - mapa de 200 x 200 casas com 10 platôs (com rampa) e 6 riscos compridos;
 * - 300 fichas em patrulha, cada uma entre dois pontos a até 14 casas, muitas com um barranco no meio;
 * - 60 tiques de 200 ms com o motor do editor (relógio de verdade, orçamento de 8 ms) e a agenda regada entre eles;
 * - uma praça de 60 x 60 casas com um platô no meio e a gente de fundo na lotação da cena, contando o primeiro tique, que
 *   monta o alcance da sala;
 * - nenhum tique (nem quadro da rega) de 200 ms ou mais, e a maioria anda.
 * Pela primeira de até 3 rodadas que cumpre (`relogio.fixture.ts`). Os números saem no console (`--reporter=verbose`).
 */
import { describe, expect, it } from 'vitest'
import { mulberry32 } from '../dados3d/acaso'
import { createEmptyMap } from '../mapFactory'
import { darPassoDaPatrulha, ligarPatrulha, moverPatrulhas, PASSO_DA_PATRULHA_MS, type PatrulhasAndando } from '../patrulhaAndando'
import { sala } from '../perigoPlanta.fixture'
import { passoDaGente } from '../vida/gente/passo'
import { type Figurante, PASSO_DA_GENTE_MS, TETO_DE_GENTE_POR_CENA } from '../vida/tipos'
import type { BarrancoDoMapa, MapData, QuadradoAlto, RegionPoint, RiscoDeBarranco, Token } from '../../types/map'
import { ORCAMENTO_POR_QUADRO_MS } from './agenda'
import { primeiraQueCumpre } from './relogio.fixture'
import { percentil } from './robo.fixture'
import { motorComRelogio, QUADRO_DA_AGENDA_MS } from './tiqueDosNpcs'

const GRID = 64
const LADO = 200
const FICHAS = 300
const TIQUES = 60
const TAREFA_LONGA_MS = 200

/** Dez platôs de 14 x 10 casas em duas fileiras, cada um com a rampa num lado, e seis riscos de 40 casas entre eles. */
function barrancos(): BarrancoDoMapa {
  const quadrados: QuadradoAlto[] = []
  const rampas: BarrancoDoMapa['rampas'] = []
  const riscos: RiscoDeBarranco[] = []
  for (let k = 0; k < 10; k += 1) {
    const [x0, y0] = [12 + (k % 5) * 38, k < 5 ? 30 : 130]
    for (let y = y0; y < y0 + 10; y += 1) for (let x = x0; x < x0 + 14; x += 1) quadrados.push({ x, y, alturas: [k % 2 === 0 ? 'medio' : 'alto'] })
    rampas.push({ id: `rampa-${k}`, x: (x0 + 7) * GRID, y: (k % 2 === 0 ? y0 + 10 : y0) * GRID })
  }
  for (let k = 0; k < 6; k += 1) {
    const [x, y] = [10 + (k % 3) * 62, k < 3 ? 75 : 175]
    riscos.push({ id: `risco-${k}`, pontos: [{ x: x * GRID, y: y * GRID }, { x: (x + 20) * GRID, y: (y + 6) * GRID }, { x: (x + 40) * GRID, y: y * GRID }], lado: 1 })
  }
  return { quadrado: GRID, origem: { x: 0, y: 0 }, riscos, quadrados, rampas }
}

const casa = (x: number, y: number): RegionPoint => ({ x: (x + 0.5) * GRID, y: (y + 0.5) * GRID })

function cidade(): MapData {
  const sorte = mulberry32(28)
  const sortear = (min: number, max: number): number => Math.floor(min + sorte() * (max - min))
  const tokens = Array.from({ length: FICHAS }, (_, i): Token => {
    const [x, y] = [sortear(16, LADO - 16), sortear(16, LADO - 16)]
    const pontos = [casa(x, y), casa(x + sortear(-14, 15), y + sortear(-14, 15))]
    return { id: `npc-${i}`, characterId: null, name: `NPC ${i}`, ...casa(x, y), size: 1, image: null, npc: true, patrulha: { pontos, atual: 0 } }
  })
  return { ...createEmptyMap('m', 'Cidade', LADO, LADO, GRID), barranco: barrancos(), tokens }
}

const resumo = (ms: readonly number[]) => ({ p95: Number(percentil([...ms], 95).toFixed(1)), max: Number(Math.max(...ms).toFixed(1)) })

function patrulhar(inicio: MapData) {
  const motor = motorComRelogio(() => performance.now())
  let map = inicio
  let andando: PatrulhasAndando = new Map()
  for (const t of map.tokens) andando = ligarPatrulha(andando, map, t.id, 0)
  const tiques: number[] = []
  const quadros: number[] = []
  const andaram = new Set<string>()
  for (let k = 0; k < TIQUES; k += 1) {
    const antes = performance.now()
    const passo = darPassoDaPatrulha(map, andando, k * PASSO_DA_PATRULHA_MS, undefined, undefined, motor)
    map = moverPatrulhas(map, passo.movimentos)
    tiques.push(performance.now() - antes)
    andando = passo.andando
    for (const m of passo.movimentos) andaram.add(m.tokenId)
    for (let q = 0; q < Math.floor(PASSO_DA_PATRULHA_MS / QUADRO_DA_AGENDA_MS); q += 1) {
      const quadro = performance.now()
      if (motor.agenda.temTrabalho) motor.agenda.rodar(ORCAMENTO_POR_QUADRO_MS)
      quadros.push(performance.now() - quadro)
    }
  }
  return { tiques: resumo(tiques), quadros: resumo(quadros), andaram: andaram.size }
}

function praca(semente: number) {
  const map: MapData = {
    ...createEmptyMap('p', 'Praça', LADO, LADO, GRID),
    // Refeito a cada rodada: o alcance da sala mora num cache por objetos, e o primeiro tique tem de contar.
    barranco: barrancos(),
    regions: [sala('praca', 'Praça', 2 * GRID, 20 * GRID, 62 * GRID, 80 * GRID)],
    gente: [{ id: 'g', sala: 'praca', quantidade: TETO_DE_GENTE_POR_CENA }],
  }
  const motor = motorComRelogio(() => performance.now())
  const sorte = mulberry32(semente)
  let figurantes: readonly Figurante[] = []
  let proximoId = 1
  const tiques: number[] = []
  for (let k = 0; k < TIQUES; k += 1) {
    const antes = performance.now()
    const passo = passoDaGente({ sceneId: 'p', map, figurantes, proximoId, agora: k * PASSO_DA_GENTE_MS, dtMs: PASSO_DA_GENTE_MS, sorte, motor })
    tiques.push(performance.now() - antes)
    figurantes = passo.figurantes
    proximoId = passo.proximoId
    if (motor.agenda.temTrabalho) motor.agenda.rodar(ORCAMENTO_POR_QUADRO_MS)
  }
  return { primeiro: Number((tiques[0] ?? 0).toFixed(1)), tiques: resumo(tiques), gente: figurantes.length }
}

describe('desempenho do NPC no mapa de barrancos', () => {
  it('300 fichas em patrulha: nenhum tique de 200 ms, e a maioria anda', () => {
    const mapa = cidade()
    const { escolhida, todas } = primeiraQueCumpre(
      () => patrulhar(mapa),
      (r) => r.tiques.max < TAREFA_LONGA_MS && r.quadros.max < TAREFA_LONGA_MS && r.andaram > FICHAS / 2,
    )
    console.log('300 fichas, 200 x 200, 10 platôs e 6 riscos (ms):', JSON.stringify(todas))
    expect(escolhida.tiques.max).toBeLessThan(TAREFA_LONGA_MS)
    expect(escolhida.quadros.max).toBeLessThan(TAREFA_LONGA_MS)
    expect(escolhida.andaram).toBeGreaterThan(FICHAS / 2)
  }, 60_000)

  it('a praça lotada em volta de um platô: nenhum tique de 200 ms, nem o primeiro', () => {
    let semente = 0
    const { escolhida, todas } = primeiraQueCumpre(
      () => praca((semente += 1)),
      (r) => r.tiques.max < TAREFA_LONGA_MS,
    )
    console.log('gente de fundo na praça de 60 x 60 com um platô (ms):', JSON.stringify(todas))
    expect(escolhida.gente).toBe(TETO_DE_GENTE_POR_CENA)
    expect(escolhida.tiques.max).toBeLessThan(TAREFA_LONGA_MS)
  }, 60_000)
})
