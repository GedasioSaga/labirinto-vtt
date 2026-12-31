/**
 * Os TEXTOS DO PINCEL DE ZONA e da zona no cartão da sala (Cidade viva, B4; a sala vira "Zona: X" na parte 6, fatia c).
 * Os nomes dos usos e dos padrões são os da aba População (`components/populacao/rotulosDaPopulacao.ts`): um nome só
 * para a mesma coisa. O nome do fazer é o de `rotulosDaGente.ts`.
 */
import type { FazerDaGente } from '../../types/mapa/genteDeFundo'
import type { PadraoDaZona } from '../../types/mapa/epoca'
import type { NaSala } from '../../stores/ferramentaDaZona'
import { NOME_DO_PADRAO } from '../populacao/rotulosDaPopulacao'
import { NOME_DO_FAZER } from './rotulosDaGente'

/** "Porto · pobre": o nome da zona e o padrão, em minúsculas. */
export function nomeDaZona(nome: string, padrao: PadraoDaZona): string {
  return `${nome} · ${NOME_DO_PADRAO[padrao].toLowerCase()}`
}

/** A linha do cartão: "Zona: Porto · pobre". */
export function linhaDaZona(nome: string, padrao: PadraoDaZona): string {
  return `Zona: ${nomeDaZona(nome, padrao)}`
}

/** O resumo da sala: "5 pessoas agora · Passeia" (a mesma conta do passo, com a zona e o teto dos moradores). */
export function resumoDaSala(agora: number, fazer: FazerDaGente): string {
  return `${agora} ${agora === 1 ? 'pessoa' : 'pessoas'} agora · ${NOME_DO_FAZER[fazer]}`
}

/**
 * O resumo da ficha FECHADA (cabe em 96 px, com reticência no fim): "3 agora · Centro". O número vem primeiro para nunca
 * ser o cortado; depois, o nome da zona ou, na área sem zona, o que fazem.
 */
export function resumoFechadoDaSala(agora: number, zonaOuFazer: string): string {
  return `${agora} agora · ${zonaOuFazer}`
}

export const ABRIR_NA_POPULACAO = 'Abrir na População'
export const DICA_DA_SALA_NA_ZONA = 'Quanta gente, o que fazem, as horas, o senta e o susto moram na zona, na aba População.'
export const SALA_SEM_GENTE = 'Sem gente de fundo. Para pôr gente, pinte esta sala com o pincel Zona (Sala › Zona): ela ganha a gente da zona.'
/** O botão das frases que mandam pintar a sala. */
export const PEGAR_O_PINCEL = 'Pegar o pincel Zona'
export const SEM_ZONA = 'Gente sem zona'
export const DICA_SEM_ZONA = 'Gente de antes da População: anda como sempre, e o arquivo fica igual. Para mudar, leve esta sala para a População.'
export const ZONA_SUMIU = 'A zona desta sala não existe mais na campanha; vale o que a sala tinha.'

export const ROTULO_DA_ZONA = 'Zona do pincel'
export const SEM_ZONAS_NA_CAMPANHA = 'Nenhuma zona ainda. Crie a cidade e as zonas na aba População do Livro do mestre.'
export const IR_PARA_POPULACAO = 'Ir para População'
export const NENHUMA_ESCOLHIDA = 'Escolha uma zona'
const NA_RUA = 'Fora das salas, pinte a rua: a gente da zona anda ali, sem entrar nas casas nem na água.'
const DESFAZ = 'Ctrl+Z desfaz a pincelada inteira.'
export const DICA_DO_PINCEL: Readonly<Record<NaSala, string>> = {
  toda: `${NA_RUA} Numa Sala, clique ou arraste: a sala inteira segue a zona. Segure Alt para apagar. ${DESFAZ}`,
  pedaco: `${NA_RUA} Numa Sala, a gente da zona fica só nas casas que você pintar, e pode cruzar o resto para chegar. Segure Alt para apagar. ${DESFAZ}`,
}
export const DICA_DE_APAGAR: Readonly<Record<NaSala, string>> = {
  toda: `Na rua, tira só o que o pincel tocar, de qualquer zona. Numa sala, tira a gente dela. ${DESFAZ}`,
  pedaco: `Na rua e nas salas, tira só o que o pincel tocar, de qualquer zona. ${DESFAZ}`,
}
export const NA_SALA = 'Na sala'
export const NOME_DO_NA_SALA: Readonly<Record<NaSala, string>> = { toda: 'A sala toda', pedaco: 'Só onde eu pintar' }
/** No cartão da Sala, depois da zona que só tem um pedaço dela. */
export const SO_ONDE_PINTOU = 'só onde você pintou'
export const tambemNestaSala = (zonas: readonly string[]): string => `Também nesta sala: ${zonas.join(', ')}.`
export const MODO_DO_PINCEL = 'O que o pincel faz'
export const PINTAR = 'Pintar'
export const APAGAR = 'Apagar'

/** "Tamanho do pincel na rua: 3 casas"; com "Só onde eu pintar" ele vale também na Sala. */
export function tamanhoDoPincel(casas: number, naSala: NaSala): string {
  return `Tamanho do pincel${naSala === 'toda' ? ' na rua' : ''}: ${casas === 1 ? '1 casa' : `${casas} casas`}`
}

/** "Rua pintada: 96 casas." */
export function ruaPintada(casas: number): string {
  return `Rua pintada: ${casas === 1 ? '1 casa' : `${casas} casas`}.`
}

/** "Feira: 9 bancas nesta rua.", ou "nestas ruas" com mais de uma; `null` = a feira não está nela. */
export function feiraNaRua(bancas: number | 'sem-vao' | null, ruas: number): string | null {
  if (bancas === null) return null
  if (bancas === 'sem-vao') return 'A feira ainda não coube: ela pede um trecho livre de 4 por 4 casas.'
  return `Feira: ${bancas === 1 ? '1 banca' : `${bancas} bancas`} ${ruas > 1 ? 'nestas ruas' : 'nesta rua'}.`
}

/** "2 salas desta cena seguem esta zona". */
export function salasNaZona(quantas: number): string {
  if (quantas === 0) return 'Nenhuma sala desta cena segue esta zona ainda.'
  return quantas === 1 ? '1 sala desta cena segue esta zona.' : `${quantas} salas desta cena seguem esta zona.`
}
