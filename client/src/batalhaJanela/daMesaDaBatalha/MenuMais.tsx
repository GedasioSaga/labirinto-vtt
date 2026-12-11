import { useEffect, useRef, type KeyboardEvent as TeclaDoReact } from 'react'

/**
 * O MENU "MAIS" DA MESA (corte da Fase 3 de `MesaDaBatalha.tsx`): a lista que a mesa monta (o menu do mapa, o livro,
 * ordenar, caminhos, as chaves do combate, os itens do lugar e o Encerrar), com setas, Home, End e Esc.
 */

export interface ItemDoMais {
  chave: string
  rotulo: string
  perigo?: boolean
  desligado?: string | null
  /** Chave de ligar e desligar (a câmera, o som): `true` = ligada. Ausente = item de ação. */
  marcado?: boolean
  /** O estado escrito à direita da chave ("sim", "mudo"). */
  estado?: string
  onEscolher: () => void
}

/** O menu "Mais": setas, Home e End andam; Esc fecha e devolve o foco ao botão. */
export function MenuMais({ itens, peloTeclado, onFechar }: { itens: readonly (ItemDoMais | 'separador')[]; peloTeclado: boolean; onFechar: (devolverFoco: boolean) => void }) {
  const raiz = useRef<HTMLDivElement>(null)
  useEffect(() => {
    raiz.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
    const fora = (evento: PointerEvent) => {
      const alvo = evento.target
      if (alvo instanceof Node && raiz.current !== null && !raiz.current.contains(alvo) && !(alvo instanceof Element && alvo.closest('[data-mais]') !== null)) onFechar(false)
    }
    document.addEventListener('pointerdown', fora)
    return () => document.removeEventListener('pointerdown', fora)
  }, [onFechar])
  const teclas = (evento: TeclaDoReact<HTMLDivElement>) => {
    const botoes = [...(raiz.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? [])]
    const indice = botoes.indexOf(document.activeElement as HTMLButtonElement)
    const ir = { ArrowDown: (indice + 1) % botoes.length, ArrowUp: (indice - 1 + botoes.length) % botoes.length, Home: 0, End: botoes.length - 1 }[evento.key]
    if (ir !== undefined) {
      evento.preventDefault()
      botoes[ir]?.focus()
      return
    }
    if (evento.key === 'Escape') {
      evento.preventDefault()
      evento.stopPropagation()
      onFechar(true)
      return
    }
    if (evento.key === 'Tab') onFechar(false)
  }
  return (
    <div className="mb-menu" role="menu" aria-label="Mais ações da batalha" ref={raiz} onKeyDown={teclas} data-teclado={peloTeclado ? 'sim' : undefined}>
      {itens.map((item, indice) =>
        item === 'separador' ? (
          <div key={`sep-${indice}`} role="separator" />
        ) : (
          <button
            key={item.chave}
            type="button"
            role={item.marcado === undefined ? 'menuitem' : 'menuitemcheckbox'}
            aria-checked={item.marcado}
            className={item.perigo ? 'mb-menu__perigo' : undefined}
            disabled={item.desligado != null}
            title={item.desligado ?? undefined}
            onClick={() => {
              onFechar(false)
              item.onEscolher()
            }}
          >
            {item.rotulo}
            {item.estado !== undefined && (
              <span className="mb-menu__estado" aria-hidden="true">
                {item.estado}
              </span>
            )}
          </button>
        ),
      )}
    </div>
  )
}
