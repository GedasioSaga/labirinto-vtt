/**
 * OS FUNDOS PINTADOS DE UM MAPA INTEIRO (27/12/2026): primeiro um PLANO (por onde o rio passa, onde é mata, onde é campo), e
 * depois `pintarRegiao` desenha qualquer pedaço dele, sempre igual, porque tudo sai da posição. Nada repete. Quem guarda os
 * pedaços e os põe na tela é `pixi/fundo/fundoPintado.ts`.
 *
 * Aqui mora o que os planos dividem: o contrato e o ruído por posição. Puro, menos a pintura no canvas.
 */
import { sorteio, type Ctx } from '../pincel'

const { ceil, floor, imul, max, min } = Math

export interface Caixa {
  readonly x: number
  readonly y: number
  readonly w: number
  readonly h: number
}

/** Quanto do lampião aceso: 0 de dia, um pouco à tarde, tudo à noite. */
export type LuzAcesa = number

export interface PlanoPintado {
  /** Quanto o desenho passa da borda do mapa, em casas: é o que se vê em volta com o zoom longe. */
  readonly folga: number
  /** Pinta a caixa `z`, em casas; `x` já vem na escala (1 unidade = 1 casa), com `res` pontos por casa. */
  pintarRegiao(x: Ctx, res: number, z: Caixa): Promise<void>
  /** As luzes, por cima da hora. Só quem tem lampião. */
  acender?(x: Ctx, z: Caixa, quanto: LuzAcesa): void
}

/** O que uma tela de 1920 px de largura mostra com o zoom mais longe (10%) e casas de 50 px. */
const CASAS_QUE_A_TELA_ALCANCA = 400

/**
 * Quanto o desenho passa da borda, em casas dele, para a imagem espelhada nunca aparecer com o mapa enquadrado: meio mapa de
 * cada lado, e num mapa pequeno o bastante para o zoom mais longe. O "Tamanho" encolhe o desenho: a 46% (a Altura "Alta"), as
 * 400 casas do mapa que a tela alcança são 870 do desenho. Mais que isso borraria a imagem de longe.
 */
export const folgaDoPlano = (lado: number, tamanho: number): number => ceil(max(lado * 2, (CASAS_QUE_A_TELA_ALCANCA * 100) / min(100, max(1, tamanho))) / 2 - lado / 2)

/** Os pontos medidos por lado: acima disto a grade abre o passo. As quatro tabelas de um mapa gigante pediriam 144 MB. */
const PONTOS_DA_GRADE = 800

/** A grade em que um plano mede o terreno, para um desenho de `total` casas de lado: o passo dela, em casas, e os pontos por lado, com um de sobra antes e dois depois. */
export function gradeDoCampo(total: number): { readonly passo: number; readonly n: number } {
  const passo = max(1, total / PONTOS_DA_GRADE)
  return { passo, n: ceil(total / passo) + 3 }
}

/** `lado` = casas do desenho, no quadrado que cobre o mapa; `tamanho` = o "Tamanho" do painel, que diz quanto dele a tela alcança. */
export type CriarPlano = (lado: number, cor: string, tamanho: number) => Promise<PlanoPintado>

const tabela = ((): Float32Array => {
  const r = sorteio(4021)
  return Float32Array.from({ length: 65536 }, () => r())
})()
const naTabela = (i: number, j: number, s: number): number => tabela[(imul(i, 7919) ^ imul(j, 104729) ^ imul(s + 1, 15485863) ^ (imul(i, 7919) >>> 11)) & 65535]

export function ruido(x: number, y: number, s: number): number {
  const xi = floor(x)
  const yi = floor(y)
  let fx = x - xi
  let fy = y - yi
  fx = fx * fx * (3 - 2 * fx)
  fy = fy * fy * (3 - 2 * fy)
  const a = naTabela(xi, yi, s) * (1 - fx) + naTabela(xi + 1, yi, s) * fx
  const b = naTabela(xi, yi + 1, s) * (1 - fx) + naTabela(xi + 1, yi + 1, s) * fx
  return a * (1 - fy) + b * fy
}

/** Oitavas giradas entre si: some a grade do ruído. */
export function fbm(x: number, y: number, oitavas: number, s: number): number {
  let v = 0
  let p = 0.5
  let t = 0
  for (let o = 0; o < oitavas; o += 1) {
    v += ruido(x, y, s + o) * p
    t += p
    p *= 0.5
    const nx = x * 1.62 + y * 1.18 + 17.3
    y = y * 1.62 - x * 1.18 + 9.1
    x = nx
  }
  return v / t
}

/** Um número de 0 a 1 para a casa (i, j) no assunto `s`: o mesmo em qualquer pedaço que a pinte. */
export const sorte = (i: number, j: number, s: number): number => naTabela(i * 3 + 7, j * 5 - 3, s + 60)

export const naCaixa = (a: number, b: number, folga: number, z: Caixa): boolean => a > z.x - folga && a < z.x + z.w + folga && b > z.y - folga && b < z.y + z.h + folga
