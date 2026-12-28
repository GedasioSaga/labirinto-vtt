/**
 * A CONTA DO GOLPE na mira: a base com os multiplicadores (a concentração, a Surpresa, os extras da técnica) e, depois, o que
 * chega no alvo com os cortes dele (`cortesNaMira.ts`), cada uma com a frase dela. Saiu de `dadosDoMenu.ts` no B33: a Mesa da
 * batalha, na janela dela, refaz a conta quando o mestre mexe no dano. Por isso daqui não se importa ficha nem técnica.
 */

import { anulaTudo } from '../../../lib/batalha/anulaODano'
import { dividirDano } from '../../../lib/batalha/area'
import { CARGA_MAX, MULTIPLICADOR_DA_CARGA, MULTIPLICADOR_DA_SURPRESA } from '../../../lib/batalha/combate'
import { danoQueChega } from '../../../lib/batalha/reacao'
import { danoPelosCortes } from '../../../regras/batalha/cortesDoDano'
import type { CortesNaMira } from './cortesNaMira'
import { formatarNumero } from './textos'
import type { GolpeNaTela } from './tipos'

/** Um extra na conta da mira: o "× N" e o "+N" (o `soma`, somado à base antes de multiplicar, como no host). */
export interface ExtraNaConta {
  nome: string
  vezes: number
  soma?: number
}

/** B33: o golpe que se divide: até quantos alvos, e se é só a base, antes das somas e dos multiplicadores (senão, a conta inteira). */
export interface DivisaoDoGolpe {
  teto: number
  aBase?: true
}

/** A divisão deste golpe entre `entre` alvos. */
export type DivisaoNaConta = DivisaoDoGolpe & { entre: number }

/** Como o golpe se divide; `undefined` = cada alvo toma inteiro. */
export function divisaoDoGolpe({ divide, divideABase }: Pick<GolpeNaTela, 'divide' | 'divideABase'>): DivisaoDoGolpe | undefined {
  return divide === undefined ? undefined : { teto: divide, ...(divideABase === undefined ? {} : { aBase: divideABase }) }
}

/**
 * O dano que chega e a conta ao lado: "205 × 2 concentração × 1,5 Surpresa = 615".
 * Construtor C1: `extras` (os multiplicadores da técnica montada) entram depois
 * da Surpresa, na ordem: "100 × 1,5 Surpresa × 3 furtivo = 450". L4 (SOS 3): o "+N" de
 * cada extra soma na base antes de tudo: "(100 + 20 Peso) × 2 Execução = 240".
 * B33: `divisao` = o golpe se divide entre os marcados: "71 × 1,5 Surpresa ÷ 3 = 35", ou só a base: "71 ÷ 3 = 23 · 23 × 1,5
 * Surpresa = 34". Acima do teto o golpe não sai (a mira pede para desmarcar): a conta fica inteira.
 */
export function contaDoGolpe(base: number, carga: number, surpresa: boolean, extras?: readonly ExtraNaConta[], divisao?: DivisaoNaConta): { valor: number; conta: string } {
  const entre = divisao === undefined || divisao.entre > divisao.teto ? 1 : Math.max(1, divisao.entre)
  if (divisao?.aBase === true && entre > 1) {
    const cada = dividirDano(base, entre, divisao.teto) ?? base
    const depois = contaDoGolpe(cada, carga, surpresa, extras)
    const daBase = `${formatarNumero(base)} ÷ ${entre} = ${formatarNumero(cada)}`
    return { valor: depois.valor, conta: depois.conta === formatarNumero(cada) ? daBase : `${daBase} · ${depois.conta}` }
  }
  const somas = (extras ?? []).filter((extra) => extra.soma !== undefined && extra.soma > 0)
  const comSoma = somas.reduce((total, extra) => total + (extra.soma ?? 0), base)
  const valor = danoQueChega(comSoma, carga, surpresa, { extras: (extras ?? []).map((extra) => extra.vezes), dividirPor: entre })
  const partes = [somas.length === 0 ? formatarNumero(base) : `(${[formatarNumero(base), ...somas.map((extra) => `${formatarNumero(extra.soma ?? 0)} ${extra.nome}`)].join(' + ')})`]
  const vezes = MULTIPLICADOR_DA_CARGA[Math.min(CARGA_MAX, Math.max(0, carga))] ?? 1
  if (vezes !== 1) partes.push(`${formatarNumero(vezes)} concentração`)
  if (surpresa) partes.push(`${formatarNumero(MULTIPLICADOR_DA_SURPRESA)} Surpresa`)
  for (const extra of extras ?? []) if (extra.vezes !== 1 || extra.soma === undefined) partes.push(`${formatarNumero(extra.vezes)} ${extra.nome}`)
  const inteira = `${partes.join(' × ')}${entre > 1 ? ` ÷ ${entre}` : ''}`
  return { valor, conta: partes.length === 1 && somas.length === 0 && entre === 1 ? formatarNumero(valor) : `${inteira} = ${formatarNumero(valor)}` }
}

/** "− 20% Resiliente", "+ 10 Agarrado". */
const parteDaConta = (nome: string, valor: number, unidade: '' | '%'): string => `${valor < 0 ? '−' : '+'} ${formatarNumero(Math.abs(valor))}${unidade} ${nome}`

/**
 * "chega 40 × 2 Marcado − 50% Guardado − 10 Corpo de Névoa − 20% Resiliente + 10 Agarrado = 34", na ordem da conta. Com
 * multiplicador ou divisão, a conta dele vem antes ("chega 205 × 2 concentração = 410 · 410 − 20% Resiliente = 328"). `conta` =
 * o que `contaDoGolpe` devolve.
 */
export function textoDoQueChega(conta: { valor: number; conta: string }, cortes: CortesNaMira | null): string {
  if (cortes === null || conta.valor <= 0) return `chega ${conta.conta}`
  if ('incerta' in cortes) return `${cortes.incerta}: pode mudar o dano`
  const { marca, guarda, anula, reducoes, acrescimos } = cortes
  if (anula !== undefined && anulaTudo(anula.corte)) return `${anula.nome}: chega 0`
  const base = formatarNumero(conta.valor)
  const doAnula = anula?.corte === undefined ? [] : ['menos' in anula.corte ? parteDaConta(anula.nome, -anula.corte.menos, '') : parteDaConta(anula.nome, -anula.corte.porcento, '%')]
  const daMarca = marca === undefined ? [] : [`× ${formatarNumero(marca.vezes)} ${marca.nome}`]
  const daGuarda = guarda === undefined ? [] : [parteDaConta(guarda.nome, -guarda.porcento, '%')]
  const partes = [base, ...daMarca, ...daGuarda, ...doAnula, ...reducoes.map(({ nome, porcento }) => parteDaConta(nome, -porcento, '%')), ...acrescimos.map(({ nome, valor }) => parteDaConta(nome, valor, ''))]
  return `chega ${conta.conta === base ? '' : `${conta.conta} · `}${partes.join(' ')} = ${formatarNumero(danoPelosCortes(conta.valor, cortes))}`
}
