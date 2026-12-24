import { escolhaParaGravar, matoQueVale } from '../../regras/bordas/escolhaDoMato'
import { ehCaminhoPintado } from '../../regras/bordas/tabelas'
import { useMapStore } from '../../stores/mapStore'
import { MatoDaBeiraControls } from './MatoDaBeiraControls'

/**
 * Embaixo da textura na mão: o mato das trilhas PINTADAS, quando ela é de trilha (24/12/2026). As pinceladas se fundem numa
 * mancha e não têm ficha: a escolha é uma só, para todas da cena.
 */
export function BordaDaTextura({ textura }: { textura: string }) {
  const bordas = useMapStore((s) => s.map.bordas)
  const definirBordas = useMapStore((s) => s.definirBordas)
  if (!ehCaminhoPintado(textura)) return null
  return (
    <MatoDaBeiraControls
      mato={matoQueVale(bordas, bordas?.pintada)}
      deQuem="pintadas"
      aoMudar={(mato, arrastando) => definirBordas({ pintada: escolhaParaGravar(bordas, mato) }, arrastando ? 'bordas-pintada-forca' : undefined)}
    />
  )
}
