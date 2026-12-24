/** O desenho livre e as paredes e a trava que ele pode ter (saíram do `types/map.ts`, Fase 3). */

import type { MatoDaBeira } from './bordas'
import type { NaCamada, PlayerSecret } from './camadas'
import type { NoPiso } from './pisos'

export interface DrawingPoint {
  x: number
  y: number
}

/**
 * Ponta do traço (line cap) para os kinds com traço visível (não-preenchível
 * por área). `undefined` === 'round' — é o que `drawDrawings.ts` já hardcoda
 * hoje para freehand/line/curve — então não precisa de linha de migração,
 * mesmo padrão de wallKind/locked/hidden (Wall, acima). Bug B2 do usuário:
 * ele quer poder trocar para ponta reta ('butt') numa `line`.
 */
export type DrawingCap = 'round' | 'butt' | 'square'

/**
 * Textura do traço livre (pincel) — N1 do usuário ("caneta, lápis e afins",
 * ROADMAP.md Fase 4). `undefined` === 'pen' (traço sólido de hoje,
 * `drawDrawings.ts`/`drawDraft.ts` já tratam a ausência assim) — sem linha de
 * migração, mesmo padrão de wallKind/cap/locked/hidden (acima). Geometria de
 * cada textura em `lib/brushTexture.ts`.
 */
export type FreehandTexture = 'pen' | 'pencil' | 'marker'

/**
 * Estilo do traço (contínuo/tracejado/pontilhado) dos kinds com traço
 * visível — o que separa "isto é parede" de "isto é passagem secreta, limite
 * ou caminho sugerido". `undefined` === 'solid', que é exatamente o traço
 * inteiriço que `drawDrawings.ts`/`drawDraft.ts` desenham hoje: mapa salvo
 * antes desta mudança abre igual, sem linha de migração — mesmo padrão de
 * `cap`/`texture`/`wallKind` acima. Os mesmos três valores de
 * `GridSettings['lineStyle']`, de propósito: é o vocabulário que o usuário já
 * lê no painel da Grade ("Sólida | Tracejada | Pontilhada").
 * A geometria de cada estilo vive em `lib/dashPattern.ts`.
 */
export type DrawingDash = 'solid' | 'dashed' | 'dotted'

/**
 * Índices (em `points`, ordem crescente) dos PONTOS-CHAVE de um traço do
 * Pincel ou de um polígono — onde ficam as alças de edição
 * (`lib/pontosChave.ts`). Ausente até a primeira edição: as alças saem do
 * Douglas-Peucker dos pontos. Depois de editado, os índices ficam guardados
 * para as alças não pularem de lugar. Campo novo e opcional: mapa salvo antes
 * abre igual, sem linha de migração; índice que não bate com os pontos é
 * ignorado na leitura.
 */
export type PontosChave = number[]

/** 'bloqueia' = o jogador não vê nem passa; 'janela' = vê através, mas não passa. */
export type PassagemDaParede = 'bloqueia' | 'janela'

/**
 * PAREDES AO REDOR (pedido de 08/10/2026): paredes que um desenho do botão
 * Desenho (Pincel, balde, Linha, Curva, Círculo, Elipse, Retângulo, Polígono)
 * cria no próprio contorno e mantém PRESAS a si — mover, editar ou apagar o
 * desenho leva as paredes junto (`lib/paredesPresas.ts`). Desligar
 * (`ativo: false`) guarda as outras escolhas para quando religar.
 */
export interface ParedesDoDesenho {
  ativo: boolean
  /** O jogador não vê a parede, mas não passa por ela; o mestre a vê tracejada. */
  invisivel: boolean
  /** Hex `#rrggbb`; `undefined` = a cor padrão de parede (`WALL_COLOR`). */
  cor?: string
  passagem: PassagemDaParede
}

/**
 * Campo comum às variantes de `Drawing`. Texto e Caminho não ganham paredes
 * (`aceitaParedesAoRedor`, `lib/paredesDoDesenho.ts`): o campo neles é
 * ignorado e sai na leitura do arquivo. `undefined` = nunca ligadas, sem
 * linha de migração.
 */
export interface ComParedesAoRedor {
  paredes?: ParedesDoDesenho
}

/**
 * "Travado" do desenho (caça de 12/11/2026, E2, decisão 12): como o do objeto,
 * segura o desenho contra arrasto, alça e borracha; o clique ainda o seleciona,
 * que é como se chega ao interruptor para destravar. `undefined` === false,
 * sem linha de migração (mesmo padrão de `Prop.locked`).
 */
export interface ComTrava {
  locked?: boolean
}

// `& PlayerSecret` distribui sobre a união: cada variante ganha `secret?`.
export type Drawing = PlayerSecret & NoPiso & NaCamada & ComParedesAoRedor & ComTrava & (
  | { id: string; kind: 'freehand'; points: DrawingPoint[]; color: string; width: number; cap?: DrawingCap; texture?: FreehandTexture; dash?: DrawingDash; pontosChave?: PontosChave }
  | { id: string; kind: 'line'; x1: number; y1: number; x2: number; y2: number; color: string; width: number; cap?: DrawingCap; dash?: DrawingDash }
  | { id: string; kind: 'circle'; cx: number; cy: number; radius: number; color: string; width: number; filled: boolean; fillAlpha: number }
  | { id: string; kind: 'curve'; points: DrawingPoint[]; color: string; width: number; cap?: DrawingCap; dash?: DrawingDash }
  | { id: string; kind: 'text'; x: number; y: number; text: string; color: string; fontSize: number; fontFamily?: string }
  // NOVOS. `width` continua = espessura de traço; `w`/`h` = geometria.
  | { id: string; kind: 'rect'; x: number; y: number; w: number; h: number; color: string; width: number; filled: boolean; fillAlpha: number }
  | { id: string; kind: 'ellipse'; cx: number; cy: number; rx: number; ry: number; color: string; width: number; filled: boolean; fillAlpha: number }
  | { id: string; kind: 'polygon'; points: DrawingPoint[]; color: string; width: number; filled: boolean; fillAlpha: number; pontosChave?: PontosChave }
  /**
   * CAMINHO (ferramenta "Caminho", `types/tools.ts`): trilha traçada ponto a
   * ponto, com a cor DAQUELE caminho. Traço aberto como `freehand`/`curve` —
   * `points` em ordem, `width` em px de MUNDO (a largura em células que o
   * painel mostra é convertida com `map.grid` na hora de criar, para o caminho
   * não mudar de grossura quando a grade do mapa muda) e `color` próprio, que
   * é o que faz um caminho de terra e um de pedra conviverem sem um repintar o
   * outro.
   *
   * Kind NOVO, nunca escrito por versão anterior: mapa salvo antes desta
   * feature abre igual e não precisa de linha de migração em `lib/mapFile.ts`
   * — mesma regra dos campos opcionais `cap`/`dash`/`texture` acima.
   *
   * `mato`: o da beira só deste caminho (24/12/2026). Só do mestre. Ausente = o da cena.
   */
  | { id: string; kind: 'path'; points: DrawingPoint[]; color: string; width: number; mato?: MatoDaBeira }
)
