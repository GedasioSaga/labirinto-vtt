import { origemDaPeca } from '../../puzzles/acervo/origem'
import type { CartaoDoPuzzle, PecaNoAcervo } from '../../puzzles/acervo/agrupar'
import { idDoItemDaPeca, itemDaPecaDesenhada } from '../../lib/acervoDeItens'
import { guardarPecaDesenhada } from '../../puzzles/arte/rasterizar'
import type { IdDaPecaDesenhada } from '../../puzzles/tipos'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { garantirLaminasNoAcervo } from '../puzzles/camadasNoEditor'
import { garantirPecaQueFaltaNoAcervo } from '../puzzles/deslizantesNoEditor'
import { garantirMateriaisNoAcervo } from '../puzzles/materiaisDoBarcoNoEditor'
import { garantirPlacasNoAcervo } from '../puzzles/relevoNoEditor'

/** A peça apagada que o programa sabe desenhar de novo; a que o mestre subiu só ele tem. */
export function daParaTrazer(peca: Pick<PecaNoAcervo, 'itemId' | 'item'>): boolean {
  return peca.item === null && origemDaPeca(peca.itemId) !== null
}

/** A peça desenhada no acervo, com a imagem gravada; a que já está lá fica como o mestre a deixou. */
export async function guardarDesenhada(peca: IdDaPecaDesenhada): Promise<void> {
  const id = idDoItemDaPeca(peca)
  const jaEsta = () => useAcervoDeItensStore.getState().itens.some((item) => item.id === id)
  if (jaEsta()) return
  const imagem = await guardarPecaDesenhada(peca)
  // Entrou enquanto o desenho saía (dois toques).
  if (jaEsta()) return
  const lugar = itemDaPecaDesenhada(peca, imagem, useAcervoDeItensStore.getState().pastas)
  await useAcervoDeItensStore.getState().salvarItem(lugar.item, lugar.pastas)
}

/** Põe de volta no acervo as peças do puzzle que não estão lá: o mesmo desenho e o mesmo id, e por isso as mesmas peças. */
export async function trazerDeVolta({ arte, pecas }: Pick<CartaoDoPuzzle, 'arte' | 'pecas'>): Promise<void> {
  for (const { itemId, item } of pecas) {
    const origem = item === null ? origemDaPeca(itemId) : null
    // Uma por vez: cada gravação do acervo parte da anterior.
    if (origem?.tipo === 'desenhada') await guardarDesenhada(origem.peca)
  }
  if (arte === null) return
  await garantirPlacasNoAcervo(arte)
  await garantirLaminasNoAcervo(arte)
  await garantirPecaQueFaltaNoAcervo(arte)
  await garantirMateriaisNoAcervo(arte)
}
