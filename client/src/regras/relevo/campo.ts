/**
 * O RELEVO EM NÚMEROS, para quem desenha volume visto de cima: a distância com sinal até uma beira, e a sombra e a oclusão
 * de uma malha de alturas. Nada aqui sabe de que é a altura (rocha, morro ou muro): entra malha, sai malha. Puro.
 *
 * Cada valor depende só do que está a até `FOLGA_DA_SOMBRA` mais a folga da beira: refazer uma janela dá os mesmos números que
 * refazer tudo.
 */

/** Rumo de onde a luz vem, o da sombra do programa (`lib/sombra.ts`), e quanto a sombra se deita. */
export const SOL: readonly [number, number] = [0.537, 0.844]
const QUEDA_DA_SOMBRA = 0.95
/** De quão longe a sombra ainda vem, em amostras. */
export const FOLGA_DA_SOMBRA = 12
/** O que o borrão da distância pede além do corte dela, em amostras. */
export const FOLGA_DO_BORRAO = 4
const VOLTA: readonly (readonly [number, number])[] = [[1, 0], [0.707, 0.707], [0, 1], [-0.707, 0.707], [-1, 0], [-0.707, -0.707], [0, -1], [0.707, -0.707]]
/** Uma subida de tantos quadrados por quadrado já fecha o céu daquele lado. */
const FECHA_O_CEU = 2.4

interface Rascunho {
  readonly g: Uint8Array
  readonly fora: Float32Array
  readonly passa: Float32Array
  readonly v: Int32Array
  readonly z: Float32Array
}
let rascunho: Rascunho | null = null

/** Sempre os mesmos rascunhos: alocar a cada janela seria o trabalho do coletor de lixo. */
function caber(n: number): Rascunho {
  if (rascunho === null || rascunho.fora.length < n) rascunho = { g: new Uint8Array(n), fora: new Float32Array(n), passa: new Float32Array(n), v: new Int32Array(n), z: new Float32Array(n + 1) }
  return rascunho
}

export interface MedidaDaDistancia {
  /** A malha inteira, em amostras. */
  readonly w: number
  readonly h: number
  /** Quanto sobra em volta do miolo que se quer: o corte mais `FOLGA_DO_BORRAO`. */
  readonly folga: number
  /** Além disto a distância não cresce, em amostras. */
  readonly corte: number
  /** Amostras por quadrado: a resposta sai em quadrados. */
  readonly amostras: number
}

/**
 * Distância com sinal (positiva onde `dentro` é 1) de cada amostra do miolo até a beira, exata e cortada em `crua`; em `lisa`,
 * com duas passadas de média de 5, que tiram o serrilhado da malha.
 */
export function distanciaComSinal(dentro: Uint8Array, { w, h, folga, corte, amostras }: MedidaDaDistancia, lisa: Float32Array, crua: Float32Array): void {
  const total = w * h
  const { g, fora, passa, v, z } = caber(total)
  const [mw, mh] = [w - folga * 2, h - folga * 2]
  let quantos = 0
  for (let q = 0; q < total; q += 1) quantos += dentro[q]
  if (quantos === 0 || quantos === total) {
    for (const m of [lisa, crua]) m.fill((quantos === 0 ? -corte : corte) / amostras, 0, mw * mh)
    return
  }
  for (const lado of [1, 0]) {
    // Em cada coluna, quantas amostras até a mais perto do outro lado; depois, em cada linha, o envelope das parábolas.
    for (let i = 0; i < w; i += 1) {
      let n = corte + 1
      for (let j = 0, q = i; j < h; j += 1, q += w) g[q] = n = dentro[q] === lado ? Math.min(corte + 1, n + 1) : 0
      n = corte + 1
      for (let j = h - 1, q = j * w + i; j >= 0; j -= 1, q -= w) {
        n = g[q] === 0 ? 0 : Math.min(corte + 1, n + 1)
        if (n < g[q]) g[q] = n
      }
    }
    for (let j = 0; j < h; j += 1) {
      const o = j * w
      let k = 0
      v[0] = 0
      z[0] = -1e9
      z[1] = 1e9
      for (let q = 1; q < w; q += 1) {
        const f = g[o + q] * g[o + q] + q * q
        let s = 0
        for (;;) {
          const p = v[k]
          s = (f - g[o + p] * g[o + p] - p * p) / (2 * (q - p))
          if (s <= z[k] && k > 0) k -= 1
          else break
        }
        k += 1
        v[k] = q
        z[k] = s
        z[k + 1] = 1e9
      }
      k = 0
      for (let q = 0; q < w; q += 1) {
        if (dentro[o + q] !== lado) continue
        while (z[k + 1] < q) k += 1
        const p = v[k]
        const d = Math.min(corte, Math.sqrt((q - p) * (q - p) + g[o + p] * g[o + p])) / amostras
        fora[o + q] = lado === 1 ? d : -d
      }
    }
  }
  const miolo = (m: Float32Array): void => { for (let j = 0; j < mh; j += 1) m.set(fora.subarray((j + folga) * w + folga, (j + folga) * w + folga + mw), j * mw) }
  miolo(crua)
  for (let volta = 0; volta < 2; volta += 1) {
    for (let j = 0; j < h; j += 1) for (let q = j * w + 2, fim = (j + 1) * w - 2; q < fim; q += 1) passa[q] = (fora[q - 2] + fora[q - 1] + fora[q] + fora[q + 1] + fora[q + 2]) / 5
    for (let q = 2 * w, fim = (h - 2) * w; q < fim; q += 1) fora[q] = (passa[q - 2 * w] + passa[q - w] + passa[q] + passa[q + w] + passa[q + 2 * w]) / 5
  }
  miolo(lisa)
}

/**
 * A sombra (que vem do lado da luz) e a oclusão (que vem de todos), de 0 a 1, numa amostra da malha de alturas. `alt` tem
 * `w` amostras por linha, e `FOLGA_DA_SOMBRA` de sobra em volta de `q`.
 */
export function sombraEOclusao(alt: Float32Array, w: number, q: number, amostras: number): readonly [sombra: number, oclusao: number] {
  const base = alt[q]
  let s = 0
  for (let t = 1; t <= FOLGA_DA_SOMBRA; t += 1) {
    const sobra = alt[q - Math.round(SOL[1] * t) * w - Math.round(SOL[0] * t)] - base - (t / amostras) * QUEDA_DA_SOMBRA
    if (sobra > s) s = sobra
  }
  let o = 0
  for (const [cx, cy] of VOLTA) {
    let m = 0
    for (const t of [1.5, 3, 5]) {
      const sobe = (alt[q + Math.round(cy * t) * w + Math.round(cx * t)] - base) / (t / amostras)
      if (sobe > m) m = sobe
    }
    o += Math.min(1, m / FECHA_O_CEU)
  }
  return [Math.min(1, s * 1.5), o / 8]
}
