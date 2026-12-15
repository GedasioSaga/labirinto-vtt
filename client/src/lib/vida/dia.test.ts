/**
 * O DIA DE CADA UM (R2.3): a hora da sessão muda o destino. De Dia o guarda faz a ronda pelos pontos dela; à Noite larga
 * a ronda, vai ao lugar de vigia e fica. "Já estar lá" (`lugarDaHora`) põe a ficha no lugar da hora sem andar.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Periodo, Token } from '../../types/map'
import type { DiaDaFicha } from '../../types/mapa/diaDaFicha'
import { motorImediato } from '../caminhamento/tiqueDosNpcs'
import { createEmptyMap } from '../mapFactory'
import { ficha, parede, sala } from '../perigoPlanta.fixture'
import { linhaDoPeriodo } from '../../regras/vida/jeitos'
import { lugarDaHora, quantosMudamNaHora } from './dia'
import { comFichasMovidas, type FichaComVida, passoDasFichasComVida } from './fichas'

const GRID = 50
const PASSO_MS = 200
const RONDA = [
  { x: 150, y: 150 },
  { x: 850, y: 150 },
  { x: 850, y: 450 },
]
const VIGIA = { x: 500, y: 300 }
const DIA_DO_GUARDA: DiaDaFicha = {
  dia: { faz: 'ronda', onde: { t: 'ronda', pontos: RONDA } },
  tarde: { faz: 'ronda', onde: { t: 'ronda', pontos: RONDA } },
  noite: { faz: 'fica', onde: { t: 'ponto', ...VIGIA } },
}

function patio(tokens: Token[]): MapData {
  return {
    ...createEmptyMap('m', 'Pátio', 20, 12, GRID),
    walls: [parede('n', 0, 0, 1000, 0), parede('s', 0, 600, 1000, 600), parede('o', 0, 0, 0, 600), parede('l', 1000, 0, 1000, 600)],
    regions: [sala('patio', 'Pátio', 0, 0, 1000, 600)],
    tokens,
  }
}

/** Roda `segundos` de relógio na hora `periodo`; devolve o mapa, o estado e por quais pontos da ronda ela passou. */
function rodar(map: MapData, fichas: Map<string, FichaComVida>, agora: number, periodo: Periodo, segundos: number) {
  const motor = motorImediato()
  const pisados = new Set<number>()
  let m = map
  let f = fichas
  let t = agora
  for (let i = 0; i < (segundos * 1000) / PASSO_MS; i += 1) {
    t += PASSO_MS
    const tique = passoDasFichasComVida({ sceneId: 'c', map: m, fichas: f, agora: t, dtMs: PASSO_MS, sorte: () => 0.5, motor, paradas: new Set(), periodo })
    m = comFichasMovidas(m, tique.movimentos)
    f = tique.fichas
    const guarda = m.tokens.find((k) => k.id === 'guarda')
    if (guarda !== undefined) RONDA.forEach((p, n) => Math.hypot(p.x - guarda.x, p.y - guarda.y) < GRID * 0.5 && pisados.add(n))
  }
  return { map: m, fichas: f, agora: t, pisados }
}

function posicao(map: MapData): { x: number; y: number } {
  const t = map.tokens.find((k) => k.id === 'guarda')
  if (t === undefined) throw new Error('o guarda sumiu do mapa')
  return { x: t.x, y: t.y }
}

describe('o dia de cada um (R2.3)', () => {
  it('de Dia o guarda faz a ronda pelos três pontos; à Noite larga a ronda, vai ao lugar de vigia e fica lá', () => {
    const guarda: Token = { ...ficha('guarda', 200, 300), vida: { jeito: 'guarda', dia: DIA_DO_GUARDA } }
    const dia = rodar(patio([guarda]), new Map(), 0, 'dia', 40)
    expect([...dia.pisados].sort()).toEqual([0, 1, 2])
    const noite = rodar(dia.map, dia.fichas, dia.agora, 'noite', 20)
    const fim = posicao(noite.map)
    expect(Math.hypot(fim.x - VIGIA.x, fim.y - VIGIA.y)).toBeLessThan(GRID * 0.5)
    // Fica: mais 10 s de noite e ela não sai do lugar.
    const depois = rodar(noite.map, noite.fichas, noite.agora, 'noite', 10)
    expect(posicao(depois.map)).toEqual(fim)
  })

  it('"Já estar lá": a ficha aparece no lugar da hora; a sem dia e a de "Sempre igual" não contam como quem muda', () => {
    const guarda: Token = { ...ficha('guarda', 200, 300), vida: { jeito: 'guarda', dia: DIA_DO_GUARDA } }
    const r0: Token = { ...ficha('r0', 300, 300), vida: {} }
    const sempre: Token = { ...ficha('sempre', 400, 300), vida: { jeito: 'guarda', dia: { ...DIA_DO_GUARDA, sempreIgual: true } } }
    const map = patio([guarda, r0, sempre])
    expect(lugarDaHora(map, guarda, linhaDoPeriodo(DIA_DO_GUARDA, 'noite'), () => 0.5)).toEqual({ ponto: VIGIA })
    const naRonda = lugarDaHora(map, guarda, linhaDoPeriodo(DIA_DO_GUARDA, 'dia'), () => 0.5)
    expect(naRonda).toEqual({ ponto: RONDA[1], iRonda: 1 })
    const cenas = [{ sceneId: 'c', map }]
    expect(quantosMudamNaHora(cenas, 'tarde', 'noite')).toBe(1)
    expect(quantosMudamNaHora(cenas, 'dia', 'tarde')).toBe(0)
  })
})
