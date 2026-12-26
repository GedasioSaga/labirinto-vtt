import { memo } from 'react'
import { urlDaFigura } from '../../puzzles/camadas/arte'
import { camadasDoPuzzle } from '../../puzzles/camadas/camadas'
import { deslizantesDoPuzzle } from '../../puzzles/deslizantes/deslizantes'
import type { CartaoDoPuzzle, PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import { ImagemOuIniciais } from '../FichaPecas'
import { useImagemDaMesa } from '../ImagemDaMesa'
import { MiniaturaDoPuzzle } from '../puzzles/MeusPuzzles'

/** Quantas peças o leque mostra: é a imagem do puzzle de que só sobraram as peças. */
const PECAS_NO_LEQUE = 4

/**
 * A IMAGEM DO PUZZLE PRONTO, por onde o mestre reconhece qual é: a figura inteira da mesa de luz e do tabuleiro
 * deslizante (a miniatura de Meus puzzles mostra o visual de fundo deles, igual em todos), e a de sempre nos outros.
 */
export const ArteDoPuzzle = memo(function ArteDoPuzzle({ cartao, prefixo }: { cartao: Pick<CartaoDoPuzzle, 'arte' | 'pecas'>; prefixo: string }) {
  const resolver = useImagemDaMesa()
  if (cartao.arte === null) return <Leque pecas={cartao.pecas} />
  const camadas = camadasDoPuzzle(cartao.arte)
  const deslizantes = deslizantesDoPuzzle(cartao.arte)
  const figura = camadas ?? deslizantes
  if (figura === null) return <MiniaturaDoPuzzle puzzle={cartao.arte} prefixo={prefixo} />
  const src = figura.figura === 'imagem' ? resolver(figura.imagem) : urlDaFigura(figura.figura, camadas?.codigo ?? '')
  if (src === null) return <Leque pecas={cartao.pecas} />
  return (
    <span className="pzm-mini pza-figura" data-material={figura.material} aria-hidden="true">
      <img className="pza-figura__arte" src={src} alt="" draggable={false} />
      {deslizantes !== null && <span className="pza-figura__grade" style={{ backgroundSize: `${100 / deslizantes.lado}% ${100 / deslizantes.lado}%` }} />}
    </span>
  )
})

/** As próprias peças, lado a lado, quando não dá para saber que figura elas formam. */
function Leque({ pecas }: { pecas: readonly PecaNoAcervo[] }) {
  return (
    <span className="pzm-mini pza-leque" aria-hidden="true">
      {pecas.slice(0, PECAS_NO_LEQUE).map((peca) => (
        <span key={peca.itemId} className="pza-leque__peca">
          <ImagemOuIniciais imagem={peca.item?.imagem ?? null} nome={peca.nome} />
        </span>
      ))}
    </span>
  )
}
