/**
 * A ÁREA CHEIA DE PINCELADAS: as texturas e o clima só guardam caminho com raio, e o corte do que a jogadora recebe é ao longo do caminho. Então a área
 * vira o caminho que um pincel faria para enchê-la: primeiro a beira, depois o miolo em vaivém, sem nunca passar por fora dela. Em quadrados. Puro.
 *
 * UM CAMINHO POR PEDAÇO, E NUNCA A BEIRA SEPARADA: o recorte julga cada pincelada sozinha, e a beira de uma pintura que enche um lugar secreto cai do lado
 * de fora dele. O miolo ficaria com o mestre e a beira iria à jogadora, desenhando o contorno do segredo.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, enxugar, type Ponto } from '../cidade/contas'
import { CELULAS } from '../caverna/malha'
import { celulasDaArea, type AreaDoTraco } from './formaDoTraco'
import type { Volta } from './voltas'

export interface PinceladaDaArea {
  readonly pontos: readonly Ponto[]
  readonly raio: number
}

/** O pincel cresce com a área, e o caminho não: a praça e a planície dão mais ou menos o mesmo tanto de pontos (a jogadora recebe um a cada quarto de raio). */
const RAIOS_POR_AREA = 500
const MENOR_RAIO = 0.25
const RAIO_DE_PARTIDA = 0.3
/** O quanto o pincel pode passar da beira, em quadrados, e nunca mais que esta parte do raio. */
const PASSA_DA_BEIRA = 0.25
const PARTE_QUE_PASSA = 0.15
const COBERTURA = 0.96
/** Quanto o pincel afina quando a beira curva sobra: aos poucos, porque a metade do raio custa quatro vezes mais pontos. */
const AFINA = 1.25
/** O corte da jogadora pergunta a cada quarto de raio do caminho: acima disto o pincel não afina mais. */
export const PONTOS_DO_CAMINHO = 12_000
const AMOSTRAS_DA_COBERTURA = 4_000

/** Um trecho de fileira em que o pincel cabe. */
interface Trecho {
  readonly y: number
  readonly de: number
  readonly ate: number
  readonly vizinhos: number[]
}

type Cabe = (x: number, y: number) => boolean

/** Anda de `de` para `ate` (onde cabe e onde não cabe) até a divisa. */
function divisa(cabe: Cabe, y: number, de: number, ate: number): number {
  let [bom, ruim] = [de, ate]
  for (let k = 0; k < 8; k += 1) {
    const meio = (bom + ruim) / 2
    if (cabe(meio, y)) bom = meio
    else ruim = meio
  }
  return bom
}

const passos = (de: number, ate: number, passo: number): number[] => {
  const n = Math.max(1, Math.ceil((ate - de) / passo))
  return Array.from({ length: n + 1 }, (_, k) => de + ((ate - de) * k) / n)
}

/** Os pares de beiras que a fileira cruza: só entre eles vale perguntar se o pincel cabe. */
function dentroNaFileira(volta: Volta, y: number): [number, number][] {
  const xs: number[] = []
  volta.forEach(([ax, ay], k) => {
    const [bx, by] = volta[(k + 1) % volta.length]
    if (ay > y !== by > y) xs.push(ax + ((y - ay) / (by - ay)) * (bx - ax))
  })
  xs.sort((a, b) => a - b)
  return Array.from({ length: Math.floor(xs.length / 2) }, (_, k) => [xs[k * 2], xs[k * 2 + 1]])
}

/** As fileiras de raio em raio, cada uma nos trechos em que o pincel cabe. */
function trechosDaArea(cabe: Cabe, volta: Volta, y0: number, y1: number, raio: number, folga: number): { trechos: Trecho[]; fileiras: number[][] } {
  const trechos: Trecho[] = []
  const ys = y1 - y0 <= folga * 2 ? [(y0 + y1) / 2] : passos(y0 + folga, y1 - folga, raio)
  const fileiras = ys.map((y) => {
    const fileira: number[] = []
    for (const [x0, x1] of dentroNaFileira(volta, y)) {
      let inicio: number | null = null
      let antes = x0
      for (const x of passos(x0, x1, raio / 4)) {
        // Em cima da beira o pincel nunca cabe: todo trecho abre e fecha aqui dentro.
        const aqui = x < x1 && cabe(x, y)
        if (aqui && inicio === null) inicio = divisa(cabe, y, x, antes)
        if (!aqui && inicio !== null) {
          fileira.push(trechos.push({ y, de: inicio, ate: divisa(cabe, y, antes, x), vizinhos: [] }) - 1)
          inicio = null
        }
        antes = x
      }
    }
    return fileira
  })
  return { trechos, fileiras }
}

/** O caminho de `a` até `b` sem sair da área, pelo lado pedido; `null` = não há passagem reta entre os dois. */
function passagem(cabe: Cabe, a: Trecho, b: Trecho, aoFim: boolean): Ponto[] | null {
  const livre = (xa: number, xb: number): boolean => [0.25, 0.5, 0.75].every((t) => cabe(xa + (xb - xa) * t, a.y + (b.y - a.y) * t))
  const [pa, pb] = aoFim ? [a.ate, b.ate] : [a.de, b.de]
  if (livre(pa, pb)) return [[pa, a.y], [pb, b.y]]
  const [de, ate] = [Math.max(a.de, b.de), Math.min(a.ate, b.ate)]
  if (de > ate) return null
  const colunas = passos(de, ate, Math.max((ate - de) / 12, 1e-6))
  for (const x of aoFim ? [...colunas].reverse() : colunas) if (livre(x, x)) return [[x, a.y], [x, b.y]]
  return null
}

/** A beira e o miolo de um pedaço solto, num caminho só. `visto` marca os trechos que já entraram. */
function caminhoDoPedaco(cabe: Cabe, trechos: readonly Trecho[], raiz: number, visto: Set<number>): Ponto[] {
  const caminho: Ponto[] = []
  const ir = (...pontos: readonly Ponto[]): void => {
    for (const p of pontos) {
      const u = caminho[caminho.length - 1]
      if (u === undefined || u[0] !== p[0] || u[1] !== p[1]) caminho.push(p)
    }
  }
  const filhos = new Map<number, number[]>()
  const arvore = (k: number): void => {
    visto.add(k)
    const meus: number[] = []
    filhos.set(k, meus)
    for (const v of trechos[k].vizinhos) {
      if (visto.has(v)) continue
      meus.push(v)
      arvore(v)
    }
  }
  arvore(raiz)
  const beira = (k: number): void => {
    const t = trechos[k]
    ir([t.de, t.y])
    for (const f of [...(filhos.get(k) ?? [])].sort((a, b) => trechos[a].de - trechos[b].de)) {
      ir(...(passagem(cabe, t, trechos[f], false) ?? []))
      beira(f)
      ir(...[...(passagem(cabe, t, trechos[f], true) ?? [])].reverse())
    }
    ir([t.ate, t.y])
  }
  // Depois do último trecho novo só há volta para casa: o caminho acaba ali.
  let fim = 0
  const miolo = (k: number, entrada: number): void => {
    const t = trechos[k]
    const aoFim = entrada - t.de <= t.ate - entrada
    ir([entrada, t.y], [aoFim ? t.de : t.ate, t.y])
    const saida = aoFim ? t.ate : t.de
    const descidas = (filhos.get(k) ?? []).map((f) => ({ f, por: passagem(cabe, t, trechos[f], aoFim) ?? [] }))
    descidas.sort((a, b) => (aoFim ? 1 : -1) * ((a.por[0]?.[0] ?? 0) - (b.por[0]?.[0] ?? 0)))
    for (const { f, por } of descidas) {
      const [sai, entra] = por
      if (sai === undefined || entra === undefined) continue
      ir(sai, entra)
      miolo(f, entra[0])
      ir(entra, sai)
    }
    // Quem desceu pela saída já pintou a fileira toda: a volta dela não conta como tinta nova.
    if (caminho[caminho.length - 1][0] !== saida) {
      ir([saida, t.y])
      fim = caminho.length
    }
    ir([entrada, t.y])
  }
  beira(raiz)
  miolo(raiz, trechos[raiz].ate)
  return enxugar(caminho.slice(0, fim), 0.01)
}

/** Pontos de raio em raio, e não só os cantos: o recorte conta os pontos do caminho para dizer se a pintura mora num lugar secreto. */
const deRaioEmRaio = (caminho: readonly Ponto[], raio: number): Ponto[] =>
  caminho.flatMap((p, k) => {
    if (k === 0) return [p]
    const [x, y] = caminho[k - 1]
    const n = Math.max(1, Math.ceil(comprimento(p[0] - x, p[1] - y) / raio))
    return Array.from({ length: n }, (_, i): Ponto => (i === n - 1 ? p : [x + ((p[0] - x) * (i + 1)) / n, y + ((p[1] - y) * (i + 1)) / n]))
  })

/** As pinceladas com este raio, e quanto da área elas cobrem. */
function comEsteRaio(volta: Volta, y0: number, y1: number, raio: number, celulas: readonly Ponto[]): { pinceladas: PinceladaDaArea[]; coberto: number } {
  const folga = Math.max(raio * (1 - PARTE_QUE_PASSA), raio - PASSA_DA_BEIRA)
  const [xs, ys] = [volta.map((p) => p[0]), volta.map((p) => p[1])]
  const n = volta.length
  const cabe: Cabe = (x, y) => {
    if (!dentroDoContorno(volta, x, y)) return false
    for (let i = 0, j = n - 1; i < n; j = i, i += 1) if (distanciaAoTrecho(x, y, xs[j], ys[j], xs[i], ys[i]) < folga - 1e-6) return false
    return true
  }
  const { trechos, fileiras } = trechosDaArea(cabe, volta, y0, y1, raio, folga)
  for (let f = 0; f + 1 < fileiras.length; f += 1) {
    for (const a of fileiras[f]) {
      for (const b of fileiras[f + 1]) {
        if (passagem(cabe, trechos[a], trechos[b], false) === null) continue
        trechos[a].vizinhos.push(b)
        trechos[b].vizinhos.push(a)
      }
    }
  }
  const visto = new Set<number>()
  const pinceladas: PinceladaDaArea[] = []
  trechos.forEach((_, k) => {
    if (!visto.has(k)) pinceladas.push({ pontos: deRaioEmRaio(caminhoDoPedaco(cabe, trechos, k, visto), raio), raio })
  })
  const perto = (x: number, y: number): boolean => trechos.some((t) => Math.abs(t.y - y) <= raio && comprimento(Math.max(t.de - x, 0, x - t.ate), t.y - y) <= raio)
  return { pinceladas, coberto: celulas.length === 0 ? 1 : celulas.filter(([x, y]) => perto(x, y)).length / celulas.length }
}

/** Até `AMOSTRAS_DA_COBERTURA` meios de célula espalhados pela área. */
function amostras(area: AreaDoTraco): Ponto[] {
  const { i0, j0, L, dentro } = celulasDaArea(area)
  const cheias: number[] = []
  dentro.forEach((v, q) => {
    if (v === 1) cheias.push(q)
  })
  const salto = Math.max(1, Math.floor(cheias.length / AMOSTRAS_DA_COBERTURA))
  return cheias.filter((_, k) => k % salto === 0).map((q): Ponto => [(i0 + (q % L) + 0.5) / CELULAS, (j0 + Math.floor(q / L) + 0.5) / CELULAS])
}

export const comprimentoDoCaminho = (pontos: readonly Ponto[]): number => pontos.slice(1).reduce((soma, [x, y], k) => soma + comprimento(x - pontos[k][0], y - pontos[k][1]), 0)

/** As pinceladas que enchem a área, uma por pedaço solto. O traço de pincel já é uma pincelada, e vai como foi feito. */
export function pinceladasQueEnchem(area: AreaDoTraco): readonly PinceladaDaArea[] {
  if (area.tipo === 'pincel') return [{ pontos: area.traco, raio: area.tamanho / 2 }]
  const celulas = amostras(area)
  return area.voltas.slice(0, 1).flatMap((inteira) => {
    const [x0, y0, x1, y1] = caixaDosPontos(inteira)
    const areaCheia = celulasDaArea(area).dentro.reduce((n, v) => n + v, 0) / (CELULAS * CELULAS)
    let raio = Math.max(MENOR_RAIO, Math.min((x1 - x0) / 4, (y1 - y0) / 4, Math.max(RAIO_DE_PARTIDA, Math.sqrt(areaCheia / RAIOS_POR_AREA))))
    // A beira à mão tem centenas de pontinhos que um pincel deste tamanho nem sente.
    const volta = enxugar(inteira, raio * 0.08)
    let melhor = comEsteRaio(volta, y0, y1, raio, celulas)
    while (melhor.coberto < COBERTURA && raio > MENOR_RAIO) {
      raio = Math.max(MENOR_RAIO, raio / AFINA)
      const outro = comEsteRaio(volta, y0, y1, raio, celulas)
      const pontos = outro.pinceladas.reduce((soma, p) => soma + comprimentoDoCaminho(p.pontos) / (raio / 4), 0)
      if (outro.coberto <= melhor.coberto || pontos > PONTOS_DO_CAMINHO) break
      melhor = outro
    }
    return melhor.pinceladas
  })
}
