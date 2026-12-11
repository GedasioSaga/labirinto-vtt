import { useEffect, useState } from 'react'

interface CampoDeTextoProps {
  id: string
  valor: string
  max: number
  onCommit(valor: string): void
  linhas?: number
  rotuloAcessivel?: string
  desligado?: boolean
}

/** Rascunho enquanto digita; grava ao sair do campo (ou Enter, no campo de uma linha). */
export function CampoDeTexto({ id, valor, max, onCommit, linhas, rotuloAcessivel, desligado = false }: CampoDeTextoProps) {
  const [rascunho, setRascunho] = useState(valor)
  useEffect(() => setRascunho(valor), [valor])
  const commit = () => {
    const limpo = rascunho.trim()
    if (limpo === valor) {
      setRascunho(valor)
      return
    }
    onCommit(limpo)
  }
  if (linhas !== undefined) {
    return (
      <textarea
        id={id}
        className="lb-input lb-textarea"
        rows={linhas}
        maxLength={max}
        value={rascunho}
        aria-label={rotuloAcessivel}
        disabled={desligado}
        onChange={(event) => setRascunho(event.target.value)}
        onBlur={commit}
      />
    )
  }
  return (
    <input
      id={id}
      className="lb-input"
      type="text"
      maxLength={max}
      value={rascunho}
      aria-label={rotuloAcessivel}
      disabled={desligado}
      onChange={(event) => setRascunho(event.target.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') commit()
      }}
    />
  )
}

interface PastilhasProps<T extends string> {
  rotulo: string
  opcoes: readonly { valor: T; rotulo: string }[]
  valor: T
  onChange(valor: T): void
  classe?: string
  /** Travadas (a troca de jogo com partida aberta): mostram a escolha, não mudam. */
  desligado?: boolean
}

/** Escolha única em pastilhas: o mesmo `.lb-seg` do tipo do pino. */
export function Pastilhas<T extends string>({ rotulo, opcoes, valor, onChange, classe = '', desligado = false }: PastilhasProps<T>) {
  return (
    <div className={`lb-seg lb-minigame__seg ${classe}`.trim()} role="radiogroup" aria-label={rotulo} aria-disabled={desligado || undefined}>
      {opcoes.map((opcao) => (
        <button key={opcao.valor} type="button" role="radio" aria-checked={valor === opcao.valor} className="lb-seg__option" disabled={desligado} onClick={() => onChange(opcao.valor)}>
          {opcao.rotulo}
        </button>
      ))}
    </div>
  )
}

// ------------------------------------------------------------------ música
