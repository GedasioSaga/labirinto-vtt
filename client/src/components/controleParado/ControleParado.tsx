import type { ReactNode, RefObject } from 'react'
import { Botao } from '../grimorio/Botao'
import './controleParado.css'

export interface ControleParadoProps {
  /** O motivo, numa frase: o que falta para o controle valer. */
  children: ReactNode
  /** O nome do botão que resolve. */
  botao: string
  aoResolver: () => void
  /** O controle explicado: o aviso some com o clique, e o foco vai à escolha dele, não ao nada. */
  controle: RefObject<HTMLElement | null>
  /** Vai na frase, para o `aria-describedby` do controle parado. */
  id?: string
}

/**
 * PARADO, ELE MOSTRA ALI O MOTIVO E O BOTÃO QUE RESOLVE (regra de todo controle, 24/12/2026). Quem chama só o monta com o
 * controle parado: valendo, ninguém lê aviso.
 */
export function ControleParado({ children, botao, aoResolver, controle, id }: ControleParadoProps) {
  const resolver = () => {
    aoResolver()
    requestAnimationFrame(() => {
      const escolha = controle.current?.querySelector<HTMLElement>('[aria-checked="true"], input') ?? controle.current?.querySelector('select')
      escolha?.focus()
    })
  }
  return (
    <div className="lb-parado">
      <p id={id} role="status">
        {children}
      </p>
      <Botao variante="latao" tamanho="p" onClick={resolver}>
        {botao}
      </Botao>
    </div>
  )
}

/** O mesmo aviso sem botão: a chave que resolve já está ali do lado, ou não há o que resolver. `id` = o `describedBy` do controle. */
export function MotivoDeEstarParado({ id, children }: { id?: string; children: ReactNode }) {
  return (
    <div className="lb-parado">
      <p id={id} role="status">
        {children}
      </p>
    </div>
  )
}
