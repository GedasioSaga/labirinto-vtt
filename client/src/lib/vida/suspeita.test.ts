/**
 * A SUSPEITA (R3.2): a tabela de olhos do `DESENHO.md` §3 e cada multiplicador, com número. Tiques de 200 ms; o
 * jogador "comum" andou 6 casas nos últimos 3 s (não é devagar), está no claro e sozinho: o multiplicador é 1.
 */
import { describe, expect, it } from 'vitest'
import type { MapData, Token } from '../../types/map'
import { createEmptyMap } from '../mapFactory'
import { ficha, parede, sala } from '../perigoPlanta.fixture'
import type { OuvidosDoGuarda } from './barulho'
import type { FichaComVida } from './fichas'
import { cantoDoOlho, GUARDA } from './guarda'
import { olhosNaCena } from './olhosNaCena'
import { type AjustesDoOlhar, type ComoEleEsta, type EntradaDaSuspeita, ganhoDaSuspeita, multiplicadorDaSuspeita, passoDaSuspeita, SUSPEITA_ZERO, type SuspeitaDeUm } from './suspeita'
import { SEM_AVISOS } from './tiro'

const TIQUE = 200
const COMUM: ComoEleEsta = { casasEm3s: 6, noEscuro: false, naGente: false }
const NORMAL: AjustesDoOlhar = { atencao: 'normal', arisco: false, alerta: 'calmo' }

/** `n` tiques com a mesma entrada; devolve o estado e o valor depois de cada um. */
function rodar(n: number, e: Partial<EntradaDaSuspeita>, de: SuspeitaDeUm = SUSPEITA_ZERO, desde = 0): { fim: SuspeitaDeUm; valores: number[] } {
  let s = de
  const valores: number[] = []
  for (let i = 1; i <= n; i += 1) {
    s = passoDaSuspeita(s, { dCasas: 3, andouCasas: 0, como: COMUM, ajustes: NORMAL, estranha: 'todos', emAreaProibida: false, veOGuarda: true, dtMs: TIQUE, agora: desde + i * TIQUE, ...e })
    valores.push(s.valor)
  }
  return { fim: s, valores }
}

describe('a tabela de olhos (R3.2)', () => {
  it('parado até a metade enche em 3 s; da metade à borda, em 10 s, mas parado conta no máximo 4 s; colado não tem teto', () => {
    const perto = rodar(15, { dCasas: 3 }).valores
    expect(perto[13]).toBeCloseTo(93.33, 1)
    expect(perto[14]).toBeCloseTo(100, 5)
    // Da metade à borda: a conta enche em 10 s...
    expect(ganhoDaSuspeita(6, 0, 10)).toBe(100)
    // ...mas parado conta 4 s: 40, e fica em 40 até o fim dos 10 s.
    const longe = rodar(50, { dCasas: 6 }).valores
    expect(longe[19]).toBeCloseTo(40, 5)
    expect(longe[49]).toBeCloseTo(40, 5)
    // Colado (2 casas), parado de verdade (devagar, 0,5): 6 s até 100, além dos 4 s.
    expect(rodar(30, { dCasas: 2, como: { ...COMUM, casasEm3s: 0 } }).valores[29]).toBeCloseTo(100, 5)
  })

  it('cada casa andada soma 9 até a metade e 2 da metade à borda; conta o caminho; sem ver, espera 2 s e cai 12 por segundo', () => {
    expect(rodar(1, { dCasas: 3, andouCasas: 1 }).fim.valor).toBe(9)
    expect(rodar(1, { dCasas: 7, andouCasas: 1 }).fim.valor).toBe(2)
    // Cinco casas, uma por tique, sempre à vista: 45.
    expect(rodar(5, { dCasas: 3, andouCasas: 1 }).fim.valor).toBe(45)
    // O arrasto de 4 casas num tique só conta as 4.
    expect(rodar(1, { dCasas: 3, andouCasas: 4 }).fim.valor).toBe(36)
    const visto = rodar(5, { dCasas: 3, andouCasas: 1 }).fim
    const sumiu = rodar(15, { dCasas: null }, visto, 5 * TIQUE).valores
    expect(sumiu[9]).toBe(45)
    expect(sumiu[14]).toBeCloseTo(45 - 12, 5)
  })
})

describe('os multiplicadores (R3.2)', () => {
  const umaCasa = (como: Partial<ComoEleEsta>, ajustes: Partial<AjustesDoOlhar> = {}): number => 9 * multiplicadorDaSuspeita({ ...COMUM, ...como }, { ...NORMAL, ...ajustes })

  it('devagar 0,5; escuro 0,3; no meio de gente 0,4; Atenção 0,6, 1 ou 1,5; nunca abaixo de 0,1', () => {
    expect(umaCasa({ casasEm3s: 4 })).toBeCloseTo(4.5, 5)
    expect(umaCasa({ noEscuro: true })).toBeCloseTo(2.7, 5)
    expect(umaCasa({ naGente: true })).toBeCloseTo(3.6, 5)
    expect([umaCasa({}, { atencao: 'distraido' }), umaCasa({}), umaCasa({}, { atencao: 'esperto' })].map((v) => Number(v.toFixed(2)))).toEqual([5.4, 9, 13.5])
    expect(umaCasa({ casasEm3s: 1, noEscuro: true, naGente: true })).toBeCloseTo(0.9, 5)
  })

  it('arisco e cena em alerta não somam: vale o maior', () => {
    expect(umaCasa({}, { arisco: true })).toBeCloseTo(13.5, 5)
    expect(umaCasa({}, { alerta: 'atento' })).toBeCloseTo(13.5, 5)
    expect(umaCasa({}, { arisco: true, alerta: 'atento' })).toBeCloseTo(13.5, 5)
    expect(umaCasa({}, { alerta: 'cacada' })).toBeCloseTo(18, 5)
    expect(umaCasa({}, { arisco: true, alerta: 'cacada' })).toBeCloseTo(18, 5)
  })

  it('o canto do olho: fora de ±20° do meio do cone vale 0,3; no miolo, encostado, sem ver ou desligado, 1', () => {
    const g = { x: 0, y: 0 }
    const a = (graus: number, casas = 5): { x: number; y: number } => ({ x: Math.cos((graus * Math.PI) / 180) * casas, y: Math.sin((graus * Math.PI) / 180) * casas })
    expect([0, 15, 25, 35, -35].map((graus) => cantoDoOlho(g, 0, a(graus), 5))).toEqual([1, 1, 0.3, 0.3, 0.3])
    expect(cantoDoOlho(g, 0, a(35, 1), 1)).toBe(1)
    expect(cantoDoOlho(g, 0, a(35), null)).toBe(1)
    expect(cantoDoOlho(g, 0, a(35), 5, { ...GUARDA, cantoDoOlhoGraus: 0 })).toBe(1)
    expect(umaCasa({ cantoDoOlho: cantoDoOlho(g, 0, a(35), 5) })).toBeCloseTo(2.7, 5)
  })
})

describe('quem ele estranha e quem podia vê-lo (R3.2)', () => {
  it('fora da tela do jogador, a suspeita para em 99; só em área proibida, quem está fora não enche', () => {
    expect(rodar(25, { veOGuarda: false }).fim.valor).toBe(99)
    expect(rodar(25, { veOGuarda: true }).fim.valor).toBeCloseTo(100, 5)
    expect(rodar(25, { estranha: 'proibida', emAreaProibida: false }).fim.valor).toBe(0)
    expect(rodar(25, { estranha: 'proibida', emAreaProibida: true }).fim.valor).toBeCloseTo(100, 5)
  })
})

describe('os olhos numa cena (R3.2)', () => {
  const GRID = 50
  /** O guarda na casa (4, 5) olha para leste; uma divisória em x = 400 tem, conforme o caso, parede ou porta. */
  function cena(divisoria: 'nada' | 'parede' | 'fechada' | 'aberta', ana: { x: number; y: number }, guarda: Partial<Token> = {}): MapData {
    const meio = divisoria === 'nada' ? [] : [parede('meio', 400, 0, 400, 600, divisoria === 'parede' ? null : { open: divisoria === 'aberta', locked: false, kind: 'normal' })]
    return {
      ...createEmptyMap('m', 'Pátio', 20, 12, GRID),
      walls: meio,
      regions: [sala('patio', 'Pátio', 0, 0, 1000, 600)],
      tokens: [{ ...ficha('tome', 225, 275), vida: { jeito: 'guarda' }, ...guarda }, ficha('ana', ana.x, ana.y)],
    }
  }
  function suspeitaDepois(map: MapData, segundos: number, ouvidos: ReadonlyMap<string, OuvidosDoGuarda> = new Map()): { valor: number; marcas: string[] } {
    let suspeitas: ReadonlyMap<string, ReadonlyMap<string, SuspeitaDeUm>> = new Map()
    let fichas: ReadonlyMap<string, FichaComVida> = new Map([['tome', { sala: 'patio', alvo: null, esperaAte: 0, ang: 0 }]])
    let avisos = SEM_AVISOS
    for (let t = TIQUE; t <= segundos * 1000; t += TIQUE) {
      const o = olhosNaCena({ map, fichas, suspeitas, ouvidos, jogadores: new Map([['ana', { andouCasas: 0, casasEm3s: 6 }]]), figurantes: [], agora: t, dtMs: TIQUE, avisos })
      suspeitas = o.suspeitas
      fichas = o.fichas
      avisos = o.avisos
    }
    return { valor: suspeitas.get('tome')?.get('ana')?.valor ?? 0, marcas: avisos.marcas.map((m) => `${m.tokenId}:${m.sinal}:${m.causa?.tipo ?? ''}`) }
  }
  const NA_FRENTE = { x: 425, y: 275 }
  const ATRAS = { x: 75, y: 275 }

  it('fora do cone, atrás de parede ou de porta fechada não enche; porta aberta enche, e aos 30 ele estranha ("?" com a ficha como causa)', () => {
    expect(suspeitaDepois(cena('nada', ATRAS), 5).valor).toBe(0)
    expect(suspeitaDepois(cena('parede', NA_FRENTE), 5).valor).toBe(0)
    expect(suspeitaDepois(cena('fechada', NA_FRENTE), 5).valor).toBe(0)
    const aberta = suspeitaDepois(cena('aberta', NA_FRENTE), 5)
    expect(aberta.valor).toBeCloseTo(100, 5)
    expect(aberta.marcas).toEqual(['tome:?:ficha'])
  })

  it('o guarda escondido dos jogadores leva a suspeita só a 99; o arisco enche mais rápido', () => {
    expect(suspeitaDepois(cena('nada', NA_FRENTE, { hidden: true }), 5).valor).toBe(99)
    const arisco = new Map([['tome', { ouvidos: [], ariscoAte: 60_000 }]])
    expect(suspeitaDepois(cena('nada', NA_FRENTE), 1).valor).toBeCloseTo(100 / 3, 3)
    expect(suspeitaDepois(cena('nada', NA_FRENTE), 1, arisco).valor).toBeCloseTo(50, 3)
  })
})
