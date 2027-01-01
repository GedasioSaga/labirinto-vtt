/** SORTEAR OUTRO E GUARDAR O QUE ELE FEZ: o mundo novo se ergue no trabalhador, e a cena só muda quando tudo achou lugar nele. Um passo só do Ctrl+Z. */
import { erguer } from '../../mundo/erguidos'
import { novoId } from '../../mundo/mao'
import { comODesenhoDele, levarParaOutro } from '../../regras/mundo/levarParaOutro'
import type { MundoDaCena } from '../../types/mapa/mundo'
import { useMapStore } from '../mapStore'
import { outroMundo } from './mundoNovo'

/** `false`: ele mexeu no mapa enquanto a conta corria, e nada mudou. */
export async function outroMundoGuardando(muda: Partial<MundoDaCena>): Promise<boolean> {
  const antes = useMapStore.getState().map.mundo
  if (!antes) return false
  const de = await erguer(antes), base = comODesenhoDele(antes, de, outroMundo(antes, muda)), para = await erguer(base)
  if (useMapStore.getState().map.mundo !== antes) return false
  useMapStore.getState().mudarMundo(() => levarParaOutro(antes, de, base, para, novoId))
  return true
}
