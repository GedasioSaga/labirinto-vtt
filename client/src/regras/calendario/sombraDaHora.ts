/** A SOMBRA DO SOL E O CALENDÁRIO (22/12/2026, item 44): o que a hora faz com ela nesta cena, para a tela só dizer o que acontece. Pura. */
import type { MapData } from '../../types/map'
import { solDaCena } from '../sombra/sol'

/** Duas horas do mesmo dia claro: se o sol é o mesmo nas duas, a hora não manda nele. */
const DE_MANHA = { periodo: 'dia', hora: 8 } as const
const DE_TARDE = { periodo: 'dia', hora: 15 } as const

/** A sombra anda com a hora? Não anda com as sombras da cena desligadas, nem com o sol fixo ou sem sol. Quem sabe é o próprio sol. */
export function sombraAndaComAHora(sombras: MapData['sombras']): boolean {
  if (sombras === undefined) return false
  const manha = solDaCena(sombras, DE_MANHA)
  const tarde = solDaCena(sombras, DE_TARDE)
  return manha !== null && tarde !== null && (manha.x !== tarde.x || manha.y !== tarde.y || manha.comprimento !== tarde.comprimento)
}
