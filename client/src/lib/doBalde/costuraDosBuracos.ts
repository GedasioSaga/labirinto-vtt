import type { DrawingPoint } from '../../types/map'

/**
 * A costura dos buracos do balde de tinta: o polígono de um anel só que pinta
 * em volta de cada buraco. Saiu de `lib/baldeDeTinta.ts` na Fase 3 do plano,
 * sem mudar comportamento.
 */

/** A ponte da fechadura passa no máximo isto (px) abaixo do ponto do buraco. */
const DESCIDA_MAXIMA_DA_PONTE = 0.5

/**
 * Costura cada buraco no anel de fora com uma ponte horizontal de ida e volta
 * (o "buraco de fechadura"), para o polígono de um anel só pintar em volta do
 * buraco. A ponte sai do lado esquerdo do buraco, rente ao ponto mais à
 * esquerda dele, numa altura sem nenhum vértice (assim ela nunca corre em cima
 * de uma aresta horizontal nem passa por um vértice), e anda para a esquerda
 * até a primeira aresta: como não cruza nenhum contorno, o polígono continua
 * sem cruzamento. Buraco em ordem de x, para a aresta que a ponte encontra já
 * estar costurada na lista.
 */
export function juntarBuracos(externo: readonly DrawingPoint[], buracos: DrawingPoint[][]): DrawingPoint[] {
  const nx: number[] = externo.map((p) => p.x)
  const ny: number[] = externo.map((p) => p.y)
  const proximo: number[] = externo.map((_, i) => (i + 1) % externo.length)
  const novo = (x: number, y: number) => {
    nx.push(x)
    ny.push(y)
    proximo.push(-1)
    return nx.length - 1
  }

  const ordenados = buracos
    .map((anel) => ({ anel, esquerda: pontoMaisAEsquerda(anel) }))
    .sort((a, b) => a.esquerda.x - b.esquerda.x || a.esquerda.y - b.esquerda.y)

  for (const { anel, esquerda } of ordenados) {
    // A ponte passa do lado em que o buraco continua (abaixo do ponto, ou
    // acima quando o ponto mais à esquerda é também o mais baixo dele), a meio
    // caminho do vértice mais próximo naquela direção.
    const sentido = anel.some((p) => p.y > esquerda.y) ? 1 : -1
    let vao = Infinity
    for (const y of ny) if ((y - esquerda.y) * sentido > 0) vao = Math.min(vao, (y - esquerda.y) * sentido)
    for (const p of anel) if ((p.y - esquerda.y) * sentido > 0) vao = Math.min(vao, (p.y - esquerda.y) * sentido)
    if (!Number.isFinite(vao)) continue
    const yPonte = esquerda.y + sentido * Math.min(vao / 2, DESCIDA_MAXIMA_DA_PONTE)

    let lado = -1
    let xBuraco = Infinity
    for (let i = 0; i < anel.length; i += 1) {
      const x = cruzaAltura(anel[i].x, anel[i].y, anel[(i + 1) % anel.length].x, anel[(i + 1) % anel.length].y, yPonte)
      if (x !== null && x < xBuraco) { xBuraco = x; lado = i }
    }
    let u = -1
    let xBorda = -Infinity
    for (let no = 0; no < nx.length; no += 1) {
      const seguinte = proximo[no]
      const x = cruzaAltura(nx[no], ny[no], nx[seguinte], ny[seguinte], yPonte)
      if (x !== null && x < xBuraco && x > xBorda) { xBorda = x; u = no }
    }
    if (lado < 0 || u < 0) continue

    const w = proximo[u]
    const p1 = novo(xBorda, yPonte)
    const m1 = novo(xBuraco, yPonte)
    let anterior = m1
    for (let s = 1; s <= anel.length; s += 1) {
      const q = anel[(lado + s) % anel.length]
      const no = novo(q.x, q.y)
      proximo[anterior] = no
      anterior = no
    }
    const m2 = novo(xBuraco, yPonte)
    const p2 = novo(xBorda, yPonte)
    proximo[u] = p1
    proximo[p1] = m1
    proximo[anterior] = m2
    proximo[m2] = p2
    proximo[p2] = w
  }

  const arredondar = (valor: number) => Math.round(valor * 100) / 100
  const pontos: DrawingPoint[] = []
  let no = 0
  do {
    pontos.push({ x: arredondar(nx[no]), y: arredondar(ny[no]) })
    no = proximo[no]
  } while (no !== 0 && pontos.length <= nx.length)
  return pontos
}

function pontoMaisAEsquerda(anel: readonly DrawingPoint[]): DrawingPoint {
  let melhor = anel[0]
  for (const p of anel) if (p.x < melhor.x || (p.x === melhor.x && p.y < melhor.y)) melhor = p
  return melhor
}

/** O x em que a aresta de (ax, ay) a (bx, by) cruza a altura `y`, ou `null`. */
function cruzaAltura(ax: number, ay: number, bx: number, by: number, y: number): number | null {
  if (ay < y === by < y) return null
  return ax + ((y - ay) * (bx - ax)) / (by - ay)
}
