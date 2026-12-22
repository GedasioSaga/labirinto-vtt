import { message } from '@tauri-apps/plugin-dialog'
import {
  conferirImportacao,
  exportAdventureFolder,
  exportMapFolder,
  type FaltasDaExportacao,
  importMapFolder,
  importMapFolderAsCopy,
  type MapaImportado,
} from '../lib/mapExport'
import { defaultMapsDir, mapDirFor } from '../lib/mapFileIO'
import { criarPonto } from '../lib/pontos/ponteDosPontos'
import { comFichasGuardadas, withStoredTokens, type StoredToken } from '../lib/storedTokens'
import { useAdventureStore } from '../stores/adventureStore'
import { useMapStore } from '../stores/mapStore'
import { aventuraParaODisco, pastaDaAventuraAberta } from '../stores/persistenciaDaAventura'
import type { MapData } from '../types/map'

/** O que "Importar mapa (pasta)" e "Exportar mapa (pasta)" fazem depois de o mestre escolher a pasta. */

const COPIA = 'Guardar como cópia'
const TROCAR = 'Trocar o daqui'

/**
 * Traz a pasta para os mapas do app; `null` = o mestre cancelou. O mapa que já
 * existe aqui nunca é trocado calado: a versão do pendrive costuma ser a mais
 * velha. A cópia é o botão de partida, porque não muda nada; a troca só
 * acontece com um ponto do "Voltar no tempo" já guardado (sem ele, lança e nada
 * é trocado).
 */
export async function trazerPastaDoMapa(sourceDir: string): Promise<MapaImportado | null> {
  const mapsDir = await defaultMapsDir()
  const { nome, lugar } = await conferirImportacao(sourceDir, mapsDir)
  if (lugar === 'livre') return importMapFolder(sourceDir, mapsDir)
  if (lugar === 'mapa') {
    const resposta = await message(
      `O mapa "${nome}" já está neste computador.\n\n${COPIA}: o importado entra ao lado, e o daqui fica como está.\n\n${TROCAR}: o importado entra no lugar do daqui. Antes, um ponto do Voltar no tempo guarda o mapa de agora (o ponto não guarda imagens).`,
      { title: 'Labirinto', kind: 'warning', buttons: { yes: COPIA, no: TROCAR, cancel: 'Cancelar' } },
    )
    if (resposta === TROCAR) {
      await criarPonto('salvar')
      return importMapFolder(sourceDir, mapsDir)
    }
    if (resposta !== COPIA) return null
  }
  return importMapFolderAsCopy(sourceDir)
}

/**
 * Exporta o que está no editor, com o que ainda não foi salvo e as fichas
 * guardadas (`stored`): a aventura inteira, seja qual for a cena aberta.
 * Devolve o que não foi: as cenas que não abriram e as que ficaram sem imagem.
 */
export async function exportarMapaAberto(stored: readonly StoredToken[], destDir: string): Promise<FaltasDaExportacao> {
  const { map } = useMapStore.getState()
  const state = useAdventureStore.getState()
  const { adventure, activeSceneId, cache } = state
  if (adventure === null || activeSceneId === null) {
    await exportMapFolder(withStoredTokens(map, stored), await mapDirFor(map.id), destDir)
    return { semAbrir: [], semImagem: [] }
  }
  const comoNoArquivo = comFichasGuardadas(stored, new Set(adventure.scenes.map((scene) => scene.id)), activeSceneId)
  const mapas = new Map<string, MapData>()
  for (const [sceneId, slot] of Object.entries(cache)) if (slot.status === 'ok') mapas.set(sceneId, comoNoArquivo(sceneId, slot.map))
  mapas.set(activeSceneId, comoNoArquivo(activeSceneId, map))
  return exportAdventureFolder(
    { adventure: aventuraParaODisco(adventure), dir: await pastaDaAventuraAberta(state), mapas, tokens: stored.map((entry) => entry.token) },
    destDir,
  )
}
