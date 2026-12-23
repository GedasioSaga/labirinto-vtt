import { appDataDir, join } from '@tauri-apps/api/path'
import { exists, readTextFile, remove } from '@tauri-apps/plugin-fs'
import { CHAT_ROOT_DIR } from '../chatStore'
import { ensureDir, writeTextFileSafely } from '../mapFileIO'
import { ehIdDeMidia, idDosBytes } from '../midia'
import { guardarMidia, pastaDaMidia } from '../midiaNoDisco'
import type { DiscoDasImagens } from './guardaDasImagensDoChat'

const ARQUIVO_DA_LISTA = 'imagens.json'

const pastaDoChat = async (): Promise<string> => join(await appDataDir(), CHAT_ROOT_DIR)

/** O disco de verdade da guarda das imagens do chat: a mídia da mesa e a lista ao lado das conversas. */
export const discoDasImagensDoChat: DiscoDasImagens = {
  gravar: guardarMidia,
  conferir: async (bytes) => {
    const id = await idDosBytes(bytes)
    return id === null ? null : { id, existe: await exists(await join(await pastaDaMidia(), id)) }
  },
  apagar: async (id) => {
    if (!ehIdDeMidia(id)) return
    const caminho = await join(await pastaDaMidia(), id)
    if (await exists(caminho)) await remove(caminho)
  },
  lerLista: async () => {
    const caminho = await join(await pastaDoChat(), ARQUIVO_DA_LISTA)
    return (await exists(caminho)) ? readTextFile(caminho) : null
  },
  gravarLista: async (texto) => {
    const pasta = await pastaDoChat()
    await ensureDir(pasta)
    await writeTextFileSafely(await join(pasta, ARQUIVO_DA_LISTA), texto)
  },
}
