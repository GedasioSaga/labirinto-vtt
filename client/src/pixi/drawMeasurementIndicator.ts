import { Container, Graphics, Text } from 'pixi.js'
import type { Point } from './world'
import { criarEtiquetaDoArrasto, porEtiquetaDoArrasto, type EtiquetaDoArrasto } from './drawEtiquetaDoArrasto'
import { SELECTION_COLOR } from './constants'
import { DEFAULT_TEXT_FONT_FAMILY } from '../lib/drawingFactory'

export interface MeasurementIndicatorRenderer {
  /**
   * Desenha/atualiza a linha efêmera de `start` até `end` e o rótulo de
   * distância perto de `end` (mesmo offset de `drawAngleIndicator.ts`, pra
   * não cobrir o próprio ponto do cursor). Chamar a cada pointermove
   * enquanto a ferramenta "measure" está com o botão pressionado.
   * `label` vem pronto de `lib/measurement.ts` (`measureDistance(...).label`)
   * — este módulo só desenha, não calcula distância.
   *
   * `labelAnchor` troca o rótulo pela etiqueta do arrasto da ficha
   * (`drawEtiquetaDoArrasto.ts`), centrada e apoiada ACIMA desse ponto: lá
   * `end` é o CENTRO do disco, e o offset padrão jogaria o texto por dentro
   * da peça, com a própria linha riscando as letras. Sem o parâmetro nada
   * muda para a ferramenta Medir.
   *
   * Devolve `true` quando o rótulo NASCEU nesta chamada, ou quando a etiqueta
   * mudou de tamanho no mundo: o Text sai na
   * resolução do renderer, e quem desenha no mundo com zoom precisa ajustá-lo
   * (`syncWorldTextResolution`) — uma vez, não a cada passo.
   */
  show: (container: Container, start: Point, end: Point, label: string, labelAnchor?: Point) => boolean
  /** Esconde linha e rótulo. Chamar no pointerup/pointerupoutside da
   *  ferramenta "measure" — senão a régua fica "grudada" na tela depois que
   *  o arrasto termina, mesmo bug que o comentário de
   *  `AngleIndicatorRenderer.hide` documenta pro indicador de ângulo. */
  hide: () => void
}

const LINE_WIDTH = 2
const FONT_SIZE = 13
// O amarelo sozinho sumia na grama e na areia (22/12/2026, item 22): o mesmo contorno escuro dos selos da ficha.
const LABEL_OUTLINE = { color: 0x1a1208, width: 3, join: 'round' } as const
// Mesmo offset de drawAngleIndicator.ts — desloca o rótulo pra cima e pra
// direita do ponto final do arrasto, pra não cobrir o próprio cursor.
const LABEL_OFFSET_X = 12
const LABEL_OFFSET_Y = -12

/**
 * Cache de um Graphics (linha) + um Text (rótulo) por instância, fechado por
 * closure — mesma lifecycle de `createAngleIndicatorRenderer`: instanciar
 * uma vez por mount do PixiCanvas (dentro do `setup()`), nunca em escopo de
 * módulo, senão StrictMode remonta e o objeto Pixi já destruído.
 */
export function createMeasurementIndicatorRenderer(): MeasurementIndicatorRenderer {
  let lineGraphics: Graphics | null = null
  let labelText: Text | null = null
  let etiqueta: EtiquetaDoArrasto | null = null

  function ensureLine(container: Container): Graphics {
    if (!lineGraphics) {
      lineGraphics = new Graphics()
      container.addChild(lineGraphics)
    }
    return lineGraphics
  }

  function ensureLabel(container: Container): { label: Text; born: boolean } {
    const born = labelText === null
    if (!labelText) {
      labelText = new Text({
        style: {
          fontSize: FONT_SIZE,
          // Com a letra fina, o contorno comia o miolo.
          fontWeight: '700',
          fill: SELECTION_COLOR,
          stroke: LABEL_OUTLINE,
          fontFamily: DEFAULT_TEXT_FONT_FAMILY,
        },
      })
      container.addChild(labelText)
    }
    return { label: labelText, born }
  }

  function show(container: Container, start: Point, end: Point, label: string, labelAnchor?: Point): boolean {
    const line = ensureLine(container)
    line.clear()
    line.moveTo(start.x, start.y).lineTo(end.x, end.y).stroke({ width: LINE_WIDTH, color: SELECTION_COLOR, alpha: 0.85 })
    line.visible = true

    if (labelAnchor) {
      if (labelText) labelText.visible = false
      if (!etiqueta) {
        etiqueta = criarEtiquetaDoArrasto()
        container.addChild(etiqueta.raiz)
      }
      return porEtiquetaDoArrasto(etiqueta, label, labelAnchor, container.getGlobalTransform().a)
    }
    if (etiqueta) etiqueta.raiz.visible = false
    const { label: text, born } = ensureLabel(container)
    text.text = label
    text.x = end.x + LABEL_OFFSET_X
    text.y = end.y + LABEL_OFFSET_Y
    text.visible = true
    return born
  }

  function hide(): void {
    if (lineGraphics) lineGraphics.visible = false
    if (labelText) labelText.visible = false
    if (etiqueta) etiqueta.raiz.visible = false
  }

  return { show, hide }
}
