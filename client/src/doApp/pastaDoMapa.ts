import { message } from '@tauri-apps/plugin-dialog'
import {
  conferirImportacao,
  importMapFolder,
  importMapFolderAsCopy,
  type MapaImportado,
} from '../lib/mapExport'
import { defaultMapsDir } from '../lib/mapFileIO'
import { criarPonto } from '../lib/pontos/ponteDosPontos'

/** O que "Importar mapa (pasta)" faz depois de o mestre escolher a pasta. */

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
