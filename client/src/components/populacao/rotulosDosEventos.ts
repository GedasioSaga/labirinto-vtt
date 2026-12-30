/** Os TEXTOS DOS EVENTOS DA CIDADE (Cidade viva, parte 2, B8): os três botões, o que cada um faz agora e o que falta. Só texto. */
import { CASAS_POR_FILEIRA } from '../../regras/populacao/bancasDaFeira'
import type { EventoDeUmBotao } from '../../regras/populacao/eventos'
import type { EfeitoDaFeira, EfeitoDoToque, GenteDoEvento } from './efeitoDosEventos'
import { quantos, SALA_SEM_NOME } from './rotulosDaPopulacao'

export const EVENTOS = 'Eventos'
export const NOME_DO_EVENTO: Readonly<Record<EventoDeUmBotao, string>> = { feira: 'Feira', festa: 'Festa', recolher: 'Toque de recolher' }
export const AJUDA_DO_EVENTO: Readonly<Record<EventoDeUmBotao, string>> = {
  feira: 'O comércio enche, as lojas ganham fila e aparecem bancas.',
  festa: 'A gente larga o que faz e se junta num lugar só.',
  recolher: 'De Tarde e de Noite a rua esvazia, as lojas fecham e cada um vai para casa.',
}
/** O que o deslizante de cada um muda. */
export const FORCA_DO_EVENTO: Readonly<Record<EventoDeUmBotao, string>> = { feira: 'Gente a mais', festa: 'Quanta gente vai', recolher: 'Quem fica na rua' }
export const forcaEscrita = (evento: EventoDeUmBotao, valor: number): string => (evento === 'feira' ? `+${valor}%` : `${valor}%`)
export const BANCAS_POR_SALA = 'Bancas por sala'
export const BANCAS_NA_RUA = `Na rua pintada, uma fileira dessas a cada ${CASAS_POR_FILEIRA} casas.`
export const ONDE = 'Onde'
export const NOTA_DOS_EVENTOS = 'Desligar devolve tudo como estava. Os jogadores veem a gente mudar, nunca estes botões.'

/** O resumo da ficha fechada: "Feira, Festa" ou "nenhum". */
export const resumoDosEventos = (ligados: readonly EventoDeUmBotao[]): string => (ligados.length === 0 ? 'nenhum' : nomesDosEventos(ligados))
export const nomesDosEventos = (eventos: readonly EventoDeUmBotao[]): string => eventos.map((e) => NOME_DO_EVENTO[e]).join(', ')

/** "36 pessoas em Mercado", com o nome da zona quando é uma só. */
function genteEm({ zonas, pessoas }: GenteDoEvento, varias: string): string {
  const onde = zonas.length === 1 && zonas[0] !== undefined ? `em ${zonas[0].nome}` : varias
  return `${pessoas === 0 ? 'ninguém' : quantos(pessoas, 'pessoa', 'pessoas')} ${onde}`
}

/** "Agora: 36 pessoas em Mercado, 3 bancas, fila em 2 lojas."; `null` = o evento não mexe com nada desta cena. */
function agora(partes: readonly (string | null)[]): string | null {
  const ditas = partes.filter((p) => p !== null)
  return ditas.length === 0 ? null : `Agora: ${ditas.join(', ')}.`
}

export const agoraNaFeira = (e: EfeitoDaFeira): string | null =>
  agora([
    e.salas === 0 ? null : genteEm(e, 'nas zonas de Comércio'),
    e.bancas === 0 ? null : quantos(e.bancas, 'banca', 'bancas'),
    e.lojasComFila === 0 ? null : `fila em ${quantos(e.lojasComFila, 'loja', 'lojas')}`,
  ])

/** Por que a feira não pôs banca nenhuma naquelas salas. */
export const semVaoParaBancas = (salas: readonly string[]): string =>
  `Não coube nenhuma banca em ${salas.map((nome) => nome || SALA_SEM_NOME).join(', ')}: ela precisa de um vão sem parede, objeto nem ficha. Tire o que está no meio, ou pinte um lugar maior.`
/** Coube só uma parte: quantas, onde, e o que fazer. */
export const faltouVao = ({ nome, pediu, coube }: EfeitoDaFeira['faltaram'][number]): string =>
  `${coube === 1 ? 'Coube' : 'Couberam'} ${coube} de ${pediu} bancas em ${nome || SALA_SEM_NOME}: falta um vão livre. Tire o objeto do meio, ou peça menos bancas.`
export const SO_CASA_OU_LOJA = 'Nenhuma banca: aqui as salas de Comércio são casas ou lojas. Pinte também a rua ou a praça do mercado.'

export const agoraNaFesta = (e: GenteDoEvento, moradores: number): string | null =>
  agora([e.salas === 0 ? null : genteEm(e, 'na festa'), moradores === 0 ? null : `${quantos(moradores, 'morador saiu', 'moradores saíram')} de casa para ela`])

export const agoraNoToque = (e: EfeitoDoToque): string | null =>
  agora([
    e.salas === 0 ? null : genteEm(e, 'nas zonas'),
    e.lojasFechadas === 0 ? null : quantos(e.lojasFechadas, 'loja fechada', 'lojas fechadas'),
    e.moradores === 0 ? null : `${quantos(e.moradores, 'morador', 'moradores')} em casa`,
  ])

/** A zona que o botão cria quando a cidade não tem onde fazer o evento. */
export const ZONA_DO_MERCADO = 'Mercado'
export const ZONA_DA_PRACA = 'Praça'
export const criarAZona = (nome: string): string => `Criar a zona ${nome}`
export const SEM_COMERCIO = 'A cidade não tem zona de Comércio: a feira precisa de uma para encher.'
export const SEM_LUGAR_DE_FESTA = 'A cidade não tem uma zona onde a festa caiba.'
export const semSalaDaZona = (zona: string): string => `Nenhuma sala desta cena é da zona ${zona}.`
export const PINTAR_COM_O_PINCEL = 'Pintar com o pincel Zona'
export const DE_DIA_NINGUEM_SE_RECOLHE = 'De Dia ninguém se recolhe: vale de Tarde e de Noite.'
export const NADA_PARA_RECOLHER = 'Esta cena não tem casa, loja nem sala de zona desta cidade.'
export const NPCS_PAUSADOS = 'Os NPCs estão pausados: ninguém sai do lugar até você soltar.'
export const RETOMAR_NPCS = 'Retomar NPCs'

export const cenaDeOutra = (outra: string | null): string =>
  outra === null ? 'Esta cena ainda não é de nenhuma cidade: as casas e as lojas daqui não entram nos eventos.' : `Esta cena é de ${outra}: as casas e as lojas daqui seguem os eventos de lá.`
/** Os eventos daqui já movem a cena, mas a lista e os nomes de quem mora nela ainda são da outra cidade. */
export const contadaNoutra = (outra: string, cidade: string): string => `Quem mora nesta cena ainda conta como gente de ${outra}. Ponha a cena em ${cidade} para essa gente aparecer aqui: os nomes dela mudam.`
/** Os moradores das casas já são contados na outra cidade: só lá se muda. */
export const liguePorLa = (outra: string): string => `Para mexer com elas, escolha ${outra} no alto da página e ligue os eventos lá.`
export const trazerParaCa = (cidade: string): string => `Pôr esta cena em ${cidade}`

/** Na linha da loja: o motivo de ela estar fechada numa hora em que abriria. */
export const FECHADA_PELO_TOQUE = 'fechada: toque de recolher'
export const FILA_DO_TOQUE = 'Toque de recolher: a loja está fechada e a fila foi para casa.'
export const FILA_DA_FEIRA = 'A feira pôs gente nesta fila. Ela sai quando você desligar o evento.'
