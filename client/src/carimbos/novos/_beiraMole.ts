import { css, type Rgb } from '../embutidos'

/**
 * A BEIRA MOLE: o que as manchas e as nuvens rentes ao chão têm em comum (a
 * poça, o escorrido, a nódoa de ferrugem, o gás, a fumaça). Cada peça diz quanto
 * falta para a beira em cada ponto (`Campo`: negativo é dentro, zero é a beira,
 * positivo é fora); aqui o campo vira uma grade, e a grade vira a linha de
 * qualquer profundidade. É isso que dá o pescoço entre dois pingos, que um
 * círculo por cima do outro não dá, a faixa de dentro que acompanha a beira e a
 * beira que some aos poucos no feitio do vento.
 *
 * Não é peça: não tem carimbo e não entra em tabela nenhuma.
 */

/** A luz vem de cima, da esquerda, e não gira com o desenho: este é o rumo em que ela vai. */
export const LUZ_X = 0.6
export const LUZ_Y = 0.8

/** Número "sorteado" fixo entre 0 e 1 (a mesma conta de `embutidos.ts`). */
export function sorteio(semente: number, i: number): number {
  const s = Math.sin(semente * 127.1 + i * 311.7 + 74.7) * 43758.5453
  return s - Math.floor(s)
}

export interface Ponto {
  readonly x: number
  readonly y: number
}

/** Quanto falta para a beira em (x, y), em unidades do desenho: negativo é dentro. */
export type Campo = (x: number, y: number) => number

/** O campo lido numa grade: `valores[linha * colunas + coluna]`. */
export interface Grade {
  readonly x0: number
  readonly y0: number
  readonly passo: number
  readonly colunas: number
  readonly linhas: number
  readonly valores: Float32Array
}

/** Lê o campo na caixa (x0, y0) a (x1, y1), um ponto a cada `passo`. A mancha tem de caber inteira na caixa. */
export function lerCampo(campo: Campo, x0: number, y0: number, x1: number, y1: number, passo: number): Grade {
  const colunas = Math.ceil((x1 - x0) / passo) + 1
  const linhas = Math.ceil((y1 - y0) / passo) + 1
  const valores = new Float32Array(colunas * linhas)
  for (let j = 0; j < linhas; j += 1) for (let i = 0; i < colunas; i += 1) valores[j * colunas + i] = campo(x0 + i * passo, y0 + j * passo)
  return { x0, y0, passo, colunas, linhas, valores }
}

/**
 * As linhas fechadas em que o campo vale `nivel`. Cada quadradinho da grade é
 * cortado onde o campo cruza o nível, e os cortes são ligados na ordem. Nos
 * quatro cantos trocados (dois pingos que quase se tocam), o meio decide.
 */
export function contornos(grade: Grade, nivel: number): Ponto[][] {
  const { x0, y0, passo, colunas, linhas, valores } = grade
  const emPe = colunas * linhas
  const proximo = new Int32Array(emPe * 2).fill(-1)
  // A margem da grade conta sempre como fora: mancha que encosta nela fecha ali, em vez de ser cortada por uma reta.
  const v = (i: number, j: number): number => {
    const valor = valores[j * colunas + i] - nivel
    return i === 0 || j === 0 || i === colunas - 1 || j === linhas - 1 ? Math.max(valor, 1e-4) : valor
  }
  for (let j = 0; j < linhas - 1; j += 1) {
    for (let i = 0; i < colunas - 1; i += 1) {
      const cantos = [v(i, j), v(i + 1, j), v(i + 1, j + 1), v(i, j + 1)]
      const dentro = cantos.map((c) => c < 0)
      if (dentro.every((d) => d === dentro[0])) continue
      const lados = [j * colunas + i, emPe + j * colunas + i + 1, (j + 1) * colunas + i, emPe + j * colunas + i]
      const cortes = [0, 1, 2, 3].filter((k) => dentro[k] !== dentro[(k + 1) % 4])
      const meioDentro = cantos[0] + cantos[1] + cantos[2] + cantos[3] < 0
      cortes.forEach((k, ordem) => {
        if (!dentro[k]) return
        const passoDoPar = cortes.length === 2 || meioDentro ? 1 : cortes.length - 1
        proximo[lados[k]] = lados[cortes[(ordem + passoDoPar) % cortes.length]]
      })
    }
  }
  const ponto = (lado: number): Ponto => {
    const deitado = lado < emPe
    const n = deitado ? lado : lado - emPe
    const i = n % colunas
    const j = Math.floor(n / colunas)
    const a = v(i, j)
    const b = deitado ? v(i + 1, j) : v(i, j + 1)
    const t = a / (a - b)
    return { x: x0 + (i + (deitado ? t : 0)) * passo, y: y0 + (j + (deitado ? 0 : t)) * passo }
  }
  const linhasFechadas: Ponto[][] = []
  for (let lado = 0; lado < proximo.length; lado += 1) {
    if (proximo[lado] < 0) continue
    const linha: Ponto[] = []
    let atual = lado
    while (atual >= 0 && proximo[atual] >= 0) {
      linha.push(ponto(atual))
      const seguinte = proximo[atual]
      proximo[atual] = -1
      atual = seguinte
    }
    if (linha.length > 4) linhasFechadas.push(linha)
  }
  return linhasFechadas
}

/** Abre o caminho das linhas, andado de (dx, dy) e alisado pelo meio de cada trecho. Depois é só `fill`, `stroke` ou `clip`. */
export function tracar(g: CanvasRenderingContext2D, linhas: readonly (readonly Ponto[])[], dx = 0, dy = 0): void {
  g.beginPath()
  for (const linha of linhas) {
    const fim = linha[linha.length - 1]
    g.moveTo((fim.x + linha[0].x) / 2 + dx, (fim.y + linha[0].y) / 2 + dy)
    linha.forEach((p, k) => {
      const q = linha[(k + 1) % linha.length]
      g.quadraticCurveTo(p.x + dx, p.y + dy, (p.x + q.x) / 2 + dx, (p.y + q.y) / 2 + dy)
    })
    g.closePath()
  }
}

/** Quanto falta para a beira de uma elipse girada (conta pelo raio na direção do ponto: boa perto da beira). */
export function ateAElipse(x: number, y: number, cx: number, cy: number, rx: number, ry: number, giro = 0): number {
  const c = Math.cos(giro)
  const s = Math.sin(giro)
  const a = ((x - cx) * c + (y - cy) * s) / rx
  const b = ((y - cy) * c - (x - cx) * s) / ry
  const k = Math.hypot(a, b)
  return k < 1e-6 ? -Math.min(rx, ry) : Math.hypot(x - cx, y - cy) * (1 - 1 / k)
}

/** Junta duas distâncias com um pescoço de `liga`: longe da emenda, é a menor das duas. */
export function fundir(a: number, b: number, liga: number): number {
  const h = Math.max(0, liga - Math.abs(a - b)) / liga
  return Math.min(a, b) - h * h * liga * 0.25
}

function acaso(i: number, j: number, semente: number): number {
  const s = Math.sin(i * 127.1 + j * 311.7 + semente * 74.7) * 43758.5453
  return s - Math.floor(s)
}

/** Ondulação macia entre -1 e 1, sempre a mesma para a mesma semente: entorta a beira sem deixar dente. */
export function ondular(x: number, y: number, semente: number): number {
  const i = Math.floor(x)
  const j = Math.floor(y)
  const u = (x - i) * (x - i) * (3 - 2 * (x - i))
  const v = (y - j) * (y - j) * (3 - 2 * (y - j))
  const cima = acaso(i, j, semente) * (1 - u) + acaso(i + 1, j, semente) * u
  const baixo = acaso(i, j + 1, semente) * (1 - u) + acaso(i + 1, j + 1, semente) * u
  return (cima * (1 - v) + baixo * v) * 2 - 1
}

/**
 * A espessura da mancha: pinta o que sobra dentro de `linhas` quando a mesma
 * mancha anda (dx, dy). Andar no rumo da luz deixa a lua clara do lado de cima;
 * andar contra ela deixa a sombra do lado de baixo.
 */
export function pintarLuas(g: CanvasRenderingContext2D, linhas: readonly (readonly Ponto[])[], luas: readonly { readonly dx: number; readonly dy: number; readonly cor: string | CanvasGradient }[]): void {
  const pontos = linhas.flat()
  if (pontos.length === 0) return
  const [esquerda, topo] = [Math.min(...pontos.map((p) => p.x)) - 0.01, Math.min(...pontos.map((p) => p.y)) - 0.01]
  const [direita, pe] = [Math.max(...pontos.map((p) => p.x)) + 0.01, Math.max(...pontos.map((p) => p.y)) + 0.01]
  g.save()
  tracar(g, linhas)
  g.clip()
  for (const { dx, dy, cor } of luas) {
    g.fillStyle = cor
    tracar(g, linhas, dx, dy)
    g.rect(esquerda - Math.abs(dx), topo - Math.abs(dy), direita - esquerda + Math.abs(dx) * 2, pe - topo + Math.abs(dy) * 2)
    g.fill('evenodd')
  }
  g.restore()
}

/**
 * Uma fita fechada em volta de um caminho: `meia` diz a meia largura em cada
 * altura dele (0 na saída, 1 no fim). Serve para o que afina: a vírgula de luz,
 * o veio, a crosta quebrada.
 */
export function fita(caminho: readonly Ponto[], meia: (t: number) => number): Ponto[] {
  const n = caminho.length - 1
  const ida: Ponto[] = []
  const volta: Ponto[] = []
  caminho.forEach((p, k) => {
    const a = caminho[Math.max(0, k - 2)]
    const b = caminho[Math.min(n, k + 2)]
    const l = Math.hypot(b.x - a.x, b.y - a.y) || 1
    const w = meia(n === 0 ? 0 : k / n)
    ida.push({ x: p.x - ((b.y - a.y) / l) * w, y: p.y + ((b.x - a.x) / l) * w })
    volta.push({ x: p.x + ((b.y - a.y) / l) * w, y: p.y - ((b.x - a.x) / l) * w })
  })
  return [...ida, ...volta.reverse()]
}

/** Pinta o campo em faixas, uma dentro da outra, que vão fechando da beira para o miolo: a beira some aos poucos, sem linha. */
export function pintarFaixas(g: CanvasRenderingContext2D, campo: Grade, tinta: (alfa: number) => string | CanvasGradient, faixas: readonly (readonly [nivel: number, alfa: number])[]): void {
  for (const [nivel, alfa] of faixas) {
    g.fillStyle = tinta(alfa)
    tracar(g, contornos(campo, nivel))
    g.fill()
  }
}

/** Segura a força da imagem inteira: por mais camadas que se somem, nada passa de `teto`. Só para desenho que não sobe de -0,9. */
export function segurarForca(g: CanvasRenderingContext2D, teto: number): void {
  g.globalCompositeOperation = 'destination-in'
  g.fillStyle = css(SO_A_FORCA, teto)
  g.fillRect(-0.75, -0.9, 1.5, 1.2)
  g.globalCompositeOperation = 'source-over'
}

/** Nas misturas que só mexem na força, a cor não aparece. */
const SO_A_FORCA: Rgb = [0, 0, 0]
