/** A moldura da página Ficha com uma ferramenta armada (Fase 3: saiu do PropertiesPanel.tsx). */
import type { ReactNode } from 'react'
import type { DrawingTool } from '../../types/tools'
import { FichaDaFerramenta } from '../livro/FichaDaFerramenta'
import type { ToolVariantBindings } from '../ToolVariantMenu'
import { FloorLayersList, type FloorLayersListProps } from '../FloorLayersList'

/**
 * Ferramenta armada e nada selecionado: as seções da ferramenta dentro da
 * ficha dela (fatia 7), com "Camadas do chão" no fim do cartão do Chão — é nela
 * que se vê onde a primeira pincelada cai. Sem ferramenta a nomear (Selecionar
 * na mão, ou algo selecionado): as seções soltas, como sempre.
 */
export function MolduraDaFicha({
  ferramenta,
  variantes,
  camadasDoChao,
  children,
}: {
  ferramenta: DrawingTool | null
  variantes?: ToolVariantBindings
  camadasDoChao?: FloorLayersListProps
  children: ReactNode
}) {
  if (ferramenta === null) return <>{children}</>
  return (
    <FichaDaFerramenta ferramenta={ferramenta} variantes={variantes}>
      {children}
      {camadasDoChao !== undefined && (
        <div className="lb-ficha-ferramenta__camadas">
          <h3 className="gr-campo__rot">Camadas do chão</h3>
          <FloorLayersList {...camadasDoChao} />
        </div>
      )}
    </FichaDaFerramenta>
  )
}
