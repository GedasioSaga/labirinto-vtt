/**
 * PLATAFORMAS E ELEVADORES NA MESMA CENA (mecânica 3b de
 * `docs/planos/mecanicas-novas/PLANO.md`, item 6 do goal): um retângulo do
 * chão que sobe e desce entre pisos da mesma cena e leva junto as fichas com o
 * centro em cima. O elevador ENTRE cenas continua sendo a cabine (`lib/cabine.ts`).
 *
 * Vai ao arquivo a plataforma (`MapData.plataformas`), nunca a viagem em curso:
 * ela é estado da sessão e a leitura do arquivo a descarta
 * (`lib/doMapFile/plataformasDoArquivo.ts`). A regra mora em
 * `regras/plataforma.ts`, o recorte do jogador em
 * `lib/nevoa/plataformasParaJogador.ts` e o desenho em `pixi/plataformasDoMapa.ts`.
 */
import type { PlayerSecret } from './camadas'

/** A cara da plataforma: tábuas, chapa de metal ou gaiola com grade. */
export type AparenciaDaPlataforma = 'madeira' | 'metal' | 'gaiola'

/** Para onde a plataforma anda. */
export type SentidoDaPlataforma = 'sobe' | 'desce'

/**
 * A viagem em curso, do relógio do mestre (ms). Só na sessão: nunca vem do
 * arquivo. Quando ela acaba, fica parada (a conta de quem desenha prende em 1).
 */
export interface ViagemDaPlataforma {
  /** O piso de onde saiu. O de chegada é o `atual` da plataforma. */
  de: number
  inicio: number
  ms: number
}

/** Uma plataforma da cena. `x`/`y` é o canto de cima à esquerda, em px do mundo. */
export interface Plataforma extends PlayerSecret {
  id: string
  x: number
  y: number
  largura: number
  altura: number
  /** Os pisos em que ela para (2 ou mais, sem repetir, em ordem). */
  paradas: number[]
  /** O piso em que ela está agora (um dos `paradas`). */
  atual: number
  /** Quanto dura a viagem de uma parada à seguinte (1 a 5 s, padrão 3). */
  segundos: number
  aparencia: AparenciaDaPlataforma
  /** O jogador encostado nela a chama e escolhe o andar (ausente = não pode). */
  jogadorChama?: true
  /** A sala em que o mestre a pôs. Ausente = veio num lugar pronto: o painel a acha pela sala em que ela cai (`plataformaDaSala`). */
  sala?: string
  viagem?: ViagemDaPlataforma
}

/**
 * O que o jogador recebe (`MapData.plataformasVistas`): só a plataforma do
 * piso dele, ou o vão dela quando ela está noutro piso. Nunca vão o piso em que
 * ela está, o id do mestre nem a sala. As paradas só vão a quem pode usá-la e
 * está encostado nela (`chama`): são os botões dela.
 */
export interface PlataformaVista {
  /** Id da ordem do envio, nunca o do mestre. */
  id: string
  x: number
  y: number
  largura: number
  altura: number
  aparencia: AparenciaDaPlataforma
  /** `aqui` = a plataforma está no piso dele; `vao` = está noutro, e ali há o poço. */
  estado: 'aqui' | 'vao'
  /** Só com `aqui`: há parada acima ou abaixo. */
  sobe?: true
  desce?: true
  /** As paradas, só com o "Jogadores usam" ligado e uma ficha dele em cima dela ou encostada nela. */
  chama?: number[]
  /** A viagem que chega ao piso dele ou sai dele, no relógio do mestre. */
  viagem?: { fase: 'chega' | 'sai'; sentido: SentidoDaPlataforma; inicio: number; ms: number }
}
