/**
 * FACHADA DOS MINIJOGOS PARA AS TELAS (Fase 3 da arrumação, muro tela-sem-rede
 * da guarda): os tetos que os painéis ao vivo e o pino de minijogo respeitam.
 * Só reexporta; a regra continua no par `net/<jogo>NoHost.ts` +
 * `net/protocoloDo<jogo>.ts`. Os tipos ficam em `tipos/rede.ts`.
 */

export { BOLHA_EQUIPE_MAX } from '../net/protocoloDaBolha'
export { DANCA_DURACAO_MAX_S } from '../net/protocoloDaDanca'
export { FOGO_EQUIPE_MAX } from '../net/protocoloDoFogo'
export { NOME_DO_MESTRE_NA_MESA } from '../net/jogoDeMesaNoHost'
export { jogosDaOferta } from '../net/protocoloDoJogoDeMesa'
