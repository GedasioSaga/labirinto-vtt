/**
 * O contexto das funções da tela do jogador (Fase 3): as refs do `PlayerViewDoCanvas`
 * e o `latest` (as props de agora, com os padrões já aplicados) num objeto só, `ctx`.
 * Cada fábrica de `vista/` recebe um `Pick<ContextoDaVista, ...>` com o que usa.
 */
import type { RefObject } from 'react'
import type { useImagemDaMesa } from '../../components/ImagemDaMesa'
import type { ZoomLimits } from '../playerZoom'
import type { RevisitMemory } from '../revisitChanges'
import type { Scene } from './cena'
import type { PlayerViewProps } from './props'

/** As props que têm valor padrão na desestruturação do `PlayerViewDoCanvas`: no `latest` nunca vêm `undefined`. */
type PropsComPadrao =
  | 'concealed'
  | 'glimpses'
  | 'hazards'
  | 'gatilhos'
  | 'porAtravessar'
  | 'luz'
  | 'batalha'
  | 'vezTokenId'
  | 'campo'
  | 'alcanceDaVez'
  | 'judge'
  | 'gestoDoJudge'
  | 'fotoDaForma'
  | 'selosNasFichas'
  | 'waitingTokens'
  | 'signals'
  | 'signalArmed'
  | 'destinations'
  | 'destinationArmed'
  | 'measureArmed'
  | 'ferramenta'
  | 'destinoDaCaminhada'
  | 'laserArmed'
  | 'ownLaserColor'
  | 'playerLasers'
  | 'personalNotes'
  | 'noteArmed'
  | 'fundoTransparente'
  | 'fundoNoEscuro'
  | 'fichasDeCima'

/** As props que vão ao `latest` como chegaram. */
type PropsSemPadrao =
  | 'map'
  | 'vision'
  | 'explored'
  | 'peek'
  | 'olhares'
  | 'ondas'
  | 'gente'
  | 'avisosDaVida'
  | 'rastros'
  | 'semMarca'
  | 'trens'
  | 'aberturasDaVista'
  | 'fundoDaCena'
  | 'viagem'
  | 'fundo'
  | 'somPelaPorta'
  | 'ownTokens'
  | 'muralhas'
  | 'armadilhas'
  | 'aoEscolherFicha'
  | 'caminhos'
  | 'settings'
  | 'onMove'
  | 'onRota'
  | 'onSignal'
  | 'onLongPress'
  | 'onMapPointerDown'
  | 'onMenuDaFicha'
  | 'onDestination'
  | 'onMeasureSettle'
  | 'sharedRoute'
  | 'onMedidaMudou'
  | 'onDoorToggle'
  | 'onPinOpen'
  | 'onTokenOpen'
  | 'onItemNoChaoOpen'
  | 'onObjetoAbrir'
  | 'onObjetoAcionar'
  | 'onCanhaoTocar'
  | 'onColheitaTocar'
  | 'onPassagemTocar'
  | 'onPecaTocar'
  | 'onMesaTocar'
  | 'onPinsChoose'
  | 'onRoomOpen'
  | 'onFloorClick'
  | 'folegoDa'
  | 'onMarkOpen'
  | 'onPapelTocar'
  | 'laser'
  | 'onLaserMove'
  | 'onLaserEnd'
  | 'focusObstacles'
  | 'onNoteLongPress'
  | 'onNotePlace'
  | 'onZoomLimitsChange'
  | 'onAcaoNoOlhar'
  | 'arrivalKey'
  | 'vistaDeBaixo'
  | 'exploradoDeBaixo'
  | 'rochaDeBaixo'
  | 'espelhoDaCamera'
  | 'corpoNaTela'

/** O `latest` do `PlayerViewDoCanvas`: o que as funções da cena leem por `latestRef.current`. */
export type UltimasDaVista = {
  // Chave sempre presente, valor talvez `undefined` (como no literal do `latest`): quem pede `{ onSignal: X | undefined }` aceita.
  [K in PropsSemPadrao]: PlayerViewProps[K]
} & {
  [K in PropsComPadrao]: Exclude<PlayerViewProps[K], undefined>
} & {
  /** ITEM NO CHÃO: de onde vem a imagem do item (a URL da sala; na janela de teste, a ponte de arquivos). */
  imagemDaMesa: ReturnType<typeof useImagemDaMesa>
}

/** As refs do `PlayerViewDoCanvas` e o `modoLeve`, para as fábricas de `vista/`. */
export interface ContextoDaVista {
  latestRef: RefObject<UltimasDaVista>
  containerRef: RefObject<HTMLDivElement | null>
  measureLabelRef: RefObject<HTMLDivElement | null>
  tokenDragLabelRef: RefObject<HTMLDivElement | null>
  measureAnnouncerRef: RefObject<HTMLDivElement | null>
  /** Aviso "Mudou desde a sua última visita", junto ao trecho que pisca. */
  revisitNoteRef: RefObject<HTMLDivElement | null>
  /** O que esta tela já viu de cada cena, para saber o que mudou na volta (`revisitChanges.ts`). */
  revisitMemoryRef: RefObject<RevisitMemory>
  routeLabelRef: RefObject<HTMLDivElement | null>
  /** Véu da chegada (`VEIL_STYLE`). */
  veilRef: RefObject<HTMLDivElement | null>
  sceneRef: RefObject<Scene | null>
  /** Último limite avisado aos botões; `null` = nenhum ainda (o primeiro sempre vai, até depois de remontar). */
  reportedZoomLimitsRef: RefObject<ZoomLimits | null>
  /** AURA DA FICHA: o botão direito que desceu na própria ficha com aura; o `contextmenu` do mesmo clique abre o menu dela. */
  direitoNaFichaRef: RefObject<{ tokenId: string; x: number; y: number } | null>
  /** AURA DA FICHA: o relógio do toque longo na própria ficha com aura. */
  segurarNaFichaRef: RefObject<ReturnType<typeof setTimeout> | null>
  /** MODO LEVE do relevo: o aparelho que já perdeu o WebGL uma vez (`pixi/drawRelevo.ts`). */
  modoLeve: boolean
}
