/*
 * O TREEMAP QUADRICULADO EM CASAS INTEIRAS (§2.3; Marson & Musse, 2010, sobre o squarified de Bruls et al.): um
 * retângulo vira cômodos retangulares. As faixas vão pelo lado curto, a partir da ÂNCORA (o lado que dá para a
 * circulação: a primeira faixa encosta nela); dentro da faixa, os cômodos seguem a ordem pedida a partir da âncora.
 * Cada cômodo cabe entre o mínimo e o TETO (que bloqueia), na proporção e com o lado curto até o vazio máximo. É uma
 * busca em profundidade pequena (quantos cômodos na faixa, a espessura para baixo ou para cima) com orçamento de nós:
 * sem saída no orçamento, `null`, e quem chama tenta outra sorte.
 */

/** Um retângulo em casas, no quadro da planta. */
export interface Ret {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

/** O lado do retângulo que dá para a circulação (`x0` = esquerda, `y0` = frente). */
export type Ancora = 'x0' | 'x1' | 'y0' | 'y1'

export interface ItemDoTreemap {
  /** A área que se quer, em casas (pode ser quebrada). */
  readonly alvo: number
  /** O lado curto e o longo mínimos. */
  readonly curto: number
  readonly longo: number
  readonly teto: number
  /** O lado maior sobre o menor, no máximo. */
  readonly proporcao: number
  /** O lado curto, no máximo (o vazio: um cômodo de 9x9 sem móvel é vazio de 9x9). */
  readonly ladoMaximo: number
}

export interface PedidoDoTreemap {
  /** Na ordem: os que têm de encostar na âncora vêm primeiro. */
  readonly itens: readonly ItemDoTreemap[]
  readonly ancora: Ancora | null
  /** Regra a mais por cômodo (o privado encosta na âncora); ausente = aceita tudo. */
  readonly aceita?: (k: number, r: Ret) => boolean
  /**
   * O comprimento mínimo do cômodo `k` ao longo da âncora, na faixa colada a ela (P5.2: o trecho da porta do privado);
   * ausente = nenhum. Sem isto a faixa repartia pela proporção dos alvos (o quarto 5 e o banheiro 2 numa faixa de 7) e
   * o `aceita` recusava o banheiro, sem tentar o 4 e 3.
   */
  readonly naAncora?: (k: number) => number
  readonly sorte: () => number
  /** Nós da busca, no máximo. */
  readonly orcamento?: number
}

const ORCAMENTO_PADRAO = 600
const FOLGA = 1e-9
/** Peso do sorteio na ordem das opções da faixa: mexe sem desfazer o "mais quadrado primeiro". */
const PESO_DA_SORTE = 0.35
/** Quanto cada casa de espessura longe da proporção dos alvos pesa na nota da faixa. */
const PESO_DO_DESVIO = 0.25

export const area = (r: Ret): number => r.w * r.h

/** O cômodo cabe num retângulo de `w` x `h`. */
export function cabeNoRet(it: ItemDoTreemap, w: number, h: number): boolean {
  const a = Math.min(w, h)
  const b = Math.max(w, h)
  return a >= it.curto && b >= it.longo && w * h <= it.teto && b <= a * it.proporcao + FOLGA && a <= it.ladoMaximo
}

/** O comprimento que o cômodo pode ter numa faixa de espessura `t` e comprimento `L`: [menor, maior], ou `null`. */
export function faixaDoComprimento(it: ItemDoTreemap, t: number, L: number): readonly [number, number] | null {
  if (t < it.curto) return null
  const lo = Math.max(1, it.curto, Math.ceil(t / it.proporcao - FOLGA), t >= it.longo ? 1 : it.longo)
  let hi = Math.min(L, Math.floor(t * it.proporcao + FOLGA), Math.floor(it.teto / t))
  if (t > it.ladoMaximo) hi = Math.min(hi, it.ladoMaximo)
  return lo <= hi ? [lo, hi] : null
}

/** Reparte `L` casas entre os cômodos, perto da proporção dos alvos e dentro das faixas; `null` = não dá. */
export function repartir(L: number, alvos: readonly number[], faixas: readonly (readonly [number, number])[]): number[] | null {
  const total = alvos.reduce((s, a) => s + a, 0)
  const ideal = alvos.map((a) => (total > 0 ? (L * a) / total : L / alvos.length))
  const l = ideal.map((p, i) => Math.min(faixas[i][1], Math.max(faixas[i][0], Math.round(p))))
  let diff = L - l.reduce((s, v) => s + v, 0)
  while (diff !== 0) {
    let melhor = -1
    let folga = Number.NEGATIVE_INFINITY
    for (let i = 0; i < l.length; i += 1) {
      const pode = diff > 0 ? l[i] < faixas[i][1] : l[i] > faixas[i][0]
      const quanto = diff > 0 ? ideal[i] - l[i] : l[i] - ideal[i]
      if (pode && quanto > folga) {
        folga = quanto
        melhor = i
      }
    }
    if (melhor < 0) return null
    l[melhor] += diff > 0 ? 1 : -1
    diff += diff > 0 ? -1 : 1
  }
  return l
}

/** Um cômodo no enchimento: as áreas em casas e se ele enche primeiro (P5.2: o quarto). */
export interface ItemDaArea {
  readonly minimo: number
  readonly ideal: number
  readonly teto: number
  readonly primeiro?: boolean
}

/**
 * O fator do ideal de um item no passo `t` do enchimento (P5.2, "a área entra primeiro nos quartos até o ideal, depois
 * na sala"): de 0 a 1 só os `primeiro` saem do mínimo e vão ao ideal; de 1 a 2 os outros vão ao ideal; acima de 2 todos
 * crescem pelo mesmo fator, `t - 1` (o enchimento por igual de antes). Cresce com `t`, então a busca binária vale.
 */
const fatorNoPasso = (i: ItemDaArea, t: number): number => (i.primeiro === true ? (t <= 1 ? t : Math.max(1, t - 1)) : Math.max(0, t - 1))

/**
 * As áreas-alvo de cômodos que têm de somar `areaTotal`: o ideal vezes o fator do passo (`fatorNoPasso`), preso entre o
 * mínimo e o teto. Fora do alcance (acima da soma dos tetos ou abaixo da dos mínimos) dá o extremo.
 */
export function alvosNaArea(itens: readonly ItemDaArea[], areaTotal: number): number[] {
  const com = (t: number): number[] => itens.map((i) => Math.min(i.teto, Math.max(i.minimo, i.ideal * fatorNoPasso(i, t))))
  let lo = 0
  let hi = 66
  for (let passo = 0; passo < 50; passo += 1) {
    const meio = (lo + hi) / 2
    if (com(meio).reduce((s, v) => s + v, 0) < areaTotal) lo = meio
    else hi = meio
  }
  return com(hi)
}

interface Opcao {
  readonly k: number
  readonly t: number
  readonly lens: readonly number[]
  readonly nota: number
}

/** Até quantas casas a espessura da faixa se afasta da proporção dos alvos. */
const DESVIO_DA_ESPESSURA = 3

/** As espessuras de faixa de 1 a `T - 1`, das mais perto de `tStar` às mais longe, até `DESVIO_DA_ESPESSURA`. */
function espessuras(tStar: number, T: number): number[] {
  const saida: number[] = []
  for (let t = Math.max(1, Math.floor(tStar) - DESVIO_DA_ESPESSURA); t <= Math.min(T - 1, Math.ceil(tStar) + DESVIO_DA_ESPESSURA); t += 1) saida.push(t)
  return saida.sort((a, b) => Math.abs(a - tStar) - Math.abs(b - tStar))
}

/** Os cômodos no retângulo, um `Ret` por item na ordem pedida; `null` = sem arrumação no orçamento. */
export function treemap(ret: Ret, pedido: PedidoDoTreemap): Ret[] | null {
  const { itens, ancora, sorte } = pedido
  const aceita = pedido.aceita ?? ((): boolean => true)
  const n = itens.length
  const tetoAte = new Array<number>(n + 1).fill(0)
  const minAte = new Array<number>(n + 1).fill(0)
  const alvoAte = new Array<number>(n + 1).fill(0)
  for (let i = n - 1; i >= 0; i -= 1) {
    tetoAte[i] = tetoAte[i + 1] + itens[i].teto
    minAte[i] = minAte[i + 1] + itens[i].curto * itens[i].longo
    alvoAte[i] = alvoAte[i + 1] + itens[i].alvo
  }
  let nos = pedido.orcamento ?? ORCAMENTO_PADRAO

  const encher = (r: Ret, i0: number): Ret[] | null => {
    nos -= 1
    if (nos < 0) return null
    const resta = n - i0
    const a = area(r)
    if (resta === 0) return a === 0 ? [] : null
    if (a === 0 || a > tetoAte[i0] || a < minAte[i0]) return null
    if (resta === 1) return cabeNoRet(itens[i0], r.w, r.h) && aceita(i0, r) ? [r] : null
    const emColuna = r.w >= r.h
    const L = emColuna ? r.h : r.w
    const T = emColuna ? r.w : r.h
    // A faixa deste passo fica colada à âncora e corre ao longo dela: o comprimento de cada um conta como trecho na âncora.
    const aoLongo = ancora !== null && emColuna === (ancora === 'x0' || ancora === 'x1') && coladaNaAncora(r, ret, ancora)
    const opcoes: Opcao[] = []
    let s = 0
    for (let k = 1; k <= resta; k += 1) {
      s += itens[i0 + k - 1].alvo
      const tStar = (T * s) / alvoAte[i0]
      // A espessura perto da proporção dos alvos, e até `DESVIO_DA_ESPESSURA` casas além: com os tetos, o alvo exato
      // muitas vezes não fecha a região (a sala de 7 casas deixa 1 coluna para a despensa).
      const ts = k === resta ? [T] : espessuras(tStar, T)
      for (const t of ts) {
        const grupo = itens.slice(i0, i0 + k)
        const faixas: (readonly [number, number])[] = []
        for (let j = 0; j < grupo.length; j += 1) {
          const f = faixaDoComprimento(grupo[j], t, L)
          const lo = f === null ? 0 : Math.max(f[0], aoLongo ? (pedido.naAncora?.(i0 + j) ?? 0) : 0)
          if (f === null || lo > f[1]) break
          faixas.push([lo, f[1]])
        }
        if (faixas.length < grupo.length) continue
        const lens = repartir(L, grupo.map((it) => it.alvo), faixas)
        if (lens === null) continue
        const pior = Math.max(...lens.map((l) => Math.max(l, t) / Math.min(l, t)))
        opcoes.push({ k, t, lens, nota: pior + Math.abs(t - tStar) * PESO_DO_DESVIO + sorte() * PESO_DA_SORTE })
      }
    }
    opcoes.sort((p, q) => p.nota - q.nota)
    for (const o of opcoes) {
      const postos = noFaixa(r, o, emColuna, ancora)
      if (postos.some((p, j) => !aceita(i0 + j, p))) continue
      const resto = emColuna
        ? { x: ancora === 'x1' ? r.x : r.x + o.t, y: r.y, w: r.w - o.t, h: r.h }
        : { x: r.x, y: ancora === 'y1' ? r.y : r.y + o.t, w: r.w, h: r.h - o.t }
      const depois = encher(resto, i0 + o.k)
      if (depois !== null) return [...postos, ...depois]
      if (nos < 0) return null
    }
    return null
  }
  return encher(ret, 0)
}

/** O retângulo `r` (o que falta encher) ainda encosta no lado da âncora da região `R`. */
function coladaNaAncora(r: Ret, R: Ret, ancora: Ancora): boolean {
  if (ancora === 'x0') return r.x === R.x
  if (ancora === 'x1') return r.x + r.w === R.x + R.w
  if (ancora === 'y0') return r.y === R.y
  return r.y + r.h === R.y + R.h
}

/** Os retângulos da faixa: a faixa encosta na âncora; dentro dela, o primeiro cômodo fica do lado da âncora. */
function noFaixa(r: Ret, o: Opcao, emColuna: boolean, ancora: Ancora | null): Ret[] {
  const postos: Ret[] = []
  if (emColuna) {
    const x = ancora === 'x1' ? r.x + r.w - o.t : r.x
    let y = ancora === 'y1' ? r.y + r.h : r.y
    for (const l of o.lens) {
      if (ancora === 'y1') y -= l
      postos.push({ x, y, w: o.t, h: l })
      if (ancora !== 'y1') y += l
    }
  } else {
    const y = ancora === 'y1' ? r.y + r.h - o.t : r.y
    let x = ancora === 'x1' ? r.x + r.w : r.x
    for (const l of o.lens) {
      if (ancora === 'x1') x -= l
      postos.push({ x, y, w: l, h: o.t })
      if (ancora !== 'x1') x += l
    }
  }
  return postos
}
