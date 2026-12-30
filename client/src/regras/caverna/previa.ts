/** O CONTORNO DE UM PUNHADO DE CÉLULAS, já sem a escadinha: a prévia dourada do salão e do túnel, e a linha da caverna escolhida. Pura. */
import type { Caixa, Ponto } from '../cidade/contas'
import { CELULAS, ehAberta, type MedidaDaMalha } from './malha'

/** Corta as quinas: cada lado vira dois pontos, a um quarto de cada ponta. */
function alisar(volta: readonly Ponto[]): Ponto[] {
  return volta.flatMap(([x, y], i): Ponto[] => {
    const [u, v] = volta[(i + 1) % volta.length]
    return [[x * 0.75 + u * 0.25, y * 0.75 + v * 0.25], [x * 0.25 + u * 0.75, y * 0.25 + v * 0.75]]
  })
}

/** Cada ponto vira a média da vizinhança dele. */
function amaciar(volta: readonly Ponto[]): readonly Ponto[] {
  const n = volta.length
  const janela = Math.min(4, Math.floor(n / 6))
  let pontos = volta
  for (let vez = 0; vez < 2; vez += 1) {
    const de = pontos
    pontos = de.map((_, i): Ponto => {
      let [x, y] = [0, 0]
      for (let k = -janela; k <= janela; k += 1) {
        const p = de[(i + k + n) % n]
        x += p[0]
        y += p[1]
      }
      return [x / (janela * 2 + 1), y / (janela * 2 + 1)]
    })
  }
  return pontos
}

/** As voltas em torno das células em que `vale` diz sim, canto por canto, em células. `caixa` em quadrados: fora dela ninguém é olhado. */
export function voltasCruas({ L, A }: MedidaDaMalha, vale: (q: number) => boolean, caixa: Caixa): (readonly Ponto[])[] {
  const [i0, j0] = [Math.max(0, Math.floor(caixa[0] * CELULAS)), Math.max(0, Math.floor(caixa[1] * CELULAS))]
  const [i1, j1] = [Math.min(L, Math.ceil(caixa[2] * CELULAS)), Math.min(A, Math.ceil(caixa[3] * CELULAS))]
  const [w, h] = [i1 - i0, j1 - j0]
  if (w <= 0 || h <= 0) return []
  const dentro = new Uint8Array((w + 2) * (h + 2))
  for (let j = 0; j < h; j += 1) for (let i = 0; i < w; i += 1) if (vale((j + j0) * L + i + i0)) dentro[(j + 1) * (w + 2) + i + 1] = 1
  // Cada lado entre dentro e fora é um passo, sempre com o dentro à direita; os passos se emendam em voltas.
  const passos = new Map<number, number[]>()
  const canto = (i: number, j: number): number => j * (w + 1) + i
  const por = (de: number, ate: number): void => {
    const saidas = passos.get(de)
    if (saidas === undefined) passos.set(de, [ate])
    else saidas.push(ate)
  }
  for (let j = 0; j < h; j += 1) {
    for (let i = 0; i < w; i += 1) {
      const q = (j + 1) * (w + 2) + i + 1
      if (dentro[q] === 0) continue
      if (dentro[q - w - 2] === 0) por(canto(i, j), canto(i + 1, j))
      if (dentro[q + 1] === 0) por(canto(i + 1, j), canto(i + 1, j + 1))
      if (dentro[q + w + 2] === 0) por(canto(i + 1, j + 1), canto(i, j + 1))
      if (dentro[q - 1] === 0) por(canto(i, j + 1), canto(i, j))
    }
  }
  const voltas: (readonly Ponto[])[] = []
  for (const [comeco, saidas] of passos) {
    while (saidas.length > 0) {
      const volta: Ponto[] = []
      for (let de: number | undefined = comeco; de !== undefined; ) {
        volta.push([de % (w + 1) + i0, Math.floor(de / (w + 1)) + j0])
        const ate: number | undefined = passos.get(de)?.pop()
        de = ate === comeco ? undefined : ate
      }
      voltas.push(volta)
    }
  }
  return voltas
}

/** As mesmas voltas sem a escadinha, em quadrados. */
export const voltasDasCelulas = (medida: MedidaDaMalha, vale: (q: number) => boolean, caixa: Caixa): (readonly Ponto[])[] =>
  voltasCruas(medida, vale, caixa).map((volta) => amaciar(alisar(alisar(volta)).map(([x, y]): Ponto => [x / CELULAS, y / CELULAS])))

/** Em volta do que o gesto abriria. */
export function voltasDoQueAbriu(antes: MedidaDaMalha & { readonly celulas: Uint8Array }, depois: Uint8Array, caixa: Caixa): (readonly Ponto[])[] {
  return voltasDasCelulas(antes, (q) => ehAberta(depois[q]) && !ehAberta(antes.celulas[q]), caixa)
}
