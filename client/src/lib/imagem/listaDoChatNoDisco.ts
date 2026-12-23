import { appDataDir, join } from '@tauri-apps/api/path'
import { exists, readTextFile } from '@tauri-apps/plugin-fs'
import { CHAT_ROOT_DIR } from '../chatStore'
import { ensureDir, writeTextFileSafely } from '../mapFileIO'
import { tirarDoChat, type LugarDaLista } from './listaDasImagensDoChat'

const ARQUIVO_DA_LISTA = 'imagens.json'

const pastaDoChat = async (): Promise<string> => join(await appDataDir(), CHAT_ROOT_DIR)

/** A lista do que é do chat, ao lado das conversas. */
export const listaDoChatNoDisco: LugarDaLista = {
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

/** Todo caminho que põe imagem em `<appData>/midia` chama isto antes; o próprio chat, não. */
export const deixarDeSerDoChat = (ids: readonly string[]): Promise<void> => tirarDoChat(listaDoChatNoDisco, ids)
