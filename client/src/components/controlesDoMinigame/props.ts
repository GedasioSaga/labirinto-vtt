import type { LeverDoorOption } from '../../lib/lever'
import type { AudioDecodificado, MusicaPreparada } from '../../minigames/danca/analise'
import type { MinigameDoPino } from '../../minigames/tipos'
import type { DancaAoVivoProps } from '../DancaAoVivo'
import type { PescaNoPainel } from '../pescaNoPainel'
import type { TiroNoPainel } from '../tiroNoPainel'
import type { FogoNoPainel } from '../fogoNoPainel'
import type { AlavancaNoPainel } from '../alavancaNoPainel'
import type { BolhaNoPainel } from '../bolhaNoPainel'

/** O que o painel usa de fora; o teste troca por um de mentira (sem disco, sem Web Audio no jsdom). */
export interface CaminhoDaMusica {
  /** Grava os bytes na mídia da mesa e devolve `midia:<id>`; lança com a frase pronta. */
  guardar(bytes: Uint8Array): Promise<string>
  /** Os bytes de uma música já guardada; `null` = não é referência de áudio. */
  ler(ref: string): Promise<Uint8Array | null>
  decodificar(bytes: Uint8Array): Promise<AudioDecodificado>
  preparar(buffer: AudioDecodificado, semente: string, aoProgredir: (fracao: number) => void): Promise<MusicaPreparada>
}

export interface PortaDoMinigame {
  /** A porta ligada; `null` = nenhuma. */
  value: string | null
  options: readonly LeverDoorOption[]
  onChange(wallId: string | null): void
}

export interface MinigameControlsProps {
  pinId: string
  minigame: MinigameDoPino
  onChange(minigame: MinigameDoPino): void
  /** "Abre a porta": a mesma lista da alavanca. Só abre se TODOS que dançaram passarem. */
  porta: PortaDoMinigame
  /** Sala aberta: "Chamar para dançar" e a dança ao vivo. `null` = sem sala. */
  aoVivo: Omit<DancaAoVivoProps, 'pinId'> | null
  /** Sala aberta: a pesca ao vivo deste pino (`pescaNoPainel`). `null` ou ausente = sem sala. */
  aoVivoDaPesca?: PescaNoPainel | null
  /** Sala aberta: a barraca de tiro ao vivo deste pino (`tiroNoPainel`). `null` ou ausente = sem sala. */
  aoVivoDoTiro?: TiroNoPainel | null
  /** Sala aberta: o Fogo na Floresta ao vivo (`fogoNoPainel`). `null` ou ausente = sem sala. */
  aoVivoDoFogo?: FogoNoPainel | null
  /** Sala aberta: a Bolha d'Água ao vivo (`bolhaNoPainel`). `null` ou ausente = sem sala. */
  aoVivoDaBolha?: BolhaNoPainel | null
  /** Sala aberta: a Alavanca da ponte ao vivo (`alavancaNoPainel`). `null` ou ausente = sem sala. */
  aoVivoDaAlavanca?: AlavancaNoPainel | null
  /** O teste troca; o app usa o disco e o Web Audio de verdade. */
  caminho?: CaminhoDaMusica
  /**
   * Partida aberta deste desafio (B7 das NOTAS do editor): a troca de jogo trava, com o motivo dito
   * aqui; trocar no meio deixaria a partida nos jogadores sem painel. Ausente ou `null` = troca livre.
   */
  trocaTravada?: string | null
  /**
   * NA FICHA DA PÁGINA JOGOS (editor de 21/11/2026): sem a escolha do jogo (o "Trocar" da ficha),
   * sem quem chama, fala e lugar do convite (o bloco "O convite") e sem "Como começa" (o bloco
   * "Onde fica e como começa"). Ficam as regras, o que vale e a mesa. Ausente = o painel inteiro.
   */
  naFicha?: boolean
  /** "Testar sozinho": a Visão de jogador, aberta daqui. Ausente = a tela não tem como abrir (vitrine, testes). */
  testeSozinho?: TesteSozinho
}

export interface TesteSozinho {
  aberta: boolean
  /** O nome da ficha com que a Visão de jogador está aberta. */
  ficha: string | null
  /** Abre com a primeira ficha do mapa e o jogo já começa nela; aberta, chama de novo a que está lá. `false` = não há ficha para testar. */
  abrir: () => boolean
}
