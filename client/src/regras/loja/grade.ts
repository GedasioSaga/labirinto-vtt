/**
 * ONDE CADA COISA FICA NA VITRINE. Quanto menos coisa, maior cada uma; a que está em destaque ocupa quatro lugares, no meio das duas
 * primeiras tábuas. As duas telas usam a mesma conta, então o mestre arruma exatamente o que ela vai ver.
 */

/** Largura e altura úteis da vitrine, na régua do palco. */
export const VITRINE = { w: 1500, h: 592 }
/** Um nicho mais largo que isto, em alturas, só deixa vazio dos lados. */
const LARGO_MAX = 1.16
const DESTAQUES_MAX = 3
/** Fileira mais baixa que isto só tem lugar para o preço; o nome aparece ao passar o mouse. */
const ALTO_DE_DUAS_LINHAS = 165

export interface LugarNaVitrine {
  /** Contado do meio da vitrine. */
  x: number
  /** Contado do alto dela. */
  y: number
  w: number
  h: number
  grande?: true
}

export interface GradeDaVitrine {
  linhas: number
  altura: number
  comNome: boolean
  tabua: number
  lugares: LugarNaVitrine[]
}

/** A letra da plaqueta, na régua do palco. `k`: quantos pontos da tela valem um do palco; por menor que a loja apareça, dá para ler. */
export const letras = (k: number): { nome: number; preco: number } => ({ nome: Math.max(17, 11 / k), preco: Math.max(20, 13 / k) })

/** A tábua embaixo de cada fileira, com a altura que a plaqueta pede. */
export function plaqueta(alto: number, k: number): { comNome: boolean; tabua: number } {
  const { nome, preco } = letras(k)
  const comNome = alto >= ALTO_DE_DUAS_LINHAS
  return { comNome, tabua: Math.round((comNome ? nome * 1.2 : 0) + preco * 1.2 + 9) }
}

function tentar(linhas: number, soltos: number, destaques: number, k: number): { linhas: number; colunas: number; w: number; h: number; nota: number } {
  const { w: W, h: H } = VITRINE
  let colunas = Math.max(1, Math.ceil((soltos + destaques * 4) / linhas), destaques * 2 + (soltos > 0 ? 2 : 0))
  // Com destaque no meio, sobra lugar igual dos dois lados.
  if (destaques > 0 && (colunas - destaques * 2) % 2 !== 0) colunas++
  const h = H / linhas
  const w = Math.min(W / colunas, h * LARGO_MAX)
  return { linhas, colunas, w, h, nota: Math.min(w * 0.94, h - plaqueta(h, k).tabua) }
}

/** `destaca`: para cada coisa, na ordem, se está em destaque. Devolve as tábuas e um lugar por coisa. `escala`: a mesma de `letras`. */
export function grade(destaca: readonly boolean[], escala = 1): GradeDaVitrine {
  const n = destaca.length
  // Uma ou duas coisas sozinhas merecem o lugar grande.
  const grandes = new Set(n <= 2 ? destaca.map((_, i) => i) : destaca.flatMap((d, i) => (d ? [i] : [])).slice(0, DESTAQUES_MAX))
  const d = grandes.size
  const soltos = n - d
  const g = [2, 3, 4, 5, 6].map((linhas) => tentar(linhas, soltos, d, escala)).reduce((a, b) => (b.nota > a.nota ? b : a))
  let resta = soltos
  const quantos = Array.from({ length: g.linhas }, (_, l) => {
    const k = Math.min(g.colunas - (l < 2 ? d * 2 : 0), resta)
    resta -= k
    return k
  })
  const meio = d * g.w * 2
  const lugares: LugarNaVitrine[] = []
  for (let l = 0; l < g.linhas; l++) {
    const k = quantos[l]
    const vao = l < 2 ? meio : 0
    // Os da esquerda e os da direita do destaque; sem destaque, a fila inteira no meio.
    const daEsquerda = vao > 0 ? Math.ceil(k / 2) : k
    for (let i = 0; i < k; i++) {
      const lado = vao === 0 ? (i - k / 2) * g.w : i < daEsquerda ? -vao / 2 - (daEsquerda - i) * g.w : vao / 2 + (i - daEsquerda) * g.w
      lugares.push({ x: lado, y: l * g.h, w: g.w, h: g.h })
    }
  }
  let s = 0
  let k = 0
  // Só coisa grande na página: a tábua do meio passaria por trás delas, então a vitrine fica com um vão só.
  const movel = soltos === 0 ? { linhas: 1, altura: VITRINE.h } : { linhas: g.linhas, altura: g.h }
  return {
    ...movel,
    ...plaqueta(g.h, escala),
    lugares: destaca.map((_, i) => (grandes.has(i) ? { x: -meio / 2 + k++ * g.w * 2, y: 0, w: g.w * 2, h: g.h * 2, grande: true } : lugares[s++])),
  }
}

/** As páginas de uma lista: quantas são, e o que há na que se pede. */
export function pagina<T>(lista: readonly T[], qual: number, porPagina: number): { quantas: number; vale: number; coisas: T[] } {
  const quantas = Math.max(1, Math.ceil(lista.length / porPagina))
  const vale = Math.min(Math.max(0, qual), quantas - 1)
  return { quantas, vale, coisas: lista.slice(vale * porPagina, (vale + 1) * porPagina) }
}
