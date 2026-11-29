import { useEffect, useRef } from 'react'
import type { ItemDoCatalogo } from '../../lib/acervoDeItens'
import { guardarMidia, urlDaMidiaNoMestre } from '../../lib/midiaNoDisco'
import { descricaoDaPecaQueFalta, deslizantesDoPuzzle, idDoItemDaPecaQueFalta, nomeDaPecaQueFalta, pecaForaAtiva } from '../../puzzles/deslizantes/deslizantes'
import { pngDaPecaQueFalta } from '../../puzzles/deslizantes/raster'
import { CATEGORIA_DA_PECA_DE_PUZZLE, type DeslizantesDoPuzzle, type Puzzle } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { naPastaDasPecas } from './relevoNoEditor'

/**
 * A PEÇA QUE FALTA DAS DESLIZANTES NO EDITOR (29/11): com "Está fora: vira um
 * item", a peça de baixo à direita da figura vira um item do acervo (categoria
 * "Peça de puzzle", na pasta dela), com o PNG do mesmo pedaço da figura e a
 * moldura do material (`puzzles/deslizantes/raster.ts`). O id é fixo pela
 * figura, material e grade (`idDoItemDaPecaQueFalta`): pôr de novo cai no mesmo
 * item, e o mestre o esconde no mapa como qualquer item (baú, chão, NPC).
 */

/** A peça que falta do tabuleiro, se ela está fora e ainda não está no acervo; `null` = nada a fazer. */
function pecaForaDoAcervo(puzzle: Puzzle, idsNoAcervo: ReadonlySet<string>): { deslizantes: DeslizantesDoPuzzle; itemId: string } | null {
  const deslizantes = deslizantesDoPuzzle(puzzle)
  if (deslizantes === null || !pecaForaAtiva(deslizantes)) return null
  const itemId = idDoItemDaPecaQueFalta(deslizantes)
  return itemId === null || idsNoAcervo.has(itemId) ? null : { deslizantes, itemId }
}

/** Põe no acervo a peça que falta, se ainda não está lá. Devolve se entrou; lança com a frase pronta. */
export async function garantirPecaQueFaltaNoAcervo(puzzle: Puzzle): Promise<boolean> {
  const falta = pecaForaDoAcervo(puzzle, new Set(useAcervoDeItensStore.getState().itens.map((item) => item.id)))
  if (falta === null) return false
  const { deslizantes, itemId } = falta
  const urlDaImagem = deslizantes.figura === 'imagem' && deslizantes.imagem !== null ? await urlDaMidiaNoMestre(deslizantes.imagem) : null
  const imagem = await guardarMidia(await pngDaPecaQueFalta(deslizantes, urlDaImagem))
  // Outra gravação pode ter posto o mesmo item enquanto o PNG saía.
  if (useAcervoDeItensStore.getState().itens.some((item) => item.id === itemId)) return false
  const base: ItemDoCatalogo = { id: itemId, nome: nomeDaPecaQueFalta(deslizantes), imagem, descricao: descricaoDaPecaQueFalta(deslizantes), categoria: CATEGORIA_DA_PECA_DE_PUZZLE, preco: null, empilhavel: false }
  const lugar = naPastaDasPecas(base, useAcervoDeItensStore.getState().pastas)
  await useAcervoDeItensStore.getState().salvarItem(lugar.item, lugar.pastas)
  return true
}

/**
 * Sempre que a peça que falta muda (ligou "Está fora", outra figura, material,
 * grade ou imagem, o Desfazer, o puzzle aberto noutro computador), ela entra no
 * acervo se ainda não estiver. Espera o acervo poder gravar; o aviso diz onde ela foi.
 */
export function useGarantirPecaQueFaltaNoAcervo(puzzle: Puzzle | null, avisar: (texto: string, tipo?: 'info' | 'error') => void): void {
  const podeGravar = useAcervoDeItensStore((estado) => estado.podeGravar)
  const atual = useRef({ puzzle, avisar })
  useEffect(() => {
    atual.current = { puzzle, avisar }
  })
  const deslizantes = puzzle === null ? null : deslizantesDoPuzzle(puzzle)
  const chave = deslizantes !== null && pecaForaAtiva(deslizantes) ? (idDoItemDaPecaQueFalta(deslizantes) ?? '') : ''
  useEffect(() => {
    if (chave === '' || !podeGravar) return
    let vivo = true
    const agora = atual.current.puzzle
    if (agora === null) return
    garantirPecaQueFaltaNoAcervo(agora).then(
      (entrou) => {
        if (vivo && entrou) atual.current.avisar('A peça que falta foi para o acervo, na pasta Peça de puzzle. Esconda-a num baú, no chão ou com um NPC.')
      },
      (erro: unknown) => {
        if (vivo) atual.current.avisar(`A peça que falta não entrou no acervo: ${erro instanceof Error ? erro.message : String(erro)}.`, 'error')
      },
    )
    return () => {
      vivo = false
    }
  }, [chave, podeGravar])
}
