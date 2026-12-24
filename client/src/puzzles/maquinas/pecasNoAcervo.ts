import { idDoItemDaPeca } from '../../lib/acervoDeItens'
import { useAcervoDeItensStore } from '../../stores/acervoDeItensStore'
import { IDS_DAS_PECAS_DESENHADAS } from '../arte/pecas'
import type { IdDaPecaDesenhada } from '../tipos'

/** As peças desenhadas que já são itens do acervo, lidas agora: é com elas que o puzzle de fábrica nasce ligado. */
export function pecasDesenhadasNoAcervo(): Partial<Record<IdDaPecaDesenhada, string>> {
  const noAcervo = new Set(useAcervoDeItensStore.getState().itens.map((item) => item.id))
  const ligadas: Partial<Record<IdDaPecaDesenhada, string>> = {}
  for (const peca of IDS_DAS_PECAS_DESENHADAS) {
    const itemId = idDoItemDaPeca(peca)
    if (noAcervo.has(itemId)) ligadas[peca] = itemId
  }
  return ligadas
}
