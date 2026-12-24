import { create } from 'zustand'
import { NOME_DO_JOGO, tituloDoResultado } from '../minigames/mesa/comum'
import type { HostBridge } from '../net/hostBridge'
import type { AvisoDeMesaNoMestre, JogosDeMesaNoMestre } from '../net/jogoDeMesaNoHost'
import type { JogoDeMesaMesaMessage } from '../net/protocoloDoJogoDeMesa'
import { useToastStore } from './toastStore'

/**
 * JOGOS DE MESA NA TELA DO MESTRE (fatia F7 de docs/design/jogos-de-mesa/PLANO.md §3): o que a ponte diz
 * (`onJogosDeMesaChange`: os convites, as partidas, cada uma com a visão do lugar DELE ou a de quem assiste, e os
 * avisos), qual partida está na janela e a mesa em que ele escolhe jogo e adversários. Quem pede é a ficha da mesa
 * (`components/jogosDeMesa/JogosDeMesaNaFicha.tsx`); quem mostra é `components/jogosDeMesa/JogoDeMesaDoMestre.tsx`.
 * Nada daqui vai ao mapa nem ao disco: a partida mora só na memória do host (P3).
 *
 * VISÃO DE JOGADOR: com a janela de teste aberta, a tela mostra os jogos da ponte de TESTE (a regra da pesca,
 * `components/pescaNoPainel.ts`): o jogador de teste toca na mesa e desafia o mestre como na LAN, e nada fica no
 * jogo. Os da sala seguem guardados e voltam quando o teste fecha.
 */

/** Os comandos dos jogos de mesa que a tela do mestre manda pela ponte (a da sala, ou a de teste). */
export type PonteDoJogoDeMesa = Pick<
  HostBridge,
  'ofertaDaMesa' | 'desafiarNaMesa' | 'responderConviteDeMesa' | 'chamarParaConviteDeMesa' | 'jogarNaMesa' | 'desistirNaMesa' | 'encerrarPartidaDeMesa' | 'verAsMaosNaMesa' | 'tirarDaPartidaDeMesa'
>

let ponteDaSala: () => PonteDoJogoDeMesa | null = () => null

/**
 * O App liga a ponte uma vez (o molde de `ligarSalaAoEnvio`): a de teste com a Visão de jogador aberta, senão a da
 * sala; sem nenhuma aberta ela devolve `null`.
 */
export function ligarSalaAoJogoDeMesa(fonte: (() => PonteDoJogoDeMesa | null) | null): void {
  ponteDaSala = fonte ?? (() => null)
}

/** Lida na hora de cada comando: a sala pode ter fechado. */
export function ponteDoJogoDeMesa(): PonteDoJogoDeMesa | null {
  return ponteDaSala()
}

/** Nenhum convite, partida nem aviso: o começo, e a Visão de jogador aberta antes de o teste ter jogo. */
export const JOGOS_DE_MESA_VAZIOS: JogosDeMesaNoMestre = { convites: [], partidas: [], avisos: [] }
/** Quantos ids de aviso a tela lembra para não avisar duas vezes: bem mais que os que a ponte guarda. */
const AVISADOS_MAX = 64

/** O aviso discreto: por que o convite fechou ou a partida acabou ("Damas: Caio recusou.", "Xadrez: Bia venceu (xeque-mate)."). */
export function textoDoAvisoDeMesa(aviso: AvisoDeMesaNoMestre): string {
  const jogo = NOME_DO_JOGO[aviso.jogo]
  if (aviso.tipo === 'convite') return `Desafio para ${jogo}: ${aviso.motivo}`
  if ('motivo' in aviso) return `${jogo}: ${aviso.motivo}`
  return `${jogo}: ${tituloDoResultado(aviso.resultado, aviso.nomes, aviso.lugarDoMestre)} (${aviso.resultado.motivo}).`
}

interface EstadoDoJogoDeMesaDoMestre {
  /** O que a tela mostra: os do teste com a Visão de jogador aberta, senão os da sala. */
  jogos: JogosDeMesaNoMestre
  daSala: JogosDeMesaNoMestre
  /** A ponte de teste; `null` = Visão de jogador fechada. */
  doTeste: JogosDeMesaNoMestre | null
  /** A partida na janela do mestre (uma de cada vez); `null` = janela fechada. */
  aberta: string | null
  /** "Jogar nesta mesa": a oferta da mesa (jogos e jogadores da cena dela); `null` = cartão fechado. */
  escolha: JogoDeMesaMesaMessage | null
  /** O aviso da ponte da sala. Partida nova em que o mestre tem lugar abre sozinha; a que sumiu fecha. */
  trocar: (jogos: JogosDeMesaNoMestre) => void
  /** O aviso da ponte de teste; `null` = a Visão de jogador fechou. */
  trocarDoTeste: (jogos: JogosDeMesaNoMestre | null) => void
  abrir: (partida: string) => void
  fechar: () => void
  escolher: (oferta: JogoDeMesaMesaMessage | null) => void
}

export const useJogoDeMesaDoMestreStore = create<EstadoDoJogoDeMesaDoMestre>((set, get) => {
  const avisados = new Set<string>()

  /**
   * Os avisos novos da SALA viram aviso discreto na pilha. Os do teste ficam mudos, como todo relato da Visão de
   * jogador (`net/visaoDeTeste/avisosDeTeste.ts`): quem recusou ou desistiu lá foi o próprio mestre, na outra janela.
   */
  const avisarNovos = (jogos: JogosDeMesaNoMestre) => {
    for (const aviso of jogos.avisos) {
      if (avisados.has(aviso.id)) continue
      avisados.add(aviso.id)
      useToastStore.getState().push('info', textoDoAvisoDeMesa(aviso))
    }
    for (const velho of avisados) {
      if (avisados.size <= AVISADOS_MAX) break
      avisados.delete(velho)
    }
  }

  /** Mostra a fonte certa; a partida nova em que o mestre tem lugar abre sozinha, a que sumiu da tela fecha. */
  const mostrar = (daSala: JogosDeMesaNoMestre, doTeste: JogosDeMesaNoMestre | null) => {
    const { jogos: antes, aberta } = get()
    const jogos = doTeste ?? daSala
    const conhecidas = new Set(antes.partidas.map((p) => p.partida))
    const nova = jogos.partidas.find((p) => !conhecidas.has(p.partida) && p.lugarDoMestre !== null && !p.acabou)
    const segue = aberta !== null && jogos.partidas.some((p) => p.partida === aberta)
    set({ daSala, doTeste, jogos, aberta: nova?.partida ?? (segue ? aberta : null) })
  }

  return {
    jogos: JOGOS_DE_MESA_VAZIOS,
    daSala: JOGOS_DE_MESA_VAZIOS,
    doTeste: null,
    aberta: null,
    escolha: null,
    trocar: (jogos) => {
      avisarNovos(jogos)
      mostrar(jogos, get().doTeste)
    },
    trocarDoTeste: (jogos) => {
      const { daSala, doTeste } = get()
      if (jogos === doTeste) return
      // Abrir ou fechar o teste troca a fonte: a escolha aberta era da outra ponte.
      if ((jogos === null) !== (doTeste === null)) set({ escolha: null })
      mostrar(daSala, jogos)
    },
    abrir: (partida) => set({ aberta: partida }),
    fechar: () => set({ aberta: null }),
    escolher: (oferta) => set({ escolha: oferta }),
  }
})
