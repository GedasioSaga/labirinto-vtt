/**
 * CONTORNO: de uma conta que diz "quanto este ponto está dentro" saem as linhas fechadas onde ela dá zero. É com ela que a muralha e a rua
 * de ronda seguem a curva da margem e a volta da cidade com a mesma folga, e que o bairro se recorta no rio. Puro.
 */
import { caixaDosPontos, comprimento, dentroDoContorno, distanciaAoTrecho, enxugar, medirLinha, type Caixa, type Ponto } from '../contas'
import { amostrar } from '../mar/curvas'

/** Quanto um ponto está dentro de alguma coisa, em casas: positivo dentro, zero na beira. */
export type Conta = (x: number, y: number) => number

interface MalhaDaConta {
  readonly x0: number
  readonly y0: number
  readonly passo: number
  readonly L: number
  readonly A: number
  readonly v: Float32Array
}

/** A conta `f(x, y)` medida a cada `passo` casas dentro da caixa. */
export function malhaDe([x0, y0, x1, y1]: Caixa, passo: number, f: Conta): MalhaDaConta {
  const [L, A] = [Math.max(2, Math.ceil((x1 - x0) / passo) + 1), Math.max(2, Math.ceil((y1 - y0) / passo) + 1)]
  const v = new Float32Array(L * A)
  for (let j = 0, q = 0; j < A; j += 1) for (let i = 0; i < L; i += 1, q += 1) v[q] = f(x0 + i * passo, y0 + j * passo)
  return { x0, y0, passo, L, A, v }
}

/** Quantos passos da malha um quadro junta, e quanto a conta de um plano pode mudar a cada casa andada. */
const [QUADRO, MUDA_POR_CASA] = [4, 2]

/**
 * A mesma malha, medida só perto da beira: o quadro com os quatro cantos do mesmo lado e longe do zero leva o valor de um canto, porque ali
 * dentro não passa linha nenhuma. As voltas que saem dela são as da malha inteira.
 */
export function malhaDaBeira(caixa: Caixa, passo: number, f: Conta): MalhaDaConta {
  const [x0, y0, x1, y1] = caixa
  const [L, A] = [Math.max(2, Math.ceil((x1 - x0) / passo) + 1), Math.max(2, Math.ceil((y1 - y0) / passo) + 1)]
  const em = (i: number, j: number): number => f(x0 + i * passo, y0 + j * passo)
  const v = new Float32Array(L * A)
  const [largo, alto] = [Math.ceil(L / QUADRO) + 1, Math.ceil(A / QUADRO) + 1]
  const cantos = new Float32Array(largo * alto)
  for (let j = 0; j < alto; j += 1) for (let i = 0; i < largo; i += 1) cantos[j * largo + i] = em(i * QUADRO, j * QUADRO)
  const longe = QUADRO * passo * MUDA_POR_CASA
  for (let J = 0; J < alto - 1; J += 1) for (let I = 0; I < largo - 1; I += 1) {
    const q = J * largo + I
    const [a, b, c, d] = [cantos[q], cantos[q + 1], cantos[q + largo], cantos[q + largo + 1]]
    // Na borda a volta corre pelo próprio valor do ponto: ela é sempre medida.
    const naBorda = I === 0 || J === 0 || I >= largo - 2 || J >= alto - 2
    const liso = !naBorda && (Math.min(a, b, c, d) > longe || Math.max(a, b, c, d) < -longe)
    for (let j = J * QUADRO; j < Math.min(A, (J + 1) * QUADRO); j += 1) for (let i = I * QUADRO; i < Math.min(L, (I + 1) * QUADRO); i += 1) v[j * L + i] = liso ? a : em(i, j)
  }
  return { x0, y0, passo, L, A, v }
}

/** As voltas fechadas em que a malha passa por zero, com o lado de dentro (positivo) sempre à mesma mão. Fora da malha não há nada: a volta que sairia dela corre pela borda. */
export function voltasDaMalha({ x0, y0, passo, L, A, v }: MalhaDaConta): Ponto[][] {
  const em = (i: number, j: number): number => (i < 0 || j < 0 || i >= L || j >= A ? -passo * 0.02 : v[j * L + i])
  const largo = L + 3
  /** Cada aresta da grade tem um número; `deitada` é a que vai para a direita. */
  const aresta = (i: number, j: number, deitada: boolean): number => ((j + 1) * largo + i + 1) * 2 + (deitada ? 1 : 0)
  const segue = new Map<number, number>()
  const pontos = new Map<number, Ponto>()
  const cruzar = ([i0, j0]: Ponto, [i1, j1]: Ponto): number => {
    const chave = aresta(Math.min(i0, i1), Math.min(j0, j1), j0 === j1)
    if (!pontos.has(chave)) {
      const [a, b] = [em(i0, j0), em(i1, j1)]
      const t = a / (a - b)
      pontos.set(chave, [x0 + (i0 + (i1 - i0) * t) * passo, y0 + (j0 + (j1 - j0) * t) * passo])
    }
    return chave
  }
  for (let j = -1; j < A; j += 1) {
    for (let i = -1; i < L; i += 1) {
      // Quase toda casa da malha está inteira de um lado: ela sai antes de montar lista nenhuma.
      const primeiro = em(i, j) > 0
      if (em(i + 1, j) > 0 === primeiro && em(i + 1, j + 1) > 0 === primeiro && em(i, j + 1) > 0 === primeiro) continue
      const cantos: readonly Ponto[] = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]]
      const dentro = cantos.map(([u, w]) => em(u, w) > 0)
      for (let k = 0; k < 4; k += 1) {
        if (!dentro[k] || dentro[(k + 1) % 4]) continue
        let n = (k + 1) % 4
        while (dentro[n] || !dentro[(n + 1) % 4]) n = (n + 1) % 4
        segue.set(cruzar(cantos[k], cantos[(k + 1) % 4]), cruzar(cantos[n], cantos[(n + 1) % 4]))
      }
    }
  }
  const voltas: Ponto[][] = []
  const feita = new Set<number>()
  for (const comeco of segue.keys()) {
    if (feita.has(comeco)) continue
    const p: Ponto[] = []
    for (let k: number | undefined = comeco; k !== undefined && !feita.has(k); k = segue.get(k)) {
      feita.add(k)
      const ponto = pontos.get(k)
      if (ponto !== undefined) p.push(ponto)
    }
    if (p.length > 3) voltas.push(p)
  }
  return voltas
}

/** A área de uma volta: positiva na de fora, negativa no buraco (o lago no meio do bairro). */
export function areaDaVolta(p: readonly Ponto[]): number {
  let soma = 0
  for (let i = 0, j = p.length - 1; i < p.length; j = i, i += 1) soma += p[j][0] * p[i][1] - p[i][0] * p[j][1]
  return soma / 2
}

/** Tira o tremido da grade: cada ponto vai para a média dos vizinhos, sem encolher a volta. */
export function amaciar(p: readonly Ponto[], vezes = 2): Ponto[] {
  let o: Ponto[] = [...p]
  for (let v = 0; v < vezes; v += 1) {
    for (const peso of [0.5, -0.52]) {
      const antes = o
      const n = antes.length
      o = antes.map(([x, y], i): Ponto => {
        const [a, b] = [antes[(i + n - 1) % n], antes[(i + 1) % n]]
        return [x + ((a[0] + b[0]) / 2 - x) * peso, y + ((a[1] + b[1]) / 2 - y) * peso]
      })
    }
  }
  return o
}

/** A linha partida onde a conta fica negativa: cada pedaço acaba exatamente no zero dela. */
export function cortarLinha(linha: readonly Ponto[], f: Conta, passo = 2): Ponto[][] {
  const pontos = amostrar(linha, passo)
  const valores = pontos.map(([x, y]) => f(x, y))
  const pedacos: Ponto[][] = []
  let atual: Ponto[] | null = null
  const noZero = (i: number): Ponto => {
    const t = valores[i - 1] / (valores[i - 1] - valores[i])
    const [a, b] = [pontos[i - 1], pontos[i]]
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
  }
  for (const [i, p] of pontos.entries()) {
    if (valores[i] > 0) {
      if (atual === null) {
        atual = i > 0 && valores[i - 1] <= 0 ? [noZero(i)] : []
        pedacos.push(atual)
      }
      atual.push(p)
    } else if (atual !== null) {
      atual.push(noZero(i))
      atual = null
    }
  }
  return pedacos.filter((p) => p.length > 1 && medirLinha(p).total > 3)
}

/** Quantos trechos vizinhos a conta da distância olha juntos: a caixa deles diz se vale abrir. */
const TRECHOS_JUNTOS = 8

/** A distância exata até a linha, para milhares de pontos: só abre o grupo de trechos cuja caixa chega mais perto que o melhor até ali. */
export function distanciaAte(linha: readonly Ponto[]): Conta {
  const grupos: { readonly de: number; readonly ate: number; readonly caixa: Caixa }[] = []
  for (let i = 1; i < linha.length; i += TRECHOS_JUNTOS) {
    const ate = Math.min(linha.length, i + TRECHOS_JUNTOS)
    grupos.push({ de: i, ate, caixa: caixaDosPontos(linha.slice(i - 1, ate)) })
  }
  let ultimo = 0
  return (x, y) => {
    let menor = Infinity
    const abrir = ({ de, ate, caixa: [x0, y0, x1, y1] }: (typeof grupos)[number]): void => {
      if (comprimento(Math.max(x0 - x, 0, x - x1), Math.max(y0 - y, 0, y - y1)) >= menor) return
      for (let i = de; i < ate; i += 1) menor = Math.min(menor, distanciaAoTrecho(x, y, linha[i - 1][0], linha[i - 1][1], linha[i][0], linha[i][1]))
    }
    // O grupo em que o ponto de antes estava quase sempre é o deste: com ele na frente, os outros nem se abrem.
    if (grupos.length > 0) abrir(grupos[ultimo])
    let deste = ultimo
    for (let g = 0; g < grupos.length; g += 1) {
      const antes = menor
      if (g !== ultimo) abrir(grupos[g])
      if (menor < antes) deste = g
    }
    ultimo = deste
    return menor
  }
}

/** Distância até a volta: positiva dentro dela. */
export function dentroDaVolta(p: readonly Ponto[]): Conta {
  const ate = distanciaAte([...p, p[0]])
  return (x, y) => (dentroDoContorno(p, x, y) ? 1 : -1) * ate(x, y)
}

/** O contorno `p` recortado pela conta `f`: as voltas que sobram, da maior para a menor. */
export function recortar(p: readonly Ponto[], f: Conta, passo = 2): Ponto[][] {
  const ate = distanciaAte([...p, p[0]])
  const m = malhaDe(caixaDosPontos(p, passo), passo, (x, y) => {
    const v = f(x, y)
    if (v <= 0) return v
    return Math.min(v, dentroDoContorno(p, x, y) ? ate(x, y) + 0.01 : -ate(x, y))
  })
  return voltasDaMalha(m).filter((v) => areaDaVolta(v) > 0).sort((a, b) => areaDaVolta(b) - areaDaVolta(a))
}

/** O rio como mancha: a linha do meio alargada, com a largura que varia ao longo dela. `meia(s)` é a metade dela a `s` casas do começo. */
export function manchaDoRio(eixo: readonly Ponto[], meia: (s: number) => number): Ponto[] {
  const [esquerda, direita]: Ponto[][] = [[], []]
  let s = 0
  eixo.forEach((p, i) => {
    const [a, b] = [eixo[Math.max(0, i - 1)], eixo[Math.min(eixo.length - 1, i + 1)]]
    const l = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    if (i > 0) s += comprimento(p[0] - eixo[i - 1][0], p[1] - eixo[i - 1][1])
    const [nx, ny] = [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]
    const w = meia(s)
    esquerda.push([p[0] + nx * w, p[1] + ny * w])
    direita.push([p[0] - nx * w, p[1] - ny * w])
  })
  return enxugar([...esquerda, ...direita.reverse()], 0.25)
}
