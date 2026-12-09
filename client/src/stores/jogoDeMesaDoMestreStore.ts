import { create } from 'zustand'
import type { HostBridge } from '../net/hostBridge'
import type { JogosDeMesaNoMestre } from '../net/jogoDeMesaNoHost'
import type { JogoDeMesaMesaMessage } from '../net/protocoloDoJogoDeMesa'

/**
 * JOGOS DE MESA NA TELA DO MESTRE (fatia F7 de docs/design/jogos-de-mesa/PLANO.md §3): o que a ponte da sala diz
 * (`onJogosDeMesaChange`: os convites e as partidas, cada partida com a visão do lugar DELE ou a de quem assiste),
 * qual partida está na janela e a mesa em que ele escolhe jogo e adversários. Quem pede é a ficha da mesa
 * (`components/jogosDeMesa/JogosDeMesaNaFicha.tsx`); quem mostra é `components/jogosDeMesa/JogoDeMesaDoMestre.tsx`.
 * Nada daqui vai ao mapa nem ao disco: a partida mora só na memória do host (P3).
 */

/** Os comandos dos jogos de mesa que a tela do mestre manda pela ponte da sala. */
export type PonteDoJogoDeMesa = Pick<
  HostBridge,
  'ofertaDaMesa' | 'desafiarNaMesa' | 'responderConviteDeMesa' | 'jogarNaMesa' | 'desistirNaMesa' | 'encerrarPartidaDeMesa'
>

let ponteDaSala: () => PonteDoJogoDeMesa | null = () => null

/** O App liga a ponte da sala uma vez (o molde de `ligarSalaAoEnvio`); sem sala aberta ela devolve `null`. */
export function ligarSalaAoJogoDeMesa(fonte: (() => PonteDoJogoDeMesa | null) | null): void {
  ponteDaSala = fonte ?? (() => null)
}

/** Lida na hora de cada comando: a sala pode ter fechado. */
export function ponteDoJogoDeMesa(): PonteDoJogoDeMesa | null {
  return ponteDaSala()
}

const SEM_JOGOS: JogosDeMesaNoMestre = { convites: [], partidas: [] }

interface EstadoDoJogoDeMesaDoMestre {
  jogos: JogosDeMesaNoMestre
  /** A partida na janela do mestre (uma de cada vez); `null` = janela fechada. */
  aberta: string | null
  /** "Jogar nesta mesa": a oferta da mesa (jogos e jogadores da cena dela); `null` = cartão fechado. */
  escolha: JogoDeMesaMesaMessage | null
  /** O aviso da ponte. Partida nova em que o mestre tem lugar abre sozinha; a que sumiu fecha. */
  trocar: (jogos: JogosDeMesaNoMestre) => void
  abrir: (partida: string) => void
  fechar: () => void
  escolher: (oferta: JogoDeMesaMesaMessage | null) => void
}

export const useJogoDeMesaDoMestreStore = create<EstadoDoJogoDeMesaDoMestre>((set, get) => ({
  jogos: SEM_JOGOS,
  aberta: null,
  escolha: null,
  trocar: (jogos) => {
    const { jogos: antes, aberta } = get()
    const conhecidas = new Set(antes.partidas.map((p) => p.partida))
    const nova = jogos.partidas.find((p) => !conhecidas.has(p.partida) && p.lugarDoMestre !== null && !p.acabou)
    const segue = aberta !== null && jogos.partidas.some((p) => p.partida === aberta)
    set({ jogos, aberta: nova?.partida ?? (segue ? aberta : null) })
  },
  abrir: (partida) => set({ aberta: partida }),
  fechar: () => set({ aberta: null }),
  escolher: (oferta) => set({ escolha: oferta }),
}))
