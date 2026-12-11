import { useEffect, useLayoutEffect, useRef, type KeyboardEvent } from 'react'
import type { ComSaidaFilho } from '../grimorio/ComSaida'

export interface SceneMenuItem {
  label: string
  disabled: boolean
  onSelect(): void
}

interface SceneMenuProps {
  id: string
  label: string
  items: SceneMenuItem[]
  /** O "…" que abriu: o clique nele alterna o menu, então fica fora do "clique fora". */
  trigger: HTMLElement | null
  /** `focusTrigger`: Esc e escolha devolvem o foco ao "…"; Tab e clique fora, não. */
  onClose(focusTrigger: boolean): void
  /** Botão direito: o ponto do clique, na janela. `null` = abre junto do "…". */
  ponto: MenuPoint | null
  /** Quem o menu segue quando a lista rola: a fixada ou a recente de onde ele saiu. `null` = a linha da árvore que o contém. */
  linha?: HTMLElement | null
}

/** Um ponto na janela (clientX/clientY). */
export interface MenuPoint {
  x: number
  y: number
}

/** Folga entre o menu e a borda da janela (a mesma do menu da porta). */
const MENU_EDGE_GAP_PX = 8

/** Vão entre o menu e o "…" (ou o ponto do clique) que o abriu. */
const MENU_ANCHOR_GAP_PX = 2

/** A linha saiu inteira da vista: da área que rola em volta dela, ou da janela. */
function rowOutOfView(row: Element): boolean {
  let top = 0
  let bottom = window.innerHeight
  for (let node = row.parentElement; node !== null; node = node.parentElement) {
    if (/(auto|scroll|hidden)/.test(getComputedStyle(node).overflowY)) {
      const box = node.getBoundingClientRect()
      top = Math.max(top, box.top)
      bottom = Math.min(bottom, box.bottom)
      break
    }
  }
  const box = row.getBoundingClientRect()
  return box.bottom <= top || box.top >= bottom
}

/**
 * O ancestral que vira o contêiner de um `position: fixed` (transform, filtro,
 * contenção): com ele, `left`/`top` contam do canto dele, não da janela.
 */
function fixedContainerOf(el: HTMLElement): HTMLElement | null {
  // Valor ausente (navegador de teste) ou neutro não cria contêiner.
  const set = (value: string | undefined) => value !== undefined && value !== '' && value !== 'none' && value !== 'normal' && value !== 'auto'
  for (let node = el.parentElement; node !== null; node = node.parentElement) {
    const s = getComputedStyle(node)
    if (
      set(s.transform) ||
      set(s.perspective) ||
      set(s.filter) ||
      set(s.backdropFilter) ||
      /paint|layout|strict|content/.test(s.contain ?? '') ||
      set(s.containerType) ||
      /transform|perspective|filter/.test(s.willChange ?? '')
    ) {
      return node
    }
  }
  return null
}

/**
 * Onde o menu cabe INTEIRO na janela. Abre embaixo do que o abriu; sem lugar
 * embaixo, vira para cima; sem lugar nos dois, desliza até caber, encostado
 * no pé da janela; e, na janela mais baixa que ele, rola por dentro.
 */
export function placeSceneMenu(input: {
  anchor: { left: number; right: number; top: number; bottom: number }
  /** Do ponto do clique o menu cresce para a direita; do "…", para a esquerda. */
  fromPoint: boolean
  width: number
  height: number
  viewWidth: number
  viewHeight: number
}): { left: number; top: number; maxHeight: number | null; up: boolean } {
  const { anchor, fromPoint, width, height, viewWidth, viewHeight } = input
  const room = viewHeight - 2 * MENU_EDGE_GAP_PX
  const maxHeight = height > room ? Math.max(0, room) : null
  const h = Math.min(height, room)
  const below = viewHeight - MENU_EDGE_GAP_PX - (anchor.bottom + MENU_ANCHOR_GAP_PX)
  const above = anchor.top - MENU_ANCHOR_GAP_PX - MENU_EDGE_GAP_PX
  let top: number
  let up = false
  if (h <= below) top = anchor.bottom + MENU_ANCHOR_GAP_PX
  else if (h <= above) {
    top = anchor.top - MENU_ANCHOR_GAP_PX - h
    up = true
  } else top = Math.max(MENU_EDGE_GAP_PX, viewHeight - MENU_EDGE_GAP_PX - h)
  const wanted = fromPoint ? anchor.left : anchor.right - width
  const left = Math.max(MENU_EDGE_GAP_PX, Math.min(wanted, viewWidth - MENU_EDGE_GAP_PX - width))
  return { left, top, maxHeight, up }
}

/**
 * O menu "…" de uma cena, no molde do menu de imagem de fundo (`ActionBar`):
 * o foco entra no primeiro item que age, setas andam pulando o esmaecido,
 * Home/End vão às pontas, Esc fecha e devolve o foco ao "…". O item que não se
 * aplica agora (Subir na primeira cena) fica no lugar, esmaecido, para o
 * mestre aprender onde ele mora.
 */
export function SceneMenu({ id, label, items, trigger, onClose, ponto, linha = null, saindo = false }: SceneMenuProps & ComSaidaFilho) {
  const menuRef = useRef<HTMLDivElement | null>(null)
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([])
  /** O ponto do clique guardado em relação à linha: a lista rola e o menu vai junto. */
  const pointInRow = useRef<{ dx: number; dy: number } | null>(null)
  const onCloseRef = useRef(onClose)
  onCloseRef.current = onClose

  // Em `position: fixed`, posto antes da pintura e de novo quando a janela
  // muda de tamanho ou a lista rola. A lista mora numa coluna que rola: preso à
  // linha (`absolute`), o menu da última cena abria embaixo dela e saía da janela.
  useLayoutEffect(() => {
    const menu = menuRef.current
    if (menu === null) return
    const row = linha ?? menu.closest('li')
    // Saindo, o menu fica onde estava: nada de recalcular o ponto com a lista já rolada.
    if (!saindo) {
      const box = row?.getBoundingClientRect()
      pointInRow.current = ponto !== null && box !== undefined ? { dx: ponto.x - box.left, dy: ponto.y - box.top } : null
    }
    const container = fixedContainerOf(menu)
    const place = () => {
      const offset = pointInRow.current
      const rowBox = row?.getBoundingClientRect()
      let anchor: { left: number; right: number; top: number; bottom: number }
      if (offset !== null && rowBox !== undefined) {
        const x = rowBox.left + offset.dx
        const y = rowBox.top + offset.dy
        anchor = { left: x, right: x, top: y, bottom: y }
      } else if (trigger !== null && trigger.isConnected) {
        anchor = trigger.getBoundingClientRect()
      } else if (rowBox !== undefined) {
        anchor = { left: rowBox.right, right: rowBox.right, top: rowBox.bottom, bottom: rowBox.bottom }
      } else return
      // A altura inteira mesmo com o limite já posto (o scrollHeight conta o que rola).
      const height = menu.scrollHeight + (menu.offsetHeight - menu.clientHeight)
      const spot = placeSceneMenu({
        anchor,
        fromPoint: offset !== null,
        width: menu.offsetWidth,
        height,
        viewWidth: document.documentElement.clientWidth,
        viewHeight: document.documentElement.clientHeight,
      })
      const origin = container === null ? { x: 0, y: 0 } : container.getBoundingClientRect()
      const originX = container === null ? 0 : origin.x + container.clientLeft
      const originY = container === null ? 0 : origin.y + container.clientTop
      menu.style.left = `${spot.left - originX}px`
      menu.style.top = `${spot.top - originY}px`
      menu.style.maxHeight = spot.maxHeight === null ? '' : `${spot.maxHeight}px`
      // Cresce a partir de quem o abriu: virado para cima, nasce do pé.
      menu.style.transformOrigin = `${spot.up ? 'bottom' : 'top'} ${offset !== null ? 'left' : 'right'}`
    }
    place()
    if (saindo) return
    // Rolar dentro do próprio menu não muda onde ele está. A linha que saiu
    // inteira da vista leva o menu junto: preso à borda, ele ficava solto no ar.
    const onScroll = (event: Event) => {
      if (event.target instanceof Node && menu.contains(event.target)) return
      if (row !== null && rowOutOfView(row)) {
        onCloseRef.current(false)
        return
      }
      place()
    }
    window.addEventListener('resize', place)
    document.addEventListener('scroll', onScroll, true)
    return () => {
      window.removeEventListener('resize', place)
      document.removeEventListener('scroll', onScroll, true)
    }
  }, [ponto, trigger, saindo, linha])

  /** Os itens que agem, na ordem: é por eles que as setas andam. */
  const enabled = (): HTMLButtonElement[] => {
    const out: HTMLButtonElement[] = []
    items.forEach((item, index) => {
      const el = itemRefs.current[index]
      if (!item.disabled && el !== null && el !== undefined) out.push(el)
    })
    return out
  }

  // Só ao abrir, e ao reabrir no meio da saída (o mesmo nó volta, `ComSaida`):
  // o foco não volta ao primeiro a cada render.
  useEffect(() => {
    if (!saindo) enabled()[0]?.focus()
  }, [saindo])

  useEffect(() => {
    // Saindo, o menu já fechou: o clique fora não o fecha de novo.
    if (saindo) return
    // `pointerdown`, como no ActionBar: fecha antes de o clique acertar o que está por baixo.
    const handlePointerDown = (event: PointerEvent) => {
      if (!(event.target instanceof Node)) return
      if (menuRef.current?.contains(event.target) || trigger?.contains(event.target)) return
      onClose(false)
    }
    document.addEventListener('pointerdown', handlePointerDown)
    return () => document.removeEventListener('pointerdown', handlePointerDown)
  }, [trigger, onClose, saindo])

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    // Nenhuma tecla do menu vale como atalho do editor (Esc, setas movendo o selecionado).
    event.stopPropagation()
    const list = enabled()
    const current = list.findIndex((el) => el === document.activeElement)
    const focusAt = (index: number) => {
      event.preventDefault()
      list[(index + list.length) % list.length]?.focus()
    }
    switch (event.key) {
      case 'Escape':
        event.preventDefault()
        onClose(true)
        return
      case 'Tab':
        onClose(false)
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
      id={id}
      className={saindo ? 'lb-panel lb-cenas__menu gr-anima gr-sai' : 'lb-panel lb-cenas__menu gr-anima'}
      inert={saindo}
      role="menu"
      aria-label={label}
      onKeyDown={onKeyDown}
    >
      {items.map((item, index) => (
        <button
          key={item.label}
          ref={(node) => {
            itemRefs.current[index] = node
          }}
          type="button"
          role="menuitem"
          tabIndex={-1}
          className="lb-cenas__menu-item"
          aria-disabled={item.disabled ? 'true' : undefined}
          onClick={() => {
            if (!item.disabled) item.onSelect()
          }}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}
