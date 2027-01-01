/**
 * A ÁREA CHEIA DE PINCELADAS: as texturas e o clima só guardam caminho com raio, e o corte do que a jogadora recebe é ao longo do caminho. Então a área
 * vira o caminho que um pincel faria para enchê-la: primeiro a beira, depois o miolo em vaivém, sem nunca passar por fora dela. Em quadrados. Puro.
 *
 * UM CAMINHO POR PEDAÇO, E NUNCA A BEIRA SEPARADA: o recorte julga cada pincelada sozinha, e a beira de uma pintura que enche um lugar secreto cai do lado
 * de fora dele. O miolo ficaria com o mestre e a beira iria à jogadora, desenhando o contorno do segredo.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, enxugar, type Caixa, type Ponto } from '../cidade/contas'
import { CELULAS } from '../caverna/malha'
import { celulasDaArea, type AreaDoTraco } from './formaDoTraco'
import type { CelulasNaCaixa, Volta } from './voltas'

export interface PinceladaDaArea {
  readonly pontos: readonly Ponto[]
  readonly raio: number
}

/** Um pedaço da área pintado à parte: as células dele, quem é dele ponto a ponto, e as linhas que o pincel respeita além da beira da área. */
export interface ParteDaArea {
  readonly celulas: CelulasNaCaixa
  readonly pertence: (x: number, y: number) => boolean
  readonly divisas: readonly (readonly Ponto[])[]
}

/** O pincel cresce com a área, e o caminho não: a praça e a planície dão mais ou menos o mesmo tanto de pontos (a jogadora recebe um a cada quarto de raio). */
const RAIOS_POR_AREA = 500
const MENOR_RAIO = 0.25
const RAIO_DE_PARTIDA = 0.3
/** O quanto o pincel pode passar da beira, em quadrados, e nunca mais que esta parte do raio. */
const PASSA_DA_BEIRA = 0.25
const PARTE_QUE_PASSA = 0.15
/** A que distância da beira o meio do pincel anda. */
export const folgaDaBeira = (raio: number): number => Math.max(raio * (1 - PARTE_QUE_PASSA), raio - PASSA_DA_BEIRA)
const COBERTURA = 0.96
/** Quanto o pincel afina quando a beira curva sobra: aos poucos, porque a metade do raio custa quatro vezes mais pontos. */
const AFINA = 1.25
/** Até quanto, em quadrados, a beira exata deixa o pincel passar: só o erro da conta. */
const EXATA = 1e-6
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

/** Onde perguntar numa fileira: as duas beiras, e de `passo` em `passo` contado do mapa, e não da beira. O pedaço pintado não muda com o tamanho do vizinho. */
function naFileira(de: number, ate: number, passo: number): number[] {
  const primeiro = Math.floor(de / passo) + 1
  const meio = Array.from({ length: Math.max(0, Math.ceil(ate / passo) - primeiro) }, (_, k) => (primeiro + k) * passo)
  return [de, ...meio, ate]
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

/** A primeira altura, de `de` para `ate`, em que o pincel cabe em algum ponto da fileira; `null` = em nenhuma. */
function primeiraQueCabe(cabe: Cabe, volta: Volta, de: number, ate: number, raio: number): number | null {
  const cabeNesta = (y: number): boolean => dentroNaFileira(volta, y).some(([x0, x1]) => naFileira(x0, x1, raio / 4).some((x) => cabe(x, y)))
  const n = Math.max(1, Math.ceil((Math.abs(ate - de) / raio) * 4))
  for (let k = 0; k <= n; k += 1) {
    if (!cabeNesta(de + ((ate - de) * k) / n)) continue
    let [ruim, boa] = [Math.max(0, k - 1) / n, k / n]
    for (let v = 0; v < 8; v += 1) {
      const meio = (ruim + boa) / 2
      if (cabeNesta(de + (ate - de) * meio)) boa = meio
      else ruim = meio
    }
    return de + (ate - de) * boa
  }
  return null
}

/** As alturas das fileiras, de raio em raio. Na área inteira a primeira está a uma folga da beira; no pedaço, a divisa pode ser torta, e ela é procurada. */
function alturas(cabe: Cabe, volta: Volta, [y0, y1]: readonly [number, number], raio: number, folga: number, inteira: boolean): number[] {
  if (inteira) return y1 - y0 <= folga * 2 ? [(y0 + y1) / 2] : passos(y0 + folga, y1 - folga, raio)
  const [de, ate] = [primeiraQueCabe(cabe, volta, y0, y1, raio), primeiraQueCabe(cabe, volta, y1, y0, raio)]
  return de === null || ate === null ? [] : passos(de, ate, raio)
}

/** As fileiras, cada uma nos trechos em que o pincel cabe. */
function trechosDaArea(cabe: Cabe, volta: Volta, ys: readonly number[], raio: number): { trechos: Trecho[]; fileiras: number[][] } {
  const trechos: Trecho[] = []
  const fileiras = ys.map((y) => {
    const fileira: number[] = []
    for (const [x0, x1] of dentroNaFileira(volta, y)) {
      let inicio: number | null = null
      let antes = x0
      for (const x of naFileira(x0, x1, raio / 4)) {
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

/** Os mesmos pontos, contados do mapa, e não do começo de cada reta: o pedaço do caminho não muda com o resto dele. */
const deCasaEmCasa = (caminho: readonly Ponto[], passo: number): Ponto[] =>
  caminho.flatMap((p, k) => {
    if (k === 0) return [p]
    const [x, y] = caminho[k - 1]
    const [dx, dy] = [p[0] - x, p[1] - y]
    const [de, anda] = Math.abs(dx) >= Math.abs(dy) ? [x, dx] : [y, dy]
    const marcas = naFileira(Math.min(de, de + anda), Math.max(de, de + anda), passo).slice(1, -1)
    return [...(anda < 0 ? marcas.reverse() : marcas).map((v): Ponto => [x + (dx * (v - de)) / anda, y + (dy * (v - de)) / anda]), p]
  })

/** As pinceladas com este raio, e quanto da área elas cobrem. `naGrade`: as fileiras e os pontos são contados do mapa. */
function comEsteRaio(volta: Volta, parte: Omit<ParteDaArea, 'celulas'> | undefined, altura: readonly [number, number], raio: number, celulas: readonly Ponto[], tremor: number, naGrade = false): { pinceladas: PinceladaDaArea[]; coberto: number } {
  const folga = folgaDaBeira(raio)
  const linhas = [[volta[volta.length - 1], ...volta], ...(parte?.divisas ?? [])].map((linha) => ({ xs: linha.map((p) => p[0]), ys: linha.map((p) => p[1]) }))
  const cabe: Cabe = (x, y) => {
    if (!dentroDoContorno(volta, x, y) || parte?.pertence(x, y) === false) return false
    for (const { xs, ys } of linhas) for (let i = 1; i < xs.length; i += 1) if (distanciaAoTrecho(x, y, xs[i - 1], ys[i - 1], xs[i], ys[i]) < folga - tremor) return false
    return true
  }
  const presas = naGrade && altura[1] - altura[0] > folga * 2
  const { trechos, fileiras } = trechosDaArea(cabe, volta, presas ? naFileira(altura[0] + folga, altura[1] - folga, raio) : alturas(cabe, volta, altura, raio, folga, naGrade || parte === undefined), raio)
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
    if (!visto.has(k)) pinceladas.push({ pontos: (naGrade ? deCasaEmCasa : deRaioEmRaio)(caminhoDoPedaco(cabe, trechos, k, visto), raio), raio })
  })
  const perto = (x: number, y: number): boolean => trechos.some((t) => Math.abs(t.y - y) <= raio && comprimento(Math.max(t.de - x, 0, x - t.ate), t.y - y) <= raio)
  return { pinceladas, coberto: celulas.length === 0 ? 1 : celulas.filter(([x, y]) => perto(x, y)).length / celulas.length }
}

/** As células cheias: a caixa delas em quadrados, quantas são, e os meios de umas `AMOSTRAS_DA_COBERTURA` espalhadas. De laço: a planície tem milhões. */
function medir({ i0, j0, L, A, dentro }: CelulasNaCaixa): { caixa: Caixa; quantas: number; meios: Ponto[] } {
  let quantas = 0
  for (const v of dentro) quantas += v
  const salto = Math.max(1, Math.floor(quantas / AMOSTRAS_DA_COBERTURA))
  const meios: Ponto[] = []
  let [vistas, a, b, c, d] = [0, L, A, 0, 0]
  for (let j = 0; j < A; j += 1) {
    for (let i = 0; i < L; i += 1) {
      if (dentro[j * L + i] === 0) continue
      if (i < a) a = i
      if (i >= c) c = i + 1
      if (j < b) b = j
      d = j + 1
      if (vistas % salto === 0) meios.push([(i0 + i + 0.5) / CELULAS, (j0 + j + 0.5) / CELULAS])
      vistas += 1
    }
  }
  return { caixa: [(i0 + a) / CELULAS, (j0 + b) / CELULAS, (i0 + c) / CELULAS, (j0 + d) / CELULAS], quantas, meios }
}

export const comprimentoDoCaminho = (pontos: readonly Ponto[]): number => pontos.slice(1).reduce((soma, [x, y], k) => soma + comprimento(x - pontos[k][0], y - pontos[k][1]), 0)

/**
 * As pinceladas que enchem a área, uma por pedaço solto. O traço de pincel já é uma pincelada, e vai como foi feito. `parte`: só este pedaço dela, com o
 * pincel de até `raioMaximo`. `tremor`: o quanto a beira pode estar fora do lugar, em quadrados, quando o contorno não é o do gesto.
 */
export function pinceladasQueEnchem(area: AreaDoTraco, parte?: ParteDaArea, raioMaximo = Infinity, tremor = EXATA): readonly PinceladaDaArea[] {
  if (area.tipo === 'pincel') return [{ pontos: area.traco, raio: area.tamanho / 2 }]
  const { caixa, quantas, meios } = medir(parte?.celulas ?? celulasDaArea(area))
  return area.voltas.slice(0, 1).flatMap((inteira) => {
    const [x0, y0, x1, y1] = parte === undefined ? caixaDosPontos(inteira) : caixa
    let raio = Math.max(MENOR_RAIO, Math.min(raioMaximo, (x1 - x0) / 4, (y1 - y0) / 4, Math.max(RAIO_DE_PARTIDA, Math.sqrt(quantas / (CELULAS * CELULAS) / RAIOS_POR_AREA))))
    // A beira à mão tem centenas de pontinhos que um pincel deste tamanho nem sente.
    const volta = enxugar(inteira, tremor > EXATA ? tremor / 2 : raio * 0.08)
    let melhor = comEsteRaio(volta, parte, [y0, y1], raio, meios, tremor)
    while (melhor.coberto < COBERTURA && raio > MENOR_RAIO) {
      raio = Math.max(MENOR_RAIO, raio / AFINA)
      const outro = comEsteRaio(volta, parte, [y0, y1], raio, meios, tremor)
      const pontos = outro.pinceladas.reduce((soma, p) => soma + comprimentoDoCaminho(p.pontos) / (raio / 4), 0)
      if (outro.coberto <= melhor.coberto || pontos > PONTOS_DO_CAMINHO) break
      melhor = outro
    }
    return melhor.pinceladas
  })
}

/**
 * As pinceladas que enchem a área com um pincel que não conta o tamanho dela: o raio é o da faixa (`raioDaFaixa`), e as fileiras e os pontos são contados do
 * mapa. O pedaço de cá sai o mesmo, seja qual for o de lá. `buracos`: o que fica sem tinta dentro da área.
 */
export function pinceladasNaGrade(volta: Volta, buracos: readonly Volta[], raio: number, tremor: number): readonly PinceladaDaArea[] {
  const [, y0, , y1] = caixaDosPontos(volta)
  const parte = { pertence: (x: number, y: number): boolean => !buracos.some((b) => dentroDoContorno(b, x, y)), divisas: buracos.map((b) => [...b, b[0]]) }
  return comEsteRaio(enxugar(volta, tremor / 2), parte, [y0, y1], raioDaFaixa(raio), [], tremor, true).pinceladas
}

/** O maior raio da faixa que não passa deste: a faixa dobra de uma para a outra, e diz só se a área é uma praça, um campo ou uma planície. */
const raioDaFaixa = (raio: number): number => MENOR_RAIO * 2 ** Math.floor(Math.log2(raio / MENOR_RAIO + EXATA))
