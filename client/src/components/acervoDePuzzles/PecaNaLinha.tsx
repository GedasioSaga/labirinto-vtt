import type { PointerEvent } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import type { PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import { ImagemOuIniciais } from '../FichaPecas'
import { IconeDoLivro } from '../livro/icones'
import { ondeAPecaEsta } from './frases'

/** O que a linha de uma peça faz: abrir o item, arrastar até o mapa e pôr no centro da vista. */
export interface AcoesDaPeca {
  abrir: (item: ItemDoCatalogo) => void
  arrastar: (evento: PointerEvent<HTMLElement>, item: ItemDoCatalogo) => void
  /** `true` = o clique é o fim de um arrasto, e não abre nada. */
  engolirClique: () => boolean
  porNoCentro?: (item: ItemDoCatalogo) => void
}

/** Uma peça com o nome inteiro e onde ela está; `de`: fora do puzzle dela (na busca), de qual ela é. A que não tem item no acervo não promete que abre; a que saiu dele fica apagada. */
export function PecaNaLinha({ peca, de, acoes }: { peca: PecaNoAcervo; de?: string; acoes: AcoesDaPeca }) {
  const { item, nome } = peca
  const onde = de === undefined ? ondeAPecaEsta(peca) : `${de}. ${ondeAPecaEsta(peca)}`
  const miolo = (
    <>
      <span className="pza-peca__foto">
        <ImagemOuIniciais imagem={peca.imagem} nome={nome} />
      </span>
      <span className="pza-peca__texto">
        <span className="pza-peca__nome">{nome}</span>
        <span className="pza-peca__onde">{onde}</span>
      </span>
    </>
  )
  if (item === null) return <li className={peca.soNoMapa ? 'pza-peca pza-peca--parada' : 'pza-peca pza-peca--parada pza-peca--fora'}>{miolo}</li>
  const { porNoCentro } = acoes
  return (
    <li className="pza-peca">
      <button
        type="button"
        className="pza-peca__abrir"
        aria-label={`Abrir ${nome}. ${onde}`}
        onPointerDown={(evento) => acoes.arrastar(evento, item)}
        // Sem isto o navegador arrasta a <img> e o nosso arrasto morre no caminho.
        onDragStart={(evento) => evento.preventDefault()}
        onClick={() => {
          if (!acoes.engolirClique()) acoes.abrir(item)
        }}
      >
        {miolo}
      </button>
      {porNoCentro !== undefined && (
        <button type="button" className="pza-peca__por" aria-label={`Pôr ${nome} no centro do mapa`} title="Pôr no centro da vista" onClick={() => porNoCentro(item)}>
          <IconeDoLivro nome="mais" />
        </button>
      )}
    </li>
  )
}
