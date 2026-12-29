/**
 * UM MENU DE AÇÕES DA FICHA "AO ACIONAR" (fatia d2: "Outros eventos" e "Modelos"), na convenção de menu de ações:
 * - o botão abre a lista embaixo dele, nascendo do próprio botão (150 ms, ease-out forte; com movimento reduzido, só
 *   a opacidade); abrir pelo teclado põe o foco no primeiro item que vale;
 * - setas, Home e End andam pelos itens e PULAM o indisponível, que aparece esmaecido no lugar de sempre, com o motivo;
 * - escolher fecha e executa; Esc e o clique fora fecham, e o foco volta ao botão; Tab fecha e segue adiante;
 * - a caixa fica no fluxo da seção, logo embaixo do botão (`aoAcionar.css`): por cima, a borda da seção a cortava.
 */
import { Fragment, useEffect, useId, useLayoutEffect, useRef, useState, type KeyboardEvent as KeyboardEventDoReact, type ReactNode } from 'react'
import { IconeDoLivro, type NomeDoIcone } from '../livro/icones'
import type { AoClicar } from '../livro/irPara'

export interface ItemDoMenu {
  id: string
  rotulo: string
  /** Embaixo do rótulo, em tom mais fraco: o que pede ("2 águas") ou, indisponível, o porquê. */
  detalhe?: string
  /** Indisponível agora: esmaecido, pulado pelas setas, com o motivo no `detalhe`. */
  indisponivel?: boolean
  /** O botão que leva aonde o motivo manda ir: um item do menu, logo embaixo do indisponível, que as setas alcançam. */
  ir?: { rotulo: string; onClick: AoClicar }
  onEscolher: () => void
}

export interface MenuDaFichaProps {
  rotulo: string
  icone: NomeDoIcone
  itens: readonly ItemDoMenu[]
  /** Uma linha em cima dos itens (o que o menu faz). */
  titulo?: ReactNode
}

export function MenuDaFicha({ rotulo, icone, itens, titulo }: MenuDaFichaProps) {
  const ids = useId()
  const [aberto, setAberto] = useState(false)
  const botao = useRef<HTMLButtonElement>(null)
  const caixa = useRef<HTMLDivElement>(null)
  const fechar = (devolverFoco: boolean) => {
    setAberto(false)
    if (devolverFoco) botao.current?.focus()
  }

  // A caixa ocupa a largura da seção: a animação nasce do botão que a abriu, não do canto esquerdo.
  useLayoutEffect(() => {
    const b = botao.current?.getBoundingClientRect()
    const c = caixa.current?.getBoundingClientRect()
    if (!aberto || b === undefined || c === undefined || caixa.current === null) return
    caixa.current.style.transformOrigin = `${Math.round(b.left + b.width / 2 - c.left)}px top`
  }, [aberto])

  useEffect(() => {
    if (!aberto) return
    caixa.current?.querySelector<HTMLButtonElement>('[role="menuitem"]:not([aria-disabled="true"])')?.focus()
    const fora = (evento: PointerEvent) => {
      const alvo = evento.target
      if (alvo instanceof Node && !caixa.current?.contains(alvo) && !botao.current?.contains(alvo)) setAberto(false)
    }
    window.addEventListener('pointerdown', fora, true)
    return () => window.removeEventListener('pointerdown', fora, true)
  }, [aberto])

  const teclar = (evento: KeyboardEventDoReact<HTMLDivElement>) => {
    if (evento.key === 'Escape') {
      evento.preventDefault()
      evento.stopPropagation()
      fechar(true)
      return
    }
    // Tab sai do menu e o fecha (a caixa no fluxo não pode ficar aberta para trás do foco).
    if (evento.key === 'Tab') {
      setAberto(false)
      return
    }
    const validos = Array.from(caixa.current?.querySelectorAll<HTMLButtonElement>('[role="menuitem"]:not([aria-disabled="true"])') ?? [])
    if (validos.length === 0) return
    const agora = validos.findIndex((item) => item === document.activeElement)
    const destino =
      evento.key === 'ArrowDown' ? (agora + 1) % validos.length : evento.key === 'ArrowUp' ? (agora - 1 + validos.length) % validos.length : evento.key === 'Home' ? 0 : evento.key === 'End' ? validos.length - 1 : -1
    if (destino < 0) return
    evento.preventDefault()
    validos[destino]?.focus()
  }

  return (
    <div className="lb-menu-da-ficha">
      <button
        ref={botao}
        type="button"
        className="gr-bt"
        aria-haspopup="menu"
        aria-expanded={aberto}
        aria-controls={aberto ? `${ids}-menu` : undefined}
        onClick={() => setAberto((a) => !a)}
      >
        <IconeDoLivro nome={icone} />
        {rotulo}
      </button>
      {aberto && (
        <div ref={caixa} id={`${ids}-menu`} className="lb-menu-da-ficha__caixa" role="menu" aria-label={rotulo} onKeyDown={teclar}>
          {titulo !== undefined && <p className="lb-menu-da-ficha__titulo">{titulo}</p>}
          {itens.map((item) => (
            <Fragment key={item.id}>
              <button
                type="button"
                role="menuitem"
                className="lb-menu-da-ficha__item"
                aria-disabled={item.indisponivel === true ? 'true' : undefined}
                onClick={() => {
                  if (item.indisponivel === true) return
                  fechar(true)
                  item.onEscolher()
                }}
              >
                <span>{item.rotulo}</span>
                {item.detalhe !== undefined && <small>{item.detalhe}</small>}
              </button>
              {item.ir !== undefined && (
                <button
                  type="button"
                  role="menuitem"
                  className="lb-menu-da-ficha__item lb-menu-da-ficha__ir"
                  onClick={(evento) => {
                    fechar(false)
                    item.ir?.onClick(evento)
                  }}
                >
                  {item.ir.rotulo}
                </button>
              )}
            </Fragment>
          ))}
        </div>
      )}
    </div>
  )
}
