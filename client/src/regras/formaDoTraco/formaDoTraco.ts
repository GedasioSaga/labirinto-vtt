/**
 * A FORMA DO TRAÇO: o mesmo gesto por pincel, retângulo, círculo, polígono ou à mão, e a área que ele dá. Em quadrados do mapa. Não sabe o que a área
 * vai virar: montanha, chão de caverna ou o que a ferramenta quiser. O seletor é `components/formaDoTraco`, e o gesto, `pixi/formaDoTraco`. Puro.
 */
import { CELULAS, type MedidaDaMalha } from '../caverna/malha'
import { areaDoContorno, distanciaAoTrecho, enxugar, type Ponto } from '../cidade/contas'
import { cadaCelulaNoMapa, encherVoltas, type CelulasNaCaixa, type Volta } from './voltas'

export type FormaDoTraco = 'pincel' | 'retangulo' | 'circulo' | 'poligono' | 'mao'
export const FORMAS_DO_TRACO: readonly FormaDoTraco[] = ['pincel', 'retangulo', 'circulo', 'poligono', 'mao']

export type AreaDoTraco = { readonly tipo: 'pincel'; readonly traco: readonly Ponto[]; readonly tamanho: number } | { readonly tipo: 'contorno'; readonly voltas: readonly Volta[] }

/** Menor que isto, em quadrados cheios, o gesto foi um clique ou um tremor da mão. */
const MENOR_AREA = 1
const LADOS_DO_CIRCULO = 72
/** O quanto a linha à mão pode sair do lugar para perder os pontos que sobram. */
const TREMOR_DA_MAO = 0.12
export const PONTOS_DO_POLIGONO = 3

/** Os dois cantos opostos do arrasto. `iguala` = lados iguais, pelo maior dos dois. */
function cantos([x0, y0]: Ponto, [x1, y1]: Ponto, iguala: boolean): readonly [number, number, number, number] {
  if (!iguala) return [x0, y0, x1, y1]
  const lado = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))
  return [x0, y0, x0 + (x1 < x0 ? -lado : lado), y0 + (y1 < y0 ? -lado : lado)]
}

function contornoDoTraco(forma: Exclude<FormaDoTraco, 'pincel'>, pontos: readonly Ponto[], iguala: boolean): Ponto[] {
  if (forma === 'poligono') return [...pontos]
  if (forma === 'mao') return enxugar(pontos, TREMOR_DA_MAO)
  const [x0, y0, x1, y1] = cantos(pontos[0], pontos[pontos.length - 1], iguala)
  if (forma === 'retangulo') return [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
  const [cx, cy, rx, ry] = [(x0 + x1) / 2, (y0 + y1) / 2, Math.abs(x1 - x0) / 2, Math.abs(y1 - y0) / 2]
  return Array.from({ length: LADOS_DO_CIRCULO }, (_, k): Ponto => {
    const a = (k / LADOS_DO_CIRCULO) * Math.PI * 2
    return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry]
  })
}

/** O que os pontos do gesto cobrem nesta forma; `null` = ainda é pequeno demais. O polígono recebe os cantos já clicados. */
export function areaDoTraco(forma: FormaDoTraco, pontos: readonly Ponto[], { tamanho, iguala = false }: { readonly tamanho: number; readonly iguala?: boolean }): AreaDoTraco | null {
  if (pontos.length === 0) return null
  if (forma === 'pincel') return { tipo: 'pincel', traco: pontos, tamanho }
  const volta = contornoDoTraco(forma, pontos, iguala)
  return volta.length < PONTOS_DO_POLIGONO || areaDoContorno(volta) < MENOR_AREA ? null : { tipo: 'contorno', voltas: [volta] }
}

/** As células que um pincel redondo cobre ao longo do traço. */
function celulasDoPincel(traco: readonly Ponto[], tamanho: number): CelulasNaCaixa {
  const r = tamanho / 2
  const [xs, ys] = [traco.map((p) => p[0]), traco.map((p) => p[1])]
  const [menor, maior] = [(v: number[]): number => v.reduce((a, b) => Math.min(a, b)), (v: number[]): number => v.reduce((a, b) => Math.max(a, b))]
  const [i0, j0] = [Math.floor((menor(xs) - r) * CELULAS), Math.floor((menor(ys) - r) * CELULAS)]
  const [L, A] = [Math.ceil((maior(xs) + r) * CELULAS) - i0, Math.ceil((maior(ys) + r) * CELULAS) - j0]
  const dentro = new Uint8Array(L * A)
  traco.forEach(([bx, by], k) => {
    const [ax, ay] = traco[Math.max(0, k - 1)]
    for (let j = Math.max(0, Math.floor((Math.min(ay, by) - r) * CELULAS) - j0); j < Math.min(A, (Math.max(ay, by) + r) * CELULAS - j0); j += 1) {
      for (let i = Math.max(0, Math.floor((Math.min(ax, bx) - r) * CELULAS) - i0); i < Math.min(L, (Math.max(ax, bx) + r) * CELULAS - i0); i += 1) {
        if (distanciaAoTrecho((i0 + i + 0.5) / CELULAS, (j0 + j + 0.5) / CELULAS, ax, ay, bx, by) <= r) dentro[j * L + i] = 1
      }
    }
  })
  return { i0, j0, L, A, dentro }
}

export const celulasDaArea = (area: AreaDoTraco): CelulasNaCaixa => (area.tipo === 'pincel' ? celulasDoPincel(area.traco, area.tamanho) : encherVoltas(area.voltas))

/** Chama `f(índice na malha)` em cada célula da área que cai no mapa. */
export const cadaCelulaDaArea = (medida: MedidaDaMalha, area: AreaDoTraco, f: (q: number) => void): void => cadaCelulaNoMapa(medida, celulasDaArea(area), f)
