// Tipos da página do jogador (`main.tsx`): o recado do formulário, as props da sessão e os pedidos de câmera e de menu.

import type { PlayerConnection, PlayerState, StorageLike } from '../playerConnection'
import type { AjustesDaTelaDaDanca } from '../../minigames/danca/tela/DancaOverlay'
import type { AjustesDaTelaDaPesca } from '../../minigames/pesca/tela/PescaOverlay'
import type { AjustesDaTelaDoTiro } from '../../minigames/tiro/tela/TiroOverlay'

/**
 * Recado no alto do formulário. `error` é o que o mestre (ou a rede) recusou e
 * pinta de ember; `info` é instrução, e fica no tom de dica — errar o código
 * não pode ter a mesma cara que "escolha outro nome".
 */
export interface Notice {
  text: string
  tone: 'info' | 'error'
  /**
   * O código que o mestre mandou na recusa (`account_required`...). O texto é
   * para gente; o código é para o formulário decidir sozinho o que abrir: sem
   * ele, "Esta sala só aceita jogadores com conta" voltava com o PIN escondido.
   */
  reason?: string
}

export interface SessionProps {
  connection: PlayerConnection
  code: string
  typedName: string
  hostName: string | null
  onLeave: (notice?: Notice) => void
  /** Sair de vez: volta ao formulário E esquece o resume, para a página não retomar sozinha. */
  onQuit: () => void
  /**
   * CONTAS: o "Sair" do painel — sai da sala e este aparelho esquece a conta
   * (troca de conta). Ausente = sem o botão (a Visão de jogador do mestre).
   */
  onSignOut?: () => void
  /**
   * Onde a tela guarda ajustes do painel, anotações pessoais e nomes de
   * lugares. Ausente = o aparelho (`localStorage`). A Visão de jogador passa
   * um em memória: o que se escreve no teste some ao fechar a janela.
   */
  storage?: StorageLike
  /**
   * MODO OLHAR da Visão de jogador: a câmera continua livre, mas nenhum toque
   * no mapa vira ação do jogador; cada tentativa chama isto (o recado). Ausente
   * = o jogador de sempre.
   */
  onAcaoNoOlhar?: () => void
  /**
   * MINIGAME DE DANÇA na Visão de jogador: de onde a tela da dança baixa a
   * música importada (a pasta de mídia do mestre, não a rota `/sons/` da
   * sala, que aquela janela não tem) e onde ela entra (a caixa embaixo da
   * barra do teste). Ausente = o jogador de sempre.
   */
  ajustesDaDanca?: AjustesDaTelaDaDanca
  /** O mesmo para a pesca (onde a tela entra). A Visão de jogador passa na fase 5 do plano da pesca. */
  ajustesDaPesca?: AjustesDaTelaDaPesca
  /** O mesmo para a barraca de tiro. */
  ajustesDoTiro?: AjustesDaTelaDoTiro
}

/** Ação de uma tela de texto. `primary` é o botão de latão, no máximo um por tela. */
export interface ScreenAction {
  label: string
  primary?: boolean
  run: () => void
}

/**
 * Menu do toque longo aberto (AÇÕES NO PONTO, com o ANDAR ATÉ AQUI dentro):
 * o ponto (`x`/`y`, px de mundo), onde o dedo estava (`screenX`/`screenY`,
 * px da janela), a época da cena em que abriu (`sceneEpoch`) e quem anda
 * (`tokenId`, a primeira ficha dele na cena; `null` = nenhuma, e o menu vem
 * sem "Andar até aqui"). O caminho NÃO fica guardado aqui: sai de onde a
 * ficha está a cada momento (`pointMenuLegs`).
 */
export interface PointMenuState {
  x: number
  y: number
  screenX: number
  screenY: number
  sceneEpoch: number
  tokenId: string | null
}

/**
 * Pedido de câmera na ficha, para a `PlayerView`. `seq` cresce a cada pedido
 * (o mesmo token de novo é outro pedido). `animate`: veio do dedo ou do mouse,
 * e a câmera desliza; do teclado, salta. `snap`: é a chegada pelo atalho na
 * mesma cena, e a ficha vai direto ao outro lado.
 */
export interface FocusRequest {
  tokenId: string | null
  seq: number
  animate: boolean
  snap: boolean
}

export const NO_FOCUS: FocusRequest = { tokenId: null, seq: 0, animate: false, snap: false }

/** A sessão na mesa: o mapa e a visão já chegaram (o `if` do `Session` que desenha a mesa e as seções de `pagina/`). */
export type EstadoNaMesa = PlayerState & { map: NonNullable<PlayerState['map']>; vision: NonNullable<PlayerState['vision']> }

/** O mesmo teste de antes (`status === 'playing' && state.map && state.vision`), com o tipo estreitado para as seções da mesa. */
export function estaNaMesa(state: PlayerState): state is EstadoNaMesa {
  return state.status === 'playing' && Boolean(state.map) && Boolean(state.vision)
}
