/** OS NOMES DOS LUGARES PRONTOS, por semente. O mestre troca pelo que quiser no letreiro da entrada. Puro. */
import type { TipoDeLugar } from '../../types/mapa/lugares'
import { sorte } from '../cidade/contas'
import { NOME_DA_INDUSTRIA, NOMES_DA_INDUSTRIA } from '../dieselpunk/nomes'
import { NOME_DO_FRIO, NOMES_DO_FRIO } from '../frostpunk/nomes'

export const NOME_DO_TIPO: Readonly<Record<TipoDeLugar, string>> = {
  parque: 'Parque de diversões',
  circo: 'Circo',
  jardim: 'Jardim público',
  teatroAberto: 'Teatro ao ar livre',
  teatroFechado: 'Teatro fechado',
  arena: 'Arena',
  ...NOME_DA_INDUSTRIA,
  mirante: 'Mirante',
  termas: 'Termas',
  praia: 'Praia de lazer',
  zoologico: 'Zoológico',
  museu: 'Museu',
  feiraNoturna: 'Feira noturna',
  estadio: 'Estádio',
  pistaDeCorrida: 'Pista de corrida',
  ...NOME_DO_FRIO,
  baseNoCeu: 'Base no céu',
  baseDeTransmissao: 'Base de transmissão',
  quadraDieselpunk: 'Quadra dieselpunk',
  bairroDoGerador: 'Bairro do gerador',
}

/** O que o letreiro mostra. */
export const LETRAS_DO_NOME = 24

const NOMES: Readonly<Record<TipoDeLugar, readonly string[]>> = {
  parque: ['Parque das Luzes', 'Parque da Roda Alta', 'Parque Girassol', 'Parque do Domingo', 'Parque Cata-Vento', 'Parque das Maravilhas'],
  circo: ['Circo Estrela', 'Circo da Lua', 'Circo dos Ventos', 'Grande Circo Aurora', 'Circo Sete Cores', 'Circo da Serragem'],
  jardim: ['Jardim das Fontes', 'Jardim do Lago', 'Jardim das Sebes', 'Passeio das Flores', 'Jardim da Ponte', 'Jardim do Coreto'],
  teatroAberto: ['Teatro da Concha', 'Teatro das Pedras', 'Palco do Bosque', 'Teatro da Encosta', 'Teatro do Luar', 'Palco das Estrelas'],
  teatroFechado: ['Teatro Real', 'Teatro da Cortina', 'Teatro das Máscaras', 'Grande Teatro', 'Teatro da Praça', 'Teatro Veludo'],
  arena: ['Arena de Areia', 'Arena dos Quatro Arcos', 'Arena do Sol', 'Arena da Coroa', 'Arena das Lanças', 'Arena de Pedra'],
  ...NOMES_DA_INDUSTRIA,
  mirante: ['Mirante do Relógio', 'Mirante das Horas', 'Mirante do Poente', 'Mirante da Torre', 'Mirante Alto', 'Mirante dos Ventos'],
  termas: ['Termas da Cúpula', 'Termas da Fonte Quente', 'Casa das Águas', 'Termas do Mosaico', 'Banhos da Névoa', 'Termas das Colunas'],
  praia: ['Praia do Sol', 'Praia das Conchas', 'Praia da Maré Mansa', 'Praia do Trampolim', 'Praia Dourada', 'Praia das Palmeiras'],
  zoologico: ['Zoológico da Cidade', 'Jardim dos Bichos', 'Zoológico Girassol', 'Parque das Feras', 'Zoológico do Bosque', 'Recanto dos Bichos'],
  museu: ['Museu da Cidade', 'Museu dos Ossos', 'Museu das Eras', 'Museu das Relíquias', 'Grande Museu', 'Museu do Tempo'],
  feiraNoturna: ['Feira das Lanternas', 'Feira da Lua', 'Feira das Mil Luzes', 'Mercado da Noite', 'Feira do Luar', 'Feira das Estrelas'],
  estadio: ['Estádio da Cidade', 'Estádio do Sol', 'Grande Estádio', 'Estádio das Torres', 'Estádio da Praça', 'Estádio dos Campeões'],
  pistaDeCorrida: ['Pista do Galope', 'Pista Dourada', 'Pista da Poeira', 'Grande Prêmio', 'Pista dos Velozes', 'Pista da Chegada'],
  ...NOMES_DO_FRIO,
  // As cenas não têm letreiro nem semente: o nome só aparece na lista do mestre.
  baseNoCeu: [NOME_DO_TIPO.baseNoCeu],
  baseDeTransmissao: [NOME_DO_TIPO.baseDeTransmissao],
  quadraDieselpunk: [NOME_DO_TIPO.quadraDieselpunk],
  bairroDoGerador: [NOME_DO_TIPO.bairroDoGerador],
}

export function nomeDoLugar(tipo: TipoDeLugar, semente: number): string {
  const lista = NOMES[tipo]
  return lista[Math.floor(sorte(semente, 1907) * lista.length) % lista.length]
}
