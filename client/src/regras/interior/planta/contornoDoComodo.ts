import type { RegionPoint } from '../../../types/map'
import type { EspacoDoPiso } from '../../moradia/espacoDeParedes'

/*
 * O CONTORNO DO CÔMODO ACHADO (27/12/2026): das meias casas que a enchente deu ao polígono em ângulo reto, com a volta de
 * fora e os buracos (o cômodo no meio do cômodo, a coluna). A enchente só sabe de meia em meia casa; cada trecho reto
 * encosta então no eixo da parede de verdade, senão o móvel de costas parava longe dela ou entrava nela. Pura.
 */

/** A parede do trecho está a até isto da linha da meia casa, em casas. */
const PERTO_DO_TRECHO = 0.3
/** A parede corre junto do trecho até este seno (2 graus). */
const SENO_PARALELO = 0.035
/** Quanto da parede tem de correr ao lado do trecho para contar, em casas. */
const MENOR_ENCONTRO = 0.25
/** O que falta para o lado do cômodo dar casa inteira, em casas, e é só o desenho: a grade perderia uma fileira. */
const FALTA_DO_DESENHO = 0.1
const EPS = 1e-6

/** Um segmento no quadro da conta. */
export interface Reta {
  readonly x1: number
  readonly y1: number
  readonly x2: number
  readonly y2: number
}

export interface ContornoDoComodo {
  readonly fora: readonly RegionPoint[]
  readonly buracos: readonly (readonly RegionPoint[])[]
}

type Canto = readonly [number, number]

/** As voltas de cantos (em casinhas), com o cômodo sempre à direita de quem anda: a de fora gira num sentido, a do buraco no outro. */
function voltas(colunas: number, casinhas: readonly number[]): Canto[][] {
  const dele = new Set(casinhas)
  const saidas = new Map<string, Canto[]>()
  const nome = (c: Canto): string => `${c[0]},${c[1]}`
  const lado = (de: Canto, para: Canto): void => {
    const lista = saidas.get(nome(de))
    if (lista === undefined) saidas.set(nome(de), [para])
    else lista.push(para)
  }
  for (const i of casinhas) {
    const c = i % colunas
    const l = Math.floor(i / colunas)
    if (!dele.has(i - colunas)) lado([c, l], [c + 1, l])
    if (!dele.has(i + 1)) lado([c + 1, l], [c + 1, l + 1])
    if (!dele.has(i + colunas)) lado([c + 1, l + 1], [c, l + 1])
    if (!dele.has(i - 1)) lado([c, l + 1], [c, l])
  }
  const todas: Canto[][] = []
  for (const [inicio, lista] of saidas) {
    while (lista.length > 0) {
      const [c0, l0] = inicio.split(',').map(Number)
      const volta: Canto[] = [[c0, l0]]
      let de: Canto = [c0, l0]
      let para = lista.pop()
      while (para !== undefined) {
        const [dx, dy] = [para[0] - de[0], para[1] - de[1]]
        const daqui: Canto = para
        if (nome(daqui) === inicio) break
        volta.push(daqui)
        const opcoes = saidas.get(nome(daqui)) ?? []
        // Dois quadradinhos que só se tocam na quina: virar à direita segue no mesmo.
        const direita = opcoes.findIndex((o) => o[0] - daqui[0] === -dy && o[1] - daqui[1] === dx)
        para = opcoes.splice(Math.max(0, direita), 1)[0]
        de = daqui
      }
      todas.push(volta)
    }
  }
  return todas
}

/** Só os cantos em que a volta vira. */
function soOsCantos<P>(volta: readonly P[], x: (p: P) => number, y: (p: P) => number): P[] {
  return volta.filter((p, i) => {
    const antes = volta[(i + volta.length - 1) % volta.length]
    const depois = volta[(i + 1) % volta.length]
    return Math.abs((x(p) - x(antes)) * (y(depois) - y(p)) - (y(p) - y(antes)) * (x(depois) - x(p))) > EPS
  })
}

/**
 * Onde fica de verdade a linha do trecho: no eixo da parede que corre junto dele; de duas, a mais de dentro. Sem parede
 * reta por perto (a parede torta, a divisa aberta), a linha da meia casa.
 */
function linhaDoTrecho(a: RegionPoint, b: RegionPoint, paredes: readonly Reta[], grid: number): number {
  const emPe = a.x === b.x
  const linha = emPe ? a.x : a.y
  const [de, ate] = emPe ? [Math.min(a.y, b.y), Math.max(a.y, b.y)] : [Math.min(a.x, b.x), Math.max(a.x, b.x)]
  // O cômodo à direita de quem anda (y para baixo): descendo ele está a oeste; para leste, ao sul.
  const dentroEhMenor = emPe ? b.y > a.y : b.x < a.x
  let melhor: number | undefined
  for (const w of paredes) {
    const [f1, f2, t1, t2] = emPe ? [w.x1, w.x2, w.y1, w.y2] : [w.y1, w.y2, w.x1, w.x2]
    const corre = Math.abs(t2 - t1)
    if (corre < EPS || Math.abs(f2 - f1) > corre * SENO_PARALELO) continue
    const [c0, c1] = [Math.max(de, Math.min(t1, t2)), Math.min(ate, Math.max(t1, t2))]
    if (c1 - c0 < MENOR_ENCONTRO * grid - EPS) continue
    const eixo = f1 + ((f2 - f1) * ((c0 + c1) / 2 - t1)) / (t2 - t1)
    if (Math.abs(eixo - linha) > PERTO_DO_TRECHO * grid) continue
    if (melhor === undefined || (dentroEhMenor ? eixo < melhor : eixo > melhor)) melhor = eixo
  }
  return melhor ?? linha
}

/** A volta em px, com cada trecho no eixo da parede dele. */
function naParede(cantos: readonly Canto[], passo: number, paredes: readonly Reta[], grid: number): RegionPoint[] {
  const px = cantos.map(([c, l]) => ({ x: (c - 1) * passo, y: (l - 1) * passo }))
  const linhas = px.map((a, i) => linhaDoTrecho(a, px[(i + 1) % px.length], paredes, grid))
  const pontos = px.map((p, i) => {
    const antes = (i + px.length - 1) % px.length
    // O trecho que sai daqui e o que chega são um em pé e outro deitado: o canto é o encontro dos dois.
    return p.x === px[(i + 1) % px.length].x ? { x: linhas[i], y: linhas[antes] } : { x: linhas[antes], y: linhas[i] }
  })
  const semRepetir = pontos.filter((p, i) => {
    const q = pontos[(i + 1) % pontos.length]
    return Math.hypot(p.x - q.x, p.y - q.y) > EPS
  })
  return soOsCantos(semRepetir, (p) => p.x, (p) => p.y)
}

/** O lado que por um fio de desenho não dá casas inteiras cresce até dar: a `gradeDaSala` conta só casa inteira. */
function comCasasInteiras(pontos: readonly RegionPoint[], grid: number): RegionPoint[] {
  const falta = (de: number, ate: number): number => {
    const lado = (ate - de) / grid
    const f = Math.ceil(lado - EPS) - lado
    return f > EPS && f <= FALTA_DO_DESENHO ? f * grid : 0
  }
  const [xs, ys] = [pontos.map((p) => p.x), pontos.map((p) => p.y)]
  const [xMax, yMax] = [Math.max(...xs), Math.max(...ys)]
  const [fx, fy] = [falta(Math.min(...xs), xMax), falta(Math.min(...ys), yMax)]
  if (fx === 0 && fy === 0) return [...pontos]
  return pontos.map((p) => ({ x: p.x > xMax - EPS ? p.x + fx : p.x, y: p.y > yMax - EPS ? p.y + fy : p.y }))
}

/** A área com sinal da volta (o dobro): positiva na de fora, negativa no buraco. */
const areaComSinal = (volta: readonly Canto[]): number => volta.reduce((soma, [x, y], i) => {
  const [x2, y2] = volta[(i + 1) % volta.length]
  return soma + x * y2 - x2 * y
}, 0)

/** O contorno das `casinhas` de um cômodo no quadro do `espaco`, em px; `null` = nenhuma casinha. */
export function contornoDoComodo(espaco: Pick<EspacoDoPiso, 'passo' | 'colunas'>, casinhas: readonly number[], paredes: readonly Reta[], grid: number): ContornoDoComodo | null {
  const todas = voltas(espaco.colunas, casinhas).map((v) => ({ cantos: soOsCantos(v, (c) => c[0], (c) => c[1]), area: areaComSinal(v) }))
  const fora = todas.find((v) => v.area > 0)
  if (fora === undefined) return null
  return {
    fora: comCasasInteiras(naParede(fora.cantos, espaco.passo, paredes, grid), grid),
    buracos: todas.filter((v) => v.area < 0).map((v) => naParede(v.cantos, espaco.passo, paredes, grid)),
  }
}
