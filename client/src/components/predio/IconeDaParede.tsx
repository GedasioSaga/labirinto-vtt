import { COR_DO_MATERIAL } from '../../texturas/fachada/pintarFachada'
import type { MaterialDoPredio } from '../../types/mapa/predios'

/** O que se risca por cima da cor de cada parede, num quadrado de 20. */
const RISCOS: Readonly<Record<MaterialDoPredio, string>> = {
  reboco: '',
  pedra: 'M2 8h16M2 14h16M9 2v6M5 8v6M13 8v6M9 14v4',
  enxaimel: 'M2 10h16M10 2v16M2 18l8-8M18 10l-8-8',
  madeira: 'M6 2v16M10 2v16M14 2v16',
  tijolo: 'M2 6h16M2 10h16M2 14h16M7 2v4M14 2v4M4 6v4M11 6v4M7 10v4M14 10v4M4 14v4M11 14v4',
  concreto: 'M2 9h16M10 2v16',
  vidro: 'M2 10h16M7 2v16M13 2v16M3 7l4-4',
}

/** Uma amostra da parede, na cor dela. */
export function IconeDaParede({ material }: { material: MaterialDoPredio }) {
  return (
    <svg viewBox="0 0 20 20" aria-hidden="true">
      <rect x="1.5" y="1.5" width="17" height="17" rx="2.5" fill={COR_DO_MATERIAL[material]} />
      <path d={RISCOS[material]} fill="none" stroke="rgba(30, 20, 10, 0.55)" strokeWidth="1" />
    </svg>
  )
}
