/**
 * O DENTRO DO CONTORNO, para quem pergunta muitas vezes do MESMO (24/12/2026). As bordas vivas perguntam centenas de milhares
 * de vezes ao abrir um mapa grande, e a beira do lago tem milhares de pontos: ler o contorno inteiro a cada pergunta custava
 * mais de um segundo no maior mapa.
 *
 * As arestas ficam separadas por faixa de altura, e o ponto só lê as da faixa dele. A resposta é a mesma de
 * `dentroDoContorno`, com a mesma conta: a aresta que a altura do ponto corta está sempre na faixa dele. Pura.
 */
import { dentroDoContorno } from './agua/forma'

/** Quantas arestas, na média, moram numa faixa. */
const ARESTAS_POR_FAIXA = 4
const FAIXAS_NO_MAXIMO = 512

/** `xy` é [x, y, x, y...], fechado, sem repetir o primeiro ponto. */
export function perguntarDentroDoContorno(xy: readonly number[]): (x: number, y: number) => boolean {
  const n = xy.length / 2
  let topo = Infinity
  let fundo = -Infinity
  for (let i = 1; i < xy.length; i += 2) {
    topo = Math.min(topo, xy[i])
    fundo = Math.max(fundo, xy[i])
  }
  // Ponto torto do arquivo não tem faixa: vale a conta de sempre.
  if (!Number.isFinite(topo) || !Number.isFinite(fundo)) return (x, y) => dentroDoContorno(xy, x, y)
  if (topo === fundo) return () => false
  const quantas = Math.min(FAIXAS_NO_MAXIMO, Math.ceil(n / ARESTAS_POR_FAIXA))
  const porPx = quantas / (fundo - topo)
  const faixaDe = (y: number): number => Math.min(quantas - 1, Math.floor((y - topo) * porPx))
  const faixas: number[][] = Array.from({ length: quantas }, () => [])
  for (let i = 0, j = n - 1; i < n; j = i, i += 1) {
    const yi = xy[i * 2 + 1]
    const yj = xy[j * 2 + 1]
    if (yi === yj) continue
    const ate = faixaDe(Math.max(yi, yj))
    for (let f = faixaDe(Math.min(yi, yj)); f <= ate; f += 1) faixas[f].push(xy[i * 2], yi, xy[j * 2], yj)
  }
  return (x, y) => {
    if (!(y >= topo && y < fundo)) return false
    let dentro = false
    const arestas = faixas[faixaDe(y)]
    for (let k = 0; k < arestas.length; k += 4) {
      const xi = arestas[k]
      const yi = arestas[k + 1]
      const yj = arestas[k + 3]
      if (yi > y !== yj > y && x < ((arestas[k + 2] - xi) * (y - yi)) / (yj - yi) + xi) dentro = !dentro
    }
    return dentro
  }
}
