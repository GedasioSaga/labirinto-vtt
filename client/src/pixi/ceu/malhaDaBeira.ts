/**
 * AS MALHAS das plataformas no ar (30/12/2026), só números: a tira da beira, que corre pelo contorno com os cantos emendados, e a lateral, que
 * desce de cada trecho virado para quem olha. O desenho mora em `texturas/ceu/`; o palco, em `plataformasNoAr.ts`. Pura.
 */
import { pieceBounds } from '../../lib/floorSdf'
import type { TrechoDaBeira } from '../../regras/ceu/beirada'
import { plataformaEmVigor } from '../../regras/ceu/plataforma'
import type { FloorPiece } from '../../types/map'

export interface Malha {
  readonly posicoes: number[]
  readonly uvs: number[]
  readonly indices: number[]
}
/** O que a malha precisa saber da tira pintada (`texturas/ceu/faixa.ts`). */
export interface MedidaDaFaixa {
  readonly periodo: number
  readonly alto: number
  readonly tons: number
  readonly tom: (i: number) => readonly [number, number]
}

export const malhaVazia = (): Malha => ({ posicoes: [], uvs: [], indices: [] })

function quadro(m: Malha, cantos: readonly (readonly [x: number, y: number, u: number, v: number])[]): void {
  const n = m.posicoes.length / 2
  for (const [x, y, u, v] of cantos) {
    m.posicoes.push(x, y)
    m.uvs.push(u, v)
  }
  m.indices.push(n, n + 1, n + 2, n, n + 2, n + 3)
}

/** A luz vem de cima, à esquerda. */
const LUZ = [-0.55, -0.835] as const
/** O canto muito fechado não estica a tira até o infinito. */
const ESQUADRIA_MAXIMA = 2.2

/** A normal no canto entre dois trechos do mesmo contorno, esticada para a tira manter a largura. */
function esquadria(a: TrechoDaBeira, b: TrechoDaBeira): readonly [number, number] {
  const [x, y] = [a.nx + b.nx, a.ny + b.ny]
  const n = Math.hypot(x, y)
  if (n < 1e-3) return [b.nx, b.ny]
  const estica = Math.min(ESQUADRIA_MAXIMA, 2 / (n * n))
  return [x * estica, y * estica]
}

/** Os trechos de cada contorno, na ordem em que ele corre. */
export function aneisDaBeira(trechos: readonly TrechoDaBeira[]): readonly (readonly TrechoDaBeira[])[] {
  const aneis = new Map<number, TrechoDaBeira[]>()
  for (const t of trechos) {
    const lista = aneis.get(t.anel)
    if (lista === undefined) aneis.set(t.anel, [t])
    else lista.push(t)
  }
  return [...aneis.values()]
}

/**
 * A tira ao longo do contorno, só nos trechos que `serve` aceita; `fora` = quanto dela passa da linha, em casas. O período se ajusta um nada para
 * a volta fechar sem emenda.
 */
export function tiraDoContorno(malha: Malha, anel: readonly TrechoDaBeira[], serve: (t: TrechoDaBeira) => boolean, faixa: MedidaDaFaixa, fora: number, grid: number): void {
  const ultimo = anel[anel.length - 1]
  if (ultimo === undefined) return
  const volta = ultimo.s + Math.hypot(ultimo.b.x - ultimo.a.x, ultimo.b.y - ultimo.a.y)
  const periodo = volta / Math.max(1, Math.round(volta / (faixa.periodo * grid)))
  anel.forEach((t, i) => {
    if (!serve(t)) return
    const [antes, depois] = [anel[(i - 1 + anel.length) % anel.length] ?? t, anel[(i + 1) % anel.length] ?? t]
    const [[ax, ay], [bx, by]] = [esquadria(antes, t), esquadria(t, depois)]
    const claro = t.nx * LUZ[0] + t.ny * LUZ[1]
    const [v0, v1] = faixa.tom(Math.max(0, Math.min(faixa.tons - 1, Math.round(((claro + 1) / 2) * (faixa.tons - 1)))))
    const [de, ate] = [t.s / periodo, (t.s + Math.hypot(t.b.x - t.a.x, t.b.y - t.a.y)) / periodo]
    const [sai, entra] = [fora * grid, (faixa.alto - fora) * grid]
    quadro(malha, [
      [t.a.x + ax * sai, t.a.y + ay * sai, de, v0],
      [t.b.x + bx * sai, t.b.y + by * sai, ate, v0],
      [t.b.x - bx * entra, t.b.y - by * entra, ate, v1],
      [t.a.x - ax * entra, t.a.y - ay * entra, de, v1],
    ])
  })
}

/** Quanto a lateral entra por baixo do topo, em casas: o balanço não abre fresta. */
const POR_BAIXO_DO_TOPO = 0.12

/**
 * Quanto a lateral desce em cada ponto da largura da peça, de 0 a 1: a ilha de rocha afina para os lados, e a ponte faz o arco (funda nas pontas,
 * fina no meio). As outras descem por igual.
 */
export function descidaEm(peca: FloorPiece): (x: number) => number {
  const cara = peca.flutua?.cara
  const { minX, maxX } = pieceBounds(peca)
  const t = (x: number): number => Math.max(-1, Math.min(1, ((x - minX) / Math.max(1, maxX - minX)) * 2 - 1))
  if (cara === 'rocha') return (x) => 0.3 + 0.7 * Math.sqrt(1 - t(x) ** 2)
  if (cara === 'ponte') return (x) => 0.34 + 0.66 * t(x) ** 2
  return () => 1
}

/** Quanto o trecho precisa estar virado para baixo para a lateral dele aparecer. */
const VIRADO = 0.04
/** Em casas: a curva e o arco descem em pedaços deste tamanho. */
const PEDACO = 0.5

/** A lateral da peça, dos trechos do fundo para os da frente. */
export function lateralDaPeca(malha: Malha, trechos: readonly TrechoDaBeira[], peca: FloorPiece, faixa: MedidaDaFaixa, grid: number): void {
  if (peca.flutua === undefined || plataformaEmVigor(peca.flutua).lateral <= 0) return
  const desce = descidaEm(peca)
  const [topo, alto] = [POR_BAIXO_DO_TOPO * grid, faixa.alto * grid]
  const deFrente = trechos.filter((t) => t.dona === peca && t.ny > VIRADO).sort((a, b) => a.a.y + a.b.y - b.a.y - b.b.y)
  for (const t of deFrente) {
    const [e, d] = t.a.x <= t.b.x ? [t.a, t.b] : [t.b, t.a]
    const tom = Math.max(0, Math.min(faixa.tons - 1, Math.round(((t.nx + 0.85) / 1.7) * (faixa.tons - 1))))
    const [v0, v1] = faixa.tom(tom)
    const partes = Math.max(1, Math.ceil((d.x - e.x) / (PEDACO * grid)))
    for (let k = 0; k < partes; k += 1) {
      const [x0, y0] = [e.x + ((d.x - e.x) * k) / partes, e.y + ((d.y - e.y) * k) / partes]
      const [x1, y1] = [e.x + ((d.x - e.x) * (k + 1)) / partes, e.y + ((d.y - e.y) * (k + 1)) / partes]
      const [u0, u1] = [x0 / (faixa.periodo * grid), x1 / (faixa.periodo * grid)]
      quadro(malha, [
        [x0, y0 - topo, u0, v0],
        [x1, y1 - topo, u1, v0],
        [x1, y1 - topo + alto * desce(x1), u1, v1],
        [x0, y0 - topo + alto * desce(x0), u0, v1],
      ])
    }
  }
}
