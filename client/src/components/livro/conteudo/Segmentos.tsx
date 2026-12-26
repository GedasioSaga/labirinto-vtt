import type { KeyboardEvent } from 'react'
import '../conteudoDoObjeto.css'

interface SegmentosProps<V extends string> {
  rotulo: string
  opcoes: readonly { valor: V; rotulo: string }[]
  valor: V
  aoMudar: (valor: V) => void
}

/** UMA ESCOLHA ENTRE POUCAS, lado a lado: o clique escolhe, e as setas andam de uma à outra. */
export function Segmentos<V extends string>({ rotulo, opcoes, valor, aoMudar }: SegmentosProps<V>) {
  const trocar = (novo: V, grupo: HTMLElement | null) => {
    if (novo !== valor) aoMudar(novo)
    grupo?.querySelector<HTMLButtonElement>(`[data-valor="${novo}"]`)?.focus()
  }
  const aoTeclar = (evento: KeyboardEvent<HTMLButtonElement>, indice: number) => {
    const destino = evento.key === 'ArrowRight' || evento.key === 'ArrowDown' ? indice + 1 : evento.key === 'ArrowLeft' || evento.key === 'ArrowUp' ? indice - 1 : null
    if (destino === null) return
    evento.preventDefault()
    const opcao = opcoes[(destino + opcoes.length) % opcoes.length]
    if (opcao !== undefined) trocar(opcao.valor, evento.currentTarget.parentElement)
  }
  return (
    <div className="lb-conteudo__seg" role="radiogroup" aria-label={rotulo} style={opcoes.length === 3 ? undefined : { gridTemplateColumns: `repeat(${opcoes.length}, 1fr)` }}>
      {opcoes.map((opcao, indice) => (
        <button
          key={opcao.valor}
          type="button"
          role="radio"
          aria-checked={valor === opcao.valor}
          tabIndex={valor === opcao.valor ? 0 : -1}
          data-valor={opcao.valor}
          className="lb-conteudo__seg-bt"
          onClick={(evento) => trocar(opcao.valor, evento.currentTarget.parentElement)}
          onKeyDown={(evento) => aoTeclar(evento, indice)}
        >
          {opcao.rotulo}
        </button>
      ))}
    </div>
  )
}
