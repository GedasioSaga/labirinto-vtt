import type { Application } from 'pixi.js'
import type { Dispatch, RefObject, SetStateAction } from 'react'
import type { GridAlignResult } from '../../lib/gridAlign'
import type { DesenhoSobPedido } from '../desenhoSobPedido'
import type { MenuDaParede } from '../wallGesture'
import type { Bounds, Camera, PassoDaCamera, Point } from '../world'
import type { PixiCanvasProps } from './propsDoCanvas'
import type { NameEditorState } from './tiposDoGesto'

/** O valor da prop que o componente guarda com `= null` de padrão: nunca `undefined`. */
type ComNulo<T> = NonNullable<T> | null

/**
 * O CONTEXTO DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): o que a
 * montagem (`montagemDoEditor.ts`), o gesto (`gestoDoEditor.ts`) e a limpeza
 * (`limpezaDoEditor.ts`) usam do componente React. O `useEffect` monta o
 * objeto UMA vez, antes do `setup`, com os mesmos valores que o fechamento
 * via antes: o contêiner, o app, as pontes (refs) das props e os setters.
 *
 * `destroyed` e `initialized` são os `let` do `useEffect`, por get/set: o
 * desmontar escreve um e lê o outro, e a montagem lê o valor de agora.
 */
export interface ContextoDoEditor {
  readonly el: HTMLDivElement
  readonly app: Application
  readonly destroyed: boolean
  initialized: boolean
  readonly onContextoPerdido: () => void
  readonly gridAlignPreview: GridAlignResult | null
  readonly onBackgroundImageSizeChange: PixiCanvasProps['onBackgroundImageSizeChange']
  readonly openNameEditor: (next: NameEditorState) => void
  readonly setDoorMenu: Dispatch<SetStateAction<{ wallId: string; x: number; y: number } | null>>
  readonly setMenuDaSelecao: Dispatch<SetStateAction<{ x: number; y: number } | null>>
  readonly setMenuDaParede: Dispatch<SetStateAction<MenuDaParede | null>>
  readonly desenhoRef: RefObject<DesenhoSobPedido | null>
  readonly onImageExporterChangeRef: RefObject<PixiCanvasProps['onImageExporterChange']>
  readonly aoMudarFabricanteDeMiniaturaRef: RefObject<PixiCanvasProps['aoMudarFabricanteDeMiniatura']>
  readonly onLaserMoveRef: RefObject<PixiCanvasProps['onLaserMove']>
  readonly onNoiseRef: RefObject<PixiCanvasProps['onNoise']>
  readonly onTravelPinRef: RefObject<PixiCanvasProps['onTravelPin']>
  readonly menuDoTokenRef: RefObject<PixiCanvasProps['menuDoToken']>
  readonly aoEscolherFichaRef: RefObject<PixiCanvasProps['aoEscolherFicha']>
  readonly aoEscolherCasaRef: RefObject<PixiCanvasProps['aoEscolherCasa']>
  readonly onFichaNaTelaRef: RefObject<PixiCanvasProps['onFichaNaTela']>
  readonly consultaDaFichaRef: RefObject<((tokenId: string) => { x: number; y: number; raio: number } | null) | null>
  readonly focusObstaclesRef: RefObject<PixiCanvasProps['focusObstacles']>
  readonly onRoomCreatedRef: RefObject<PixiCanvasProps['onRoomCreated']>
  readonly onShowShortcutsRef: RefObject<PixiCanvasProps['onShowShortcuts']>
  readonly gridAlignOverlayRedrawRef: RefObject<((draft: GridAlignResult | null) => void) | null>
  readonly resetZoomRequestRef: RefObject<(() => void) | null>
  readonly batalhaLigadaRef: RefObject<boolean>
  readonly gradeDaBatalhaRedrawRef: RefObject<((ligada: boolean) => void) | null>
  readonly vezTokenIdRef: RefObject<string | null>
  readonly redrawTokensRef: RefObject<(() => void) | null>
  readonly fotoDaFormaRef: RefObject<ComNulo<PixiCanvasProps['fotoDaForma']>>
  readonly selosNasFichasRef: RefObject<ComNulo<PixiCanvasProps['selosNasFichas']>>
  readonly judgeRef: RefObject<ComNulo<PixiCanvasProps['judge']>>
  readonly redrawJudgeRef: RefObject<(() => void) | null>
  readonly gestoDoJudgeRef: RefObject<ComNulo<PixiCanvasProps['gestoDoJudge']>>
  readonly lerFilaDoJudgeRef: RefObject<((seq: number | null) => void) | null>
  readonly onJudgeSoltoRef: RefObject<PixiCanvasProps['onJudgeSolto']>
  readonly fantasmaDeTesteRef: RefObject<ComNulo<PixiCanvasProps['fantasmaDeTeste']>>
  readonly fichaDoFantasmaRef: RefObject<ComNulo<PixiCanvasProps['fichaDoFantasma']>>
  readonly redrawFantasmaRef: RefObject<(() => void) | null>
  readonly cameraRequestRef: RefObject<((request: { camera: Camera | null; focus?: Point; fit?: Bounds; passo?: PassoDaCamera }) => void) | null>
  readonly editingRoomRef: RefObject<((regionId: string | null) => void) | null>
}
