import { escolhaParaGravar, matoQueVale } from '../../regras/bordas/escolhaDoMato'
import { papelDoMaterial } from '../../regras/bordas/tabelas'
import { useMapStore } from '../../stores/mapStore'
import type { FloorPiece } from '../../types/map'
import type { MatoDaBeira } from '../../types/mapa/bordas'
import { Essencial } from '../grimorio/Cartoes'
import { MatoDaBeiraControls } from './MatoDaBeiraControls'

function BlocoDaTrilha({ item, id, mato }: { item: 'chao' | 'desenho'; id: string; mato: MatoDaBeira | undefined }) {
  const bordas = useMapStore((s) => s.map.bordas)
  const definirMatoDaTrilha = useMapStore((s) => s.definirMatoDaTrilha)
  return (
    <Essencial>
      <MatoDaBeiraControls
        mato={matoQueVale(bordas, mato)}
        deQuem="trilha"
        aoMudar={(novo, arrastando) => definirMatoDaTrilha(item, id, escolhaParaGravar(bordas, novo), arrastando ? `mato-${id}` : undefined)}
      />
    </Essencial>
  )
}

/** "Mato na beira" na ficha da peça de Chão que é trilha (terra, calçamento, cascalho...). A grama, a sala e o buraco não têm. */
export function MatoDaPecaDeChao({ piece }: { piece: FloorPiece }) {
  if (piece.op !== 'add' || piece.material === undefined || papelDoMaterial(piece.material) !== 'caminho') return null
  return <BlocoDaTrilha item="chao" id={piece.id} mato={piece.mato} />
}

/** "Mato na beira" na ficha do Caminho selecionado sozinho. Lê a store direto, como a trava do desenho. */
export function MatoDoCaminho() {
  const caminho = useMapStore((s) => {
    const alvo = s.selection.length === 1 && s.selection[0].kind === 'drawing' ? s.selection[0].id : null
    return s.map.drawings.find((d) => d.id === alvo)
  })
  if (caminho?.kind !== 'path') return null
  return <BlocoDaTrilha item="desenho" id={caminho.id} mato={caminho.mato} />
}
