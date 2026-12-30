/**
 * AS CIDADES PRONTAS BRANCAS E AZUIS (P46): cada botão é um conjunto das mesmas escolhas que estão no cartão, com as do protótipo
 * aprovado. O tamanho da cidade, a praça e o campo continuam os do mestre. Pura.
 */
import type { EscolhasDaCidade } from '../../../types/mapa/cidade'
import type { TipoDaCidade } from '../../../types/mapa/cidadeDoMar'
import { ESTILO_DE_FABRICA, MOINHOS_DE_FABRICA } from '../estilo'
import { COSTA_DE_FABRICA, comOTipo } from '../mar/escolhas'

export const NOME_DA_BRANCA: Readonly<Record<TipoDaCidade, string>> = { costeira: 'Costeira branca e azul', arquipelago: 'Arquipélago branco e azul' }
const MOINHOS_DA_BRANCA: Readonly<Record<TipoDaCidade, number>> = { costeira: 3, arquipelago: 6 }

export function brancaEAzul(escolhas: EscolhasDaCidade, tipo: TipoDaCidade): EscolhasDaCidade {
  const comum: EscolhasDaCidade = { ...comOTipo(escolhas, tipo, {}), estilo: ESTILO_DE_FABRICA, moinhos: { ...MOINHOS_DE_FABRICA, quantos: MOINHOS_DA_BRANCA[tipo] } }
  return tipo === 'costeira' ? { ...comum, muralhas: 0, costa: { ...COSTA_DE_FABRICA, armazens: 6, pierEmL: true, navio: true } } : comum
}
