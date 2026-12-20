/**
 * "LIGAR A UM EVENTO" SOBRE O MAPA DO MESTRE (automação dos acionáveis, fatia d1, 19/12/2026; plano §4, passos 2 a 4):
 * - armado, o aviso "Clique no que esta alavanca mexe" com o Cancelar (Esc cancela), como o do "Falo com aquele ali";
 * - depois do clique no alvo, o MENU JUNTO DELE, com as frases prontas e a mais provável primeiro. Um clique escolhe e
 *   grava (um passo do Ctrl+Z); Esc ou o clique fora fecham sem gravar. Setas, Home e End andam pelo menu.
 * Montado uma vez sobre o mapa do editor (`doApp/telaDoEditor.tsx`).
 */
import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent as KeyboardEventDoReact } from 'react'
import { createPortal } from 'react-dom'
import { comMaiuscula, fraseDoEfeito } from '../../regras/automacao/frases'
import { useEscolhaNoMapaStore } from '../../stores/escolhaNoMapaStore'
import { useMapStore } from '../../stores/mapStore'
import { useMenuDoAlvoStore, type MenuDoAlvo } from '../../stores/menuDoAlvoStore'
import { useToastStore } from '../../stores/toastStore'
import { DONO_DA_LIGACAO, desarmarLigacao } from './ligarAoEvento'
import { AvisoDoModelo } from './AvisoDoModelo'
import * as R from './rotulosDoAoAcionar'
import './aoAcionar.css'

/** A folga entre o ponto clicado e o menu, e entre o menu e a beira da janela (px). */
const FOLGA_DO_PONTO = 12
const FOLGA_DA_BEIRA = 8

function AvisoDaLigacao() {
  const armado = useEscolhaNoMapaStore((s) => s.escolha?.dono === DONO_DA_LIGACAO)
  useEffect(() => {
    if (!armado) return
    const teclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      desarmarLigacao()
    }
    window.addEventListener('keydown', teclar, true)
    return () => window.removeEventListener('keydown', teclar, true)
  }, [armado])
  if (!armado) return null
  return (
    <div className="lb-ligar-aviso" role="status">
      {R.avisoNoMapa()}
      <button type="button" className="lb-btn lb-btn--ghost" onClick={desarmarLigacao}>
        {R.CANCELAR} <kbd>Esc</kbd>
      </button>
    </div>
  )
}

/** Devolve o foco ao botão da ficha que armou (o mestre segue de onde estava). */
function focarOBotaoDaFicha(): void {
  document.querySelector<HTMLButtonElement>('[data-ligar-evento]')?.focus()
}

function MenuJuntoDoAlvo({ menu }: { menu: MenuDoAlvo }) {
  const caixa = useRef<HTMLDivElement>(null)
  const [lugar, setLugar] = useState<{ left: number; top: number; origem: string } | null>(null)
  const fechar = () => {
    useMenuDoAlvoStore.getState().fechar()
    focarOBotaoDaFicha()
  }

  // Abre embaixo e à direita do ponto; sem espaço, vira para o outro lado (e a origem da escala acompanha). Mora no
  // `body` (portal), acima dos trilhos do editor, e fica dentro da área do mapa.
  useLayoutEffect(() => {
    const el = caixa.current
    if (el === null) return
    const { width, height } = el.getBoundingClientRect()
    const area = document.querySelector('.lb-editor__canvas')?.getBoundingClientRect() ?? { left: 0, top: 0, right: window.innerWidth, bottom: window.innerHeight }
    const cabeDireita = menu.tela.x + FOLGA_DO_PONTO + width <= area.right - FOLGA_DA_BEIRA
    const cabeEmbaixo = menu.tela.y + FOLGA_DO_PONTO + height <= area.bottom - FOLGA_DA_BEIRA
    const left = Math.max(area.left + FOLGA_DA_BEIRA, cabeDireita ? menu.tela.x + FOLGA_DO_PONTO : menu.tela.x - FOLGA_DO_PONTO - width)
    const top = Math.max(area.top + FOLGA_DA_BEIRA, cabeEmbaixo ? menu.tela.y + FOLGA_DO_PONTO : menu.tela.y - FOLGA_DO_PONTO - height)
    setLugar({ left, top, origem: `${cabeEmbaixo ? 'top' : 'bottom'} ${cabeDireita ? 'left' : 'right'}` })
  }, [menu])

  useEffect(() => {
    caixa.current?.querySelector<HTMLButtonElement>('[role="menuitem"]')?.focus()
    const fora = (evento: PointerEvent) => {
      if (caixa.current !== null && evento.target instanceof Node && !caixa.current.contains(evento.target)) useMenuDoAlvoStore.getState().fechar()
    }
    const teclar = (evento: KeyboardEvent) => {
      if (evento.key !== 'Escape') return
      evento.preventDefault()
      evento.stopPropagation()
      useMenuDoAlvoStore.getState().fechar()
      focarOBotaoDaFicha()
    }
    window.addEventListener('pointerdown', fora, true)
    window.addEventListener('keydown', teclar, true)
    return () => {
      window.removeEventListener('pointerdown', fora, true)
      window.removeEventListener('keydown', teclar, true)
    }
  }, [menu])

  const andar = (evento: KeyboardEventDoReact<HTMLDivElement>) => {
    const itens = Array.from(caixa.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]') ?? [])
    const agora = itens.findIndex((item) => item === document.activeElement)
    const destino =
      evento.key === 'ArrowDown' ? (agora + 1) % itens.length : evento.key === 'ArrowUp' ? (agora - 1 + itens.length) % itens.length : evento.key === 'Home' ? 0 : evento.key === 'End' ? itens.length - 1 : -1
    if (destino < 0) return
    evento.preventDefault()
    itens[destino]?.focus()
  }

  const nomeDoAlvo = `${menu.nome.artigo} ${menu.nome.nome}`
  return createPortal(
    <div
      ref={caixa}
      className="lb-menu-do-alvo"
      role="menu"
      aria-label={R.nomeDoMenu(nomeDoAlvo)}
      onKeyDown={andar}
      style={lugar === null ? { visibility: 'hidden', left: menu.tela.x, top: menu.tela.y } : { left: lugar.left, top: lugar.top, transformOrigin: lugar.origem }}
    >
      <p className="lb-menu-do-alvo__alvo" aria-hidden="true">
        {comMaiuscula(menu.nome.nome)}
      </p>
      {menu.propostas.map((efeito, i) => (
        <button
          key={`${efeito.tipo}-${String(efeito.valor)}-${i}`}
          type="button"
          role="menuitem"
          className="lb-menu-do-alvo__item"
          onClick={() => {
            const coube = useMapStore.getState().adicionarEfeito(menu.acionavel, efeito)
            if (!coube) useToastStore.getState().push('info', R.NAO_COUBE)
            fechar()
          }}
        >
          {comMaiuscula(fraseDoEfeito(efeito, menu.nome))}
        </button>
      ))}
    </div>,
    document.body,
  )
}

export function LigarAoEventoNoMapa() {
  const menu = useMenuDoAlvoStore((s) => s.menu)
  return (
    <>
      <AvisoDaLigacao />
      {/* Fatia d2: o modelo pronto pede os alvos pelo mesmo aviso. */}
      <AvisoDoModelo />
      {menu !== null && <MenuJuntoDoAlvo key={`${menu.tela.x}-${menu.tela.y}`} menu={menu} />}
    </>
  )
}
