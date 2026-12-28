import { ligarMovimentoNoCss } from './movimentoNoCss'

/**
 * Liga a escolha de animações na página só de ser importado (`movimento.ts`).
 * Toda entrada importa este arquivo no alto (o app, as janelas extras, a página
 * do jogador e o site do Lobby): o CSS já nasce obedecendo, antes do primeiro
 * desenho da tela.
 */
ligarMovimentoNoCss(document)
