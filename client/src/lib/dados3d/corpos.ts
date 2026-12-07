/**
 * DADOS 3D, o que vai à mesa: de cada dado (lados + valor que VEIO do host), os corpos que o mostram.
 * O d10 mostra 0 no 10; o d100 é dezena + unidade ("00" + "0" = 100, "30" + "7" = 37). Nada é sorteado aqui.
 * Porte de dados-3d.html:1840-1893 (corposDoDado, valorLido, a parte de planejarRolagem que monta a mesa).
 */
import { D10, D10_DEZENA, D12, D20, D4, D6, D8, leituraDoSolido, type Solido } from './solidos'
import type { Quaternio } from './vetores'

/** Os dados que a mesa sabe mostrar. */
export const LADOS_DOS_DADOS = [4, 6, 8, 10, 12, 20, 100] as const // as const: só congela a lista em tupla literal (o tipo LadosDoDado sai dela), como o DICE_SIDES de lib/dice.ts
export type LadosDoDado = (typeof LADOS_DOS_DADOS)[number]

/** Acima disto, a mesa mostra os primeiros e a conta soma todos (o resto vira "+N"). */
export const MAX_NA_MESA = 12

/** Um dado como o host mandou: o tipo e a face que saiu. */
export interface DadoPedido {
  lados: LadosDoDado
  valor: number
}

/** Um sólido na mesa e o número que ele tem de mostrar ao parar. */
export interface Corpo {
  solido: Solido
  alvo: number
}

const SOLIDO_POR_LADOS: Readonly<Record<Exclude<LadosDoDado, 10 | 100>, Solido>> = { 4: D4, 6: D6, 8: D8, 12: D12, 20: D20 }

export function ehLadosDoDado(lados: number): lados is LadosDoDado {
  return LADOS_DOS_DADOS.some((l) => l === lados)
}

/** O valor cabe no dado: inteiro de 1 aos lados. */
export function valorDoDadoValido(lados: LadosDoDado, valor: number): boolean {
  return Number.isInteger(valor) && valor >= 1 && valor <= lados
}

/** Os corpos que mostram `valor` num dado de `lados`. Valor fora do dado é erro de quem chamou (RangeError). */
export function corposDoDado(lados: LadosDoDado, valor: number): Corpo[] {
  if (!valorDoDadoValido(lados, valor)) throw new RangeError(`dados3d: ${valor} não sai num d${lados}`)
  if (lados === 100) return [{ solido: D10_DEZENA, alvo: Math.floor((valor % 100) / 10) }, { solido: D10, alvo: valor % 10 }]
  if (lados === 10) return [{ solido: D10, alvo: valor % 10 }]
  return [{ solido: SOLIDO_POR_LADOS[lados], alvo: valor }]
}

/** O valor de um dado pela leitura dos corpos dele (na ordem de `corposDoDado`). */
export function valorLido(lados: LadosDoDado, leituras: readonly number[]): number {
  if (lados === 100) {
    const v = leituras[0] * 10 + leituras[1]
    return v === 0 ? 100 : v
  }
  if (lados === 10) return leituras[0] === 0 ? 10 : leituras[0]
  return leituras[0]
}

export interface PlanoDaMesa {
  corpos: Corpo[]
  /** Os índices dos corpos de cada dado visível (o d100 tem dois). */
  grupos: number[][]
  /** Os dados que cabem na mesa, na ordem pedida. */
  visiveis: DadoPedido[]
  /** Os que não cabem: a tela diz "+N" e a conta soma todos. */
  ocultos: DadoPedido[]
}

/** Monta a mesa com os valores dados, na ordem, até `max` corpos (o d100 conta 2). */
export function planoDosValores(dados: readonly DadoPedido[], max = MAX_NA_MESA): PlanoDaMesa {
  const corpos: Corpo[] = []
  const grupos: number[][] = []
  let cabem = 0
  for (const dado of dados) {
    const novos = corposDoDado(dado.lados, dado.valor)
    if (corpos.length + novos.length > max) break
    grupos.push(novos.map((_, k) => corpos.length + k))
    corpos.push(...novos)
    cabem += 1
  }
  return { corpos, grupos, visiveis: dados.slice(0, cabem), ocultos: dados.slice(cabem) }
}

/** O que cada dado visível mostra numa pose (pela leitura dos sólidos, não pelo pedido): a prova das faces. */
export function leiturasDosDados(plano: PlanoDaMesa, poses: readonly { q: Quaternio }[]): number[] {
  return plano.visiveis.map((dado, i) => valorLido(dado.lados, plano.grupos[i].map((c) => leituraDoSolido(plano.corpos[c].solido, poses[c].q))))
}
