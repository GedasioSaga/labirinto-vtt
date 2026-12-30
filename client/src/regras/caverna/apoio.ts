/**
 * O QUE SUSTENTA UMA PONTE, UMA ESCADA OU UMA RAMPA DA CAVERNA: chão firme nas duas pontas e nada no meio do caminho. Medido na malha
 * de altura, a mesma que segura o passo. Vale para a prévia, para o que se grava e para o que já está no mapa: nenhuma fica com a ponta no ar. Pura.
 */
import type { LigacaoDaCaverna, TipoDeLigacao } from '../../types/mapa/caverna'
import { comprimento, mistura, type Ponto } from '../cidade/contas'
import type { MalhaDoRelevo } from '../relevo/malha'

export interface RegraDaLigacao {
  readonly nome: string
  /** O comprimento, em quadrados. */
  readonly min: number
  readonly max: number
  readonly largura: number
  /** Quantos níveis ela vence, no mínimo e no máximo. */
  readonly desnivel: readonly [number, number]
}

export const LIGACOES: Readonly<Record<TipoDeLigacao, RegraDaLigacao>> = {
  tabua: { nome: 'Tábua', min: 1, max: 6, largura: 0.9, desnivel: [0, 1] },
  madeira: { nome: 'Ponte de madeira', min: 1, max: 28, largura: 1.5, desnivel: [0, 1] },
  pedra: { nome: 'Ponte de pedra', min: 1, max: 24, largura: 2, desnivel: [0, 1] },
  corda: { nome: 'Ponte de corda', min: 2, max: 28, largura: 1.2, desnivel: [0, 1] },
  escada: { nome: 'Escada', min: 1, max: 9, largura: 1.2, desnivel: [1, 3] },
  rampa: { nome: 'Rampa', min: 2, max: 14, largura: 2, desnivel: [1, 3] },
}
export const TIPOS_DE_LIGACAO: readonly TipoDeLigacao[] = ['tabua', 'madeira', 'pedra', 'corda', 'escada', 'rampa']
export const LARGURA_DA_LIGACAO = { min: 0.8, max: 4, passo: 0.1 } as const

export const sobeOChao = (que: TipoDeLigacao): boolean => que === 'escada' || que === 'rampa'

/** Quadrados de comprimento por 1 de altura: mais íngreme que isto, o primeiro degrau já seria parede. */
const INGREME = 0.75
/** A diferença que ainda é o mesmo chão. */
const MESMO_CHAO = 0.6

export type RecusaDaLigacao = 'comeco' | 'fim' | 'curta' | 'comprida' | 'mesmaAltura' | 'alturas' | 'rocha' | 'alto' | 'buraco' | 'semVao'

/** A mesma ligação nos quadrados da malha, que pode ter outro quadriculado. */
export const ligacaoNaMalha = <L extends Pick<LigacaoDaCaverna, 'a' | 'b' | 'largura'>>(l: L, escala: number): L =>
  escala === 1 ? l : { ...l, a: [l.a[0] * escala, l.a[1] * escala], b: [l.b[0] * escala, l.b[1] * escala], largura: l.largura * escala }

const NA_BEIRA: readonly number[] = [-0.5, 0, 0.5]

const celula = ({ L, A }: MalhaDoRelevo, x: number, y: number): number => {
  const [i, j] = [Math.floor(x * 2), Math.floor(y * 2)]
  return i < 0 || j < 0 || i >= L || j >= A ? -1 : j * L + i
}

/** A altura do chão firme neste ponto: o mesmo em volta dele, sem pedra em pé, rocha nem abismo. `null` = não apoia nada. */
export function chaoFirme(M: MalhaDoRelevo, [x, y]: Ponto): number | null {
  const meio = celula(M, x, y)
  if (meio < 0) return null
  const h = M.H[meio]
  for (const v of NA_BEIRA) {
    for (const u of NA_BEIRA) {
      const q = celula(M, x + u, y + v)
      if (q < 0 || M.H[q] !== h || (M.face[q] === 1 && M.pass[q] === 0) || (M.caverna !== undefined && (M.caverna.rocha[q] !== 0 || M.caverna.abismo[q] === 1))) return null
    }
  }
  return h
}

/** As alturas das duas pontas, ou por que ela não se sustenta. */
export function medirLigacao(M: MalhaDoRelevo, { que, a, b, largura }: Pick<LigacaoDaCaverna, 'que' | 'a' | 'b' | 'largura'>): { readonly za: number; readonly zb: number } | RecusaDaLigacao {
  const regra = LIGACOES[que]
  const [za, zb] = [chaoFirme(M, a), chaoFirme(M, b)]
  if (za === null) return 'comeco'
  if (zb === null) return 'fim'
  const total = comprimento(b[0] - a[0], b[1] - a[1])
  const [baixo, alto] = [Math.min(za, zb), Math.max(za, zb)]
  if (total < regra.min - 1e-6) return 'curta'
  if (total > regra.max + 0.5) return 'comprida'
  const nivel = M.caverna?.degrau ?? 1
  if (sobeOChao(que) && alto - baixo < MESMO_CHAO) return 'mesmaAltura'
  if (alto - baixo > regra.desnivel[1] * nivel) return 'alturas'
  if (sobeOChao(que) && total < (alto - baixo) * INGREME) return 'curta'
  let vao = alto - baixo >= MESMO_CHAO
  for (let s = 0.5; s < total - 0.5; s += 0.25) {
    const q = celula(M, mistura(a[0], b[0], s / total), mistura(a[1], b[1], s / total))
    if (q < 0 || (M.caverna?.rocha[q] ?? 0) !== 0) return 'rocha'
    if (M.H[q] > alto + MESMO_CHAO) return 'alto'
    vao ||= M.H[q] < mistura(za, zb, s / total) - MESMO_CHAO
  }
  // A rampa e a escada assentam no chão: nem o lado delas pode ficar por cima de um buraco.
  if (sobeOChao(que) && passaPorBuraco(M, a, b, largura, baixo - MESMO_CHAO)) return 'buraco'
  return vao ? { za, zb } : 'semVao'
}

/** Há chão mais baixo que `fundo` debaixo do piso, de um lado ao outro dele? */
function passaPorBuraco(M: MalhaDoRelevo, a: Ponto, b: Ponto, largura: number, fundo: number): boolean {
  const total = comprimento(b[0] - a[0], b[1] - a[1]) || 1
  const [ux, uy] = [(b[0] - a[0]) / total, (b[1] - a[1]) / total]
  const lados = Math.ceil(largura * 4)
  for (let s = 0; s <= total; s += 0.25) {
    for (let n = 0; n <= lados; n += 1) {
      const v = (n / lados - 0.5) * (largura + 0.1)
      const q = celula(M, a[0] + ux * s - uy * v, a[1] + uy * s + ux * v)
      if (q >= 0 && M.H[q] < fundo) return true
    }
  }
  return false
}

/** O recado de quem tentou pôr. `total` = o comprimento pedido. */
export function dizerARecusa(que: TipoDeLigacao, recusa: RecusaDaLigacao, total: number): string {
  const { nome, max } = LIGACOES[que]
  switch (recusa) {
    case 'comeco': return 'O começo precisa de chão firme por perto.'
    case 'fim': return 'A outra ponta precisa de chão firme por perto.'
    case 'curta': return `${nome}: puxe um pouco mais.`
    case 'comprida': return `${nome} vai até ${max} quadrados. Esta teria ${Math.round(total)}.`
    case 'mesmaAltura': return `As duas pontas estão na mesma altura. ${nome} liga alturas diferentes.`
    case 'alturas': return sobeOChao(que) ? 'As pontas estão em alturas muito diferentes.' : 'As pontas estão em alturas muito diferentes. Use escada ou rampa.'
    case 'rocha': return 'Tem rocha no meio do caminho.'
    case 'alto': return 'Tem um chão mais alto no meio do caminho.'
    case 'buraco': return 'Tem um buraco no meio do caminho. Use uma ponte.'
    case 'semVao': return `${nome}: não há vão nem degrau aqui para atravessar.`
  }
}
