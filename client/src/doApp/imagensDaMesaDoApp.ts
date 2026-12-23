import { discoDasImagensDoChat } from '../lib/imagem/discoDasImagensDoChat'
import { criarGuardaDasImagens } from '../lib/imagem/guardaDasImagensDoChat'
import { reduzirImagemDoChat } from '../lib/imagem/oficinaDaImagemDoChat'
import type { ImagensDaMesa } from '../net/ponte/imagemDoChatNaPonte'
import { useImagensDoChatStore } from '../stores/imagensDoChatStore'

/** IMAGEM DO CHAT (23/12/2026): a oficina, o disco e a chave dos jogadores, ligados à ponte da sala. */
export function imagensDaMesaDoApp(lerMesa: () => string): ImagensDaMesa {
  const guarda = criarGuardaDasImagens(discoDasImagensDoChat, lerMesa, (uso) => useImagensDoChatStore.getState().anotarUso(uso))
  return {
    ...guarda,
    reduzir: reduzirImagemDoChat,
    jogadoresPodem: () => useImagensDoChatStore.getState().jogadoresPodem,
    aoMudarAChave: (avisar) =>
      useImagensDoChatStore.subscribe((agora, antes) => {
        if (agora.jogadoresPodem !== antes.jogadoresPodem) avisar()
      }),
  }
}
