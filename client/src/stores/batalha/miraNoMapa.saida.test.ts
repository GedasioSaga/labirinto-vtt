import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAPA_SEM_PAREDES } from '../../lib/batalha/alcance/quemEntra'
import { useMiraNoMapa, type MiraNoMapa } from './miraNoMapa'

/**
 * O MOUSE A CAMINHO DO LANÇAR (09/12/2026, sessão ao vivo na v0.6.33: "eu miro na hora da batalha mas quando vou
 * atirar muda o alvo"). A linha apontada para cima com o mouse virava para a direita no caminho do mapa até o painel
 * (as casas à direita de quem usa ficam no trajeto), e o tiro saía para a direita. O lado que o mouse só varreu ao
 * sair do mapa não conta: ao sair (painel por cima ou fora do canvas), o lado volta ao que estava firme antes.
 * Dados inventados; 2 testes.
 */

const GRADE = 50
const QUEM_USA = { col: 5, row: 8, tamanho: 1 }

function miraDaLinha(direcao: MiraNoMapa['direcao'] = 'norte'): MiraNoMapa {
  return {
    tokenId: 'tok_vigia',
    forma: { tipo: 'linha', ate: 6 },
    cor: 'azul',
    quemUsa: QUEM_USA,
    direcao,
    acendeQuemUsa: false,
    mapa: { ...MAPA_SEM_PAREDES, grade: GRADE },
    centro: null,
    alvos: [],
    fichas: [QUEM_USA],
  }
}

const apontarNaCasa = (col: number, row: number, sobreOMapa = true) => useMiraNoMapa.getState().apontar((col + 0.5) * GRADE, (row + 0.5) * GRADE, sobreOMapa)

describe('a mira no mapa: o lado que o mouse varre ao sair do mapa não conta', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date('2026-12-09T20:00:00Z'))
  })
  afterEach(() => {
    useMiraNoMapa.getState().mostrar(null)
    vi.useRealTimers()
  })

  it('mirou para cima, o mouse passa pelo lado direito a caminho do painel (ou sai do canvas): o lado volta para cima', () => {
    useMiraNoMapa.getState().mostrar(miraDaLinha('leste'))
    apontarNaCasa(5, 3)
    expect(useMiraNoMapa.getState().lado).toBe('norte')
    vi.advanceTimersByTime(1500)
    // O caminho até o painel à direita: casas à direita de quem usa, depressa.
    apontarNaCasa(8, 6)
    vi.advanceTimersByTime(60)
    apontarNaCasa(11, 7)
    expect(useMiraNoMapa.getState().lado).toBe('leste')
    vi.advanceTimersByTime(60)
    apontarNaCasa(14, 7, false)
    expect(useMiraNoMapa.getState().lado).toBe('norte')
    // De novo, saindo pelo canto do canvas (a Mesa em janela à parte).
    vi.advanceTimersByTime(1000)
    apontarNaCasa(5, 2)
    vi.advanceTimersByTime(1000)
    apontarNaCasa(9, 8)
    expect(useMiraNoMapa.getState().lado).toBe('leste')
    vi.advanceTimersByTime(80)
    useMiraNoMapa.getState().soltarPonteiro()
    expect(useMiraNoMapa.getState().lado).toBe('norte')
  })

  it('o lado em que o mouse parou fica ao sair; sem mirar com o mouse, a passada rápida volta ao lado de abrir', () => {
    useMiraNoMapa.getState().mostrar(miraDaLinha('norte'))
    // Passou pelo mapa sem parar (do painel para o painel): volta ao lado com que a mira abriu.
    apontarNaCasa(10, 8)
    expect(useMiraNoMapa.getState().lado).toBe('leste')
    vi.advanceTimersByTime(100)
    apontarNaCasa(16, 8, false)
    expect(useMiraNoMapa.getState().lado).toBe('norte')
    // Mirou de verdade para a direita (parou ali): sair mantém a direita.
    vi.advanceTimersByTime(200)
    apontarNaCasa(10, 8)
    vi.advanceTimersByTime(1200)
    apontarNaCasa(16, 8, false)
    expect(useMiraNoMapa.getState().lado).toBe('leste')
  })
})
