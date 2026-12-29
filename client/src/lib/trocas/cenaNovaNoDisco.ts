import type { MapData } from '../../types/map'
import type { SceneEntry } from '../adventure'
import { lerAventuraDaPasta } from '../doMapFileIO/aventuraDaPasta'
import { naFilaDaAventura } from '../doMapFileIO/filaDaAventura'
import { exigirFormatoConhecido } from '../formatoDosArquivos'
import { exists } from '../fsDaJanela'
import { gravarAventuraNoDisco, scenePath } from '../mapFileIO'

/** `guardada` = foi agora ao disco, inteira; `ja_gravada` = já tinha arquivo; `sem_lista` = não há lista de cenas onde pô-la. */
export type GuardaDaCena = 'guardada' | 'ja_gravada' | 'sem_lista'

/**
 * A CENA CRIADA DEPOIS DO ÚLTIMO SALVAR, na primeira troca de moeda ou item
 * dela (28/12/2026). A ficha do jogador vai sozinha ao disco, e o diário das
 * trocas só se aplica por cima de um arquivo: sem ela, descartar o mapa levava
 * junto as fichas do cassino e os itens pagos. Vai só esta cena: as outras e o
 * resto da aventura continuam como no último Salvar.
 *
 * O mapa que nunca foi salvo não tem `adventure.json`, e o de outra aventura (ou
 * danificado) não é nosso para mexer: `sem_lista`, e o mestre é avisado.
 */
export function guardarCenaNova(dir: string, adventureId: string, entry: SceneEntry, map: MapData): Promise<GuardaDaCena> {
  return naFilaDaAventura(async () => {
    if (await exists(await scenePath(dir, entry.file))) return 'ja_gravada'
    const naPasta = await lerAventuraDaPasta(dir)
    if (naPasta.estado !== 'lida' || naPasta.adventure.id !== adventureId) return 'sem_lista'
    const { adventure } = naPasta
    exigirFormatoConhecido('aventura', adventure.version)
    exigirFormatoConhecido('mapa', map.versaoDoFormato)
    const scenes = adventure.scenes.some(({ id }) => id === entry.id) ? adventure.scenes : [...adventure.scenes, comPastaConhecida(entry, adventure.scenes)]
    await gravarAventuraNoDisco(dir, { ...adventure, scenes }, [{ file: entry.file, map }])
    return 'guardada'
  })
}

/** A cena "de fora" que também é nova não está na lista do disco: esta entra no primeiro nível até o Salvar. */
function comPastaConhecida(entry: SceneEntry, scenes: readonly SceneEntry[]): SceneEntry {
  if (entry.parentId === undefined || scenes.some(({ id }) => id === entry.parentId)) return entry
  const { parentId: _nova, ...semPasta } = entry
  return semPasta
}
