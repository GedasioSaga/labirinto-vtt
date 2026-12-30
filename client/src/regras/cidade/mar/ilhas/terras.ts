/**
 * AS TERRAS DO MAR (P58): que pedaço de chão é ilha, e qual. Sai dos anéis que o mapa guarda, sem campo nenhum: a ilha que o mestre
 * pintou também é uma, e a página pergunta aqui a cada passo do arrasto. Medida em casas da grade da cidade. Pura.
 */
import { areaComSinal } from '../../../../lib/agua/aneis'
import type { TerraDoMar } from '../../../../types/mapa/cidadeDoMar'
import { Blocos, caixaDosPontos, comprimento, curto, dentroDoContorno, distanciaAoTrecho, distanciaDaLinha, medirLinha, numeroDoTexto, type Caixa, type Ponto } from '../../contas'
import { fechado, pares, type MarEmCasas } from '../aneisDoMar'

/** O menor mar entre duas ilhas, e entre a ilha e a borda do mar. */
export const MAR_ENTRE_ILHAS = 4
const ATE_A_BORDA = 2.6
/** Ilhota menor que isto, em casas quadradas, é pedra: não tem cartão. */
const MENOR_ILHA = 26
/** Com esta parte da margem na borda do mar, a terra é o continente. */
const NA_BORDA_DO_CONTINENTE = 0.2
/** Até onde da margem a areia ainda é desta terra. */
const ALCANCE_DA_AREIA = 6
/** O mais longe da margem que alguém pergunta de quem é o ponto. */
const MAIOR_ALCANCE = 9

export type MarMedido = MarEmCasas & { readonly largura: number; readonly altura: number }

export interface Terra {
  /** O anel de fora dela em `mar.ilhas`. */
  readonly qual: number
  readonly p: readonly Ponto[]
  readonly caixa: Caixa
  readonly area: number
  /** Os anéis da água de dentro, em `mar.ilhas`. */
  readonly lagoas: readonly number[]
  /** Os anéis da areia dela, em `mar.bancos`. */
  readonly areias: readonly number[]
  /** Terra que encosta na borda do mar é continente, e a pequena demais é pedra. */
  readonly ehIlha: boolean
}

export interface TerrasDoMar {
  readonly todas: readonly Terra[]
  /** A terra debaixo do ponto ou, até `alcance` casas dele, a mais perto. `null` = mar. */
  readonly donoDe: (x: number, y: number, alcance?: number) => Terra | null
  /** O contorno `beira` de `terra` cabe ali, com mar até as outras terras e até a borda dele, e sem nenhuma delas debaixo dele? */
  readonly cabeAli: (terra: Terra | null, beira: readonly Ponto[]) => boolean
}

/** Até onde o mar vai. Do lado em que há coisa do mestre ele acaba antes da borda do mapa, por baixo de uma praia, e essa praia é continente. */
function bordaDoMar({ contorno, largura, altura }: MarMedido): Caixa {
  const [x0, y0, x1, y1] = caixaDosPontos(pares(contorno))
  return [Math.max(0, x0), Math.max(0, y0), Math.min(largura, x1), Math.min(altura, y1)]
}

/** Quanto da margem corre pela borda do mar, ou para lá dela, de 0 a 1. A ilha que a borda cortou um pouco segue ilha; o continente, não. */
function parteNaBorda(p: readonly Ponto[], [x0, y0, x1, y1]: Caixa): number {
  const naBorda = (v: number, comeco: number, fim: number): boolean => v <= comeco + 0.05 || v >= fim - 0.05
  const volta = fechado(p)
  let [total, encostado] = [0, 0]
  for (let i = 1; i < volta.length; i += 1) {
    const [[ax, ay], [bx, by]] = [volta[i - 1], volta[i]]
    const l = comprimento(bx - ax, by - ay)
    total += l
    if ((Math.abs(ax - bx) < 0.05 && naBorda(ax, x0, x1)) || (Math.abs(ay - by) < 0.05 && naBorda(ay, y0, y1))) encostado += l
  }
  return total === 0 ? 0 : encostado / total
}

const naCaixa = ([x0, y0, x1, y1]: Caixa, x: number, y: number, folga = 0): boolean => x >= x0 - folga && y >= y0 - folga && x <= x1 + folga && y <= y1 + folga

function medirAsTerras(mar: MarMedido): TerrasDoMar {
  const { ilhas, bancos } = mar
  const borda = bordaDoMar(mar)
  const aneis = ilhas.map((xy, qual) => {
    const p = pares(xy)
    return { qual, p, caixa: caixaDosPontos(p), area: areaComSinal(xy) }
  })
  // Da menor para a maior: a ilha dentro da lagoa de outra responde por si.
  const deFora = aneis.filter((a) => a.area >= 0 && a.p.length > 2).sort((a, b) => a.area - b.area)
  const lagoasDe = new Map<number, number[]>()
  for (const lagoa of aneis) {
    if (lagoa.area >= 0 || lagoa.p.length === 0) continue
    const [x, y] = lagoa.p[0]
    const dona = deFora.find((a) => a.area > -lagoa.area && naCaixa(a.caixa, x, y) && dentroDoContorno(a.p, x, y))
    if (dona !== undefined) lagoasDe.set(dona.qual, [...(lagoasDe.get(dona.qual) ?? []), lagoa.qual])
  }
  const areiasDe = new Map<number, number[]>()
  bancos.forEach((xy, k) => {
    if (xy.length < 2) return
    const longe = (qual: number): number => distanciaDaLinha(fechado(aneis[qual].p), xy[0], xy[1])
    const perto = deFora.filter((a) => naCaixa(a.caixa, xy[0], xy[1], ALCANCE_DA_AREIA)).map((a) => ({ qual: a.qual, d: Math.min(...[a.qual, ...(lagoasDe.get(a.qual) ?? [])].map(longe)) }))
    const [dona] = perto.sort((a, b) => a.d - b.d)
    if (dona !== undefined) areiasDe.set(dona.qual, [...(areiasDe.get(dona.qual) ?? []), k])
  })
  const terras = deFora.map(({ qual, p, caixa, area }): Terra => ({
    qual, p, caixa, area, lagoas: lagoasDe.get(qual) ?? [], areias: areiasDe.get(qual) ?? [],
    ehIlha: area >= MENOR_ILHA && parteNaBorda(p, borda) < NA_BORDA_DO_CONTINENTE,
  }))
  const trechos = new Blocos<{ readonly a: Ponto; readonly b: Ponto; readonly terra: Terra }>(12)
  for (const terra of terras) {
    for (const qual of [terra.qual, ...terra.lagoas]) {
      const p = fechado(aneis[qual].p)
      for (let i = 1; i < p.length; i += 1) trechos.por(caixaDosPontos([p[i - 1], p[i]], MAIOR_ALCANCE), { a: p[i - 1], b: p[i], terra })
    }
  }
  const debaixo = (x: number, y: number): Terra | null => {
    for (const terra of terras) {
      if (!naCaixa(terra.caixa, x, y) || !dentroDoContorno(terra.p, x, y)) continue
      return terra.lagoas.some((k) => dentroDoContorno(aneis[k].p, x, y)) ? null : terra
    }
    return null
  }
  return {
    todas: [...terras].sort((a, b) => a.qual - b.qual),
    donoDe: (x, y, alcance = 0) => {
      const aqui = debaixo(x, y)
      if (aqui !== null || alcance <= 0) return aqui
      let dona: Terra | null = null
      let menor = alcance
      for (const { a, b, terra } of trechos.perto([x, y, x, y])) {
        const d = distanciaAoTrecho(x, y, a[0], a[1], b[0], b[1])
        if (d <= menor) [dona, menor] = [terra, d]
      }
      return dona
    },
    cabeAli: (terra, beira) => !terras.some((t) => t !== terra && dentroDoContorno(beira, t.p[0][0], t.p[0][1])) && beira.every(([x, y]) => {
      if (x < borda[0] + ATE_A_BORDA || y < borda[1] + ATE_A_BORDA || x > borda[2] - ATE_A_BORDA || y > borda[3] - ATE_A_BORDA) return false
      const aqui = debaixo(x, y)
      if (aqui !== null && aqui !== terra) return false
      return !trechos.perto([x, y, x, y]).some((t) => t.terra !== terra && distanciaAoTrecho(x, y, t.a[0], t.a[1], t.b[0], t.b[1]) < MAR_ENTRE_ILHAS)
    }),
  }
}

const medidas = new WeakMap<MarEmCasas['ilhas'], TerrasDoMar>()

/** Guardadas pela lista de anéis: enquanto o mar é o mesmo, elas também são. */
export function terrasDoMar(mar: MarMedido): TerrasDoMar {
  let terras = medidas.get(mar.ilhas)
  if (terras === undefined) {
    terras = medirAsTerras(mar)
    medidas.set(mar.ilhas, terras)
  }
  return terras
}

/** A ilha debaixo do ponto; `null` = mar, continente ou pedra. */
export function ilhaNoPonto(terras: TerrasDoMar, [x, y]: Ponto): Terra | null {
  const terra = terras.donoDe(x, y)
  return terra !== null && terra.ehIlha ? terra : null
}

/** Um ponto da margem a cada tantas casas. */
export function beiraDaTerra({ p }: Pick<Terra, 'p'>, cada = 3): Ponto[] {
  const medida = medirLinha(fechado(p))
  const quantos = Math.max(8, Math.ceil(medida.total / cada))
  return Array.from({ length: quantos }, (_, k) => medida.em((k / quantos) * medida.total))
}

/** Um ponto de terra firme desta ilha: é por ele que os gestos a acham. */
export function pontoNaTerra(terras: TerrasDoMar, terra: Terra): Ponto {
  const [x0, y0, x1, y1] = terra.caixa
  const meio: Ponto = [(x0 + x1) / 2, (y0 + y1) / 2]
  const serve = ([x, y]: Ponto): boolean => terras.donoDe(x, y) === terra
  if (serve(meio)) return meio
  // Na meia-lua e no atol o meio é água: vai-se da margem para dentro.
  const paraDentro = beiraDaTerra(terra, 2).flatMap(([x, y]) => [2, 1, 0.4].flatMap((d) => [[1, 0], [0, 1], [-1, 0], [0, -1]].map(([u, v]): Ponto => [x + u * d, y + v * d])))
  return paraDentro.find(serve) ?? terra.p[0]
}

/** O que o cartão guardou desta ilha: a anotação com o centro na caixa dela e, entre várias, a que tem a margem dela mais perto. */
export function anotacaoDaIlha(terras: TerrasDoMar, terra: Terra, anotadas: readonly TerraDoMar[] = []): TerraDoMar | undefined {
  const dona = ({ x, y }: TerraDoMar): Terra | undefined => terras.todas.filter((t) => t.ehIlha && naCaixa(t.caixa, x, y))
    .map((t) => ({ t, d: comprimento((t.caixa[0] + t.caixa[2]) / 2 - x, (t.caixa[1] + t.caixa[3]) / 2 - y) })).sort((a, b) => a.d - b.d)[0]?.t
  return anotadas.find((a) => dona(a) === terra)
}

/** O que a ilha é para o cartão: o que ele guardou ou, na que nunca foi mexida, o que ela mede. */
export function medidaDaIlha(terras: TerrasDoMar, terra: Terra, anotadas: readonly TerraDoMar[] = []): TerraDoMar {
  const [x0, y0, x1, y1] = terra.caixa
  const [x, y] = [curto((x0 + x1) / 2), curto((y0 + y1) / 2)]
  return anotacaoDaIlha(terras, terra, anotadas) ?? { x, y, r: curto((x1 - x0 + y1 - y0) / 4), forma: 'natural', giro: 0, k: numeroDoTexto(`${Math.round(x)}|${Math.round(y)}`) % 100_000 }
}
