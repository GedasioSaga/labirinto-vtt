/**
 * O QUE O MESTRE MUDOU NUMA PESSOA DO CENSO (Construtor de cidade, parte D): o nome, a idade, o ofício, o jeito, as horas e a anotação.
 * Mora em `Cidade.mudados`, na campanha, e `pessoaDoCenso` o põe por cima do que a conta dá. O leitor e quem grava passam pelo mesmo
 * `mudadoLimpo`. Leve de propósito: o leitor importa daqui.
 */
import { type Cidade, LETRAS_DA_PESSOA, type MudadoNoCenso, TETO_DE_CONSULTADOS } from '../../types/populacao'
import type { EnderecoDaPessoa } from './censo'

/** O que muda numa pessoa; ausente = fica, `null` ou texto vazio = volta ao que a conta dá. */
export type MudancaDaPessoa = { [K in keyof Omit<MudadoNoCenso, 'zona' | 'n'>]?: MudadoNoCenso[K] | null }

/** Os números e os textos que o mestre pode escrever, presos como o leitor prende. */
const IDADE_MAXIMA = 120
const [HORA_MINIMA, HORA_MAXIMA] = [-12, 48]
const preso = (v: number, min: number, max: number): number => Math.min(max, Math.max(min, Math.round(v)))

/** Um mudado só com os campos bons; `null` = nada sobrou, e a pessoa volta a ser a da conta. */
export function mudadoLimpo({ zona, n, ...campos }: EnderecoDaPessoa & MudancaDaPessoa): MudadoNoCenso | null {
  const m: MudadoNoCenso = { zona, n }
  for (const campo of ['nome', 'oficio', 'traco', 'nota'] as const) { // as const: os quatro campos de texto
    const texto = campos[campo]
    if (typeof texto === 'string' && texto.trim() !== '') m[campo] = texto.slice(0, LETRAS_DA_PESSOA[campo])
  }
  if (typeof campos.dela === 'boolean') m.dela = campos.dela
  if (typeof campos.idade === 'number' && Number.isFinite(campos.idade)) m.idade = preso(campos.idade, 0, IDADE_MAXIMA)
  for (const campo of ['sai', 'volta'] as const) { // as const: as duas horas
    const hora = campos[campo]
    if (typeof hora === 'number' && Number.isFinite(hora)) m[campo] = preso(hora, HORA_MINIMA, HORA_MAXIMA)
  }
  return Object.keys(m).length > 2 ? m : null
}

/** A cidade com a pessoa mudada à mão. A MESMA cidade = a zona ou o número não existe, o teto, ou nada mudou. */
export function mudarPessoaDaCidade(cidade: Cidade, endereco: EnderecoDaPessoa, mudanca: MudancaDaPessoa): Cidade {
  const zona = cidade.zonas.find((z) => z.id === endereco.zona)
  if (zona === undefined || !Number.isInteger(endereco.n) || endereco.n < 0 || endereco.n >= zona.moradores) return cidade
  const eram = cidade.mudados ?? []
  const antes = eram.find((m) => m.zona === endereco.zona && m.n === endereco.n)
  const depois = mudadoLimpo({ ...antes, ...mudanca, zona: endereco.zona, n: endereco.n })
  if (JSON.stringify(depois) === JSON.stringify(antes ?? null) || (antes === undefined && eram.length >= TETO_DE_CONSULTADOS)) return cidade
  const outros = eram.filter((m) => m !== antes)
  const { mudados: _eram, ...resto } = cidade
  const mudados = depois === null ? outros : [...outros, depois]
  return mudados.length === 0 ? resto : { ...resto, mudados }
}

/** Quem tem de continuar na casa em que mora: quem o grupo já conhece e quem o mestre mudou à mão. */
export const conhecidosDaZona = ({ consultados, mudados }: Pick<Cidade, 'consultados' | 'mudados'>, zona: string): ReadonlySet<number> =>
  new Set([...consultados, ...(mudados ?? [])].flatMap((p) => (p.zona === zona ? [p.n] : [])))
