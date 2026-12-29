import { useEffect, useRef, useState } from 'react'
import { CampoTexto } from '../grimorio/CampoTexto'

interface CampoQueGuardaProps {
  rotulo: string
  valor: string
  aoGuardar: (texto: string) => void
  maxLength: number
  placeholder?: string
  multilinha?: boolean
}

/**
 * O texto que vai ao mapa quando se sai do campo, e não a cada letra: um Ctrl+Z desfaz a frase inteira. Fechar a janela com o cursor
 * dentro também guarda. Monte com `key` da coisa: o rascunho de uma não passa para a outra.
 */
export function CampoQueGuarda({ rotulo, valor, aoGuardar, maxLength, placeholder, multilinha }: CampoQueGuardaProps) {
  const [rascunho, setRascunho] = useState(valor)
  // Mudou por fora (o Ctrl+Z, o texto recusado): o campo acompanha.
  const [guardado, setGuardado] = useState(valor)
  if (guardado !== valor) {
    setGuardado(valor)
    setRascunho(valor)
  }
  const guardar = useRef(() => {})
  guardar.current = () => {
    if (rascunho !== valor) aoGuardar(rascunho)
  }
  useEffect(() => () => guardar.current(), [])
  return (
    <div
      onBlur={() => guardar.current()}
      onKeyDown={(evento) => {
        if (evento.key === 'Enter' && !(multilinha === true && evento.shiftKey) && !evento.nativeEvent.isComposing) {
          evento.preventDefault()
          guardar.current()
        }
      }}
    >
      <CampoTexto rotulo={rotulo} valor={rascunho} onChange={setRascunho} maxLength={maxLength} placeholder={placeholder} multilinha={multilinha} />
    </div>
  )
}
