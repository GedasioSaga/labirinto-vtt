import { isTokenPhotoData } from '../../lib/tokenPhoto'
import { REQ_ID_MAX_LENGTH, VERBETE_ID_MAX_LENGTH, VERBETE_NOME_MAX_LENGTH, VERBETE_TEXTO_MAX_LENGTH, VERBETES_NA_TELA_MAX } from './limitesDoProtocolo'
import { ehTextoAte as isBoundedString, isRecord } from '../../lib/fio/validar'

/**
 * OS VERBETES REVELADOS (24/12/2026): os cartões do Prelúdio que o mestre
 * revelou a ESTA jogadora. Vão por conexão, só o que mudou, um cartão por
 * mensagem. Página antiga não conhece o tipo e o ignora: ela ainda abre o
 * cartão, pelo `cenario.ler`, só com o nome e o texto.
 */

/** Um cartão como vai na rede. Nunca leva id de seção, a quem mais foi revelado, nem o que falta revelar. */
export interface VerbeteNaTela {
  id: string
  nome: string
  texto: string
  /** O retrato, data URL pequena (a da foto do token). Ausente = sem retrato. */
  imagem?: string
}

export interface VerbetesReveladosMessage {
  type: 'verbetes.revelados'
  /** A lista recomeça (entrada, volta). */
  zera?: true
  /** Novos ou mudados. */
  verbetes: VerbeteNaTela[]
  /** Ocultados: saem da lista. */
  sairam: string[]
  /** O que fecha na tela, se estiver aberto: pinos do mapa, ou o cartão de um verbete (`pinoDoVerbete`). */
  fechar: string[]
  /** Na última mensagem de uma revelação de várias: quantas eram (as últimas da lista). Nenhuma abriu cartão, e a tela avisa onde estão. */
  novas?: number
}

const PREFIXO = 'verbete:'

/** O `pinId` do `cenario.ler` que abre um verbete: não é id de pino nenhum. */
export function pinoDoVerbete(verbeteId: string): string {
  return `${PREFIXO}${verbeteId}`.slice(0, REQ_ID_MAX_LENGTH)
}

function listaDeIds(valor: unknown): string[] | null {
  if (!Array.isArray(valor) || valor.length > 500) return null
  return valor.every((id): id is string => isBoundedString(id, 1, VERBETE_ID_MAX_LENGTH)) ? valor : null
}

function lerVerbete(valor: unknown): VerbeteNaTela | null {
  if (!isRecord(valor)) return null
  const { id, nome, texto, imagem } = valor
  if (!isBoundedString(id, 1, VERBETE_ID_MAX_LENGTH) || !isBoundedString(nome, 0, VERBETE_NOME_MAX_LENGTH) || !isBoundedString(texto, 0, VERBETE_TEXTO_MAX_LENGTH)) return null
  return isTokenPhotoData(imagem) ? { id, nome, texto, imagem } : { id, nome, texto }
}

/** Forma errada recusa a mensagem inteira; retrato que não serve sai só ele. */
export function parseVerbetesRevelados(valor: unknown): VerbetesReveladosMessage | null {
  if (!isRecord(valor) || valor.type !== 'verbetes.revelados' || !Array.isArray(valor.verbetes)) return null
  const sairam = listaDeIds(valor.sairam)
  const fechar = listaDeIds(valor.fechar)
  const verbetes = valor.verbetes.slice(0, VERBETES_NA_TELA_MAX).map(lerVerbete)
  if (sairam === null || fechar === null || verbetes.some((um) => um === null)) return null
  const limpos = verbetes.filter((um): um is VerbeteNaTela => um !== null)
  // Torto não recusa os cartões: só não avisa.
  const novas = Number.isInteger(valor.novas) ? Math.min(Number(valor.novas), VERBETES_NA_TELA_MAX) : 0
  return { type: 'verbetes.revelados', verbetes: limpos, sairam, fechar, ...(valor.zera === true ? { zera: true } : {}), ...(novas > 1 ? { novas } : {}) }
}

/** A lista na tela depois da mensagem: os ocultados saem; o novo e o mudado vão para o fim (o mais recente). */
export function comVerbetesRevelados(atuais: readonly VerbeteNaTela[], msg: VerbetesReveladosMessage): VerbeteNaTela[] {
  const base = msg.zera === true ? [] : atuais.filter((um) => !msg.sairam.includes(um.id) && !msg.verbetes.some((novo) => novo.id === um.id))
  return [...base, ...msg.verbetes].slice(-VERBETES_NA_TELA_MAX)
}
