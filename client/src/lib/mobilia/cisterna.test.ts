import { describe, expect, it } from 'vitest'
import { chaveDoMovel } from '../../pixi/rasterDosMoveis'
import { pintarMovel } from '../../texturas/meioTermo/moveis'
import { G } from '../../texturas/meioTermo/moveis/contexto'
import { trocarObraNoTeste } from '../estiloDoMapa'
import { criarMovel } from '../mobilia'
import { VERSOES_DO_MOVEL } from './versoes'

/**
 * A CISTERNA, "Água: Com água | Seca" (08/12/2026, protótipo aprovado `docs/design/agua-niveis/`, parte 5): Com água
 * é a de partida (o mapa não grava nada) e a água verde-escura sobe até 0,86 da boca, cobrindo as duas fiadas de baixo;
 * Seca é o poço vazio, a pedra das fiadas à vista. Medido no anel entre 0,79 e 0,83 da boca (a 2ª fiada).
 */
const GRADE = 50
const TETO_DE_QUEM_PINTA_MS = 60_000

/** A cor média (r, g, b) do anel entre `de` e `ate` do raio da boca, no desenho a 1 px por px do protótipo. */
function corNoAnel(versao: string | undefined, de: number, ate: number): [number, number, number] {
  const base = criarMovel('cisterna', { x: 300, y: 300 }, GRADE, 'cisterna-1')
  const prop = versao === undefined ? base : { ...base, mobiliaVersao: versao }
  const chave = chaveDoMovel(prop, 1, 1)
  if (chave === null) throw new Error('a cisterna perdeu o desenho com textura')
  const { limites, pixels } = pintarMovel(chave.desenho, 1)
  // O menor meio lado da pegada (3 x 3 casas), na escala do protótipo.
  const R = (Math.min(chave.desenho.casasW, chave.desenho.casasH) * G) / 2
  const rBoca = R * 0.69
  const soma = [0, 0, 0]
  let n = 0
  for (let py = 0; py < limites.H; py += 1) {
    for (let px = 0; px < limites.W; px += 1) {
      const rr = Math.hypot(px + 0.5 + limites.x0, py + 0.5 + limites.y0) / rBoca
      const i = (py * limites.W + px) * 4
      if (rr < de || rr > ate || pixels[i + 3] < 250) continue
      for (let k = 0; k < 3; k += 1) soma[k] += pixels[i + k]
      n += 1
    }
  }
  if (n === 0) throw new Error('o anel não pegou pixel nenhum')
  return [soma[0] / n, soma[1] / n, soma[2] / n]
}

describe('a cisterna com água e seca', () => {
  it('o painel tem "Água: Com água | Seca"; com água a 2ª fiada some debaixo da água verde, seca a pedra fica à vista', { timeout: TETO_DE_QUEM_PINTA_MS }, () => {
    trocarObraNoTeste(true)
    try {
      expect(VERSOES_DO_MOVEL.cisterna?.rotulo).toBe('Água')
      expect(VERSOES_DO_MOVEL.cisterna?.opcoes.map((o) => o.nome)).toEqual(['Com água', 'Seca'])
      const comAgua = corNoAnel(undefined, 0.79, 0.83)
      const seca = corNoAnel('seca', 0.79, 0.83)
      // A água #3a473c: o verde passa o vermelho; a pedra da parede, cinza, não.
      expect(comAgua[1] - comAgua[0]).toBeGreaterThan(6)
      expect(seca[1] - seca[0]).toBeLessThan(4)
    } finally {
      trocarObraNoTeste()
    }
  })
})
