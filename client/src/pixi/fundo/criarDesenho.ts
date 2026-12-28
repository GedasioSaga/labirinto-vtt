/** Qual desenho cada fundo usa. Só desce para quem tem fundo na cena: a página da jogadora não carrega esta arte à toa. */
import type { Renderer } from 'pixi.js'
import { fundoGrande } from '../../regras/fundosGrandes'
import type { DesenhoNoPalco, PedidoDoDesenho } from './desenhoNoPalco'
import { criarFundoMacio, ehMacio } from './fundoMacio'
import { ehPintado } from './fundoPintado'
import { criarLadrilhoNoPalco } from './ladrilhoNoPalco'
import { criarPintadoQueCorre } from './pintadoQueCorre'

export interface OpcoesDoDesenho {
  /** Ausente (teste) = só o ladrilho. */
  readonly renderer?: Renderer
  /** O pedido ainda vale? `false` para o desenho no meio. */
  readonly vale: () => boolean
  /** Chegou um pedaço: a tela precisa de um quadro novo. */
  readonly aoMudar: () => void
  /** O veículo em volta da cena está andando agora? */
  readonly viajando: () => boolean
}

export async function criarDesenho(pedido: PedidoDoDesenho, { renderer, vale, aoMudar, viajando }: OpcoesDoDesenho): Promise<DesenhoNoPalco | null> {
  if (fundoGrande(pedido.fundo) && renderer !== undefined) {
    const semLadrilho = ehMacio(pedido.fundo) ? await criarFundoMacio(renderer, pedido, vale) : ehPintado(pedido.fundo) ? await criarPintadoQueCorre(pedido, { vale, aoMudar, densidade: () => renderer.resolution, viajando }) : null
    if (semLadrilho !== null || !vale()) return semLadrilho
  }
  return criarLadrilhoNoPalco(pedido, vale)
}
