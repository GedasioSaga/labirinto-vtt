/**
 * Campos do formato 41 do `map.json` (29/12/2026): a caverna cavada na rocha (`MapData.cavernas`), a água e a luz que a ferramenta dela põe
 * (`daCaverna`), a margem molhada, o brilho da lava e a luz escolhida em cada peça (`Prop.luz`). O app que só conhece o anterior os apagaria
 * ao gravar. A caverna, a água e a luz saíram juntas numa versão só: por isso o mesmo número.
 */
import type { MapData } from '../../types/map'

export type MapaDoFormato41 = Pick<MapData, 'cavernas' | 'aguas' | 'props'>

export const usaCampoDoFormato41 = ({ cavernas, aguas, props }: MapaDoFormato41): boolean =>
  (cavernas ?? []).length > 0 ||
  (aguas ?? []).some((a) => a.daCaverna !== undefined || a.margemMolhada !== undefined || a.brilhoDaLava !== undefined) ||
  props.some((p) => p.luz !== undefined || p.daCaverna !== undefined)
