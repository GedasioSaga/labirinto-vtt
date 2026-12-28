/**
 * ANDAR NA RUA (Cidade viva, B5): 24 pessoas, 60 s, numa rua de 40x4 pintada de beira a beira. Depois da pintura entraram uma
 * casa de paredes com a porta aberta, um lago que estreita a rua, um barranco, a banca e a mesa da feira e uma Sala colada.
 */
import { describe, expect, it } from 'vitest'
import type { Casa } from '../../../regras/gas'
import { comRuaPintada } from '../../../regras/populacao/rua/mancha'
import type { MapData, Wall } from '../../../types/map'
import { geosDoBarranco, segmentosQueSeguram } from '../../barranco'
import { motorImediato } from '../../caminhamento/tiqueDosNpcs'
import { segmentsIntersect } from '../../collision'
import { mulberry32 } from '../../dados3d/acaso'
import { createEmptyMap } from '../../mapFactory'
import { criarMovel } from '../../mobilia'
import { parede, porta, sala } from '../../perigoPlanta.fixture'
import { salaDaVida } from '../sala'
import { type Figurante, PASSO_DA_VIDA_MS } from '../tipos'
import { passoDaGente } from './passo'

const G = 50
const [COLUNAS, PRIMEIRA, LINHAS] = [40, 8, 4]
const UM_MINUTO_MS = 60_000
const GENTE = 24

/** A casa por cima da pintura: colunas 10 a 14, linhas 4 a 9; a porta ABERTA dá para a rua, embaixo. */
const CASA: Wall[] = [
  parede('n', 10 * G, 4 * G, 15 * G, 4 * G), parede('o', 10 * G, 4 * G, 10 * G, 10 * G), parede('l', 15 * G, 4 * G, 15 * G, 10 * G),
  parede('s1', 10 * G, 10 * G, 12 * G, 10 * G), parede('porta', 12 * G, 10 * G, 13 * G, 10 * G, porta(true)), parede('s2', 13 * G, 10 * G, 15 * G, 10 * G),
]
const MOVEIS = [criarMovel('barraca', { x: 19 * G, y: 8.5 * G }, G, 'banca'), criarMovel('mesaRedonda', { x: 28 * G, y: 11 * G }, G, 'mesa')]

function mapa(): MapData {
  const casas: Casa[] = Array.from({ length: COLUNAS * LINHAS }, (_, i) => [i % COLUNAS, PRIMEIRA + Math.floor(i / COLUNAS)])
  const pintado = comRuaPintada(createEmptyMap('m', 'Vila', COLUNAS, 20, G), 'z-rua', { casas, piso: 0 }, false)
  return {
    ...pintado,
    gente: (pintado.gente ?? []).map((a) => ({ ...a, quantidade: GENTE })),
    walls: CASA,
    props: MOVEIS,
    regions: [sala('loja', 'Loja', 2 * G, 12 * G, 7 * G, 16 * G)],
    aguas: [{ id: 'lago', tipo: 'lago', cor: '#3a6a8a', reto: true, pontos: [{ x: 22 * G, y: 10 * G }, { x: 26 * G, y: 10 * G }, { x: 26 * G, y: 14 * G }, { x: 22 * G, y: 14 * G }] }],
    barranco: { quadrado: G, origem: { x: 0, y: 0 }, quadrados: [], rampas: [], riscos: [{ id: 'b', lado: 1, pontos: [{ x: 31 * G, y: 9 * G }, { x: 35 * G, y: 9 * G }] }] },
  }
}

/** O chão da rua, contado à mão: a faixa, menos a casa e o lago. */
function naRua(p: { x: number; y: number }): boolean {
  const [c, l] = [p.x / G, p.y / G]
  const faixa = c >= 0 && c <= COLUNAS && l >= PRIMEIRA && l <= PRIMEIRA + LINHAS
  return faixa && !(c > 10 && c < 15 && l < 10) && !(c > 22 && c < 26 && l > 10)
}

describe('a gente anda na rua pintada', () => {
  it('fica nas casas da rua, desvia de tudo, segue o comprido e entra e sai pelas pontas', () => {
    const map = mapa()
    const saidas = salaDaVida(map, 'rua-1')?.rua?.saidas ?? []
    const barranco = segmentosQueSeguram(geosDoBarranco(map.barranco, 0, G))
    expect(barranco.length).toBeGreaterThan(0)
    const solidos = [...CASA.map((w) => ({ a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 } })), ...barranco.map((s) => ({ a: { x: s.ax, y: s.ay }, b: { x: s.bx, y: s.by } }))]
    const naPonta = (p: { x: number; y: number }): boolean => Math.abs(p.x / G - COLUNAS / 2) > COLUNAS / 4 && saidas.some((s) => Math.hypot(s.ponto.x - p.x, s.ponto.y - p.y) <= G)

    const motor = motorImediato()
    const sorte = mulberry32(11)
    let [figurantes, proximoId]: [readonly Figurante[], number] = [[], 1]
    const conta = { fora: 0, atravessou: 0, noMovel: 0, dx: 0, dy: 0, sairam: 0, entraram: 0, foraDaPonta: 0 }
    for (let agora = 0; agora <= UM_MINUTO_MS; agora += PASSO_DA_VIDA_MS) {
      const antes = new Map(figurantes.map((f) => [f.id, f]))
      const passo = passoDaGente({ sceneId: 'vila', map, figurantes, proximoId, agora, dtMs: PASSO_DA_VIDA_MS, sorte, motor })
      ;({ figurantes, proximoId } = passo)
      for (const f of figurantes) {
        const de = antes.get(f.id)
        antes.delete(f.id)
        if (!naRua(f)) conta.fora += 1
        // O meio de ninguém entra no móvel (0,3 casa de folga: o contorno do desenho é menor que a caixa).
        if (MOVEIS.some((m) => Math.abs(f.x - m.x) < m.width / 2 - 0.3 * G && Math.abs(f.y - m.y) < m.height / 2 - 0.3 * G)) conta.noMovel += 1
        if (de === undefined) {
          if (agora === 0) continue
          conta.entraram += 1
          if (!naPonta(f)) conta.foraDaPonta += 1
          continue
        }
        conta.dx += Math.abs(f.x - de.x)
        conta.dy += Math.abs(f.y - de.y)
        if (solidos.some((s) => segmentsIntersect(de, f, s.a, s.b))) conta.atravessou += 1
      }
      for (const f of antes.values()) {
        conta.sairam += 1
        if (!naPonta(f)) conta.foraDaPonta += 1
      }
    }
    expect(conta).toMatchObject({ fora: 0, atravessou: 0, noMovel: 0, foraDaPonta: 0 })
    expect(conta.sairam).toBeGreaterThanOrEqual(6)
    expect(conta.entraram).toBeGreaterThanOrEqual(6)
    expect(conta.dx).toBeGreaterThanOrEqual(conta.dy * 3)
  })
})
