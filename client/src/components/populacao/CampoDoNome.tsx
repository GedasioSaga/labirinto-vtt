import { useState } from 'react'
import { CampoTexto } from '../grimorio/CampoTexto'

export const LETRAS_DO_NOME = 60

export interface CampoDoNomeProps {
  rotulo: string
  valor: string
  onChange: (nome: string) => void
  /** O que vale com o campo vazio. */
  placeholder?: string
}

/**
 * Campo de nome que escreve na store a cada letra (com a `chave` que junta tudo num passo do desfazer). A store tira
 * o espaço do fim; o campo guarda o que foi digitado e só segue a store quando outra coisa mudou o nome (desfazer).
 */
export function CampoDoNome({ rotulo, valor, onChange, placeholder }: CampoDoNomeProps) {
  const [rascunho, setRascunho] = useState(valor)
  const [visto, setVisto] = useState(valor)
  if (valor !== visto) {
    setVisto(valor)
    if (rascunho.trim() !== valor) setRascunho(valor)
  }
  return (
    <CampoTexto
      rotulo={rotulo}
      valor={rascunho}
      placeholder={placeholder}
      maxLength={LETRAS_DO_NOME}
      onChange={(nome) => {
        setRascunho(nome)
        onChange(nome)
      }}
    />
  )
}
