/**
 * A VIAGEM (27/12/2026): quando o veículo começa e para de andar, e o arranque que o fundo, o balanço e o som seguem.
 */
import { describe, expect, it } from 'vitest'
import { andarRitmo, FORCA_DO_RITMO, mudarRitmo, novoRitmo } from '../movimentoDoFundo'
import { comMudancaNaViagem, comPasso, lerViagem, medir, VEICULO_PARADO, viagemDaCena, type MedidaDoVeiculo, type RitmoDoVeiculo } from './viagem'

/** Anda o relógio de 0,1 em 0,1 s com os passos dados e devolve cada troca de ritmo. */
function trocas(passos: readonly (readonly [segundo: number, casas: number])[], ateS: number): [number, RitmoDoVeiculo][] {
  let medida: MedidaDoVeiculo = VEICULO_PARADO
  const vistas: [number, RitmoDoVeiculo][] = []
  for (let decimo = 0; decimo <= ateS * 10; decimo += 1) {
    const agora = decimo * 100
    for (const [segundo, casas] of passos) if (Math.round(segundo * 10) === decimo) medida = comPasso(medida, casas, agora)
    const antes = medida.ritmo
    medida = medir(medida, agora).medida
    if (medida.ritmo !== antes) vistas.push([decimo / 10, medida.ritmo])
  }
  return vistas
}

describe('a viagem do veículo', () => {
  it('começa no primeiro passo, corre com muitas casas, para entre 6 e 8 s depois do último e troca no máximo 1 vez a cada 2 s', () => {
    // Um passo de uma casa por turno: anda no próprio passo e para 6 s depois.
    expect(trocas([[3, 1]], 20)).toEqual([[3, 1], [9, 0]])
    // O acerto de posição (um terço de casa) não é viagem.
    expect(trocas([[3, 0.3]], 20)).toEqual([])
    // Treze casas em 4 s: devagar no primeiro passo, rápido quando a soma chega a 12, e a parada sozinha no fim.
    const corrida = trocas([[1, 1], [2, 4], [3, 4], [4, 4]], 20)
    expect(corrida.map(([, ritmo]) => ritmo)).toEqual([1, 2, 1, 0])
    expect(corrida[0][0]).toBe(1)
    const parou = corrida[corrida.length - 1][0]
    expect(parou).toBeGreaterThanOrEqual(10)
    expect(parou).toBeLessThanOrEqual(12)
    // Um passo a cada 6,1 s faria parar e andar sem fim: entre duas trocas passam pelo menos 2 s.
    const tranco = trocas(Array.from({ length: 8 }, (_, i) => [1 + i * 6.1, 1] as const), 60)
    for (let i = 1; i < tranco.length; i += 1) expect(tranco[i][0] - tranco[i - 1][0]).toBeGreaterThanOrEqual(2)
    // Quem vigia sabe quando voltar a olhar: sem passo novo, na hora em que o último vence.
    expect(medir(comPasso(VEICULO_PARADO, 1, 1000), 1000).conferirEm).toBe(7000)
    expect(medir(VEICULO_PARADO, 1000).conferirEm).toBeNull()
  })

  it('o arranque e a freada não dão tranco, nem trocando no meio, e chegam no ritmo pedido', () => {
    const quadro = 1 / 60
    for (const trocaNoMeioS of [0.2, 0.7, 1.2]) {
      const r = novoRitmo(0)
      mudarRitmo(r, FORCA_DO_RITMO[2])
      let antes = 0
      for (let t = 0; t < 4; t += quadro) {
        if (t >= trocaNoMeioS && r.ate === FORCA_DO_RITMO[2]) mudarRitmo(r, FORCA_DO_RITMO[0])
        const agora = andarRitmo(r, quadro)
        expect(Math.abs(agora - antes), `troca em ${trocaNoMeioS} s, aos ${t.toFixed(2)} s`).toBeLessThan(0.05)
        expect(agora).toBeGreaterThanOrEqual(0)
        antes = agora
      }
      expect(antes).toBe(0)
    }
  })

  it('só grava o que foge da fábrica, lê o torto como fábrica e, parado ou todo desligado, a cena não sente nada', () => {
    expect(comMudancaNaViagem(undefined, { som: 20 })).toEqual({ som: 20 })
    expect(comMudancaNaViagem({ som: 20 }, { som: 50 })).toBeUndefined()
    expect(lerViagem({ modo: 'voando', frente: 'cima', fundo: 400, balanco: 0, som: 50 })).toEqual({ frente: 'cima', balanco: 0 })
    expect(viagemDaCena(undefined, 0)).toBeNull()
    expect(viagemDaCena(undefined, 1)).toEqual({ ritmo: 1, frente: 'direita', fundo: 60, balanco: 30, som: 50 })
    expect(viagemDaCena({ modo: 'parado' }, 2)).toBeNull()
    expect(viagemDaCena({ modo: 'rapido', fundo: 0, balanco: 0, som: 0 }, 0)).toBeNull()
  })
})
