import { useRef } from 'react'
import type { MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import { Botao } from '../grimorio/Botao'
import { Dialogo } from '../grimorio/Dialogo'
import * as P from './rotulosDaPlanta'

interface Props {
  /** O que a troca desfaz; `null` = nada a perguntar. */
  perde: MudancasNaPlanta | null
  onCancelar: () => void
  onTrocar: () => void
}

/** Antes de trocar a planta em que o mestre já mexeu (24/12/2026): o que se perde, em palavras, e a saída segura com o foco. */
export function TrocarDePlanta({ perde, onCancelar, onTrocar }: Props) {
  const cancelar = useRef<HTMLButtonElement>(null)
  // Na saída da janela a pergunta já sumiu: a frase dela fica até o fim da animação.
  const frase = useRef('')
  if (perde !== null) frase.current = P.textoDoQueSePerde(perde)
  return (
    <Dialogo aberto={perde !== null} titulo={P.TROCAR_DE_PLANTA} descricao={frase.current} alerta pequeno focoInicial={cancelar} onFechar={onCancelar}>
      <div className="lb-planta__pergunta">
        <Botao ref={cancelar} onClick={onCancelar}>
          {P.CANCELAR}
        </Botao>
        <Botao variante="latao" onClick={onTrocar}>
          {P.TROCAR}
        </Botao>
      </div>
    </Dialogo>
  )
}
