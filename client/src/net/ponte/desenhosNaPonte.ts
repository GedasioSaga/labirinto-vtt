/** O QUE CADA JOGADORA RECEBE DESENHADO À PARTE DO RECORTE: a imagem de fundo do mestre e a folha do mapa do mundo. */
import { type ContextoDoFundoNaPonte, criarFundoNaPonte } from './fundoNaPonte'
import { criarMundoNaPonte } from './mundoNaPonte'

/** `deTeste`: a ponte da Visão de jogador. O que ela mostra não conta como o grupo ter estado no mapa. */
export function criarDesenhosNaPonte(ctx: ContextoDoFundoNaPonte & { deTeste: boolean }): { esquecerDesenhos: () => void } {
  const { esquecerFundo } = criarFundoNaPonte(ctx), { esquecerMundo } = criarMundoNaPonte(ctx)
  return { esquecerDesenhos: () => { esquecerFundo(); esquecerMundo() } }
}
