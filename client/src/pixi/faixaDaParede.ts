/**
 * A FAIXA PINTADA DA PAREDE (30/12/2026, pedido do dono: o muro branco com faixa da base de transmissão). Uma tira ao comprido no meio do topo de
 * cada parede do material com `faixa` (`texturas/paredes/catalogo.ts`) e, em cada pilar, um quadrado da mesma cor. Sai por cima das peças, numa
 * malha à parte que o palco tinge com a cor do mestre (`paredesComMaterial.ts`): trocar a cor não troca a imagem da pedra.
 *
 * A tira usa a face clara da própria pedra, então o grão continua debaixo da tinta. Função pura: só geometria.
 */
import { FORMATO_DA_IMAGEM, materialDoCatalogo } from '../texturas/paredes/catalogo'
import type { WallWithStyle } from './drawWalls'
import type { Pilar, Trecho } from './encontrosDaParede'
import type { TriangulosDaParede } from './paredeEmPecas'

const F = FORMATO_DA_IMAGEM
/** A tinta cobre quase toda a pedra: a junta dos blocos ainda se adivinha por baixo. */
export const OPACIDADE_DA_FAIXA = 0.88
/** Quanto a tira para antes da ponta solta e do pilar, em meias espessuras: a tampa fica branca. */
const RECUO_NA_PONTA = 1.8
const RECUO_NO_PILAR = 0.16
/** O quadrado do pilar, em fração do pilar inteiro. */
const NO_PILAR = 0.5

/** A cor da faixa desta parede; `undefined` = o material não tem faixa. */
export function corDaFaixaDa(wall: Pick<WallWithStyle, 'material' | 'color'>): string | undefined {
  if (wall.material === undefined) return undefined
  const faixa = materialDoCatalogo(wall.material).faixa
  return faixa === undefined ? undefined : (wall.color ?? faixa.cor)
}

/** Os trechos e os pilares de um material e de uma cor, já com os cortes resolvidos. `k` = px do mundo por texel. */
export function montarFaixa(trechos: readonly Trecho[], pilares: readonly Pilar[], largura: number, k: number): TriangulosDaParede {
  const posicoes: number[] = []
  const uvs: number[] = []
  const indices: number[] = []
  const ponto = (x: number, y: number, s: number, t: number, faixa: number): void => {
    posicoes.push(x, y)
    uvs.push(s / k / F.lado, (faixa * F.faixa + F.faixa / 2 + t / k) / F.lado)
  }
  for (const [i, t] of trechos.entries()) {
    const meia = t.h * largura
    const [a, b] = t.pontas.map(({ tipo, recuo }) => recuo + t.h * (tipo === 'solta' ? RECUO_NA_PONTA : tipo === 'pilar' ? RECUO_NO_PILAR : 0))
    if (t.comp - a - b <= meia) continue
    const n = posicoes.length / 2
    for (const [fim, lado] of [[0, -1], [1, -1], [1, 1], [0, 1]] as const) {
      // Na dobra o corte é a bissetriz: o `k` da ponta diz quanto o fim anda em cada lado.
      const v = meia * lado
      const s = fim === 0 ? a + t.pontas[0].k * v : t.comp - b + t.pontas[1].k * v
      ponto(t.ax + t.dx * s - t.dy * v, t.ay + t.dy * s + t.dx * v, s, v, i % F.faixas)
    }
    indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
  }
  for (const [i, p] of pilares.entries()) {
    const n = posicoes.length / 2
    ponto(p.x, p.y, 0, 0, i % F.faixas)
    for (let j = 0; j < p.pontos.length; j += 2) {
      const [dx, dy] = [(p.pontos[j] - p.x) * NO_PILAR, (p.pontos[j + 1] - p.y) * NO_PILAR]
      ponto(p.x + dx, p.y + dy, dx, dy, i % F.faixas)
    }
    const lados = p.pontos.length / 2
    for (let j = 0; j < lados; j += 1) indices.push(n, n + 1 + j, n + 1 + ((j + 1) % lados))
  }
  return { posicoes: new Float32Array(posicoes), uvs: new Float32Array(uvs), indices: new Uint32Array(indices) }
}
