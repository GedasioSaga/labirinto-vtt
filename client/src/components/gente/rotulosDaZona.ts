/**
 * Os TEXTOS DO PINCEL DE ZONA e da zona no cartão da gente (Cidade viva, B4). Os nomes dos usos e dos padrões são os da
 * aba População (`components/populacao/rotulosDaPopulacao.ts`): um nome só para a mesma coisa.
 */
import type { PadraoDaZona } from '../../types/mapa/epoca'
import { NOME_DO_PADRAO } from '../populacao/rotulosDaPopulacao'

/** "Porto · pobre": o nome da zona e o padrão, em minúsculas. */
export function nomeDaZona(nome: string, padrao: PadraoDaZona): string {
  return `${nome} · ${NOME_DO_PADRAO[padrao].toLowerCase()}`
}

/** A linha do cartão: "Zona: Porto · pobre". */
export function linhaDaZona(nome: string, padrao: PadraoDaZona): string {
  return `Zona: ${nomeDaZona(nome, padrao)}`
}

export const SO_ESTA_AREA = 'Só esta área'
export const DICA_SO_ESTA_AREA = 'Solta esta sala da zona: ela volta ao que tinha antes, e a zona segue nas outras salas.'
export const SEM_ZONA_NA_AREA = 'Só esta área: o que fazem, a hora e a roupa são desta sala. O pincel Zona leva a sala a uma zona da cidade.'
export const ZONA_SUMIU = 'A zona desta sala não existe mais na campanha; vale o que a sala tinha.'
export const DA_ZONA = 'Vem da zona: mudar aqui muda a zona inteira.'
export const POR_HORA_DA_ZONA = 'Gente em cada hora (da zona)'

/** "Muda 2 áreas nesta cena": quantas áreas seguem a zona (contadas na cena aberta). */
export function mudaAreas(quantas: number): string {
  return quantas === 1 ? 'Muda só esta área nesta cena.' : `Muda ${quantas} áreas nesta cena.`
}

/** O que fazem, travado pela zona. */
export function fazerDaZona(nomeDaZona: string): string {
  return `Vem da zona ${nomeDaZona}. Para mudar só aqui, use “${SO_ESTA_AREA}”.`
}

export const ROTULO_DA_ZONA = 'Zona do pincel'
export const SEM_ZONAS_NA_CAMPANHA = 'Nenhuma zona ainda. Crie a cidade e as zonas na aba População do Livro do mestre.'
export const NENHUMA_ESCOLHIDA = 'Escolha uma zona'
export const DICA_DO_PINCEL = 'Clique ou arraste sobre as salas. A sala sem gente não aceita: ponha a gente primeiro. Ctrl+Z desfaz a pincelada inteira.'

/** "2 salas desta cena seguem esta zona". */
export function salasNaZona(quantas: number): string {
  if (quantas === 0) return 'Nenhuma sala desta cena segue esta zona ainda.'
  return quantas === 1 ? '1 sala desta cena segue esta zona.' : `${quantas} salas desta cena seguem esta zona.`
}
