import { useEffect, useState, type ReactNode } from 'react'
import { useAcervoDePuzzlesStore } from '../../stores/acervoDePuzzlesStore'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { CampoSeg, type OpcaoDoSeg } from '../grimorio/CampoSeg'
import { TituloDaPagina } from './FolhaDoLivro'
import { IconeDoLivro } from './icones'
import './paginas.css'

type ParteDoAcervo = 'tokens' | 'itens' | 'puzzles' | 'jeitos'

const PARTES: readonly OpcaoDoSeg<ParteDoAcervo>[] = [
  { valor: 'tokens', rotulo: 'Tokens', icone: <IconeDoLivro nome="ficha" /> },
  { valor: 'itens', rotulo: 'Itens', icone: <IconeDoLivro nome="joia" /> },
]
/** 26/12/2026: as peças de puzzle juntas pelo puzzle a que pertencem. */
const PARTE_DOS_PUZZLES: OpcaoDoSeg<ParteDoAcervo> = { valor: 'puzzles', rotulo: 'Puzzles' }
/** R2.4 da rotina de NPC: os jeitos que se arrastam até a ficha. */
const PARTE_DOS_JEITOS: OpcaoDoSeg<ParteDoAcervo> = { valor: 'jeitos', rotulo: 'Jeitos', icone: <IconeDoLivro nome="pessoa" /> }

export interface PaginaAcervoProps {
  /** O acervo de tokens (`TokenLibraryPanel`). */
  tokens: ReactNode
  /** O acervo de itens (`AcervoDeItensPanel`); ausente, a página é só a dos tokens, sem a escolha. */
  itens?: ReactNode
  /** Os puzzles e as peças deles (`components/acervoDePuzzles/`); ausente, sem a parte. */
  puzzles?: ReactNode
  /** Os jeitos da rotina de NPC (`components/vida/AcervoDosJeitos.tsx`); ausente, sem a parte. */
  jeitos?: ReactNode
  /** O acervo de tokens mostra também as fichas de NPC da aventura aberta: o subtítulo diz isso. */
  comFichas?: boolean
  /** Cresce a cada "Mostrar no Acervo" (coluna dos jogadores): a página volta para os tokens. */
  pedidosDeMostrar?: number
}

/**
 * Página Acervo do livro do mestre (fatia 18b): o seg do protótipo escolhe
 * entre o acervo de tokens e o de itens, um de cada vez. Os dois ficam
 * montados e só o escolhido à vista (`hidden` no outro), como as páginas do
 * livro: trocar não perde a pasta que se estava criando nem o item aberto. A dos
 * puzzles é a exceção: só existe à vista (ela acompanha o mapa a cada mudança), e
 * o que o mestre deixou nela mora em `acervoDePuzzlesStore`.
 */
export function PaginaAcervo({ tokens, itens, puzzles, jeitos, comFichas = false, pedidosDeMostrar = 0 }: PaginaAcervoProps) {
  const todas = [...PARTES, ...(puzzles === undefined ? [] : [PARTE_DOS_PUZZLES]), ...(jeitos === undefined ? [] : [PARTE_DOS_JEITOS])]
  // Quatro nomes não cabem com ícone no painel estreito, e o nome diz mais que o ícone.
  const partes = todas.length > 3 ? todas.map(({ valor, rotulo }) => ({ valor, rotulo })) : todas
  const [parte, setParte] = useState<ParteDoAcervo>('tokens')
  // "Mostrar no Acervo" com a parte dos itens à vista: as fichas moram nos tokens.
  const [pedidosVistos, setPedidosVistos] = useState(pedidosDeMostrar)
  if (pedidosDeMostrar !== pedidosVistos) {
    setPedidosVistos(pedidosDeMostrar)
    setParte('tokens')
  }
  // "Ver na aba Puzzles", da aba Itens.
  const pedidosDosPuzzles = useAcervoDePuzzlesStore((estado) => estado.pedidos)
  const [puzzlesVistos, setPuzzlesVistos] = useState(pedidosDosPuzzles)
  if (pedidosDosPuzzles !== puzzlesVistos) {
    setPuzzlesVistos(pedidosDosPuzzles)
    setParte('puzzles')
  }
  // "Abrir os Itens" e "Abrir os Jeitos", das frases que só davam o endereço.
  const pedida = useLivroDoMestreStore((estado) => estado.parteDoAcervo)
  useEffect(() => {
    if (pedida === null) return
    if ((pedida === 'itens' ? itens : jeitos) !== undefined) setParte(pedida)
    useLivroDoMestreStore.getState().parteAtendida()
  }, [pedida, itens, jeitos])
  const paginaAberta = useLivroDoMestreStore((estado) => estado.pagina === 'acervo')
  return (
    <>
      <TituloDaPagina titulo="Acervo" sub={parte === 'puzzles' ? 'Os puzzles e as peças deles, deste e dos outros mapas' : comFichas ? 'Tokens do app e as fichas de NPC desta aventura' : 'Do app, vale para todas as aventuras'} />
      <div className="lb-zona gr-paginas lb-acervo-pagina">
        {(itens !== undefined || puzzles !== undefined || jeitos !== undefined) && <CampoSeg nomeAcessivel="O que mostrar" opcoes={partes} valor={parte} onChange={setParte} />}
        <div className="lb-acervo-pagina__parte" hidden={parte !== 'tokens'}>
          {tokens}
        </div>
        {itens !== undefined && (
          <div className="lb-acervo-pagina__parte" hidden={parte !== 'itens'}>
            {itens}
          </div>
        )}
        {puzzles !== undefined && parte === 'puzzles' && paginaAberta && <div className="lb-acervo-pagina__parte">{puzzles}</div>}
        {jeitos !== undefined && (
          <div className="lb-acervo-pagina__parte" hidden={parte !== 'jeitos'}>
            {jeitos}
          </div>
        )}
      </div>
    </>
  )
}
