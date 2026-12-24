import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { useFechaduraDoMestreStore } from '../stores/fechaduraDoMestreStore'
import { useMapStore } from '../stores/mapStore'
import type { ComSaidaFilho } from './grimorio/ComSaida'
import './MenuDaSelecao.css'

export interface DoorContextMenuProps {
  /** A parede-porta clicada com o botão direito. */
  wallId: string
  /** Ponto do clique, em px da caixa do canvas (a âncora do menu). */
  x: number
  y: number
  onClose: () => void
}

/** Folga entre o menu e a borda do canvas quando o clique foi rente a ela. */
const EDGE_GAP_PX = 8

/** Por que "Não deixar espiar" fica parado na porta aberta (na ficha dela, o mesmo motivo e o botão de fechar). */
const SEM_ESPIAR_ABERTA = 'Só com a porta fechada: aberta, o jogador já vê o outro lado.'

interface ItemDaPorta {
  label: string
  onSelect: () => void
  /** Parado, o item fica apagado e diz por quê; ausente = vale. */
  motivo?: string
}

/**
 * Clique direito na porta (gestos rápidos do editor, 22/09/2026): Abrir/Fechar
 * e Trancar/Destrancar ali mesmo, com qualquer ferramenta na mão. Destrancar
 * custava 4-5 gestos — Selecionar, clicar na porta, achar o interruptor no
 * painel, voltar à ferramenta. "Não deixar espiar" / "Deixar espiar" é o
 * interruptor "Jogador pode espiar" do painel (`DoorState.semEspiar`); some na
 * porta secreta e fica parado, com o motivo, na aberta, como lá.
 *
 * Mesmo molde do menu "…" da cena (`ScenesSection`): o foco entra no primeiro
 * item, setas andam com volta, Home/End vão às pontas, Esc fecha sem mudar nada
 * e devolve o foco a quem o tinha, clique fora fecha. Cada item é um passo do
 * desfazer (as mesmas ações do painel da porta).
 *
 * FECHADURA (decisão do dono, 01/12/2026): na porta trancada com fechadura,
 * "Tentar abrir com a ficha" vem primeiro e abre o minigame pela ficha
 * encostada (`components/fechaduras/FechaduraDoMestre.tsx`); "Abrir" e
 * "Destrancar" seguem aqui, diretos, como autoridade do mestre.
 */
export function DoorContextMenu({ wallId, x, y, onClose, saindo = false }: DoorContextMenuProps & ComSaidaFilho) {
  const doorAgora = useMapStore((state) => state.map.walls.find((w) => w.id === wallId)?.door ?? null)
  // Saindo, o menu mostra a porta de quando fechou: "Abrir" não vira "Fechar" no meio da saída.
  const [doorDaSaida, setDoorDaSaida] = useState(doorAgora)
  if (!saindo && doorDaSaida !== doorAgora) setDoorDaSaida(doorAgora)
  const door = saindo ? doorDaSaida : doorAgora
  const menuRef = useRef<HTMLDivElement | null>(null)
  const motivoId = useId()
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  // Quem tinha o foco antes de o menu abrir: o Esc devolve a ele.
  const focusBefore = useRef<Element | null>(document.activeElement)

  // A porta sumiu por baixo do menu (Ctrl+Z, outra ação): não há mais o que editar.
  useEffect(() => {
    if (door === null && !saindo) onClose()
  }, [door, onClose, saindo])

  // Só ao abrir: o foco não volta ao primeiro item a cada render.
  useEffect(() => {
    itemRefs.current[0]?.focus()
  }, [])

  // Clique rente à borda direita ou de baixo: o menu recua para caber no canvas.
  useLayoutEffect(() => {
    const menu = menuRef.current
    const box = menu?.offsetParent
    if (!menu || !(box instanceof HTMLElement) || box.clientWidth === 0) return
    const left = Math.max(EDGE_GAP_PX, Math.min(x, box.clientWidth - menu.offsetWidth - EDGE_GAP_PX))
    const top = Math.max(EDGE_GAP_PX, Math.min(y, box.clientHeight - menu.offsetHeight - EDGE_GAP_PX))
    menu.style.left = `${left}px`
    menu.style.top = `${top}px`
  }, [x, y])

  useEffect(() => {
    // Saindo, o menu já fechou: o clique fora não o fecha de novo.
    if (saindo) return
    // `pointerdown`, como no menu da cena: fecha antes de o clique acertar o que está por baixo.
    const handlePointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return
      onClose()
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [onClose, saindo])

  if (door === null) return null

  const toggleOpen = () => {
    useMapStore.getState().setWallDoor(wallId, { ...door, open: !door.open })
    onClose()
  }
  const toggleLocked = () => {
    useMapStore.getState().setDoorLocked(wallId, !door.locked)
    onClose()
  }
  const toggleSemEspiar = () => {
    useMapStore.getState().setDoorSemEspiar(wallId, door.semEspiar !== true)
    onClose()
  }
  const tentarComAFicha = () => {
    // A seleção de agora (o botão direito na porta não a troca): a ficha selecionada vale.
    const fichas = useMapStore.getState().selection.filter((item) => item.kind === 'token').map((item) => item.id)
    useFechaduraDoMestreStore.getState().pedir(wallId, fichas)
    onClose()
  }
  const comFechadura = door.locked && !door.open && door.secret !== true && door.fechadura !== undefined
  const items: ItemDaPorta[] = [
    ...(comFechadura ? [{ label: 'Tentar abrir com a ficha', onSelect: tentarComAFicha }] : []),
    { label: door.open ? 'Fechar' : 'Abrir', onSelect: toggleOpen },
    { label: door.locked ? 'Destrancar' : 'Trancar', onSelect: toggleLocked },
    // Porta secreta: para o jogador é parede, não há o que espiar (o painel também esconde).
    ...(door.secret === true ? [] : [{ label: door.semEspiar === true ? 'Deixar espiar' : 'Não deixar espiar', onSelect: toggleSemEspiar, ...(door.open ? { motivo: SEM_ESPIAR_ABERTA } : {}) }]),
  ]

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Nenhuma tecla do menu vale como atalho do editor (Esc largaria a seleção, setas a moveriam).
    event.stopPropagation()
    const list = itemRefs.current.filter((el): el is HTMLButtonElement => el !== null)
    const current = list.findIndex((el) => el === document.activeElement)
    const focusAt = (index: number) => {
      event.preventDefault()
      list[(index + list.length) % list.length]?.focus()
    }
    switch (event.key) {
      case 'Escape': {
        event.preventDefault()
        const before = focusBefore.current
        onClose()
        if (before instanceof HTMLElement && before.isConnected) before.focus()
        return
      }
      case 'Tab':
        onClose()
        return
      case 'ArrowDown':
        focusAt(current + 1)
        return
      case 'ArrowUp':
        focusAt(current < 0 ? list.length - 1 : current - 1)
        return
      case 'Home':
        focusAt(0)
        return
      case 'End':
        focusAt(list.length - 1)
        return
    }
  }

  return (
    <div
      ref={menuRef}
      className={saindo ? 'lb-panel lb-portamenu gr-anima gr-sai' : 'lb-panel lb-portamenu gr-anima'}
      inert={saindo}
      role="menu"
      aria-label="Porta"
      style={{ left: x, top: y }}
      onKeyDown={onKeyDown}
      // O menu do navegador não abre por cima deste.
      onContextMenu={(event) => event.preventDefault()}
    >
      {items.map((item, index) => (
        <Fragment key={index}>
          <button
            ref={(node) => {
              itemRefs.current[index] = node
            }}
            type="button"
            role="menuitem"
            tabIndex={-1}
            className={item.motivo === undefined ? 'lb-portamenu__item' : 'lb-portamenu__item lb-menusel__pai'}
            // `aria-disabled`, e não `disabled`: as setas passam por ele, e o leitor de tela diz o motivo.
            aria-disabled={item.motivo !== undefined}
            aria-describedby={item.motivo === undefined ? undefined : motivoId}
            // O destaque segue o ponteiro, como segue as setas.
            onPointerEnter={(event) => event.currentTarget.focus()}
            onClick={item.motivo === undefined ? item.onSelect : undefined}
          >
            {item.label}
          </button>
          {item.motivo !== undefined && (
            <p className="lb-menusel__motivo" id={motivoId}>
              {item.motivo}
            </p>
          )}
        </Fragment>
      ))}
    </div>
  )
}
