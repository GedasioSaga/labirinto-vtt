import { describe, expect, it } from 'vitest'
import { AMOSTRAS_POR_LEITURA, criarSeguidorDoSom, nivelDaMusicaAgora } from './nivelDaMusica'

const TAXA = 48_000
const PASSO_MS = 50
/** A luz responde à batida no quadro seguinte ao dela. */
const ATRASO_MS = 50
/** O seguidor aprende o volume da música nos primeiros segundos. */
const AQUECE_MS = 3000

/** Um bumbo por segundo por cima de um chiado baixo, como a batida de uma música; `t` em segundos. */
const envoltoria = (t: number): number => Math.exp(-(t % 1) * 5)
const musica = (t: number, volume: number): number => volume * (0.8 * envoltoria(t) * Math.sin(2 * Math.PI * 60 * t) + 0.04 * Math.sin(2 * Math.PI * 5200 * t))

/** O que o medidor lê no instante: as últimas amostras tocadas. */
function leitura(ms: number, som: (t: number) => number): Float32Array {
  const fim = Math.round((ms / 1000) * TAXA)
  return Float32Array.from({ length: AMOSTRAS_POR_LEITURA }, (_, i) => som(Math.max(0, fim - AMOSTRAS_POR_LEITURA + i) / TAXA))
}

function semelhanca(a: readonly number[], b: readonly number[]): number {
  const media = (x: readonly number[]): number => x.reduce((soma, v) => soma + v, 0) / x.length
  const [ma, mb] = [media(a), media(b)]
  const desvio = (x: readonly number[], m: number): number => Math.sqrt(x.reduce((soma, v) => soma + (v - m) ** 2, 0))
  return a.reduce((soma, v, i) => soma + (v - ma) * (b[i] - mb), 0) / (desvio(a, ma) * desvio(b, mb))
}

describe('o nível da música', () => {
  it('bate com a música alta ou baixa do mesmo jeito, e no silêncio não há nível: a luz respira', () => {
    for (const volume of [1, 0.2]) {
      const seguir = criarSeguidorDoSom(TAXA)
      const niveis: number[] = []
      const batida: number[] = []
      for (let ms = 0; ms <= 15_000; ms += PASSO_MS) {
        const nivel = seguir(leitura(ms, (t) => musica(t, volume)), ms)
        if (ms < AQUECE_MS) continue
        expect(nivel, `volume ${volume}`).not.toBeNull()
        niveis.push(nivel ?? 0)
        batida.push(envoltoria((ms - ATRASO_MS) / 1000))
      }
      expect(semelhanca(niveis, batida), `volume ${volume}`).toBeGreaterThanOrEqual(0.8)
      expect(Math.max(...niveis), `volume ${volume}: chega perto do cheio`).toBeGreaterThan(0.85)
      expect(Math.min(...niveis), `volume ${volume}: apaga entre as batidas`).toBeLessThan(0.2)
      // Parou a música: dois segundos depois já não há o que seguir.
      let calado: number | null = 1
      for (let ms = 15_050; ms <= 17_000; ms += PASSO_MS) calado = seguir(new Float32Array(AMOSTRAS_POR_LEITURA), ms)
      expect(calado, `volume ${volume}`).toBeNull()
    }
    // Página sem som (nenhum toque ainda, ou só YouTube).
    expect(nivelDaMusicaAgora()).toBeNull()
  })
})
