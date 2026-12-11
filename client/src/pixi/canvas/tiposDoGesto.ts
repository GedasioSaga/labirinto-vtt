import type { AreaBounds } from '../../lib/areaSelection'
import type { CloneableEntity } from '../../lib/entityClone'
import type { SmartGuide } from '../../lib/smartGuides'
import type { SnapTargetKind } from '../grid'
import type { Point } from '../world'

/**
 * OS TIPOS DO ESTADO DOS GESTOS do editor (`PixiCanvas.tsx`, Fase 3 da
 * arrumação): a guia do arrasto, a cópia do Alt armada e o campo de nome que o
 * gesto abre. Saíram do topo do canvas para que os módulos de `canvas/` usem o
 * mesmo formato que o `useEffect` guarda.
 */

/**
 * Como a peça de um arrasto com guia anda. `anchor` é um ponto que anda junto
 * com ela, lido do mapa de AGORA: o passo de cada pointermove sai da diferença
 * entre onde ela deveria estar e onde está, e não de um passo somado. Assim o
 * passo recusado (peça travada) ou arredondado (chão de blocos, que anda em
 * células) não se acumula. `null` = a peça sumiu no meio do gesto.
 */
export interface GuideMover {
  anchor: () => Point | null
  move: (dx: number, dy: number) => void
}

/**
 * Pedido 3: arrasto de CORPO com guias inteligentes (`lib/smartGuides.ts`) —
 * sala (fatia 1), parede solta, escada, desenho, objeto, chão e a seleção de
 * vários (fatia 2). Montado no pointerdown, com as candidatas já filtradas
 * pela tela; o pointermove só varre a lista pronta.
 */
export interface BodyGuideDrag {
  /** Ponteiro CRU do pointerdown: a grade do gesto vale para ele e para o de agora, a cada passo. */
  startPointer: Point
  /** Caixa do que anda, no pointerdown, como se vê no mapa. */
  startBounds: AreaBounds
  /** `mover.anchor()` no pointerdown: o deslocamento total parte dele. */
  startAnchor: Point
  boxes: AreaBounds[]
  /** A grade do gesto (`snapTargets`, que o Alt inverte); `null` = o gesto nunca teve grade. */
  gridTarget: SnapTargetKind | null
  /**
   * Em que ponto a grade vale. 'pointer': nos dois ponteiros, e a peça anda em
   * células inteiras (parede, sala, escada, desenho, chão). 'anchor': no
   * destino da âncora, que cai no vértice — o objeto, cujo CENTRO sempre caiu
   * na grade; pelo delta dos ponteiros, o objeto fora da grade ficava fora.
   */
  gridOn: 'pointer' | 'anchor'
  mover: GuideMover
}

/** As teclas que o arrasto com guia lê do evento de ponteiro: Ctrl/Cmd solta a guia, Alt inverte a grade. */
export interface GuideKeys {
  altKey: boolean
  ctrlKey: boolean
  metaKey: boolean
}

/**
 * Pedido 3, fatia 4: DESENHO com guias — Sala, Retângulo, Elipse, Círculo,
 * Sala circular, Polígono regular, Parede, Linha e Escada. Montado no
 * pointerdown: o ponto de partida encaixa ali, e o pointermove só varre as
 * candidatas prontas para o ponto puxado.
 */
export interface DraftGuide {
  /** Caixas das peças e pontas de parede do piso, perto da tela. Nada fica de fora: ao desenhar, nada anda. */
  boxes: AreaBounds[]
  /**
   * As candidatas do ponto PUXADO: as de cima e, no traço e na forma de raio,
   * o próprio ponto de partida — a ponta a poucos px da reta do começo deixa
   * o traço deitado ou em pé, e o raio da sala redonda na reta do centro.
   */
  endBoxes: AreaBounds[]
  /** As guias do ponto de partida. Ele não anda no gesto, e a guia dele fica na tela até soltar. */
  startGuides: SmartGuide[]
}

/** A ponta puxada de um desenho, e as guias dela já na posição final. */
export interface DraftEnd {
  end: Point
  guides: SmartGuide[]
}

/**
 * Alt+arrastar duplica; Alt+CLIQUE não (conferência guias-4e5). O pointerdown
 * com Alt só ARMA a cópia, e ela nasce no primeiro pointermove que passa da
 * folga de clique. Clonar no pointerdown, como era, deixava o clique parado
 * com uma cópia invisível empilhada sobre a original, um passo de desfazer
 * gasto e a seleção na cópia (a sala ainda saía aninhada dentro da original),
 * e o Alt segurado para medir convida justamente a clicar com ele apertado.
 */
export interface PendingAltClone {
  /** A peça clicada, que a cópia copia. */
  source: CloneableEntity
  /** Ponteiro do pointerdown em px de TELA: a folga é da mão, não do mapa. */
  pressScreen: Point
  /** Liga o gesto à cópia recém-nascida: o id que o pointermove arrasta e as guias dela. */
  drag: (cloneId: string) => void
}

/**
 * Campo de nome sobre o canvas: nome de Sala (duplo clique na Sala ou no
 * rótulo, ou Sala recém-desenhada) ou nome de um token novo (ferramenta Token).
 */
export type NameEditorState = { kind: 'room'; regionId: string; value: string } | { kind: 'token'; at: Point; value: string }
