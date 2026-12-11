import { useMemo } from 'react'
import { ehCategoriaDeMunicao, type ItemDoCatalogo } from '../../lib/acervoDeItens'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { useCatalogoStore } from '../../stores/catalogoStore'
import { sistemaPorId, useRpgStore } from '../../stores/rpgStore'
import { sistemaAtivo, useAdventureStore } from '../../stores/adventureStore'
import { SISTEMA_ONE_PIECE } from '../../lib/sistemaOnePiece'
import type { SistemaDeRpg } from '../../lib/sistemaDeRpg'
import { useCatalogoDoSeletor } from '../batalha/editor/pecas/condicoesNoSeletor'

/** As munições do Acervo (pelo tipo, ou pela categoria do item ainda não convertido), menos a própria arma. */
export function useMunicoesDoAcervo(armaId: string): ItemDoCatalogo[] {
  const itens = useAcervoDeItensStore((state) => state.itens)
  return useMemo(() => itens.filter((candidato) => candidato.id !== armaId && (candidato.tipo === 'municao' || (candidato.tipo === undefined && ehCategoriaDeMunicao(candidato.categoria)))), [itens, armaId])
}

/** O sistema das fichas: o do livro aberto, senão o da aventura, senão o One Piece (os atributos da soma e do bônus). */
export function useSistemaDoEditor(): SistemaDeRpg {
  const doLivro = useCatalogoStore((state) => state.sistemaId)
  const daAventura = useAdventureStore(sistemaAtivo)
  return useRpgStore((state) => sistemaPorId(state.biblioteca, doLivro ?? daAventura) ?? sistemaPorId(state.biblioteca, daAventura)) ?? SISTEMA_ONE_PIECE
}

/** As condições que as peças do item oferecem: as do catálogo (de fábrica e as criadas), a mesma lista das técnicas (rework das condições, E7). */
export function useNomesDasCondicoes(): string[] {
  const catalogo = useCatalogoDoSeletor()
  return useMemo(() => catalogo.opcoes.map((opcao) => opcao.nome), [catalogo])
}
