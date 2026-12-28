import { useEffect, useId, useRef, type KeyboardEvent as ReactKeyboardEvent } from 'react'
import { createPortal } from 'react-dom'
import { movimentoReduzido } from '../lib/movimento'

/** Entrada do aviso de trabalho não salvo: ease-out curto, nunca de escala zero. */
const UNSAVED_DIALOG_ENTER_MS = 160

export interface UnsavedChangesDialogProps {
  onSaveAndContinue: () => void
  onDiscardAndContinue: () => void
  onCancel: () => void
  /** O que vem depois da resposta: abrir outro mapa (padrão), voltar à tela inicial ou voltar a campanha no tempo. */
  destino?: 'abrir' | 'inicio' | 'voltar'
  /** O nome do mapa, quando a pergunta aparece longe dele (no Prelúdio). */
  mapa?: string
}

/** A pergunta de trabalho não salvo aberta pelo Voltar ao início. */
export interface SaidaParaOInicio {
  /** Roda antes da gravação do "Salvar e sair" (as rotinas sujariam o mapa no meio dela). */
  antesDeSalvar: () => void
}

/**
 * A mesma pergunta aberta por "Voltar no tempo": quem espera a resposta precisa saber
 * que o mestre preferiu ficar. O App chama quando a pergunta sai da tela, por qualquer
 * caminho; depois de o mestre seguir, não muda nada.
 */
export interface VoltaNoTempoPedida {
  aoFicar: () => void
}

/** Texto e rótulos da pergunta, pelo que o mestre pediu. */
const TEXTOS_DA_PERGUNTA = {
  abrir: { acao: 'Abrir outro mapa agora', descartar: 'Descartar e abrir', salvar: 'Salvar e abrir' },
  inicio: { acao: 'Voltar ao início sem salvar', descartar: 'Descartar e sair', salvar: 'Salvar e sair' },
  voltar: { acao: 'Voltar no tempo sem salvar', descartar: 'Descartar e voltar', salvar: 'Salvar e voltar' },
} as const

/**
 * Pergunta antes de jogar fora o que o mestre desenhou.
 *
 * É `alertdialog`, não `dialog`: a ação confirmada é destrutiva, então o foco
 * entra no botão SEGURO ("Continuar editando"), o clique no fundo não fecha
 * nada (só Esc ou o próprio botão) e o Tab circula dentro da caixa — mesma
 * regra do Alert Dialog do Radix. Mora em `doApp/` ao lado de `App.tsx`, que decide
 * QUANDO perguntar; o layout reusa as classes de `MapSettingsDialog`.
 */
export function UnsavedChangesDialog({ onSaveAndContinue, onDiscardAndContinue, onCancel, destino = 'abrir', mapa }: UnsavedChangesDialogProps) {
  const textos = TEXTOS_DA_PERGUNTA[destino]
  // Longe do mapa (no Prelúdio), o que abre pode ser ele mesmo, relido do disco.
  const acao = mapa === undefined ? textos.acao : 'Abrir sem salvar'
  const titleId = useId()
  const textId = useId()
  const dialogRef = useRef<HTMLDivElement>(null)
  const keepEditingRef = useRef<HTMLButtonElement>(null)

  useEffect(() => {
    keepEditingRef.current?.focus()
    const box = dialogRef.current
    // `animate` não existe em jsdom, e quem pediu menos movimento não recebe
    // nenhum — a caixa já aparece no lugar certo sem a animação.
    if (!box || typeof box.animate !== 'function') return
    if (movimentoReduzido()) return
    box.animate([{ opacity: 0, transform: 'scale(0.95)' }, { opacity: 1, transform: 'scale(1)' }], {
      duration: UNSAVED_DIALOG_ENTER_MS,
      easing: 'ease-out',
    })
  }, [])

  function onKeyDown(event: ReactKeyboardEvent<HTMLDivElement>) {
    // Caixa modal: nenhuma tecla daqui vale como atalho do editor — nem o
    // próprio Ctrl+O que abriu a pergunta, nem Delete apagando a seleção.
    event.stopPropagation()
    if (event.key === 'Escape') {
      event.preventDefault()
      onCancel()
      return
    }
    if (event.key !== 'Tab') return
    const items = Array.from(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button:not([disabled])') ?? [])
    if (items.length === 0) return
    const first = items[0]
    const last = items[items.length - 1]
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault()
      last.focus()
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault()
      first.focus()
    }
  }

  return createPortal(
    <div className="lb-dialog-backdrop">
      <div
        ref={dialogRef}
        className="lb-panel lb-dialog"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby={titleId}
        aria-describedby={textId}
        onKeyDown={onKeyDown}
      >
        <header className="lb-dialog__head">
          <h2 id={titleId} className="lb-dialog__title">
            Alterações não salvas
          </h2>
        </header>
        <div className="lb-dialog__body" style={{ padding: 'var(--lb-space-4)' }}>
          <p id={textId} style={{ margin: 0, lineHeight: 'var(--lb-font-leading-normal)' }}>
            Você tem alterações não salvas {mapa === undefined ? 'neste mapa' : `no mapa ${mapa}`}. {acao} joga fora o que você desenhou desde o último
            Salvar.
          </p>
        </div>
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            gap: 'var(--lb-space-2)',
            justifyContent: 'flex-end',
            padding: 'var(--lb-space-4)',
            paddingTop: 0,
          }}
        >
          <button ref={keepEditingRef} type="button" className="lb-btn lb-btn--ghost" onClick={onCancel}>
            {mapa === undefined ? 'Continuar editando' : 'Não abrir agora'}
          </button>
          <button type="button" className="lb-btn lb-btn--danger" onClick={onDiscardAndContinue}>
            {textos.descartar}
          </button>
          <button type="button" className="lb-btn lb-btn--primary" onClick={onSaveAndContinue}>
            {textos.salvar}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  )
}
