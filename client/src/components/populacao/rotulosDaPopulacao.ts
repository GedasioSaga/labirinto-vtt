/**
 * Os TEXTOS DA ABA POPULAÇÃO (Cidade viva, parte 2, B3): os nomes em português dos 10 usos, dos 3 padrões e das
 * épocas, e as frases da aba. Arquivo próprio, fora do `labels.ts`, como o `rotulosDaGente.ts`. O que a gente faz e
 * os nomes das horas são os da gente de fundo e da vida (um nome só para a mesma coisa).
 */
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import type { GenteNaHora } from '../../types/mapa/genteDeFundo'
import { MORADORES_DA_CIDADE_PADRAO, MORADORES_MAXIMOS_DA_CIDADE, MORADORES_MINIMOS_DA_CIDADE, type UsoDaZona } from '../../types/populacao'
import { NOME_DO_FAZER } from '../gente/rotulosDaGente'
import { NOME_DA_HORA } from '../vida/rotulosDaVida'

export { NOME_DA_HORA, NOME_DO_FAZER }

export const NOME_DO_USO: Readonly<Record<UsoDaZona, string>> = {
  moradia: 'Moradia',
  comercio: 'Comércio',
  porto: 'Porto',
  obra: 'Obra',
  parque: 'Parque',
  industria: 'Indústria',
  templo: 'Templo',
  militar: 'Militar',
  campo: 'Campo',
  servico: 'Serviço',
}

/** O que cada uso é, em poucas palavras (embaixo da lista do uso). */
export const DICA_DO_USO: Readonly<Record<UsoDaZona, string>> = {
  moradia: 'Casas: quem mora ali.',
  comercio: 'Lojas, mercado e feira.',
  porto: 'Cais, barcos e peixe.',
  obra: 'Construção em andamento.',
  parque: 'Praça, jardim e passeio.',
  industria: 'Oficinas, forjas e fábricas.',
  templo: 'Templo, igreja e santuário.',
  militar: 'Quartel, muralha e guarda.',
  campo: 'Lavoura na borda da vila.',
  servico: 'Hospital, escola, delegacia e prefeitura.',
}

export const NOME_DO_PADRAO: Readonly<Record<PadraoDaZona, string>> = { rico: 'Rico', medio: 'Médio', pobre: 'Pobre' }

export const NOME_DA_EPOCA: Readonly<Record<Epoca, string>> = { medieval: 'Medieval', moderno: 'Moderno' }

/** Os limites do total da cidade, os da regra (`limitarMoradores`, `regras/populacao/censo.ts`). */
export const MORADORES_MIN = MORADORES_MINIMOS_DA_CIDADE
export const MORADORES_MAX = MORADORES_MAXIMOS_DA_CIDADE
export const MORADORES_PADRAO = MORADORES_DA_CIDADE_PADRAO
/** Até 100 o campo anda de 1 em 1 (a vila pequena); acima, de 100 em 100. */
const PASSO_MIUDO_ATE = 100
const PASSO_GRANDE = 100

/** O passo do − e do + do total: 1 até 100 (10, 11... 100), depois 100 (101 → 200 → 300). */
export function passoDosMoradores(valor: number): number {
  return valor <= PASSO_MIUDO_ATE ? 1 : PASSO_GRANDE
}

/** Os atalhos da criação da cidade (parte 6, fatia a): a vila pequena é só o tamanho, sem tipo à parte. */
export const VILAS_PEQUENAS = [10, 20, 30] as const
export const ROTULO_DA_VILA_PEQUENA = 'Vila pequena'
export const LIMITES_DOS_MORADORES = `De ${MORADORES_MIN.toLocaleString('pt-BR')} a ${MORADORES_MAX.toLocaleString('pt-BR')}. Mudar o total não muda as zonas que já existem.`
export const ZONA_SEM_MORADORES = 'Esta zona tem 0 moradores: ninguém dela pode ganhar nome no censo.'

export const SUB_DA_PAGINA = 'Da campanha: vale em todos os mapas dela. Os jogadores não veem nada daqui.'
export const SEM_CIDADE = 'Nenhuma cidade ainda. A cidade guarda as zonas e quem o grupo já conheceu pelo nome.'
export const DICA_DA_SESSAO = 'Sobe 1 a cada "Abrir sala" (o Retomar não sobe). Corrija se abriu uma sala só para testar.'
export const DICA_DO_CENSO = 'Ninguém tem nome até o grupo falar com a pessoa. O mesmo lugar devolve sempre a mesma pessoa, e só quem ganhou nome fica no arquivo da campanha.'
export const SEM_CONSULTADOS = 'Ninguém com nome ainda.'
export const ACHAR_DESLIGADO = 'Achar: vem com o pincel de zona.'
export const DICA_DO_ACHAR = 'Vem com o pincel de zona'
export const SEM_ZONAS = 'Nenhuma zona ainda. A zona diz o que a gente do lugar faz e veste; o pincel de zona vai levá-la às salas.'
export const AVISO_DO_TETO_DE_CIDADES = 'A campanha chegou ao teto de cidades.'
export const AVISO_DO_TETO_DE_ZONAS = 'A cidade chegou ao teto de zonas.'

/** "1 morador", "5.000 moradores". */
export function quantos(n: number, um: string, varios: string): string {
  return `${n.toLocaleString('pt-BR')} ${n === 1 ? um : varios}`
}

/** "Dia 100%, Tarde 60%, Noite 10%", ou "O dia todo igual" com a hora desligada. */
export function textoDaHora(hora: Readonly<GenteNaHora>): string {
  if (!hora.ligada) return 'O dia todo igual'
  return `${NOME_DA_HORA.dia} ${hora.dia}%, ${NOME_DA_HORA.tarde} ${hora.tarde}%, ${NOME_DA_HORA.noite} ${hora.noite}%`
}

/** A linha discreta da decisão do número das zonas: só quando a soma difere do total. */
export function textoDaSoma(somaDasZonas: number, totalDaCidade: number): string {
  return `As zonas somam ${somaDasZonas.toLocaleString('pt-BR')}; a cidade tem ${totalDaCidade.toLocaleString('pt-BR')}.`
}
