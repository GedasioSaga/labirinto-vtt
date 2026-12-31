/**
 * OS SONS DAS QUEDAS (31/12/2026): a cachoeira e a lava grossa, no molde de `prontos.ts` (laço em roda, sem arquivo, sempre igual). Puro.
 */
import { afinar, filtrar, pingar, ruido, type Oficina } from './prontos'

const VOLTA = 2 * Math.PI

/** Sobe devagar o bastante para não estalar e morre na constante dada. */
const bolha = (t: number, sobe: number, morre: number): number => Math.min(1, t / sobe) * Math.exp(-t / morre)

/** CACHOEIRA: o ronco grave que não para, o corpo da água batendo e o chiado da névoa. Cada faixa respira no seu tempo: sem ondas de praia. */
export function cachoeira(oficina: Oficina): Float32Array {
  const { taxa, segundos, sorteio } = oficina
  const onda = new Float32Array(oficina.total)
  for (const [hz, q, forca, ritmo] of [[95, 0.7, 1.5, 0.37], [240, 0.6, 1.05, 0.62], [620, 0.55, 0.62, 1.13], [1700, 0.5, 0.26, 1.87], [4200, 0.6, 0.09, 2.5]] as const) {
    const faixa = filtrar(ruido(oficina), taxa, 'faixa', hz, q)
    const [anda, treme] = [afinar(ritmo, segundos), afinar(ritmo * 3.3, segundos)]
    for (let i = 0; i < onda.length; i += 1) {
      const t = i / taxa
      onda[i] += faixa[i] * forca * (1 + 0.1 * Math.sin(VOLTA * anda * t + hz) + 0.06 * Math.sin(VOLTA * treme * t + hz * 0.3))
    }
  }
  // As pancadas fundas da água que cai em bloco, espalhadas e baixas.
  for (let n = 0; n < Math.round(segundos * 5); n += 1) {
    const [hz, forca, morre] = [58 + 60 * sorteio(), 0.05 + 0.1 * sorteio(), 0.07 + 0.09 * sorteio()]
    pingar(onda, taxa, sorteio() * segundos, morre * 6, (t) => forca * bolha(t, 0.012, morre) * Math.sin(VOLTA * (hz * t - 40 * t * t)))
  }
  return onda
}

/** LAVA: o ronco baixo, as bolhas grossas que incham e estouram, e uma ou outra crosta que racha. */
export function lava(oficina: Oficina): Float32Array {
  const { taxa, segundos, sorteio } = oficina
  const onda = filtrar(filtrar(ruido(oficina), taxa, 'grave', 90), taxa, 'grave', 150)
  const bafo = filtrar(ruido(oficina), taxa, 'faixa', 430, 0.6)
  const [anda, incha] = [afinar(0.25, segundos), afinar(0.63, segundos)]
  for (let i = 0; i < onda.length; i += 1) {
    const t = i / taxa
    onda[i] = onda[i] * (3.4 + 0.8 * Math.sin(VOLTA * anda * t) + 0.4 * Math.sin(VOLTA * incha * t + 2)) + bafo[i] * (0.09 + 0.04 * Math.sin(VOLTA * incha * t))
  }
  for (let n = 0; n < Math.round(segundos * 3.2); n += 1) {
    const [hz, morre] = [62 + 95 * sorteio() ** 1.6, 0.05 + 0.08 * sorteio()]
    const forca = 0.22 + 0.4 * sorteio() ** 2
    const quando = sorteio() * segundos
    // Incha (o tom sobe) e estoura (um sopro curto e abafado).
    pingar(onda, taxa, quando, morre * 7, (t) => forca * bolha(t, 0.016, morre) * Math.sin(VOLTA * (hz * t + hz * 1.9 * t * t)))
    const desvio = Math.floor(sorteio() * bafo.length)
    pingar(onda, taxa, quando + morre * 1.4, 0.09, (t) => forca * 1.1 * bolha(t, 0.006, 0.02) * bafo[(desvio + Math.round(t * taxa)) % bafo.length])
  }
  for (let n = 0; n < Math.round(segundos * 0.9); n += 1) {
    const [hz, forca, semente] = [420 + 700 * sorteio(), 0.05 + 0.08 * sorteio(), sorteio() * VOLTA]
    pingar(onda, taxa, sorteio() * segundos, 0.05, (t) => forca * bolha(t, 0.002, 0.007) * Math.sin(VOLTA * hz * t + semente))
  }
  return onda
}
