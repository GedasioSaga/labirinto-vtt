import type { KeyboardEvent, ReactNode } from 'react'

const PASSO_DA_TECLA: Readonly<Record<string, number>> = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }

interface Opcao<T extends string | number> {
  readonly valor: T
  readonly nome: string
}

/** Uma escolha só entre várias: o Tab entra no grupo e as setas trocam, como nos botões de rádio do navegador. */
export function GrupoDeEscolha<T extends string | number>({ rotulo, className, opcaoClassName, opcoes, valor, aoEscolher, desenhar }: {
  readonly rotulo: string
  readonly className: string
  readonly opcaoClassName: string
  readonly opcoes: readonly Opcao<T>[]
  readonly valor: T | null
  readonly aoEscolher: (valor: T) => void
  /** O que aparece no lugar do nome, que passa a ser só o rótulo da opção. */
  readonly desenhar?: (valor: T) => ReactNode
}) {
  const marcada = opcoes.findIndex((o) => o.valor === valor)

  function andar(evento: KeyboardEvent<HTMLDivElement>): void {
    const passo = PASSO_DA_TECLA[evento.key]
    if (passo === undefined) return
    evento.preventDefault()
    evento.stopPropagation()
    const botoes = [...evento.currentTarget.querySelectorAll('button')]
    const i = (botoes.findIndex((b) => b === evento.target) + passo + opcoes.length) % opcoes.length
    aoEscolher(opcoes[i].valor)
    botoes[i].focus()
  }

  return (
    <div className={className} role="radiogroup" aria-label={rotulo} onKeyDown={andar}>
      {opcoes.map((o, i) => (
        <button
          key={o.valor}
          type="button"
          role="radio"
          aria-checked={i === marcada}
          tabIndex={i === Math.max(0, marcada) ? 0 : -1}
          className={opcaoClassName}
          {...(desenhar === undefined ? {} : { 'aria-label': o.nome, title: o.nome })}
          onClick={() => {
            if (i !== marcada) aoEscolher(o.valor)
          }}
        >
          {desenhar === undefined ? o.nome : desenhar(o.valor)}
        </button>
      ))}
    </div>
  )
}
