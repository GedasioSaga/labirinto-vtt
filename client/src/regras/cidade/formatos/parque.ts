/** O PARQUE GRANDE no meio da cidade, com as medidas do protótipo aprovado: gramado, trilhas de terra, chafariz no cruzamento delas e copas em grupos. Puro. */
import type { PecaDoQuintal } from '../blocoDoQuintal'
import { caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDaLinha, sorte, type Ponto } from '../contas'

export const LARGURA_DA_TRILHA = 1.5
const PASSOS_DA_VOLTA = 28
/** Onde a volta de dentro passa, em parte do caminho até a beira. */
const VOLTA_DE_DENTRO = 0.66
const CRUZAM = [1, 0.62, 0.3, 0.1]
const PASSO_DAS_COPAS = 3.3
/** Em volta do chafariz não nasce árvore. */
const EM_VOLTA_DO_CHAFARIZ = 4.6

export function meioDoLargo(p: readonly Ponto[]): Ponto {
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  return [(x0 + x1) / 2, (y0 + y1) / 2]
}

/** Uma volta por dentro da beira e duas trilhas que se cruzam no meio. `p` = a volta do parque, sem repetir o primeiro ponto. */
export function trilhasDoParque(p: readonly Ponto[]): Ponto[][] {
  const [x, y] = meioDoLargo(p)
  const em = (t: number, r: number, desvia = 0): Ponto => {
    const f = (((t % 1) + 1) % 1) * p.length
    const [a, b] = [p[Math.floor(f)], p[(Math.floor(f) + 1) % p.length]]
    const [px, py] = [a[0] + (b[0] - a[0]) * (f % 1), a[1] + (b[1] - a[1]) * (f % 1)]
    return [curto(x + (px - x) * r - (py - y) * desvia), curto(y + (py - y) * r + (px - x) * desvia)]
  }
  const q = sorte(71, Math.round(x), Math.round(y))
  const curva = (r: number): number => 0.16 * Math.sin(r * 3.1)
  const atravessa = (t: number): Ponto[] => [...CRUZAM.map((r) => em(t, r, curva(r))), ...[...CRUZAM].reverse().map((r) => em(t + 0.5, r, curva(r)))]
  return [Array.from({ length: PASSOS_DA_VOLTA + 1 }, (_, k) => em(k / PASSOS_DA_VOLTA, VOLTA_DE_DENTRO)), atravessa(q), atravessa(q + 0.25)]
}

/** O chafariz e as copas; o meio e as trilhas ficam livres. */
export function vidaDoParque(p: readonly Ponto[], trilhas: readonly (readonly Ponto[])[], pecas: PecaDoQuintal[], copa: (x: number, y: number, raio: number, h: number) => PecaDoQuintal): void {
  const [x, y] = meioDoLargo(p)
  const [x0, y0, x1, y1] = caixaDosPontos(p)
  const volta = [...p, p[0]]
  pecas.push({ tipo: 'objeto', peca: 'chafariz', x: curto(x), y: curto(y), giro: 0, tam: 1 })
  for (let j = 0; y0 + j * PASSO_DAS_COPAS < y1; j += 1) {
    for (let i = 0; x0 + i * PASSO_DAS_COPAS < x1; i += 1) {
      const s = (k: number): number => sorte(72, Math.round(x0) + i, Math.round(y0) + j, k)
      const [px, py] = [x0 + (i + 0.5 + (s(0) - 0.5) * 0.8) * PASSO_DAS_COPAS, y0 + (j + 0.5 + (s(1) - 0.5) * 0.8) * PASSO_DAS_COPAS]
      // Em grupos, com clareiras no gramado.
      if (sorte(73, Math.floor((x0 + i * PASSO_DAS_COPAS) / 9), Math.floor((y0 + j * PASSO_DAS_COPAS) / 9)) < 0.3 || s(2) > 0.86) continue
      const raio = 1.1 + s(3) * 1.2
      if (comprimento(px - x, py - y) < EM_VOLTA_DO_CHAFARIZ + raio || !dentroDoContorno(p, px, py)) continue
      if (distanciaDaLinha(volta, px, py) < raio + 1.4) continue
      if (trilhas.some((t) => t.some((a, k) => k > 0 && distanciaAoTrecho(px, py, t[k - 1][0], t[k - 1][1], a[0], a[1]) < raio * 0.8 + 0.8))) continue
      pecas.push(copa(curto(px), curto(py), raio, s(4)))
    }
  }
}
