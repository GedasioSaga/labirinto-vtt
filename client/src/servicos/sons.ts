/**
 * FACHADA DOS SONS PARA AS TELAS (Fase 3 da arrumação, muro tela-sem-rede da
 * guarda): a página Sons do livro (também na janela destacada dos Sons) toca
 * pela ponte dos sons. Só reexporta `net/ponteDosSons.ts`, o mesmo módulo que a
 * janela já carregava. Os tipos ficam em `tipos/rede.ts`.
 */

export { assinarRedeDosSons, criarPonteDosSons, informarPastaDosSons, redeDosSons } from '../net/ponteDosSons'
