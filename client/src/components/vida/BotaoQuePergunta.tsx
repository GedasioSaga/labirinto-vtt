import { useEffect, useRef, useState, type ReactNode } from 'react'

/** Sem resposta, a pergunta volta sozinha ao rótulo depois disto (o protótipo: 5 s). */
export const ESPERA_DA_RESPOSTA_MS = 5_000
/** O clique duplo não conta como dois: o segundo clique só vale depois disto. */
export const CLIQUE_DUPLO_MS = 400

export interface BotaoQuePerguntaProps {
  /** O rótulo de sempre ("Apagar Guarda do Tomé"). */
  rotulo: ReactNode
  /** A pergunta do primeiro clique ("Apagar Guarda do Tomé de vez?"). */
  pergunta: string
  /** O que o segundo clique faz. */
  onConfirmar: () => void
  className?: string
  /** Nome acessível do botão em repouso (o rótulo pode ser só ícone). */
  nomeAcessivel?: string
}

/**
 * OS DOIS CLIQUES (R2.4, `DESENHO.md` §2 "Nada em massa se perde num clique errado"): o que não tem Ctrl+Z pergunta
 * antes. O primeiro clique troca o rótulo pela pergunta; o segundo faz. Sem resposta, volta em 5 s; Esc e sair do botão
 * cancelam; o clique duplo não conta como dois. Como o `botaoQuePergunta` do protótipo (`comum.js`).
 */
export function BotaoQuePergunta({ rotulo, pergunta, onConfirmar, className = 'lb-btn lb-btn--ghost', nomeAcessivel }: BotaoQuePerguntaProps) {
  const [perguntando, setPerguntando] = useState(false)
  const desde = useRef(0)
  const relogio = useRef<number | null>(null)

  const parar = () => {
    if (relogio.current !== null) window.clearTimeout(relogio.current)
    relogio.current = null
  }
  const voltar = () => {
    parar()
    setPerguntando(false)
  }
  useEffect(() => parar, [])

  const clicar = () => {
    const agora = performance.now()
    if (!perguntando) {
      desde.current = agora
      setPerguntando(true)
      parar()
      relogio.current = window.setTimeout(voltar, ESPERA_DA_RESPOSTA_MS)
      return
    }
    if (agora - desde.current < CLIQUE_DUPLO_MS) return
    voltar()
    onConfirmar()
  }

  return (
    <button
      type="button"
      className={perguntando ? `${className} lb-jeitos__pergunta` : className}
      aria-label={perguntando ? pergunta : nomeAcessivel}
      onClick={clicar}
      onBlur={voltar}
      onKeyDown={(e) => {
        if (e.key === 'Escape' && perguntando) {
          e.stopPropagation()
          voltar()
        }
      }}
    >
      {perguntando ? pergunta : rotulo}
    </button>
  )
}
