import { join } from '@tauri-apps/api/path'
import { exists, remove } from '@tauri-apps/plugin-fs'
import { ehIdDeMidia, idDosBytes } from '../midia'
import { guardarMidiaDoChat, pastaDaMidia } from '../midiaNoDisco'
import type { DiscoDasImagens } from './guardaDasImagensDoChat'
import { listaDoChatNoDisco } from './listaDoChatNoDisco'

/** O disco de verdade da guarda das imagens do chat: a mídia da mesa e a lista ao lado das conversas. */
export const discoDasImagensDoChat: DiscoDasImagens = {
  ...listaDoChatNoDisco,
  gravar: guardarMidiaDoChat,
  conferir: async (bytes) => {
    const id = await idDosBytes(bytes)
    return id === null ? null : { id, existe: await exists(await join(await pastaDaMidia(), id)) }
  },
  apagar: async (id) => {
    if (!ehIdDeMidia(id)) return
    const caminho = await join(await pastaDaMidia(), id)
    if (await exists(caminho)) await remove(caminho)
  },
}
