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

// A GENTE DA ZONA (parte 6, fatia b): a aba comanda a gente de fundo de todas as salas da zona.
export const DICA_DA_GENTE_DA_ZONA = 'Vale em todas as salas e ruas da zona. Sem mexer, cada uma fica com o dela.'
export const GENTE_POR_SALA = 'Gente por sala'
export const CADA_SALA = 'Cada sala'
export const POR_SALA = 'Por sala'
export const LOTACAO_DE_CADA_SALA = 'Cada sala com a quantidade dela.'
export const DICA_DA_ZONA_DESLIGADA = 'Desligada, ninguém anda nas salas nem nas ruas da zona. Nada se apaga.'
export const SO_NESTA_ZONA = 'Vale nesta zona, no lugar do de cada sala.'
export const VOLTAR_A_CADA_SALA = 'Voltar ao de cada sala'
export const VEM_DO_USO = '(vem do uso)'
export const FAZER_SO_DESTA_ZONA = 'O que fazem é só desta zona.'
export const VOLTAR_AO_DO_USO = 'Voltar ao do uso'
export const SUSTO_E_BALANCO = 'Susto e balanço'
/** O vai e vem na rua pintada (B5): parte da gente só está de passagem. */
export const VAI_E_VEM = 'Vai e vem na rua'
export const DICA_DO_VAI_E_VEM = 'Na rua pintada, parte da gente só está de passagem: sai pela beira do mapa ou por uma porta, e outra pessoa chega. Na feira e na festa todos ficam. Nas salas não muda nada.'
/** A rua com o vai e vem ligado e sem beira do mapa nem porta (`regras/populacao/rua/ruaViva.ts`, `pedacos`). */
export const RUA_SEM_SAIDA = 'Sem saída: a gente fica nesta rua. Leve a pintura até a beira do mapa ou até uma porta.'
export const PEDACO_SEM_SAIDA = 'Um pedaço desta rua não tem saída: a gente dele fica ali.'
export const chanceDePassagem = (chance: number): string => `Só de passagem: ${chance}%`
export const VOLTAR_AO_DE_FABRICA = 'Voltar ao de fábrica'
export const VAI_E_VEM_DESTA_ZONA = 'Vale nas ruas desta zona.'
/** Abaixo disto a cidade é "a vila": a lotação aparece em número, com os moradores ao lado. */
export const MORADORES_DA_VILA_ATE = 100

/** "3 por sala na tela (a vila tem 10)": o número de verdade, não o nível mais perto (plano da parte 6, seção 3, item 6). */
export function textoDaLotacao(lotacao: number, moradoresDaCidade: number): string {
  return `${lotacao.toLocaleString('pt-BR')} por sala na tela (a vila tem ${moradoresDaCidade.toLocaleString('pt-BR')})`
}

export const SUB_DA_PAGINA = 'Da campanha: vale em todos os mapas dela. Os jogadores não veem nada daqui.'
export const SEM_CIDADE = 'Nenhuma cidade ainda. A cidade guarda as zonas e quem o grupo já conheceu pelo nome.'
export const DICA_DA_SESSAO = 'Sobe 1 a cada "Abrir sala" (o Retomar não sobe). Corrija se abriu uma sala só para testar.'
export const DICA_DO_CENSO = 'Ninguém tem nome até o grupo falar com a pessoa. O mesmo lugar devolve sempre a mesma pessoa, e só quem ganhou nome fica no arquivo da campanha.'
export const SEM_CONSULTADOS = 'Ninguém com nome ainda.'
export const DICA_DO_ACHAR = 'Achar leva o mapa até a pessoa: à ficha dela, a onde ela anda agora ou à sala da zona dela. Fora das cenas abertas ele fica cinza: pinte uma sala com o pincel Zona (Sala › Zona).'
/** O balão do Achar de quem já é ficha nesta cena. */
export const acharAFicha = (nome: string): string => `Leva o mapa à ficha de ${nome}`
/** O balão do Achar de quem mora numa casa: ela anda, então ele leva a onde está na hora do clique. */
export const acharOMorador = (nome: string): string => `Leva o mapa até ${nome}`
/** O balão do Achar: aonde ele leva, ou por que está cinza. */
export function balaoDoAchar(sala: string | null, zona: string): string {
  return sala === null ? `Nenhuma sala desta cena segue a zona ${zona}` : `Leva o mapa a ${sala}, sala da zona ${zona}`
}
/** O balão do Achar de quem vive numa zona pintada na rua. */
export const acharNaRua = (zona: string): string => `Leva o mapa à rua da zona ${zona}`
export const SEM_ZONAS = 'Nenhuma zona ainda. A zona diz o que a gente do lugar faz e veste; o pincel de zona a leva às ruas e às salas.'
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

// A ZONA NESTA CENA (parte 6, fatia c): as salas da cena aberta que seguem a zona e o que era do cartão da sala.
export const NESTA_CENA = 'Nesta cena'
export const PINTAR_COM_ESTA_ZONA = 'Pintar com esta zona'
export const NENHUMA_SALA_NESTA_CENA = 'Nenhuma sala nem rua desta cena segue esta zona. Pinte a rua ou as salas com o pincel Zona (Sala › Zona): elas ganham a gente da zona.'
export const SALA_SEM_NOME = 'Sala sem nome'
export const TIRAR = 'Tirar'
/** O campo do nome da rua pintada, debaixo da linha dela. */
export const nomeDesta = (cercada: boolean): string => (cercada ? 'Nome deste pátio' : 'Nome desta rua')
export const ASSUSTAR_A_ZONA = 'Assustar a zona nesta cena'

/** O nome da lista, com as ruas junto: "Salas de Centro nesta cena". */
export function salasDaZonaNestaCena(nomeDaZona: string): string {
  return `Salas de ${nomeDaZona || 'a zona'} nesta cena`
}

/** "5 na tela agora": a mesma conta do passo, com a hora e o teto dos moradores. */
export function naTelaAgora(n: number): string {
  return `${n.toLocaleString('pt-BR')} na tela agora`
}

/** O nome do "Tirar" para quem lê a tela: "Tirar Praça da zona (a gente sai)". */
export function tirarDaZona(nomeDaSala: string): string {
  return `Tirar ${nomeDaSala} da zona (a gente sai dali)`
}

// A GENTE SEM ZONA (parte 6, fatia d): a área de antes, só leitura, e o "Levar para a População".
export const GENTE_SEM_ZONA = 'Gente sem zona nesta cena'
export const LEVAR = 'Levar para a População'
export const DICA_DO_LEVAR = 'Cria uma zona nesta cidade com os mesmos valores da sala (quanta gente, o que fazem, as horas, o senta e o susto) e liga a sala a ela. Nada muda na tela.'
export const NAO_LEVOU = 'Não deu para levar: a cidade chegou ao teto de zonas.'
export const SEM_CIDADE_PARA_LEVAR = 'Crie a cidade na aba População para levar esta sala.'

/** O resumo do bloco: "2 salas: Taverna 40, Praça 24". */
export function resumoSemZona(salas: readonly { nome: string; quantidade: number }[]): string {
  const lista = salas.map((s) => `${s.nome} ${s.quantidade.toLocaleString('pt-BR')}`).join(', ')
  return `${quantos(salas.length, 'sala', 'salas')}: ${lista}`
}

/** O nome do botão para quem lê a tela: "Levar Taverna para a População". */
export function levarASala(nomeDaSala: string): string {
  return `Levar ${nomeDaSala} para a População`
}

/** O aviso depois do Levar. */
export function levouParaAPopulacao(nomeDaZona: string, nomeDaCidade: string): string {
  return `A zona ${nomeDaZona} nasceu em ${nomeDaCidade || 'a cidade'} com os mesmos valores. Ctrl+Z no mapa solta a sala; na aba, tira a zona.`
}
