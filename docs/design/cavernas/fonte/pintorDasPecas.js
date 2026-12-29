/**
 * AS PEÇAS: os objetos e as plantas do programa, já pintados pelo `montar.cjs`, postos no azulejo com a luz do lugar.
 * A peça não gira aqui: carimbo girado leva a luz para o lado errado. O giro já vem na pintura.
 */
import { FRIA, QUENTE } from './campo.js'
import { LADO_DO_AZULEJO as S, NIVEIS, PX } from './cena.js'
import { COR_FRIA, COR_QUENTE } from './cores.js'
import { N } from './pintorDaRocha.js'

/** O que tem luz própria não escurece com o lugar. */
const ACESAS = /^(fungo|tocha|lampiao|cristal|roseta)/
/** O vidro já é a luz: recebendo inteiro o próprio clarão, ele estourava em amarelo. */
const DE_VIDRO = /^lampiao/
/** Verde de caverna: o das plantas do programa é de sol cheio. */
const DE_FOLHA = /^(musgo|hera|folha)/

export function criarPecas(objetos) {
  const prontas = new Map(objetos.map((o) => [o.nome, prepararPeca(o)]))

  return { desenhar }

  /** Põe a peça com o meio em (x, y). `tinge` pinta a pedra dela com a cor da rocha da caverna. */
  function desenhar(T, cor, claro, canais, nome, x, y, tam, tinge) {
    const o = prontas.get(nome)
    // Sair calado aqui deixou o lampião sem desenho e ninguém notou.
    if (!o) throw new Error(`peça sem desenho: ${nome}`)
    const escala = (PX * T.passo) / tam
    const m = Math.min(o.mips.length - 1, Math.max(0, Math.round(Math.log2(escala))))
    const img = o.mips[m]
    const fator = escala / 2 ** m
    const [esq, cima] = [(x + (o.x * tam) / PX - T.x0) / T.passo, (y + (o.y * tam) / PX - T.y0) / T.passo]
    const [w, h] = [(o.w * tam) / PX / T.passo, (o.h * tam) / PX / T.passo]
    if (esq > S || cima > S || esq + w < 0 || cima + h < 0) return
    const acesa = ACESAS.test(nome) ? 0.75 : 0
    const folha = DE_FOLHA.test(nome)
    const pega = DE_VIDRO.test(nome) ? 0.28 : 0.8
    const [quente, fria] = [canais[QUENTE], canais[FRIA]]
    const j1 = Math.min(S, Math.ceil(cima + h))
    const i1 = Math.min(S, Math.ceil(esq + w))
    for (let j = Math.max(0, Math.floor(cima)); j < j1; j += 1) {
      const v = (j + 0.5 - cima) * fator - 0.5
      const vj = Math.floor(v)
      for (let i = Math.max(0, Math.floor(esq)); i < i1; i += 1) {
        const u = (i + 0.5 - esq) * fator - 0.5
        const ui = Math.floor(u)
        let [r, g, b, a] = [0, 0, 0, 0]
        for (let k = 0; k < 4; k += 1) {
          const [pi, pj] = [ui + (k & 1), vj + (k >> 1)]
          if (pi < 0 || pj < 0 || pi >= img.L || pj >= img.A) continue
          const p = (k & 1 ? u - ui : 1 - u + ui) * (k >> 1 ? v - vj : 1 - v + vj)
          const f = (pj * img.L + pi) * 4
          r += img.px[f] * p
          g += img.px[f + 1] * p
          b += img.px[f + 2] * p
          a += img.px[f + 3] * p
        }
        if (a < 0.004) continue
        const q = j * N + i
        const c = (j * S + i) * 3
        if (tinge) {
          const cinza = (r * 0.3 + g * 0.59 + b * 0.11) / 150
          r = tinge[0] * cinza
          g = tinge[1] * cinza
          b = tinge[2] * cinza
        } else if (folha) {
          const cinza = r * 0.3 + g * 0.59 + b * 0.11
          r = (r * 0.62 + cinza * 0.38) * 0.86
          g = (g * 0.62 + cinza * 0.38) * 0.86
          b = (b * 0.62 + cinza * 0.38) * 0.86
        }
        const luz = Math.max(claro[q] * 1.02, acesa)
        cor[c] = cor[c] * (1 - a) + r * (luz + (quente[q] * COR_QUENTE[0] + fria[q] * COR_FRIA[0]) * pega)
        cor[c + 1] = cor[c + 1] * (1 - a) + g * (luz + (quente[q] * COR_QUENTE[1] + fria[q] * COR_FRIA[1]) * pega)
        cor[c + 2] = cor[c + 2] * (1 - a) + b * (luz + (quente[q] * COR_QUENTE[2] + fria[q] * COR_FRIA[2]) * pega)
      }
    }
  }
}

/** Metade do tamanho pela média de 2 x 2. */
function metadeDaImagem(img) {
  const L = Math.ceil(img.L / 2)
  const A = Math.ceil(img.A / 2)
  const px = new Float32Array(L * A * 4)
  for (let j = 0; j < img.A; j += 1) for (let i = 0; i < img.L; i += 1) for (let k = 0; k < 4; k += 1) px[((j >> 1) * L + (i >> 1)) * 4 + k] += img.px[(j * img.L + i) * 4 + k] * 0.25
  return { L, A, px }
}

/** A peça com a cor vezes a opacidade e as versões menores dela, para de longe não cintilar. */
function prepararPeca(o) {
  const n = o.w * o.h
  const px = new Float32Array(n * 4)
  for (let q = 0; q < n; q += 1) {
    const a = o.pixels[q * 4 + 3] / 255
    for (let k = 0; k < 3; k += 1) px[q * 4 + k] = o.pixels[q * 4 + k] * a
    px[q * 4 + 3] = a
  }
  const mips = [{ L: o.w, A: o.h, px }]
  for (let m = 1; m <= NIVEIS && mips[m - 1].L > 3 && mips[m - 1].A > 3; m += 1) mips.push(metadeDaImagem(mips[m - 1]))
  return { x: o.x, y: o.y, w: o.w, h: o.h, mips }
}
