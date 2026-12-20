/**
 * Os textos da ficha "Ao acionar" e do "Ligar a um evento" (automação dos acionáveis, fatia d1), num lugar só e em
 * linguagem de mesa: o mestre nunca lê tipo, id nem nome técnico (plano §4, "O que NÃO precisa existir").
 */
import type { DeNovoDaLista, QuemAciona } from '../../types/map'
import type { GestoDoAcionavel } from '../../regras/automacao/frases'

export const SECAO = 'Ao acionar'
export const LIGAR = 'Ligar a um evento'
export const LIGAR_MAIS = 'Ligar a mais um evento'
export const CANCELAR = 'Cancelar'
export const NO_TETO = 'Chegou ao teto de 12 eventos nesta alavanca. Tire um para ligar outro.'
export const NADA_ALI = 'Aí não há nada para ligar. Clique numa comporta, porta, água, luz, gás ou sala.'
export const NAO_COUBE = 'Não deu para ligar: esta alavanca já tem 12 eventos.'

/** O aviso sobre o mapa enquanto o clique está armado. */
export function avisoNoMapa(): string {
  return 'Clique no que esta alavanca mexe'
}

/** A dica embaixo da frase, sem nenhum evento ainda. */
export function dicaSemEvento(gesto: GestoDoAcionavel): string {
  return gesto === 'girar' ? 'Aponte no mapa o que esta válvula mexe: a comporta, uma porta, uma água, uma luz, a sala ou o gás.' : 'Aponte no mapa o que esta alavanca mexe: a comporta, uma porta, uma água, uma luz, a sala ou o gás.'
}

export const QUEM_ACIONA_ROTULO = 'Quem aciona'
export const ROTULO_DO_QUEM: Readonly<Record<QuemAciona, string>> = {
  sozinho: 'O jogador',
  aprova: 'Eu aprovo',
  mestre: 'Só eu',
}
export const DICA_DO_QUEM: Readonly<Record<QuemAciona, string>> = {
  sozinho: 'O jogador toca e tudo acontece na hora. O aviso traz Desfazer.',
  aprova: 'O jogador toca e você lê o pedido em Pedidos: Deixar ou Recusar.',
  mestre: 'Os jogadores não acionam. Só você.',
}

export const MAIS_OPCOES = 'Mais opções'
export const SO_DE_PERTO = 'Só de perto'
export const DICA_SO_DE_PERTO = 'Precisa de uma ficha de quem tocou encostada no objeto.'
export const DE_NOVO_ROTULO = 'Puxar de novo'
export const ROTULO_DO_DE_NOVO: Readonly<Record<DeNovoDaLista, string>> = {
  volta: 'Volta tudo',
  repete: 'Faz de novo',
  nada: 'Nada',
}
export const TRAVA_ROTULO = 'Trava'
export const DICA_DA_TRAVA = 'Toques dentro da trava não fazem nada: dois jogadores juntos não puxam duas vezes.'
export const EMPERRADA = 'Emperrada quando'
export const EMPERRA_POR_ESTADO = 'Um estado'
export const EMPERRA_SEM_ITEM = 'Falta um item'
export const ESTADO = 'Estado'
export const VALOR = 'Vale'
export const ITEM = 'Item que falta na mochila'
export const FRASE_DA_EMPERRADA = 'O que o jogador lê'
export const FRASE_AO_JOGADOR = 'Mostrar a frase a quem tocou'
export const DICA_DA_FRASE = 'Desligada, a recusa é a de sempre e não conta que o objeto faz algo.'
export const SEM_ESTADOS = 'Crie antes um estado em Livro › Aventura › Estados do mundo.'

/** O resumo de "Mais opções" fechado: "Só de perto · Puxar de novo: volta tudo · Trava de 2 s". */
export function resumoDasOpcoes(soDePerto: boolean, deNovo: DeNovoDaLista, travaS: number, emperrada: boolean): string {
  const partes = [soDePerto ? 'Só de perto' : 'De qualquer lugar', `De novo: ${ROTULO_DO_DE_NOVO[deNovo].toLowerCase()}`, travaS === 0 ? 'Sem trava' : `Trava de ${travaS} s`]
  if (emperrada) partes.push('Pode emperrar')
  return partes.join(' · ')
}

/** O resumo da seção fechada. */
export function resumoDaSecao(quantos: number): string {
  if (quantos === 0) return 'Nada ligado'
  return quantos === 1 ? '1 evento' : `${quantos} eventos`
}

/** Linha do evento. */
export const LIGADO = 'Ligado'
export const MAIS_DO_EVENTO = 'Mais do evento'
export const DEPOIS_DE = 'Depois de'
export const NA_HORA = 'na hora'
export const SO_SE = 'Só se'
export const SEMPRE = 'Sempre'
export const UMA_VEZ_SO = 'Uma vez só'
export const TIRAR = 'Tirar este evento'
export const MENOS = 'Menos'
export const MAIS = 'Mais'

/** O nome do botão do verbo: "Fechar, clique troca para Abrir". */
export function nomeDoVerbo(verbo: string, proximo: string | null): string {
  return proximo === null ? verbo : `${verbo}, clique troca para ${proximo}`
}

/** O nome do menu junto do alvo: "O que fazer com a Grande Comporta". */
export function nomeDoMenu(alvo: string): string {
  return `O que fazer com ${alvo}`
}
