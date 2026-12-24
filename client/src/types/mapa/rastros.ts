/**
 * RASTROS (mecânica 1 de `docs/planos/mecanicas-novas/PLANO.md`, item 6 do goal):
 * quem anda deixa marcas no chão que desbotam com o tempo.
 *
 * O que vai ao arquivo é só a configuração da cena (`MapData.rastros`) e a
 * marca de ficha que não deixa rastro (`Token.semRastro`). As marcas são estado
 * vivo (`stores/rastrosStore.ts`): fechou o app, sumiram (DECISÃO DO CLAUDE no
 * plano). A regra mora em `regras/rastros.ts`, o recorte do jogador em
 * `lib/nevoa/rastrosParaJogador.ts` e o desenho em `pixi/rastrosDoMapa.ts`.
 */
import type { LiquidoDaPoca } from './pocas'

/** Quem deixa rastro: só as fichas dos jogadores, toda ficha que anda no mapa, ou só as que o mestre marcou com "Sempre deixa" (23/12/2026, formato 9). */
export type QuemDeixaRastro = 'jogadores' | 'todos' | 'escolhidas'

/** O sangue liga e desliga e guarda o limiar desligado: religar volta com o mesmo número. */
export interface SangueDoRastro {
  ligado: boolean
  /** Vida em porcento (0 a 100) abaixo da qual a ficha pinga sangue. */
  limiarDaVida: number
}

/**
 * A configuração dos rastros da cena. Ausente = desligado (mapa antigo abre
 * igual). Cada tipo liga e desliga; nada embutido.
 */
export interface RastrosDoMapa {
  ligado: boolean
  /** Quanto a marca dura, em minutos (1 a 120, padrão 20). */
  duracaoMin: number
  /** Pegada comum de quem anda. */
  pegadas?: boolean
  /** Pingos de sangue de quem está com a vida abaixo do limiar (só com ficha do sistema). */
  sangue?: SangueDoRastro
  /** O risco de quem é arrastado: a ficha `caido` que se move. */
  arrasto?: boolean
  /** A pegada molhada de quem saiu de uma poça (`regras/pocas.ts`). Sem poça no mapa, o painel esconde a opção. */
  molhada?: boolean
  /** Quantas casas a pegada molhada segue fora da poça (1 a 20, padrão 6). Guardado mesmo com a molhada desligada: religar volta com o mesmo número. */
  casasMolhadas?: number
  quem: QuemDeixaRastro
  /**
   * Como a cena estava antes de o "Sempre deixa" de uma ficha a ligar só para as escolhidas: desligada, com este `quem`, ou
   * sem rastros nenhum (`nada`). Só existe com a cena ligada assim; ausente = foi o mestre que escolheu "Só quem eu escolher".
   */
  antesDasEscolhidas?: QuemDeixaRastro | 'nada'
}

export type TipoDeMarca = 'pegada' | 'sangue' | 'arrasto' | 'molhada'

/**
 * Uma marca viva, do lado do mestre. Nunca vai ao arquivo; ao jogador vai só
 * pelo recorte, sem `id`, `fichaId` nem `piso` (`MarcaNoFio`, `regras/rastrosNoFio.ts`).
 */
export interface MarcaDeRastro {
  /** Número de ordem da marca na sessão (só o mestre; serve à chave do recorte). */
  id: number
  /** O ponto do passo, em px do mundo. */
  x: number
  y: number
  /** Para onde a ficha andava, em radianos (0 = direita, sentido horário na tela). */
  ang: number
  tipo: TipoDeMarca
  /** Instante em que nasceu, no relógio do mestre (ms). */
  nasceu: number
  piso: number
  fichaId: string
  /** O líquido da poça de onde a pegada molhada saiu. Só na `molhada`. */
  liquido?: LiquidoDaPoca
}
