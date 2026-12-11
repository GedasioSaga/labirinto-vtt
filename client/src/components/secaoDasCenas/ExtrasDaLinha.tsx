import type { RefObject } from 'react'
import { SettingsIcon } from '../icons'
import type { SceneListItem } from '../../stores/adventureStore'
import type { MenuPoint } from './MenuDaCena'
import { SceneEspera, SceneTokens } from './PecasDaLinha'
import type { ScenesSectionProps } from './props'

interface ExtrasDaLinhaProps extends Pick<ScenesSectionProps, 'onTogglePlanKnown' | 'onNote' | 'onTogglePause' | 'onConfigure'> {
  scene: SceneListItem
  isPaused: boolean
  /** Há quanto tempo alguém espera nesta cena; `undefined` = ninguém. */
  minutesWaiting: number | undefined
  /** Cena com o recado aberto; `null` = nenhum. */
  noting: string | null
  closeNote(): void
  startNote(sceneId: string): void
  /** Com alguma ação no menu, o "…" existe. */
  hasSceneMenu: boolean
  /** O "…" de cada cena, pelo id: é para ele que o foco volta. */
  menuTriggers: RefObject<Map<string, HTMLButtonElement>>
  menuOpen: boolean
  /** Aberto numa fixada ou numa recente: o menu não saiu deste "…". */
  menuLinha: HTMLElement | null
  menuId: string
  setMenuFor(sceneId: string | null): void
  openMenu(sceneId: string, point: MenuPoint | null, returnTo: HTMLElement | null): void
}

/** À direita do nome da cena: a info (selos, espera, contagem) e os controles (Recado, Pausar, Configurar e "…"). */
export function ExtrasDaLinha({
  scene,
  isPaused,
  onTogglePlanKnown,
  minutesWaiting,
  onNote,
  noting,
  closeNote,
  startNote,
  onTogglePause,
  onConfigure,
  hasSceneMenu,
  menuTriggers,
  menuOpen,
  menuLinha,
  menuId,
  setMenuFor,
  openMenu,
}: ExtrasDaLinhaProps) {
  return (
    <>
      {/* O que se lê de relance, à direita do nome: selos do estado, a espera e a contagem. */}
      <span className="lb-cenas__info">
        {/* CENA INICIAL: fica à vista também na cena aberta — nenhum botão da linha mostra esse estado. */}
        {scene.start === true && (
          <span className="lb-cenas__inicio" role="img" aria-label="Cena inicial" title="Cena inicial: a aventura abre aqui">
            ⌂
          </span>
        )}
        {isPaused && scene.id !== '' && <span className="lb-cenas__selo lb-cenas__selo--pausa" aria-hidden="true">⏸</span>}
        {onTogglePlanKnown !== undefined && scene.id !== '' && scene.planKnownByAll === true && (
          <span className="lb-cenas__selo lb-cenas__selo--planta" aria-hidden="true">
            ▦
          </span>
        )}
        {minutesWaiting !== undefined && <SceneEspera minutes={minutesWaiting} />}
        <SceneTokens scene={scene} />
      </span>
      {/* As ações aparecem no hover e no foco do teclado (main.css), também na
          cena aberta, numa faixa que pousa ACIMA da linha do nome: nunca cobre o
          nome. No máximo quatro botões (Recado, Pausar, Configurar e "…"); Abalo,
          Planta, Fixar, Renomear e Mover para… moram no menu "…", que o botão
          direito na linha também abre. */}
      <span className="lb-cenas__controles">
        {/* Montado também com o campo aberto: é para ele que o foco volta. */}
        {onNote !== undefined && scene.id !== '' && (
          <button
            type="button"
            className="lb-cenas__recado-btn"
            aria-label={`Recado para ${scene.name}`}
            aria-expanded={noting === scene.id}
            title="Recado: só quem está nesta cena lê"
            disabled={!scene.available}
            onClick={() => (noting === scene.id ? closeNote() : startNote(scene.id))}
          >
            {/* Glifo, como o ✎ do renomear: sete linhas repetindo "Recado"
                poluem a lista. O nome vai no rótulo acessível e no título. */}
            <span aria-hidden="true">✉</span>
          </button>
        )}
        {/* Mapa solto (`id` vazio) não tem cena para pausar. O nome
            acessível é o mesmo ligado ou desligado; o estado vai em
            `aria-pressed`, como pede um botão alternável. */}
        {onTogglePause !== undefined && scene.id !== '' && (
          <button
            type="button"
            className="lb-cenas__pausar"
            aria-label={`Pausar ${scene.name}`}
            aria-pressed={isPaused}
            title={isPaused ? 'Pausada: quem está aqui espera. Clique para soltar' : 'Pausar: quem está nesta cena espera você'}
            disabled={!scene.available}
            onClick={() => onTogglePause(scene.id, !isPaused)}
          >
            <span aria-hidden="true">⏸</span>
          </button>
        )}
        {onConfigure !== undefined && (
          <button
            type="button"
            className="lb-cenas__recado-btn"
            aria-label={`Configurar ${scene.name}`}
            title="Configurar esta cena"
            disabled={!scene.available}
            onClick={() => onConfigure(scene.id)}
          >
            <SettingsIcon size={13} />
          </button>
        )}
        {hasSceneMenu && scene.id !== '' && (
          <button
            ref={(node) => {
              if (node === null) menuTriggers.current.delete(scene.id)
              else menuTriggers.current.set(scene.id, node)
            }}
            type="button"
            className="lb-cenas__mais"
            aria-label={`Mais ações de ${scene.name}`}
            title="Mais ações da cena (também no botão direito da linha)"
            aria-haspopup="menu"
            // Aberto numa fixada ou numa recente, o menu não saiu deste "…".
            aria-expanded={menuOpen && menuLinha === null}
            aria-controls={menuOpen && menuLinha === null ? menuId : undefined}
            onClick={() => {
              if (menuOpen) {
                setMenuFor(null)
                return
              }
              openMenu(scene.id, null, null)
            }}
          >
            <span aria-hidden="true">…</span>
          </button>
        )}
      </span>
    </>
  )
}
