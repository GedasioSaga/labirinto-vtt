/**
 * AJUDANTE DA FAMÍLIA "CORDAS" (arte nova de 22/12/2026, item 16): a corda de três cordões vista de cima, largada no
 * chão ou esticada no ar.
 *
 * A corda inteira é UMA peça que corre por um caminho e sabe a altura de cada ponto dele. Onde ela passa por cima de si
 * mesma (o laço, o nó, as voltas do rolinho), a textura pinta a volta de cima inteira e deixa na de baixo a sombra curta
 * dela: é o cruzamento que diz qual passa por cima. Com uma peça por volta, a emenda entre elas escurecia; com uma
 * `cadeia` só, o cruzamento virava um X chapado.
 *
 * O que diz "corda" é a TORÇÃO: três cordões em hélice, cada um roliço, com o sulco escuro entre eles. O sulco corre em
 * diagonal no meio e deita na beira, como a hélice de verdade vista de cima, e a beira da corda recua de leve onde dois
 * cordões se encontram. A conta da luz é a do motor (de cima, à esquerda), feita aqui, porque a normal do cordão não sai
 * da forma da peça; por isso a peça vai sem chanfro e sem contorno.
 */
import { hash, type Rgb } from '../../ruido'
import type { ContextoDoMovel } from './contexto'
import { uniao, type Forma, type Ponto } from './formas'
import { contato, ruido, type Cena, type MaterialDaPeca, type Projecao, type Textura } from './motor'
import { luzNaCoisa } from './apoioDosLivrosEPapeis'

// ---------- as cores ----------

/** Do fundo do sulco à crista acesa: quatro paradas, na ordem da luz. */
interface TonsDaCorda {
  readonly sulco: Rgb
  readonly sombra: Rgb
  readonly corpo: Rgb
  readonly crista: Rgb
}

const CANHAMO: TonsDaCorda = { sulco: [0x6e, 0x57, 0x45], sombra: [0x82, 0x69, 0x4a], corpo: [0xbd, 0xa5, 0x75], crista: [0xe0, 0xce, 0xa2] }
/** O fio escuro da falcaça, que arremata a ponta para ela não desfiar, e o das amarrações. */
const FIO_ESCURO: TonsDaCorda = { sulco: [0x4c, 0x3c, 0x2f], sombra: [0x5f, 0x4b, 0x39], corpo: [0x7a, 0x62, 0x49], crista: [0x9c, 0x81, 0x60] }

/** O escuro em que o fundo do cruzamento é levantado: com o da nogueira, a sombra de uma volta na outra saía vermelha. */
const ESCURO_DA_CORDA: Rgb = [0x54, 0x44, 0x35]

const LISO: MaterialDaPeca = { classe: 'liso', rgb: CANHAMO.corpo }

// ---------- as contas ----------

export function preso(t: number, a: number, b: number): number {
  return t < a ? a : t > b ? b : t
}

export function macio(t: number): number {
  const x = preso(t, 0, 1)
  return x * x * (3 - 2 * x)
}

export function entre(a: number, b: number, t: number): number {
  return a + (b - a) * t
}

// ---------- o caminho ----------

/** Um ponto por onde a corda passa e a altura dela ali, em grossuras de corda: 0 no chão, 1 por cima de outra volta. */
export type PontoDaCorda = readonly [x: number, y: number, z?: number]

/** Os passos da curva em cada vão, antes de o caminho ser refeito em passos iguais. */
const PASSOS_POR_VAO = 12
/** O passo do caminho pronto, em px: mais curto que isto a curva não muda, e a conta dobra. */
const PASSO = 1.6

interface Linha {
  readonly X: Float64Array
  readonly Y: Float64Array
  readonly Z: Float64Array
  /** O rumo em cada ponto, para a torção não fazer quina de um pedaço para o outro. */
  readonly TX: Float64Array
  readonly TY: Float64Array
  readonly passo: number
}

/** Catmull-Rom centrípeta: passa pelos pontos sem fazer laço nem bico onde eles estão mais juntos. */
function naCurva(p0: PontoDaCorda, p1: PontoDaCorda, p2: PontoDaCorda, p3: PontoDaCorda, u: number): Ponto {
  const vao = (a: PontoDaCorda, b: PontoDaCorda): number => Math.max(1e-4, Math.sqrt(Math.hypot(b[0] - a[0], b[1] - a[1])))
  const t1 = vao(p0, p1)
  const t2 = t1 + vao(p1, p2)
  const t3 = t2 + vao(p2, p3)
  const t = entre(t1, t2, u)
  const eixo = (e: 0 | 1): number => {
    const a1 = (p0[e] * (t1 - t) + p1[e] * t) / t1
    const a2 = (p1[e] * (t2 - t) + p2[e] * (t - t1)) / (t2 - t1)
    const a3 = (p2[e] * (t3 - t) + p3[e] * (t - t2)) / (t3 - t2)
    const b1 = (a1 * (t2 - t) + a2 * t) / t2
    const b2 = (a2 * (t3 - t) + a3 * (t - t1)) / (t3 - t1)
    return (b1 * (t2 - t) + b2 * (t - t1)) / (t2 - t1)
  }
  return [eixo(0), eixo(1)]
}

/** O ponto que falta além da ponta: o espelho do vizinho, para a curva sair reta dela. */
function alem(ponta: PontoDaCorda, vizinho: PontoDaCorda): PontoDaCorda {
  return [2 * ponta[0] - vizinho[0], 2 * ponta[1] - vizinho[1]]
}

/** O caminho em passos iguais, com o rumo e a altura de cada ponto. */
function tracar(pontos: readonly PontoDaCorda[]): Linha {
  const fim = pontos.length - 1
  const densa: [number, number, number][] = []
  for (let i = 0; i < fim; i += 1) {
    const p1 = pontos[i]
    const p2 = pontos[i + 1]
    const p0 = i > 0 ? pontos[i - 1] : alem(p1, p2)
    const p3 = i + 2 <= fim ? pontos[i + 2] : alem(p2, p1)
    for (let j = i === 0 ? 0 : 1; j <= PASSOS_POR_VAO; j += 1) {
      const u = j / PASSOS_POR_VAO
      const [x, y] = naCurva(p0, p1, p2, p3, u)
      densa.push([x, y, entre(p1[2] ?? 0, p2[2] ?? 0, macio(u))])
    }
  }
  const ate = [0]
  for (let i = 1; i < densa.length; i += 1) ate.push(ate[i - 1] + Math.hypot(densa[i][0] - densa[i - 1][0], densa[i][1] - densa[i - 1][1]))
  const total = ate[ate.length - 1]
  const n = Math.max(3, Math.round(total / PASSO) + 1)
  const passo = total / (n - 1)
  const [X, Y, Z, TX, TY] = [0, 0, 0, 0, 0].map(() => new Float64Array(n))
  for (let i = 0, j = 1; i < n; i += 1) {
    const a = i * passo
    while (j < densa.length - 1 && ate[j] < a) j += 1
    const u = preso((a - ate[j - 1]) / (ate[j] - ate[j - 1] || 1e-9), 0, 1)
    X[i] = entre(densa[j - 1][0], densa[j][0], u)
    Y[i] = entre(densa[j - 1][1], densa[j][1], u)
    Z[i] = entre(densa[j - 1][2], densa[j][2], u)
  }
  for (let i = 0; i < n; i += 1) {
    const [a, b] = [Math.max(0, i - 1), Math.min(n - 1, i + 1)]
    const l = Math.hypot(X[b] - X[a], Y[b] - Y[a]) || 1
    TX[i] = (X[b] - X[a]) / l
    TY[i] = (Y[b] - Y[a]) / l
  }
  return { X, Y, Z, TX, TY, passo }
}

// ---------- a grade ----------

/** O lado do quadradinho da grade e até onde, além da corda, a distância ainda é exata: a sombra borrada pergunta até aí. */
const LADO_DA_CELULA = 7
const ALCANCE = 5

/** Que pedaços do caminho passam perto de cada quadradinho: sem ela, a corda comprida pesava dez vezes mais. */
interface Grade {
  readonly x0: number
  readonly y0: number
  readonly colunas: number
  readonly linhas: number
  /** Os pedaços do quadradinho `c` são `pedacos[comeco[c]]` até antes de `comeco[c + 1]`, na ordem do caminho. */
  readonly comeco: Int32Array
  readonly pedacos: Int32Array
}

function quadricular({ X, Y }: Linha, folga: number): Grade {
  const n = X.length
  let [x0, y0, x1, y1] = [Infinity, Infinity, -Infinity, -Infinity]
  for (let i = 0; i < n; i += 1) {
    x0 = Math.min(x0, X[i])
    y0 = Math.min(y0, Y[i])
    x1 = Math.max(x1, X[i])
    y1 = Math.max(y1, Y[i])
  }
  x0 -= folga
  y0 -= folga
  const colunas = Math.max(1, Math.ceil((x1 + folga - x0) / LADO_DA_CELULA))
  const linhas = Math.max(1, Math.ceil((y1 + folga - y0) / LADO_DA_CELULA))
  const listas = Array.from({ length: colunas * linhas }, (): number[] => [])
  const celula = (v: number, v0: number, quantas: number): number => preso(Math.floor((v - v0) / LADO_DA_CELULA), 0, quantas - 1)
  for (let i = 1; i < n; i += 1) {
    const [ca, cb] = [celula(Math.min(X[i - 1], X[i]) - folga, x0, colunas), celula(Math.max(X[i - 1], X[i]) + folga, x0, colunas)]
    const [la, lb] = [celula(Math.min(Y[i - 1], Y[i]) - folga, y0, linhas), celula(Math.max(Y[i - 1], Y[i]) + folga, y0, linhas)]
    for (let l = la; l <= lb; l += 1) for (let c = ca; c <= cb; c += 1) listas[l * colunas + c].push(i)
  }
  const comeco = new Int32Array(listas.length + 1)
  listas.forEach((lista, c) => (comeco[c + 1] = comeco[c] + lista.length))
  return { x0, y0, colunas, linhas, comeco, pedacos: Int32Array.from(listas.flat()) }
}

// ---------- o campo grosso ----------

/** O passo do campo, em px: a distância muda devagar, e no meio de dois pontos ela é a média. */
const PASSO_DO_CAMPO = 1.4

/**
 * A mesma forma com a distância medida uma vez numa malha de `PASSO_DO_CAMPO` e lida por interpolação. A sombra pergunta
 * de três a cinco vezes por pixel da caixa inteira e é borrada: com a conta exata ela era três quartos do tempo da peça.
 * A malha só nasce na primeira pergunta.
 */
function campoDa(forma: Forma): Forma {
  const [bx0, by0, bx1, by1] = forma.b
  const x0 = bx0 - ALCANCE
  const y0 = by0 - ALCANCE
  const colunas = Math.ceil((bx1 + ALCANCE - x0) / PASSO_DO_CAMPO) + 2
  const linhas = Math.ceil((by1 + ALCANCE - y0) / PASSO_DO_CAMPO) + 2
  let campo: Float32Array | null = null
  const medir = (): Float32Array => {
    const medido = new Float32Array(colunas * linhas)
    for (let l = 0; l < linhas; l += 1) for (let c = 0; c < colunas; c += 1) medido[l * colunas + c] = forma.d(x0 + c * PASSO_DO_CAMPO, y0 + l * PASSO_DO_CAMPO)
    return medido
  }
  return {
    b: forma.b,
    d(x, y) {
      const u = (x - x0) / PASSO_DO_CAMPO
      const v = (y - y0) / PASSO_DO_CAMPO
      const c = Math.floor(u)
      const l = Math.floor(v)
      if (c < 0 || l < 0 || c >= colunas - 1 || l >= linhas - 1) return ALCANCE
      campo ??= medir()
      const i = l * colunas + c
      const [fu, fv] = [u - c, v - l]
      const emCima = campo[i] + (campo[i + 1] - campo[i]) * fu
      const embaixo = campo[i + colunas] + (campo[i + colunas + 1] - campo[i + colunas]) * fu
      return emCima + (embaixo - emCima) * fv
    },
  }
}

// ---------- a corda ----------

interface FeitioDaCorda {
  readonly raio: number
  /** De um cordão ao próximo, ao longo da corda, em px. */
  readonly espaco: number
  readonly semente: number
  /** O quarto de volta que a imagem já traz: a luz fica no lugar. */
  readonly giro: number
  /** Os trechos cobertos pelo fio escuro da falcaça, em px desde o começo; negativo conta desde o fim. */
  readonly falcacas?: readonly (readonly [number, number])[]
  /** A volta curta que abraça outra coisa: quanto cada ponta dela vira para baixo, em radianos. A luz acompanha. */
  readonly abraca?: number
  /** O quanto a ponta passa do fim do caminho, em raios (0 = corte reto, 1 = redonda). */
  readonly sobra?: number
}

export interface Corda {
  readonly forma: Forma
  /** A mesma forma com a distância medida por alto: a das sombras. */
  readonly formaDaSombra: Forma
  readonly textura: Textura
  readonly raio: number
  readonly comprimento: number
  /** Onde a corda está a `a` px do começo, o rumo dela ali e a altura, em grossuras. */
  no(a: number): { readonly ponto: Ponto; readonly rumo: Ponto; readonly z: number }
  /** Só o trecho entre `a` e `b` px do começo (a sombra da parte que sobe). */
  trecho(a: number, b: number): Forma
}

/** Cordões por radiano em volta da corda: são três na volta inteira. */
const CORDOES_POR_RADIANO = 3 / (2 * Math.PI)
/** O quanto o cordão é roliço por cima da corda: a inclinação da normal na beira dele. */
const BOJO_DO_CORDAO = 0.85
/** Onde o sulco começa (0 = o alto do cordão, 1 = o fundo entre dois) e o quanto ele escurece. */
const COMECO_DO_SULCO = 0.6
const FORCA_DO_SULCO = 0.78
/** O quanto a beira da corda recua no encontro de dois cordões, em partes do raio. */
const RECUO_DA_BEIRA = 0.13
/** A sombra que a volta de cima deixa na de baixo: até onde vai (em raios), a força e o quanto cai para o lado da sombra. */
const ALCANCE_DA_SOMBRA = 1.05
const FORCA_DA_SOMBRA = 0.5
const LADO_DA_SOMBRA = 0.55
/** Por mais voltas que passem por cima, a de baixo não escurece além disto. */
const SOMBRA_MAIS_FUNDA = 0.46
/** Mais longe que isto da beira da corda (px), a distância por alto basta. */
const PERTO_DA_BEIRA = 1.3
/** Uma volta do fio da falcaça, em px. */
const FIO_DA_FALCACA = 1.7
/** O quanto a ponta passa do fim do caminho, em raios: ela é cortada quase reta, e não redonda como um dedo (1). */
const SOBRA_DA_PONTA = 0.4
/** Nenhum canal da corda passa disto: a crista acesa não estoura em branco. */
const CANAL_MAIS_CLARO = 238
/** As paradas de luz dos quatro tons: a normal contra a luz, de -0,6 (a beira de baixo) a 1 (de frente para ela). */
const PARADAS = [-0.6, 0.16, 0.62, 0.98] as const
const LUZ_DE_CIMA = 0.62

const COR = new Float64Array(3)

function noTom(tons: TonsDaCorda, luz: number): void {
  const [p0, p1, p2, p3] = PARADAS
  const [a, b, t] = luz < p1 ? [tons.sulco, tons.sombra, (luz - p0) / (p1 - p0)] : luz < p2 ? [tons.sombra, tons.corpo, (luz - p1) / (p2 - p1)] : [tons.corpo, tons.crista, (luz - p2) / (p3 - p2)]
  const k = preso(t, 0, 1)
  for (let c = 0; c < 3; c += 1) COR[c] = a[c] + (b[c] - a[c]) * k
}

/** As voltas da corda que passam por um ponto: a distância, o pedaço e a parte dele, na ordem em que foram achadas. */
const MAXIMO_DE_VOLTAS = 12
const MAXIMO_DE_PEDACOS = 256
const DIST = new Float64Array(MAXIMO_DE_PEDACOS)
const PARTE = new Float64Array(MAXIMO_DE_PEDACOS)
const QUAL = new Int32Array(MAXIMO_DE_PEDACOS)
const VOLTAS = new Int32Array(MAXIMO_DE_VOLTAS)

export function criarCorda(pontos: readonly PontoDaCorda[], feitio: FeitioDaCorda): Corda {
  const { raio, espaco, semente, falcacas = [], abraca = 0, sobra = SOBRA_DA_PONTA } = feitio
  const linha = tracar(pontos)
  const { X, Y, Z, TX, TY, passo } = linha
  const n = X.length
  const comprimento = passo * (n - 1)
  const grade = quadricular(linha, raio + ALCANCE)
  const [lx, ly] = luzNaCoisa(feitio.giro, 0)
  const fase = hash(1, 7, semente) * 40

  // O rumo da hélice na pele da corda: a parte ao longo e a parte em volta, já com tamanho 1.
  const emVolta = CORDOES_POR_RADIANO / raio
  const tamanho = Math.hypot(1 / espaco, emVolta)
  const [hAoLongo, hEmVolta] = [1 / espaco / tamanho, emVolta / tamanho]

  // O corte da ponta vale para os pedaços a menos disto dela: além, é outra volta da corda que passa perto.
  const pertoDaPonta = Math.ceil((raio * 1.5) / passo)
  const cortar = (d: number, i: number, x: number, y: number): number => {
    const antes = i <= pertoDaPonta ? (X[0] - x) * TX[0] + (Y[0] - y) * TY[0] : 0
    const depois = i >= n - pertoDaPonta ? (x - X[n - 1]) * TX[n - 1] + (y - Y[n - 1]) * TY[n - 1] : 0
    const passa = Math.max(antes, depois)
    return passa > 0 ? Math.max(d, passa + raio * (1 - sobra)) : d
  }

  const desdeOComeco = (d: number): number => (d < 0 ? comprimento + d : d)
  const cobertos = falcacas.map(([de, ate]) => [desdeOComeco(de), desdeOComeco(ate)] as const)
  const naFalcaca = (a: number): boolean => cobertos.some(([de, ate]) => a >= de && a <= ate)
  const cordao = (a: number, v: number): number => a / espaco + CORDOES_POR_RADIANO * Math.asin(v) + fase

  /** O raio no ponto: a beira recua no encontro de dois cordões, e a falcaça engrossa um fio. */
  const raioEm = (a: number, v: number): number => {
    if (naFalcaca(a)) return raio * 1.06
    const k = cordao(a, v < 0 ? -1 : 1)
    const q = 2 * (k - Math.floor(k)) - 1
    return raio * (1 - RECUO_DA_BEIRA * q * q * q * q)
  }

  /** Põe em DIST, PARTE e QUAL os pedaços do quadradinho do ponto. Devolve quantos são (0 = longe da corda). */
  const juntar = (x: number, y: number): number => {
    const c = Math.floor((x - grade.x0) / LADO_DA_CELULA)
    const l = Math.floor((y - grade.y0) / LADO_DA_CELULA)
    if (c < 0 || l < 0 || c >= grade.colunas || l >= grade.linhas) return 0
    const celula = l * grade.colunas + c
    let m = 0
    for (let j = grade.comeco[celula]; j < grade.comeco[celula + 1] && m < MAXIMO_DE_PEDACOS; j += 1, m += 1) {
      const i = grade.pedacos[j]
      const dx = X[i] - X[i - 1]
      const dy = Y[i] - Y[i - 1]
      const px = x - X[i - 1]
      const py = y - Y[i - 1]
      const h = preso((px * dx + py * dy) / (passo * passo), 0, 1)
      const qx = px - dx * h
      const qy = py - dy * h
      DIST[m] = cortar(Math.sqrt(qx * qx + qy * qy), i, x, y)
      PARTE[m] = h
      QUAL[m] = i
    }
    return m
  }

  /** De que lado do caminho o ponto está, de -1 a 1 na grossura da corda. */
  const atraves = (m: number, x: number, y: number): number => {
    const i = QUAL[m]
    const lado = (X[i] - X[i - 1]) * (y - Y[i - 1]) - (Y[i] - Y[i - 1]) * (x - X[i - 1])
    return preso(lado / (passo * raio), -0.999, 0.999)
  }
  const aoLongo = (m: number): number => (QUAL[m] - 1 + PARTE[m]) * passo
  const alturaDe = (m: number): number => entre(Z[QUAL[m] - 1], Z[QUAL[m]], PARTE[m])

  const exata: Forma = {
    b: [grade.x0 + ALCANCE, grade.y0 + ALCANCE, Math.max(...X) + raio, Math.max(...Y) + raio],
    d(x, y) {
      const quantos = juntar(x, y)
      let perto = -1
      for (let m = 0; m < quantos; m += 1) if (perto < 0 || DIST[m] < DIST[perto]) perto = m
      if (perto < 0) return ALCANCE
      const d = DIST[perto]
      return d > raio + 1.5 ? d - raio : d - raioEm(aoLongo(perto), atraves(perto, x, y))
    },
  }

  // Sem chanfro nem contorno, a peça só usa a distância exata na beira.
  const porAlto = campoDa(exata)
  const forma: Forma = {
    b: exata.b,
    d(x, y) {
      const d = porAlto.d(x, y)
      return d > PERTO_DA_BEIRA || d < -PERTO_DA_BEIRA ? d : exata.d(x, y)
    },
  }

  /** A cor de uma volta no ponto, em COR: a hélice, a luz, o sulco, as fibras e a sujeira. */
  const pintar = (m: number, x: number, y: number): void => {
    const a = aoLongo(m)
    const v = atraves(m, x, y)
    const i = QUAL[m]
    const [tx, ty] = [entre(TX[i - 1], TX[i], PARTE[m]), entre(TY[i - 1], TY[i], PARTE[m])]
    const alto = Math.sqrt(1 - v * v)
    const daFalcaca = naFalcaca(a)
    const k = daFalcaca ? a / FIO_DA_FALCACA : cordao(a, v)
    const q = 2 * (k - Math.floor(k)) - 1
    const bojo = BOJO_DO_CORDAO * q
    // A normal: a da corda roliça mais a do cordão, que se inclina para a hélice (na falcaça, ao longo da corda).
    const reta = daFalcaca ? bojo : bojo * hAoLongo
    const nDeLado = v + (daFalcaca ? 0 : bojo * hEmVolta * alto)
    const deCima = alto - (daFalcaca ? 0 : bojo * hEmVolta * v)
    const vira = abraca * ((2 * a) / comprimento - 1)
    const [co, si] = abraca === 0 ? [1, 0] : [Math.cos(vira), Math.sin(vira)]
    const nAoLongo = reta * co + deCima * si
    const nz = deCima * co - reta * si
    const nx = nAoLongo * tx - nDeLado * ty
    const ny = nAoLongo * ty + nDeLado * tx
    noTom(daFalcaca ? FIO_ESCURO : CANHAMO, (nx * lx + ny * ly + nz * LUZ_DE_CIMA) / Math.sqrt(nx * nx + ny * ny + nz * nz))
    const sulco = FORCA_DO_SULCO * macio((Math.abs(q) - COMECO_DO_SULCO) / (1 - COMECO_DO_SULCO)) * (daFalcaca ? 0.6 : 1)
    const fundo = daFalcaca ? FIO_ESCURO.sulco : CANHAMO.sulco
    // As fibras correm pelo cordão; cada cordão sai um tico mais claro ou mais escuro, e a corda tem trechos sujos.
    const qual = Math.floor(k)
    const peloCordao = a * hEmVolta - Math.asin(v) * raio * hAoLongo
    const vida = 1 + ruido(peloCordao * 0.4 + qual * 17, q * 2.4 + qual * 3.3) * 0.2 + (hash(qual, 3, semente) - 0.5) * 0.09 + ruido(a * 0.045 + fase, 2.5) * 0.2
    const forca = Math.min(vida, CANAL_MAIS_CLARO / COR[0])
    for (let c = 0; c < 3; c += 1) COR[c] = (COR[c] + (fundo[c] - COR[c]) * sulco) * forca
  }

  /** As voltas que passam pelo ponto, a mais alta primeiro, em VOLTAS. Cada mínimo da distância pelo caminho é uma. */
  const acharVoltas = (quantos: number): number => {
    let achadas = 0
    for (let m = 0; m < quantos && achadas < MAXIMO_DE_VOLTAS; m += 1) {
      if (DIST[m] > raio * (2 + ALCANCE_DA_SOMBRA)) continue
      const antes = m > 0 && QUAL[m - 1] === QUAL[m] - 1 ? DIST[m - 1] : Infinity
      const depois = m + 1 < quantos && QUAL[m + 1] === QUAL[m] + 1 ? DIST[m + 1] : Infinity
      if (DIST[m] > antes || DIST[m] >= depois) continue
      let onde = achadas
      while (onde > 0 && alturaDe(VOLTAS[onde - 1]) < alturaDe(m)) {
        VOLTAS[onde] = VOLTAS[onde - 1]
        onde -= 1
      }
      VOLTAS[onde] = m
      achadas += 1
    }
    return achadas
  }

  const textura: Textura = (_u, _v, x, y, _p, s, escala) => {
    const achadas = acharVoltas(juntar(x, y))
    let [r, g, b, resta, luzDeCima, alturaDeCima] = [0, 0, 0, 1, 1, Infinity]
    let perto = 0
    for (let j = 0; j < achadas; j += 1) {
      const m = VOLTAS[j]
      if (DIST[m] < DIST[VOLTAS[perto]]) perto = j
      const d = DIST[m] - raioEm(aoLongo(m), atraves(m, x, y))
      const cobre = preso(0.5 - d * escala, 0, 1)
      if (cobre > 0) {
        pintar(m, x, y)
        const k = resta * cobre * luzDeCima
        r += COR[0] * k
        g += COR[1] * k
        b += COR[2] * k
        resta *= 1 - cobre
        if (resta < 0.01) break
      }
      // A sombra desta volta nas de baixo: mais funda do lado de baixo à direita, e só se ela passa mesmo por cima.
      const i = QUAL[m]
      const [fx, fy] = [x - entre(X[i - 1], X[i], PARTE[m]), y - entre(Y[i - 1], Y[i], PARTE[m])]
      const ladoDaSombra = -(fx * lx + fy * ly) / ((DIST[m] || 1) * 0.784)
      const z = alturaDe(m)
      const passaPorCima = j + 1 < achadas ? preso((Math.min(z, alturaDeCima) - alturaDe(VOLTAS[j + 1])) * 1.6, 0, 1) : 0
      const longe = (DIST[m] - raio * (1 + LADO_DA_SOMBRA * ladoDaSombra)) / (raio * ALCANCE_DA_SOMBRA)
      luzDeCima = Math.max(SOMBRA_MAIS_FUNDA, luzDeCima * (1 - FORCA_DA_SOMBRA * passaPorCima * macio(1 - longe)))
      alturaDeCima = z
    }
    if (resta > 0.99 && achadas > 0) {
      pintar(VOLTAS[perto], x, y)
      ;[r, g, b, resta] = [COR[0], COR[1], COR[2], 0]
    }
    const cheia = 1 - resta || 1
    s[0] = r / cheia
    s[1] = g / cheia
    s[2] = b / cheia
    s[3] = 0
  }

  return {
    forma,
    formaDaSombra: porAlto,
    textura,
    raio,
    comprimento,
    no(a) {
      const t = preso(a / passo, 0, n - 1)
      const i = Math.min(n - 1, Math.floor(t) + 1)
      const h = t - (i - 1)
      const [rx, ry] = [entre(TX[i - 1], TX[i], h), entre(TY[i - 1], TY[i], h)]
      const l = Math.hypot(rx, ry) || 1
      return { ponto: [entre(X[i - 1], X[i], h), entre(Y[i - 1], Y[i], h)], rumo: [rx / l, ry / l], z: entre(Z[i - 1], Z[i], h) }
    },
    trecho(a, b) {
      const [de, ate] = [Math.max(0, Math.floor(a / passo)), Math.min(n - 1, Math.ceil(b / passo))]
      const [xs, ys] = [X.subarray(de, ate + 1), Y.subarray(de, ate + 1)]
      return campoDa({
        b: [Math.min(...xs) - raio, Math.min(...ys) - raio, Math.max(...xs) + raio, Math.max(...ys) + raio],
        d(x, y) {
          const quantos = juntar(x, y)
          let menor = raio + ALCANCE
          for (let m = 0; m < quantos; m += 1) if (QUAL[m] > de && QUAL[m] <= ate && DIST[m] < menor) menor = DIST[m]
          return menor - raio
        },
      })
    },
  }
}

/** A altura (em grossuras) a partir da qual o trecho ganha a sombra dele: é a volta que passa por cima de outra. */
const SOBE_DO_CHAO = 0.4

/** A corda no chão: a peça, o contato, a sombra rente e a do trecho que sobe para passar por cima de outro. */
export function porCordaNoChao(c: ContextoDoMovel, cena: Cena, corda: Corda, altura: number): void {
  const z = altura * c.g
  cena.corDoPiso = ESCURO_DA_CORDA
  cena.sombras.push(contato(corda.formaDaSombra, 0.42), { forma: corda.formaDaSombra, z })
  const passo = corda.raio
  let desde = -1
  let maior = 0
  for (let a = 0; a <= corda.comprimento + passo; a += passo) {
    const alto = a <= corda.comprimento ? corda.no(a).z : 0
    if (alto > SOBE_DO_CHAO) {
      if (desde < 0) desde = a
      maior = Math.max(maior, alto)
    } else if (desde >= 0) {
      cena.sombras.push({ forma: corda.trecho(desde, a), z: z + maior * corda.raio * 2, solta: true })
      desde = -1
      maior = 0
    }
  }
  porPeca(c, cena, corda)
}

// ---------- a ponta desfiada ----------

/** Um fio que afina de `r0` a `r1` pelos pontos. */
export function fio(pontos: readonly Ponto[], r0: number, r1: number): Forma {
  const n = pontos.length - 1
  const xs = pontos.map((p) => p[0])
  const ys = pontos.map((p) => p[1])
  return {
    b: [Math.min(...xs) - r0, Math.min(...ys) - r0, Math.max(...xs) + r0, Math.max(...ys) + r0],
    d(x, y) {
      let menor = Infinity
      for (let i = 0; i < n; i += 1) {
        const dx = xs[i + 1] - xs[i]
        const dy = ys[i + 1] - ys[i]
        const px = x - xs[i]
        const py = y - ys[i]
        const h = preso((px * dx + py * dy) / (dx * dx + dy * dy || 1e-9), 0, 1)
        menor = Math.min(menor, Math.hypot(px - dx * h, py - dy * h) - entre(r0, r1, (i + h) / n))
      }
      return menor
    },
  }
}

/** Os cordões que se abrem na ponta, os fios de cada um e os trechos de cada fio. */
const CORDOES = 3
const FIOS_POR_CORDAO = 5
const TRECHOS_DO_FIO = 5
/** O fio não afina além disto (px): mais fino, ele saía em pontinhos. */
const FIO_MAIS_FINO = 0.34
/** O tom de cada fio antes da luz do motor, que ainda o clareia de um lado. */
const TONS_DOS_FIOS: readonly Rgb[] = [[0x96, 0x7d, 0x58], [0xa5, 0x8d, 0x63], [0xaf, 0x98, 0x6d], [0xb3, 0x9e, 0x74]]

/** Um fio solto, sem contorno. */
function porFio(c: ContextoDoMovel, cena: Cena, forma: Forma, tom: Rgb, bisel: number, projeta?: Projecao): void {
  cena.partes.push(c.peca(forma, { classe: 'liso', rgb: tom }, { bisel, contorno: 0, projeta }))
}

/**
 * A ponta DESFIADA: os três cordões se soltam, abrem um pouco e cada um vira um pincel de fios, uns claros e uns escuros.
 * Em leque liso, com os fios à mesma distância, ela lia vassoura; com quatro fios grossos, galho; e com a sombra de cada
 * fio no vizinho, pestana. Vai ANTES da corda, que esconde o pé dos cordões: por cima, o pé redondo deles riscava a ponta.
 */
export function desfiar(c: ContextoDoMovel, cena: Cena, ponta: Ponto, rumo: Ponto, raio: number, semente: number, tamanho = 1): void {
  const ang = Math.atan2(rumo[1], rumo[0])
  const [ux, uy] = [Math.cos(ang), Math.sin(ang)]
  const sorte = (i: number, qual: number): number => hash(i, qual, semente) - 0.5
  /** O caminho de um fio: sai de dentro da corda, vira para o rumo dele e segue torcendo. */
  const caminho = (deLado: number, desde: number, abre: number, torce: number, comprido: number): Ponto[] => {
    let x = ponta[0] - ux * desde - uy * deLado
    let y = ponta[1] - uy * desde + ux * deLado
    const pontos: Ponto[] = [[x, y]]
    for (let j = 0; j < TRECHOS_DO_FIO; j += 1) {
      const a = entre(ang, ang + abre, preso((j + 0.5) / 2.5, 0, 1)) + torce * j
      x += (Math.cos(a) * comprido) / TRECHOS_DO_FIO
      y += (Math.sin(a) * comprido) / TRECHOS_DO_FIO
      pontos.push([x, y])
    }
    return pontos
  }
  const abertura = (cordao: number): number => (cordao - 1) * 0.34 + sorte(cordao, 1) * 0.22
  let todos: Forma | null = null
  for (let i = 0; i < CORDOES * FIOS_POR_CORDAO; i += 1) {
    const cordao = i % CORDOES
    const comprido = raio * tamanho * (2.9 + 1.9 * hash(i, 4, semente) - Math.abs(cordao - 1) * 0.5)
    const deLado = ((cordao - 1) * 0.55 + sorte(i, 5) * 0.5) * raio
    const forma = fio(caminho(deLado, raio * 0.9, abertura(cordao) + sorte(i, 2) * 0.58, (cordao - 1) * 0.04 + sorte(i, 3) * 0.26, comprido), raio * 0.27, Math.max(FIO_MAIS_FINO, raio * 0.13))
    todos = todos === null ? forma : uniao(todos, forma)
    porFio(c, cena, forma, TONS_DOS_FIOS[Math.floor(hash(i, 6, semente) * TONS_DOS_FIOS.length)], raio * 0.24)
  }
  if (todos !== null) cena.sombras.push(contato(campoDa(todos), 0.24))
  // Os três cordões, ainda inteiros, por cima do pé dos fios: é deles que o pincel sai.
  for (const cordao of [0, 2, 1]) {
    const forma = fio(caminho((cordao - 1) * raio * 0.58, raio * 0.7, abertura(cordao) * 0.8, 0, raio * 2.2), raio * 0.46, raio * 0.18)
    porFio(c, cena, forma, TONS_DOS_FIOS[cordao === 1 ? 2 : 1], raio * 0.4, { dist: 0.45, forca: 0.2, suave: 0.45 })
  }
}

/** De quantos em quantos px sai um fiapo, e o comprimento dele (px). */
const VAO_DOS_FIAPOS = 17
const FIAPO = [2, 3.6] as const

/** Os FIAPOS da corda velha: fios curtos que escapam dela, quase deitados. Vão por baixo da corda, que esconde o pé deles. */
export function porFiapos(c: ContextoDoMovel, cena: Cena, corda: Corda, semente: number): void {
  const quantos = Math.floor(corda.comprimento / VAO_DOS_FIAPOS)
  for (let i = 1; i < quantos; i += 1) {
    const { ponto, rumo } = corda.no((i + hash(i, 1, semente) - 0.5) * VAO_DOS_FIAPOS)
    const lado = hash(i, 2, semente) < 0.5 ? -1 : 1
    const paraTras = hash(i, 3, semente) < 0.5 ? -1 : 1
    const abre = 0.25 + 0.4 * hash(i, 4, semente)
    const comprido = entre(FIAPO[0], FIAPO[1], hash(i, 5, semente))
    const [ax, ay] = [ponto[0] - rumo[1] * lado * corda.raio * 0.8, ponto[1] + rumo[0] * lado * corda.raio * 0.8]
    const [dx, dy] = [rumo[0] * paraTras * Math.cos(abre) - rumo[1] * lado * Math.sin(abre), rumo[1] * paraTras * Math.cos(abre) + rumo[0] * lado * Math.sin(abre)]
    const dobra = comprido * 0.16
    const meio: Ponto = [ax + dx * comprido * 0.5 - rumo[1] * lado * dobra, ay + dy * comprido * 0.5 + rumo[0] * lado * dobra]
    porFio(c, cena, fio([[ax, ay], meio, [ax + dx * comprido, ay + dy * comprido]], 0.36, 0.26), TONS_DOS_FIOS[i % TONS_DOS_FIOS.length], 0.3)
  }
}

// ---------- a corda no ar ----------

/** A sombra da corda esticada é feita de pedaços, cada um na altura dele: o degrau de um para o outro some no borrão. */
const PASSO_DA_SOMBRA_NO_AR = 15

/**
 * A corda ESTICADA no ar: a peça e a sombra solta, mais longe onde a corda está mais alta. É a sombra, que chega perto no
 * meio e se afasta nas pontas, que diz que ela faz barriga. `alturaEm` responde em casas, de 0 a 1 pelo caminho.
 */
export function porCordaNoAr(c: ContextoDoMovel, cena: Cena, corda: Corda, alturaEm: (parte: number) => number): void {
  cena.corDoPiso = ESCURO_DA_CORDA
  const pedacos = Math.max(2, Math.round(corda.comprimento / PASSO_DA_SOMBRA_NO_AR))
  for (let i = 0; i < pedacos; i += 1) {
    const forma = corda.trecho((corda.comprimento * i) / pedacos, (corda.comprimento * (i + 1)) / pedacos)
    const z = alturaEm((i + 0.5) / pedacos) * c.g
    cena.sombras.push(z > 1 ? { forma, z, solta: true } : contato(forma, 0.3))
  }
  porPeca(c, cena, corda)
}

/** Só a peça da corda; `projeta` = a sombra dela nas peças de baixo (a argola, o poste). */
export function porPeca(c: ContextoDoMovel, cena: Cena, corda: Corda, projeta?: Projecao): void {
  cena.partes.push(c.peca(corda.forma, LISO, { bisel: 0, contorno: 0, textura: corda.textura, projeta }))
}

/** A AMARRAÇÃO de fio escuro, em voltas coladas, apertando o que passa por baixo dela: `raio` = a meia largura do feixe. */
export function amarrar(c: ContextoDoMovel, cena: Cena, meio: Ponto, rumo: Ponto, raio: number, comprimento: number, semente: number): void {
  const em = (d: number): PontoDaCorda => [meio[0] + rumo[0] * d, meio[1] + rumo[1] * d]
  const voltas = criarCorda([em(-comprimento / 2), em(0), em(comprimento / 2)], { raio, espaco: 4, semente, giro: c.giro, falcacas: [[0, comprimento + 1]], sobra: 0 })
  porPeca(c, cena, voltas, { dist: 0.8, forca: 0.38, suave: 0.8 })
}
