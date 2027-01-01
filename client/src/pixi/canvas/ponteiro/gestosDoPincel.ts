import type { EstadoDoGesto } from '../estadoDoGesto'
import { abismoNoPonto } from '../../../lib/abismo'
import { abismosDoMapa } from '../../../lib/abismoPintado'
import { raioDoSpray } from '../../../lib/carimbos'
import { pecaDeChaoNoPiso } from '../../../lib/pisoEmEdicao'
import { unidadeDoRelevo } from '../../../lib/relevo'
import type { SelectableHit } from '../../../lib/selectionHitTest'
import { raioDoPincelDeTextura } from '../../../lib/texturas'
import { useManchaEscolhida } from '../../../stores/manchaEscolhida'
import { useMapStore } from '../../../stores/mapStore'
import { usePincelDaNeblina } from '../../../stores/pincelDaNeblina'
import { useToastStore } from '../../../stores/toastStore'
import type { MapData } from '../../../types/map'
import type { DrawingTool } from '../../../types/tools'
import type { criarGestoDoAbismo } from '../../abismoNoEditor'
import type { criarGestoDaAgua } from '../../aguaNoEditor'
import { criarGestoDosBlocos } from '../../blocosNoEditor'
import { FEATURES } from '../../../lib/features'
import { telhadoNoPonto } from '../../bairro/noPonto'
import { criarPassadaNasCasas } from '../../bairroNoEditor'
import type { GestoDaCavernaNoEditor } from '../../cavernaNoEditor'
import type { GestoDoRelevoNoEditor } from '../../relevoNoEditor'
import { criarGestoDoCarimbo } from '../../carimboNoEditor'
import type { createCarimbosRenderer } from '../../drawCarimbos'
import type { createTexturasRenderer } from '../../drawTexturas'
import { raioDoPincelDeNeblina } from '../../neblinaNoEditor'
import { criarPassadaDaBorracha } from '../../passadaDaBorracha'
import { criarGestoDaTextura, criarGestoDoPenhasco, criarGestoDoPincelDeRevelar } from '../../pinceisNoEditor'
import type { Camera, Point } from '../../world'
import type { criarBorracha } from './borracha'
import type { Graphics } from 'pixi.js'

/**
 * OS GESTOS DO PINCEL no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): a
 * passada da borracha (um Ctrl+Z por gesto), o aviso sem repetir, o pincel de
 * revelar, o penhasco, o anel do pincel, as texturas, o carimbo, os blocos e o
 * chão sob o clique (`floorHitAt`). Saiu do `useEffect` gigante sem mudar o
 * comportamento: `criarGestosDoPincel` roda no mesmo lugar e devolve os gestos
 * de antes.
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDosGestosDoPincel {
  readonly eraseAt: ReturnType<typeof criarBorracha>['eraseAt']
  readonly haAlgoEm: ReturnType<typeof criarBorracha>['haAlgoEm']
  readonly gestoDaCaverna: Pick<GestoDaCavernaNoEditor, 'temCavernaEm' | 'borracha'>
  readonly gestoDoRelevo: Pick<GestoDoRelevoNoEditor, 'temRelevoEm' | 'apagarEm'>
  readonly draftGraphics: Graphics
  readonly anelDoPincelGraphics: Graphics
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly gestoDaAgua: ReturnType<typeof criarGestoDaAgua>
  readonly gestoDoAbismo: ReturnType<typeof criarGestoDoAbismo>
  readonly camera: Camera
  readonly texturas: ReturnType<typeof createTexturasRenderer>
  readonly carimbos: ReturnType<typeof createCarimbosRenderer>
  readonly doPisoEmEdicao: (map: MapData) => MapData
  /** O pincel da forma nova na mão (`porForma.ts`); `null` = ela não tem pincel; `undefined` = vale o anel da ferramenta. */
  readonly raioDaForma: (tool: DrawingTool) => number | null | undefined
}

export function criarGestosDoPincel(ctx: ContextoDosGestosDoPincel) {
  // BORRACHA (`passadaDaBorracha.ts`): uma passada = um Ctrl+Z; o corte no ponto é o `eraseAt` acima.
  // Na casa leve ela tira a casa inteira, e o lote fica vazio (`bairroNoEditor.ts`). O telhado está por cima: o que ele cobre fica.
  const nasCasas = criarPassadaNasCasas(ctx.draftGraphics)
  const passada = criarPassadaDaBorracha({
    apagar: (ponto) => {
      if (!FEATURES.bairro || !nasCasas.tocar(ponto)) ctx.eraseAt(ponto)
    },
  })
  /**
   * Onde esta passada começou. `null` = ainda não tocou em nada. A que começa na caverna só tira caverna; a que começa na pedra, na
   * escada ou na ponte do relevo tira essa forma e mais nada; e a outra nunca tira nenhuma das duas.
   */
  let comecouEm: 'caverna' | 'relevo' | 'coisas' | null = null
  const passadaDaBorracha: typeof passada = {
    ...passada,
    abrir() {
      comecouEm = null
      nasCasas.abrir()
      passada.abrir()
    },
    cortar(ponto) {
      if (comecouEm === null) {
        const vazio = !ctx.haAlgoEm(ponto) && telhadoNoPonto(useMapStore.getState().map, ponto) === null
        comecouEm = !vazio ? 'coisas' : ctx.gestoDoRelevo.temRelevoEm(ponto) ? 'relevo' : ctx.gestoDaCaverna.temCavernaEm(ponto) ? 'caverna' : 'coisas'
        if (comecouEm === 'relevo') ctx.gestoDoRelevo.apagarEm(ponto)
        if (comecouEm === 'caverna') ctx.gestoDaCaverna.borracha.comecar(ponto)
      } else if (comecouEm === 'caverna') ctx.gestoDaCaverna.borracha.mover(ponto)
      if (comecouEm === 'coisas') passada.cortar(ponto)
    },
    fechar() {
      if (comecouEm === 'caverna') ctx.gestoDaCaverna.borracha.soltar()
      if (comecouEm === 'caverna' || comecouEm === 'relevo') return
      const { past: antes } = useMapStore.getState()
      passada.fechar()
      // As casas saem quando a conta volta: se a passada já gastou um passo do desfazer, elas entram nele.
      const { past } = useMapStore.getState()
      nasCasas.fechar(past === antes ? undefined : past)
    },
  }

  /** Mostra o aviso de um gesto, se ele já não estiver na tela. */
  const avisarSemRepetir = (texto: string) => {
    const toasts = useToastStore.getState()
    if (!toasts.toasts.some((toast) => toast.text === texto)) toasts.push('instrucao', texto)
  }

  // PINCEL DE REVELAR e PENHASCO (`pinceisNoEditor.ts`): o traço em curso fica no gesto e só vira mapa ao soltar.
  const gestoDoPincelDeRevelar = criarGestoDoPincelDeRevelar({ rascunho: ctx.draftGraphics, avisar: avisarSemRepetir })
  const gestoDoPenhasco = criarGestoDoPenhasco({ rascunho: ctx.draftGraphics, avisar: avisarSemRepetir })

  /**
   * Anel do pincel de Texturas: o tamanho do pincel em volta do ponteiro,
   * escuro por fora e claro por dentro (lê-se na neve e na floresta). Some
   * com o balde (que não tem tamanho) e fora da ferramenta.
   */
  const desenharAnelDoPincel = (centro: Point | null) => {
    ctx.anelDoPincelGraphics.clear()
    if (centro === null || useManchaEscolhida.getState().escolhendo) return
    const { activeTool, texturaModo, texturaTamanho, carimboLargura, carimboModo, map } = useMapStore.getState()
    // Carimbos: o anel é a largura do spray (e da borracha) — onde os objetos vão cair. No Traço os
    // objetos caem no caminho da mão, sem largura: o anel só aparece na borracha do Alt, durante o gesto.
    const apagandoNoTraco = ctx.gesto.mode === 'painting-carimbo' && gestoDoCarimbo.semSpray()
    const daForma = ctx.raioDaForma(activeTool)
    const raio = daForma !== undefined ? daForma :
      activeTool === 'carimbos'
        ? carimboModo === 'traco' && !apagandoNoTraco
          ? null
          : raioDoSpray(unidadeDoRelevo(map), carimboLargura)
        : activeTool === 'texturas' && texturaModo !== 'balde'
          ? raioDoPincelDeTextura(unidadeDoRelevo(map), texturaTamanho)
          : activeTool === 'neblina'
            ? raioDoPincelDeNeblina(map, usePincelDaNeblina.getState().tamanho)
            : activeTool === 'agua'
              ? // Água: o pincel da escolhida (Mais/Menos água, areia) ou o que faz a próxima; sem pincel, sem anel.
                ctx.gestoDaAgua.raioDoPincel()
              : activeTool === 'abismo'
                ? // Abismo: o pincel que cava (e tapa com Alt); no Contornar, sem anel.
                  ctx.gestoDoAbismo.raioDoPincel()
                : null
    if (raio === null) return
    const px = 1 / ctx.camera.scale
    ctx.anelDoPincelGraphics.circle(centro.x, centro.y, raio).stroke({ width: 3 * px, color: 0x000000, alpha: 0.4 })
    ctx.anelDoPincelGraphics.circle(centro.x, centro.y, raio).stroke({ width: 1.25 * px, color: 0xffffff, alpha: 0.85 })
  }

  // TEXTURAS (`pinceisNoEditor.ts`): a pincelada (ou o balde); o anel do pincel segue a mão.
  const gestoDaTextura = criarGestoDaTextura({
    rascunho: ctx.draftGraphics,
    avisar: avisarSemRepetir,
    ladrilhoParaPrevia: (id, importadas) => ctx.texturas.ladrilhoParaPrevia(id, importadas),
    anel: (p) => desenharAnelDoPincel(p),
  })
  // CARIMBOS (`carimboNoEditor.ts`): o clique, o spray, o traço ou a borracha; a prévia mora no renderer dos carimbos.
  const gestoDoCarimbo = criarGestoDoCarimbo({
    previa: { mostrar: (novos, apagando, importados) => ctx.carimbos.mostrarPrevia(novos, apagando, importados), limpar: () => ctx.carimbos.limparPrevia() },
    doPiso: ctx.doPisoEmEdicao,
    anel: (p) => desenharAnelDoPincel(p),
    avisar: avisarSemRepetir,
  })
  // PINCEL DE BLOCOS do Chão (`blocosNoEditor.ts`): as células do traço só viram mapa ao soltar.
  const gestoDosBlocos = criarGestoDosBlocos({ rascunho: ctx.draftGraphics })

  /**
   * Chão fica por baixo de tudo: só vira alvo de clique quando nada acima
   * dele (`findSelectableAt`) foi acertado. Camada/hidden/locked já são
   * tratados em `findFloorPieceAt`.
   */
  const floorHitAt = (map: MapData, point: Point): SelectableHit | null => {
    const pisoAtivo = useMapStore.getState().pisoAtivo
    // ABISMO: a boca é um buraco no chão; o clique nela é do abismo (`itemDoTerrenoNoClique`), não da peça de baixo.
    // Vale para o contornado e para o pintado por pincel (a ilha dele é chão: o clique nela é da peça).
    if (abismoNoPonto(abismosDoMapa(map), pisoAtivo, point) !== null) return null
    // CAVERNA: é desenhada por cima do Chão. Onde ela está, o clique, o Delete e a borracha são dela, e não da peça que forra o mapa.
    if (ctx.gestoDaCaverna.temCavernaEm(point)) return null
    // RELEVO: a pedra, a escada e a ponte também; no alto liso o clique continua sendo da peça.
    if (ctx.gestoDoRelevo.temRelevoEm(point)) return null
    // Só o chão do piso em edição: a peça do térreo não se vê do 1º piso.
    const piece = pecaDeChaoNoPiso(map, pisoAtivo, point)
    return piece ? { kind: 'floor', id: piece.id, draggable: true } : null
  }
  return { avisarSemRepetir, passadaDaBorracha, gestoDoPincelDeRevelar, gestoDoPenhasco, desenharAnelDoPincel, gestoDaTextura, gestoDoCarimbo, gestoDosBlocos, floorHitAt }
}
