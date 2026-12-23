import { create } from 'zustand'
import type { UsoDasImagens } from '../lib/imagem/guardaDasImagensDoChat'

/**
 * IMAGENS NO CHAT, no app do mestre (23/12/2026): a chave "Jogadores podem mandar imagem" e quanto a mesa já guarda. A chave é
 * do computador do mestre, como o som, vale para as mesas dele e nasce ligada.
 */
export const CHAVE_DOS_JOGADORES = 'lb-chat-jogadores-mandam-imagem'

const NADA: UsoDasImagens = { quantas: 0, bytes: 0 }

/** Storage bloqueado ou vazio: ligada. */
function lerChave(): boolean {
  try {
    return localStorage.getItem(CHAVE_DOS_JOGADORES) !== '0'
  } catch {
    return true
  }
}

interface ImagensDoChatState {
  jogadoresPodem: boolean
  uso: UsoDasImagens
  definirJogadoresPodem: (podem: boolean) => void
  anotarUso: (uso: UsoDasImagens) => void
}

export const useImagensDoChatStore = create<ImagensDoChatState>()((set) => ({
  jogadoresPodem: lerChave(),
  uso: NADA,
  definirJogadoresPodem: (jogadoresPodem) => {
    set({ jogadoresPodem })
    try {
      localStorage.setItem(CHAVE_DOS_JOGADORES, jogadoresPodem ? '1' : '0')
    } catch {
      // Sem persistência: a escolha vale enquanto o app estiver aberto.
    }
  },
  anotarUso: (uso) => set({ uso }),
}))
