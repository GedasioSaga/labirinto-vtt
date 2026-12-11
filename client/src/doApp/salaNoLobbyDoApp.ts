import { campanhaDaPasta } from '../components/nuvem/ponteDoLobby'
import type { SalaNoLobby } from '../net/nuvem/salaNoLobby'
import { useAdventureStore } from '../stores/adventureStore'
import { useNuvemStore, type CampanhaNoApp } from '../stores/nuvemStore'

/** Ao fechar o app, quanto se espera o Lobby tirar a sala do ar: sem resposta, ele a esquece sozinho em até 10 min. */
const FECHAR_NO_LOBBY_MAX_MS = 1_500

/** ENTRAR PELO LOBBY: a campanha da pasta no sincronizador ligado; `null` = ele não ligou para esta pasta. */
export function campanhaLigadaDaPasta(campanhas: Record<string, CampanhaNoApp>, pastaId: string): string | null {
  return Object.values(campanhas).find((campanha) => campanha.pastaId === pastaId)?.campanhaId ?? null
}

/**
 * ENTRAR PELO LOBBY ("Entrar na mesa agora"): a campanha do Lobby da pasta da
 * aventura aberta, a do sincronizador ligado ou, antes de ele ligar, a da
 * lista no disco. `null` = mapa fora das pastas, pasta fora do Lobby ou fora
 * do app: a sala segue só pelo código, nome e PIN.
 */
export async function campanhaDaPastaAberta(): Promise<string | null> {
  const pasta = useAdventureStore.getState().pasta
  if (pasta === null) return null
  const ligada = campanhaLigadaDaPasta(useNuvemStore.getState().campanhas, pasta.pastaId)
  if (ligada !== null) return ligada
  const noDisco = await campanhaDaPasta(pasta.pastaId)
  return noDisco === null ? null : noDisco.campanhaId
}

/** Tira a sala do Lobby sem segurar o fechamento do app mais que `FECHAR_NO_LOBBY_MAX_MS`. */
export async function fecharNoLobbyComPrazo(sala: SalaNoLobby | null): Promise<void> {
  if (sala === null) return
  let relogio: ReturnType<typeof setTimeout> | undefined
  try {
    await Promise.race([
      sala.fechar(),
      new Promise<void>((resolve) => {
        relogio = setTimeout(resolve, FECHAR_NO_LOBBY_MAX_MS)
      }),
    ])
  } finally {
    clearTimeout(relogio)
  }
}
