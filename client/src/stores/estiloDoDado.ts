import { create } from 'zustand'
import { ESTILOS_DO_DADO, ESTILO_PADRAO, lerEstiloDoDado, type EstiloDoDado } from '../lib/dados3d/estilos'

/**
 * ESTILO DOS DADOS 3D: A papel e carimbo (o padrão), B latão e faixa, C cor do atributo. Vale para todas as mesas
 * 3D desta tela (o teste da batalha e o rolador livre da sala); a reação continua o hexágono 2D. É preferência do
 * APARELHO, como o som (`somStore.ts`): mora no localStorage de quem olha (o mestre no app, cada jogador e o site
 * no navegador dele) e nunca vai pela rede. Um lugar só: o botão "Dado: Papel" (`BotaoDoEstiloDoDado`, em
 * `components/batalha/ChavesDoCombate.tsx`) troca, e as mesas leem `useEstiloDoDado.getState().estilo` na hora em
 * que a rolagem começa.
 */

export const CHAVE_DO_ESTILO_DO_DADO = 'lb-estilo-do-dado'

/** O pedaço de `Storage` usado: o `localStorage` real ou um dublê nos testes. */
export type ArmazemDoEstilo = Pick<Storage, 'getItem' | 'setItem'>

/** Storage bloqueado, vazio ou adulterado: volta o padrão, e nada lança. */
export function lerEstiloGuardado(armazem: ArmazemDoEstilo | null): EstiloDoDado {
  if (armazem === null) return ESTILO_PADRAO
  try {
    return lerEstiloDoDado(armazem.getItem(CHAVE_DO_ESTILO_DO_DADO))
  } catch {
    return ESTILO_PADRAO
  }
}

/** Storage cheio ou bloqueado (aba anônima): a escolha vale só enquanto a página estiver aberta. */
export function gravarEstiloDoDado(armazem: ArmazemDoEstilo | null, estilo: EstiloDoDado): void {
  if (armazem === null) return
  try {
    armazem.setItem(CHAVE_DO_ESTILO_DO_DADO, estilo)
  } catch {
    // Sem persistência: segue a escolha em memória.
  }
}

/** A ordem do botão: Papel, Latão, Cor e volta. */
export function proximoEstilo(estilo: EstiloDoDado): EstiloDoDado {
  return ESTILOS_DO_DADO[(ESTILOS_DO_DADO.indexOf(estilo) + 1) % ESTILOS_DO_DADO.length]
}

interface EstiloDoDadoState {
  estilo: EstiloDoDado
  /** O clique do botão: passa ao próximo estilo e guarda. */
  trocar: () => void
}

/** Store com o armazém injetado, para o teste usar um dublê; o app usa `useEstiloDoDado`. */
export function criarEstiloDoDadoStore(armazem: ArmazemDoEstilo | null) {
  return create<EstiloDoDadoState>()((set, get) => ({
    estilo: lerEstiloGuardado(armazem),
    trocar: () => {
      const estilo = proximoEstilo(get().estilo)
      set({ estilo })
      gravarEstiloDoDado(armazem, estilo)
    },
  }))
}

function armazemDoNavegador(): ArmazemDoEstilo | null {
  try {
    // Só ler `localStorage` já lança em iframe sem permissão ou com o dado do site bloqueado.
    return typeof localStorage === 'undefined' ? null : localStorage
  } catch {
    return null
  }
}

export const useEstiloDoDado = criarEstiloDoDadoStore(armazemDoNavegador())
