import { useRef, useState, type RefObject } from 'react'
import { SceneOverviewDialog } from '../SceneOverview'
import { CorteDaTorreDialog } from '../CorteDaTorre'
import { RevisorAventuraDialog } from '../RevisorAventura'
import type { CorteJogador } from '../../lib/corteDaTorre'
import type { SceneTreeRow } from '../../lib/adventure'
import type { SceneListItem } from '../../stores/adventureStore'
import type { ScenesSectionProps } from './props'

interface RodapeDasCenasProps extends Pick<ScenesSectionProps, 'scenes' | 'maps' | 'pisoAberto' | 'onGoToPoint' | 'onFix' | 'onSelect' | 'onCriarMundo'> {
  /** A árvore das cenas: a Visão geral mostra nesta ordem. */
  tree: readonly SceneTreeRow<SceneListItem>[]
  towerPlayers: readonly CorteJogador[]
  /** Com mapa e mais de uma cena: há o que comparar na Visão geral. */
  canOverview: boolean
  /** "+ Nova cena", sempre montado: o foco volta para ele. */
  createButtonRef: RefObject<HTMLButtonElement | null>
  startEditing(next: { kind: 'create' }, initial: string): void
}

/**
 * O pé da seção "Cenas": "+ Nova cena", "Visão geral", "Corte da torre" e
 * "Revisar aventura", com as três janelas. Cada janela devolve o foco ao botão
 * que a abriu.
 */
export function RodapeDasCenas({
  scenes,
  tree,
  maps,
  pisoAberto,
  onGoToPoint,
  onFix,
  onSelect,
  onCriarMundo,
  towerPlayers,
  canOverview,
  createButtonRef,
  startEditing,
}: RodapeDasCenasProps) {
  /** Janela "Visão geral das cenas" aberta. */
  const [overviewOpen, setOverviewOpen] = useState(false)
  /** O botão "Visão geral": é para ele que o foco volta quando a janela fecha. */
  const overviewButtonRef = useRef<HTMLButtonElement | null>(null)
  /** Janela "Corte da torre" aberta. */
  const [towerOpen, setTowerOpen] = useState(false)
  const towerButtonRef = useRef<HTMLButtonElement | null>(null)
  const canTower = canOverview && onGoToPoint !== undefined
  /** Janela "Revisar aventura" aberta. */
  const [reviewOpen, setReviewOpen] = useState(false)
  const reviewButtonRef = useRef<HTMLButtonElement | null>(null)
  const canReview = maps !== undefined && onGoToPoint !== undefined && onFix !== undefined

  const closeOverview = () => {
    setOverviewOpen(false)
    overviewButtonRef.current?.focus()
  }

  /** Miniatura clicada: abre aquela cena. A que já está aberta só fecha a janela — trocar para ela não faria nada. */
  const pickFromOverview = (sceneId: string) => {
    const picked = scenes.find((scene) => scene.id === sceneId)
    closeOverview()
    if (picked !== undefined && !picked.active) onSelect(sceneId)
  }

  const closeTower = () => {
    setTowerOpen(false)
    towerButtonRef.current?.focus()
  }

  const closeReview = () => {
    setReviewOpen(false)
    reviewButtonRef.current?.focus()
  }

  /** Nome de cena no corte: a mesma regra da miniatura — a já aberta só fecha. */
  const pickSceneFromTower = (sceneId: string) => {
    const picked = scenes.find((scene) => scene.id === sceneId)
    closeTower()
    if (picked !== undefined && !picked.active) onSelect(sceneId)
  }

  return (
    <>
      <div className="lb-cenas__rodape">
        {/* Sempre montado: é para ele que o foco volta depois de criar ou cancelar. */}
        <button ref={createButtonRef} type="button" className="lb-btn" onClick={() => startEditing({ kind: 'create' }, `Cena ${scenes.length + 1}`)}>
          + Nova cena
        </button>
        {onCriarMundo && (
          <button type="button" className="lb-btn" title="Um continente ou um planeta inteiro numa folha" onClick={onCriarMundo}>
            + Mapa do mundo
          </button>
        )}
        {canOverview && (
          <button
            ref={overviewButtonRef}
            type="button"
            className="lb-btn"
            aria-haspopup="dialog"
            aria-expanded={overviewOpen}
            title="Todas as cenas lado a lado, com as fichas"
            onClick={() => setOverviewOpen(true)}
          >
            Visão geral
          </button>
        )}
        {canTower && (
          <button
            ref={towerButtonRef}
            type="button"
            className="lb-btn"
            aria-haspopup="dialog"
            aria-expanded={towerOpen}
            title="Os andares empilhados, com os poços e quem está em cada um"
            onClick={() => setTowerOpen(true)}
          >
            Corte da torre
          </button>
        )}
      </div>
      {canReview && (
        <button
          ref={reviewButtonRef}
          type="button"
          className="lb-btn lb-btn--block lb-cenas__revisar"
          aria-haspopup="dialog"
          aria-expanded={reviewOpen}
          title="Texto do mestre à vista, pino sem par e outros problemas das cenas, com Ir lá e conserto"
          onClick={() => setReviewOpen(true)}
        >
          Revisar aventura
        </button>
      )}
      {reviewOpen && maps !== undefined && onGoToPoint !== undefined && onFix !== undefined && (
        <RevisorAventuraDialog
          scenes={scenes}
          maps={maps}
          onGoTo={(sceneId, x, y) => {
            closeReview()
            onGoToPoint(sceneId, x, y)
          }}
          onFix={onFix}
          onClose={closeReview}
        />
      )}
      {overviewOpen && canOverview && maps !== undefined && (
        <SceneOverviewDialog scenes={tree.map((row) => row.entry)} maps={maps} pisoAberto={pisoAberto} onPick={pickFromOverview} onClose={closeOverview} />
      )}
      {towerOpen && maps !== undefined && onGoToPoint !== undefined && canTower && (
        <CorteDaTorreDialog
          scenes={scenes}
          maps={maps}
          players={towerPlayers}
          onPickScene={pickSceneFromTower}
          onPickPoint={(ponto) => {
            closeTower()
            onGoToPoint(ponto.sceneId, ponto.x, ponto.y)
          }}
          onClose={closeTower}
        />
      )}
    </>
  )
}
