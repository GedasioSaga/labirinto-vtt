/** O QUE CADA JOGADORA RECEBE DESENHADO À PARTE DO RECORTE: a imagem de fundo do mestre e a folha do mapa do mundo. */
import { type ContextoDoFundoNaPonte, criarFundoNaPonte } from './fundoNaPonte'
import { criarMundoNaPonte } from './mundoNaPonte'

export function criarDesenhosNaPonte(ctx: ContextoDoFundoNaPonte): { esquecerDesenhos: () => void } {
  const { esquecerFundo } = criarFundoNaPonte(ctx), { esquecerMundo } = criarMundoNaPonte(ctx)
  return { esquecerDesenhos: () => { esquecerFundo(); esquecerMundo() } }
}
