/**
 * A CONTA DO GOLPE na mira: a base com os multiplicadores (a concentração, a Surpresa, os extras da técnica) e, depois, o que
 * chega no alvo com os cortes dele (`cortesNaMira.ts`), cada uma com a frase dela. Saiu de `dadosDoMenu.ts` no B33: a Mesa da
 * batalha, na janela dela, refaz a conta quando o mestre mexe no dano. Por isso daqui não se importa ficha nem técnica.
 */

import { anulaTudo } from '../../../lib/batalha/anulaODano'
import { CARGA_MAX, MULTIPLICADOR_DA_CARGA, MULTIPLICADOR_DA_SURPRESA } from '../../../lib/batalha/combate'
import { danoQueChega } from '../../../lib/batalha/reacao'
import { danoPelosCortes } from '../../../regras/batalha/cortesDoDano'
import type { CortesNaMira } from './cortesNaMira'
import { formatarNumero } from './textos'

/** Um extra na conta da mira: o "× N" e o "+N" (o `soma`, somado à base antes de multiplicar, como no host). */
export interface ExtraNaConta {
  nome: string
  vezes: number
  soma?: number
}

/**
 * O dano que chega e a conta ao lado: "205 × 2 concentração × 1,5 Surpresa = 615".
 * Construtor C1: `extras` (os multiplicadores da técnica montada) entram depois
 * da Surpresa, na ordem: "100 × 1,5 Surpresa × 3 furtivo = 450". L4 (SOS 3): o "+N" de
 * cada extra soma na base antes de tudo: "(100 + 20 Peso) × 2 Execução = 240".
 */
export function contaDoGolpe(base: number, carga: number, surpresa: boolean, extras?: readonly ExtraNaConta[]): { valor: number; conta: string } {
  const somas = (extras ?? []).filter((extra) => extra.soma !== undefined && extra.soma > 0)
  const comSoma = somas.reduce((total, extra) => total + (extra.soma ?? 0), base)
  const valor = danoQueChega(comSoma, carga, surpresa, extras === undefined ? undefined : { extras: extras.map((extra) => extra.vezes) })
  const partes = [somas.length === 0 ? formatarNumero(base) : `(${[formatarNumero(base), ...somas.map((extra) => `${formatarNumero(extra.soma ?? 0)} ${extra.nome}`)].join(' + ')})`]
  const vezes = MULTIPLICADOR_DA_CARGA[Math.min(CARGA_MAX, Math.max(0, carga))] ?? 1
  if (vezes !== 1) partes.push(`${formatarNumero(vezes)} concentração`)
  if (surpresa) partes.push(`${formatarNumero(MULTIPLICADOR_DA_SURPRESA)} Surpresa`)
  for (const extra of extras ?? []) if (extra.vezes !== 1 || extra.soma === undefined) partes.push(`${formatarNumero(extra.vezes)} ${extra.nome}`)
  return { valor, conta: partes.length === 1 && somas.length === 0 ? formatarNumero(valor) : `${partes.join(' × ')} = ${formatarNumero(valor)}` }
}

/** "− 20% Resiliente", "+ 10 Agarrado". */
const parteDaConta = (nome: string, valor: number, unidade: '' | '%'): string => `${valor < 0 ? '−' : '+'} ${formatarNumero(Math.abs(valor))}${unidade} ${nome}`

/**
 * "chega 30 − 10 Corpo de Névoa − 20% Resiliente + 10 Agarrado = 26", na ordem da conta. Com multiplicador, a conta dele vem
 * antes ("chega 205 × 2 concentração = 410 · 410 − 20% Resiliente = 328"). `conta` = o que `contaDoGolpe` devolve.
 */
export function textoDoQueChega(conta: { valor: number; conta: string }, cortes: CortesNaMira | null): string {
  if (cortes === null || conta.valor <= 0) return `chega ${conta.conta}`
  if ('incerta' in cortes) return `${cortes.incerta}: pode mudar o dano`
  const { anula, reducoes, acrescimos } = cortes
  if (anula !== undefined && anulaTudo(anula.corte)) return `${anula.nome}: chega 0`
  const base = formatarNumero(conta.valor)
  const doAnula = anula?.corte === undefined ? [] : ['menos' in anula.corte ? parteDaConta(anula.nome, -anula.corte.menos, '') : parteDaConta(anula.nome, -anula.corte.porcento, '%')]
  const partes = [base, ...doAnula, ...reducoes.map(({ nome, porcento }) => parteDaConta(nome, -porcento, '%')), ...acrescimos.map(({ nome, valor }) => parteDaConta(nome, valor, ''))]
  return `chega ${conta.conta === base ? '' : `${conta.conta} · `}${partes.join(' ')} = ${formatarNumero(danoPelosCortes(conta.valor, cortes))}`
}
