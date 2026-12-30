/**
 * O VEÍCULO CAÍDO (30/12/2026): o dirigível, o balão ou o planador na versão "Destruído". Ele continua sendo do céu (pousado, barra a passagem
 * como os outros), mas não sai do chão enquanto a versão for essa. As frases são as mesmas na alça, no cartão e na tela de quem joga. Pura.
 */
import { estaDestruido } from '../../lib/mobilia/destrocos'
import type { Token } from '../../types/map'

export const estaCaido = (token: Pick<Token, 'corpo'>): boolean => token.corpo !== undefined && estaDestruido(token.corpo.objeto)

export const POR_QUE_NAO_SOBE = 'Destruído, ele não sobe mais.'
export const COMO_VOLTA_A_VOAR = 'Para ele voar de novo, troque a versão.'
