/**
 * UMA LINHA QUE CRUZA O MAPA INTEIRO: a estrada, o riacho, a trilha, o trilho, a avenida, o túnel. Ela passa pelo ponto pedido
 * (de fábrica, o meio do mapa, onde fica o veículo), segue quase reta ali e faz curva dos dois lados, até bem depois da borda.
 *
 * Tudo em volta se mede por ela: `perto` diz de um ponto qualquer a que distância está da linha (`d`, com sinal) e a que altura
 * dela (`s`, zero no ponto de passagem). Quem desenha uma cerca, uma roça ou um dormente trabalha em `s` e `d` e a curva sai de graça.
 */
import { limitar, respiro, suave, type Ponto } from '../pincel'
import { gradeDoCampo, ruido, type Caixa } from './plano'

const { abs, ceil, cos, floor, hypot, max, min, round, sin, PI } = Math

/** De quanto em quanto a linha é guardada, em casas. */
const PASSO = 0.5
/** Entra e sai bem longe da folga: a ponta nunca aparece. */
const SOBRA = 30
/** Teto da linha para cada lado: 15.000 casas, mais que o maior mapa no menor "Tamanho". */
const PASSOS_DE_CADA_LADO = 30_000

export interface Traco {
  readonly semente: number
  /** Por onde a linha passa, em casas contadas do MEIO do mapa. Ausente = o meio. */
  readonly passa?: Ponto
  /** Para onde ela vai ali, em radianos: 0 = para a direita, PI/2 = para baixo. */
  readonly rumo?: number
  /** Quantas casas ela segue quase reta para cada lado do ponto de passagem. */
  readonly reto?: number
  /** Cada curva: quanto ela vira (radianos) e o comprimento dela (casas). */
  readonly curvas: readonly (readonly [number, number])[]
}

export interface PontoDoCaminho {
  readonly x: number
  readonly y: number
  readonly rumo: number
  /** Quanto o rumo vira por casa. */
  readonly dobra: number
  readonly s: number
}

export interface Perto {
  /** A distância até a linha: positiva à direita de quem segue (embaixo, na linha que vai para a direita). */
  d: number
  s: number
  rumo: number
}

export interface Caminho {
  readonly pontos: readonly PontoDoCaminho[]
  /** Os pontos por lado da tabela de `perto`: têm teto, senão um mapa gigante estouraria a memória. */
  readonly pontosDaGrade: number
  readonly de: number
  readonly ate: number
  em(s: number): PontoDoCaminho
  /** O ponto a `d` casas da linha, na altura `s`. */
  aoLado(s: number, d: number): [number, number]
  /** Devolve sempre o MESMO objeto: ler e largar, é chamado milhões de vezes. */
  perto(a: number, b: number): Perto
  /** Uma linha paralela, a `d` casas (número, ou conforme a altura). */
  paralela(de: number, ate: number, d: number | ((s: number) => number), passo?: number): Ponto[]
  /** Os trechos (de, até) que passam a menos de `folga` da caixa. */
  trechos(z: Caixa, folga: number): readonly (readonly [number, number])[]
}

function tracar(lado: number, folga: number, t: Traco): PontoDoCaminho[] {
  const { semente, passa = [0, 0], rumo = 0, reto = 10, curvas } = t
  const vira = (s: number): number => {
    const solta = suave(reto, reto + 45, abs(s))
    let v = 0
    for (const [i, [forca, comprimento]] of curvas.entries()) v += forca * 2 * (ruido(s / comprimento + 40.37 * (i + 1), semente * 1.7 + i, 210 + i) - 0.5)
    return rumo + limitar(v * (0.12 + 0.88 * solta), -1.15, 1.15)
  }
  const passou = (x: number, y: number): boolean => x < -folga - SOBRA || y < -folga - SOBRA || x > lado + folga + SOBRA || y > lado + folga + SOBRA
  const andar = (sentido: 1 | -1): { x: number; y: number; s: number }[] => {
    let x = lado / 2 + passa[0]
    let y = lado / 2 + passa[1]
    const saida: { x: number; y: number; s: number }[] = []
    for (let i = 1; i < PASSOS_DE_CADA_LADO && !passou(x, y); i += 1) {
      const r = vira((i - 0.5) * PASSO * sentido)
      x += cos(r) * PASSO * sentido
      y += sin(r) * PASSO * sentido
      saida.push({ x, y, s: i * PASSO * sentido })
    }
    return saida
  }
  const crus = [...andar(-1).reverse(), { x: lado / 2 + passa[0], y: lado / 2 + passa[1], s: 0 }, ...andar(1)]
  return crus.map((p) => ({ ...p, rumo: vira(p.s), dobra: vira(p.s + 0.5) - vira(p.s - 0.5) }))
}

export async function criarCaminho(lado: number, folga: number, traco: Traco): Promise<Caminho> {
  const pontos = tracar(lado, folga, traco)
  const ultimo = pontos.length - 1
  const de = pontos[0].s
  const longe2 = (k: number, a: number, b: number): number => (pontos[k].x - a) ** 2 + (pontos[k].y - b) ** 2
  // O ponto da linha mais perto de cada nó da grade: dali, `perto` só desce uns passos.
  const { passo: malha, n } = gradeDoCampo(lado + folga * 2)
  const maisPerto = new Uint16Array(n * n)
  for (let j = 0; j < n; j += 1) {
    for (let i = 0; i < n; i += 1) {
      const a = (i - 1) * malha - folga
      const b = (j - 1) * malha - folga
      let k = 0
      let menor = Infinity
      for (let q = 0; q <= ultimo; q += 8) { const d = longe2(q, a, b); if (d < menor) { menor = d; k = q } }
      for (let q = max(0, k - 8); q <= min(ultimo, k + 8); q += 1) { const d = longe2(q, a, b); if (d < menor) { menor = d; k = q } }
      maisPerto[j * n + i] = k
    }
    if (j % 8 === 0) await respiro()
  }
  const achado: Perto = { d: 0, s: 0, rumo: 0 }
  const em = (s: number): PontoDoCaminho => {
    const q = limitar((s - de) / PASSO, 0, ultimo)
    const i = min(ultimo - 1, floor(q))
    const f = q - i
    const a = pontos[i]
    const b = pontos[i + 1]
    const mist = (u: number, v: number): number => u + (v - u) * f
    return { x: mist(a.x, b.x), y: mist(a.y, b.y), rumo: mist(a.rumo, b.rumo), dobra: mist(a.dobra, b.dobra), s }
  }
  const aoLado = (s: number, d: number): [number, number] => {
    const p = em(s)
    return [p.x - sin(p.rumo) * d, p.y + cos(p.rumo) * d]
  }
  return {
    pontos, pontosDaGrade: n, de, ate: pontos[ultimo].s, em, aoLado,
    perto(a, b) {
      let k = maisPerto[limitar(round((b + folga) / malha + 1), 0, n - 1) * n + limitar(round((a + folga) / malha + 1), 0, n - 1)]
      let d = longe2(k, a, b)
      for (const passo of [1, -1]) for (;;) {
        const q = k + passo
        if (q < 0 || q > ultimo) break
        const e = longe2(q, a, b)
        if (e >= d) break
        d = e
        k = q
      }
      const p = pontos[k]
      const [c, s] = [cos(p.rumo), sin(p.rumo)]
      const lateral = -(a - p.x) * s + (b - p.y) * c
      const t = ((a - p.x) * c + (b - p.y) * s) / max(0.25, 1 - p.dobra * lateral)
      achado.d = lateral
      achado.s = p.s + t
      achado.rumo = p.rumo + p.dobra * t
      return achado
    },
    paralela(s0, s1, d, passo = 1) {
      const quantos = max(1, ceil(abs(s1 - s0) / passo))
      return Array.from({ length: quantos + 1 }, (_, i): Ponto => {
        const s = s0 + ((s1 - s0) * i) / quantos
        return aoLado(s, typeof d === 'number' ? d : d(s))
      })
    },
    trechos(z, margem) {
      const saida: [number, number][] = []
      const [cx, cy, r] = [z.x + z.w / 2, z.y + z.h / 2, hypot(z.w, z.h) / 2 + margem]
      let aberto = -1
      for (let i = 0; i <= ultimo; i += 2) {
        const p = pontos[i]
        const dentro = hypot(p.x - cx, p.y - cy) < r && p.x > z.x - margem && p.x < z.x + z.w + margem && p.y > z.y - margem && p.y < z.y + z.h + margem
        if (dentro && aberto < 0) aberto = i
        if (aberto >= 0 && (!dentro || i + 2 > ultimo)) { saida.push([pontos[max(0, aberto - 2)].s, p.s]); aberto = -1 }
      }
      return saida
    },
  }
}

/** Onde duas linhas se cruzam: a altura em cada uma. */
export function cruzamento(a: Caminho, b: Caminho): { readonly naPrimeira: number; readonly naSegunda: number } {
  let melhor = { naPrimeira: 0, naSegunda: 0 }
  let menor = Infinity
  for (const p of b.pontos) {
    const q = a.perto(p.x, p.y)
    if (abs(q.d) < menor) { menor = abs(q.d); melhor = { naPrimeira: q.s, naSegunda: p.s } }
  }
  return melhor
}

/** O giro que deixa um desenho feito deitado seguindo a linha. */
export const noRumo = (rumo: number): number => ((rumo + PI * 3) % (PI * 2)) - PI
