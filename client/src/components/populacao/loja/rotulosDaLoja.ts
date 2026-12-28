/** Os TEXTOS DA LOJA POR DENTRO (População, fatia 2): mercadorias, equipe, fila e boato. Só texto. */
import type { PapelNaLoja } from '../../../regras/populacao/loja/pessoas'
import { quantos } from '../rotulosDaPopulacao'

export const MERCADORIAS = 'Mercadorias'
export const SEM_MERCADORIAS = 'A loja ainda não vende nada. O botão põe um ponto "!" no balcão, e quem encostar nele compra e vende.'
export const POR_MERCADORIAS = 'Pôr mercadorias no balcão'
export const USAR_O_PINO = (nome: string): string => `Usar as mercadorias de "${nome}"`
export const MOSTRAR_O_PINO = 'Mostrar o ponto no mapa'
export const TIRAR_MERCADORIAS = 'Separar as mercadorias da loja'
export const VENDE_SOZINHO = 'O lojista vende sozinho'
export const AJUDA_DO_VENDE_SOZINHO = 'Desligado, cada compra espera o seu "Vender".'
export const COMPRA_DELES = 'O lojista compra dos jogadores'
export const AJUDA_DO_COMPRA = 'Itens com preço, um de cada vez, da mochila de quem encostou no balcão. O que você digitou à mão, sem escolher no Acervo, chega à mochila sem preço, e ele não compra de volta.'
export const QUANTO_PAGA = 'Paga do preço'
export const EQUIPE = 'Equipe'
export const AJUDANTES = 'Ajudantes atrás do balcão'
export const VIGIA = 'Segurança na frente'
export const FILA = 'Fila no balcão'
export const AJUDA_DA_FILA = 'Moradores desta cena saem de casa e esperam a vez enquanto a loja está aberta.'
export const FREGUESES = 'Quantos esperam'
export const NA_FILA_AGORA = 'Na fila agora'
export const NINGUEM_NA_FILA = 'Ninguém na fila agora.'
export const FILA_SEM_HORA = 'A loja está fechada nesta hora: a fila volta quando ela abrir.'
export const FILA_SEM_GENTE = 'Falta gente nas casas desta cena para fazer fila. Ponha moradores em "Casas desta cena", logo acima.'
export const FILA_SEM_LUGAR = 'Não há espaço livre na frente do balcão para ninguém esperar.'
export const BOATO = 'Boato que o lojista conta'
export const EXEMPLO_DO_BOATO = 'Ex.: Dizem que o moinho velho acende sozinho de madrugada.'
export const AJUDA_DO_BOATO = 'Quem fala com o lojista no balcão lê isto. Antes disso, ninguém sabe que ele existe.'
export const CONTAR_DE_NOVO = 'Esquecer quem já ouviu'
export const NINGUEM_OUVIU = 'Ninguém ouviu ainda.'
export const BOATO_SEM_BALCAO = 'Para ler o boato, os jogadores precisam do ponto "!" no balcão: ponha as mercadorias primeiro.'

export const jaOuviram = (nomes: readonly string[]): string => `Já ${nomes.length === 1 ? 'ouviu' : 'ouviram'}: ${nomes.join(', ')}.`
export const resumoDasMercadorias = (n: number): string => (n === 0 ? 'nenhuma' : quantos(n, 'mercadoria', 'mercadorias'))

const FAZ: Readonly<Record<PapelNaLoja, string>> = { atende: 'atende', ajuda: 'ajuda no balcão', vigia: 'segurança', fila: 'na fila' }
export const oQueFaz = (papel: PapelNaLoja, chegou: boolean): string => (chegou ? FAZ[papel] : `${FAZ[papel]}, a caminho`)
export const faltaNaEquipe = (n: number): string => `${n === 1 ? 'Falta 1 pessoa' : `Faltam ${n} pessoas`} na equipe: ponha mais moradores nas casas desta cena ou abra espaço em volta do balcão.`
