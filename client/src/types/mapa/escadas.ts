/** A escada: direção, forma, segmentos e material (saíram do `types/map.ts`, Fase 3). */

import type { TransicaoEscolhida } from '../../transicoes/catalogo'
import type { NaCamada, PlayerSecret } from './camadas'
import type { NoPiso } from './pisos'

export type StairDirection = 'up' | 'down'
/** 'l' ("Em L") e 'double' ("Em U") são a escadaria de dois lances: `segments`
 *  é a linha do meio do caminho, com a volta no patamar (`lib/stairs.ts`,
 *  `planoDaEscadaDobrada`). 'spiral' (escada em espiral) usa o PRIMEIRO
 *  lance como diâmetro de um círculo — a boca continua em `x1, y1`, agora na
 *  borda — e se desenha como círculo com raios finos (`lib/stairs.ts`,
 *  `computeSpiralPlan`). Valor novo, nunca escrito por versão anterior: mapa
 *  salvo antes abre igual, sem migração. */
export type StairShape = 'straight' | 'l' | 'double' | 'spiral'

export interface StairSegment {
  x1: number
  y1: number
  x2: number
  y2: number
}

export interface Stair extends PlayerSecret, NoPiso, NaCamada {
  id: string
  shape: StairShape
  direction: StairDirection
  segments: StairSegment[]
  /** Largura do lance em px de mundo. Default na criação = map.grid. */
  stepWidth: number
  /**
   * CURVA da escada reta, em px de mundo: a flecha do arco, a distância do
   * meio da corda (x1, y1)→(x2, y2) até o meio do arco. O sinal diz o lado: o
   * positivo vai para a perpendicular (−dy, dx) da corda — com o y da tela
   * para baixo, a ESQUERDA de quem anda de (x1, y1) para (x2, y2). As pontas
   * não saem do lugar; os degraus viram radiais. Ausente ou 0 = reta, como
   * sempre foi — sem migração. Só vale na forma 'straight' de um lance, e o
   * desenho a limita (`lib/stairCurve.ts`, `stairCurveOf`) para os degraus não
   * se cruzarem: o valor guardado é a intenção, o desenhado é o limitado.
   */
  curva?: number
  /**
   * PISOS NA MESMA CENA — o outro piso a que esta escada leva. Ela liga
   * `piso` (o dela) a este, aparece nos dois e é por ela que a ficha troca de
   * piso no mesmo ponto (`lib/pisos.ts`). `undefined` = escada de enfeite,
   * como sempre foi.
   */
  levaAoPiso?: number
  /**
   * Só da escada que leva a outro piso: a TRANSIÇÃO ESPECIAL que o jogador vê
   * ao trocar de piso por ela. Ausente = sem animação — sem migração.
   */
  transicao?: TransicaoEscolhida
  /** Rotação em graus, sentido horário. `undefined` === 0 (aparência
   *  idêntica à de hoje) — sem linha de migração, mesmo padrão de wallKind
   *  (Wall, acima). */
  rotation?: number
  /** Escada não pode ser movida/editada. `undefined` === false
   *  (comportamento idêntico ao de hoje) — sem linha de migração. */
  locked?: boolean
  /** Não renderiza NO EDITOR — organização de cena para o próprio mestre.
   *  NÃO significa "invisível para o jogador": este app não tem segunda
   *  tela/modo jogador, então essa promessa não existe. `undefined` === false
   *  (visível, comportamento idêntico ao de hoje) — sem linha de migração. */
  hidden?: boolean
  /**
   * ESCADA COM MATERIAL (pedido de 16/11/2026: "a opção da escada ter textura
   * que nem a parede"): cada degrau pintado com a matéria do material
   * (`lib/materialDaEscada.ts`, `pixi/drawStairs.ts`). Ausente = "Só linhas",
   * a escada de sempre — mapa salvo antes abre igual, sem migração. Valor que
   * esta versão não conhece cai fora ao abrir (`limparMaterialDaEscada`).
   */
  material?: MaterialDaEscada
  /** Só vale com `material: 'madeira'`: o tom da madeira, os mesmos da mobília. Ausente = carvalho. */
  tom?: TomDaMadeiraDaEscada
  /**
   * Só vale com `material: 'metal'`. Campo próprio (e não um "variante" único)
   * para trocar para pedra e voltar trazer o metal de antes. Ausente = nova.
   */
  estadoDoMetal?: EstadoDoMetalDaEscada
  /** Só vale com `material: 'pedra'`, pelo mesmo motivo. Ausente = cascalho. */
  feitioDaPedra?: FeitioDaPedraDaEscada
  /**
   * ESCADA DE BUEIRO (mecânica 3a, 14/12/2026: "uma escada de madeira descendo
   * por um bueiro redondo"): a mesma escada de trocar de piso, desenhada como a
   * boca redonda com o aro e a escada de madeira descendo (`pixi/escadaDeBueiro.ts`).
   * Só vale com `shape: 'straight'`: o app antigo, que não conhece o campo,
   * desenha a escada reta e não perde nada. A regra (passo, piso, segredo) é a
   * da escada de sempre. Ausente = a escada de sempre, sem migração; valor que
   * esta versão não conhece também (`ehEscadaDeBueiro`, `lib/escadaDeBueiro.ts`).
   */
  feitio?: FeitioDaEscada
  /**
   * O comprimento da escada (px de mundo) quando o bueiro foi ligado: ligar
   * encolhe o lance para a Largura, e voltar a Escada devolve este comprimento
   * (`mudarFeitioDaEscada`, `lib/fabricaDoMapa/escadas.ts`). Ausente = a escada fica do
   * tamanho em que está.
   */
  comprimentoAntesDoBueiro?: number
}

/** Os feitios da escada além do de sempre. */
export type FeitioDaEscada = 'bueiro'

/** Os materiais da escada, na ordem do pedido do mestre. */
export type MaterialDaEscada = 'madeira' | 'metal' | 'pedra' | 'ceramica' | 'tijolo'
/** Os tons da madeira da escada: os ids das madeiras da mobília (`texturas/meioTermo/materiais.ts`). */
export type TomDaMadeiraDaEscada = 'carvalho' | 'nogueira' | 'pinho' | 'cerejeira' | 'velha'
export type EstadoDoMetalDaEscada = 'nova' | 'enferrujada'
export type FeitioDaPedraDaEscada = 'cascalho' | 'pedregulhos'
