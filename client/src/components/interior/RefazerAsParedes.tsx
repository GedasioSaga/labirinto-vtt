import { useRef } from 'react'
import type { MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import { Botao } from '../grimorio/Botao'
import { Dialogo } from '../grimorio/Dialogo'
import { CANCELAR } from './rotulosDaPlanta'
import * as C from './rotulosDosComodos'

interface Props {
  /** As paredes e portas do dono que a planta nova tira; `null` = nada a perguntar. */
  sai: MudancasNaPlanta | null
  onCancelar: () => void
  onRefazer: () => void
}

/** Antes de trocar a planta da casa que tem as paredes do dono (27/12/2026): o que sai, em palavras, e a saída segura com o foco. */
export function RefazerAsParedes({ sai, onCancelar, onRefazer }: Props) {
  const cancelar = useRef<HTMLButtonElement>(null)
  // Na saída da janela a pergunta já sumiu: a frase dela fica até o fim da animação.
  const frase = useRef('')
  if (sai !== null) frase.current = C.textoDoRefazer(sai)
  return (
    <Dialogo aberto={sai !== null} titulo={C.REFAZER_AS_PAREDES} descricao={frase.current} alerta pequeno focoInicial={cancelar} onFechar={onCancelar}>
      <div className="lb-planta__pergunta">
        <Botao ref={cancelar} onClick={onCancelar}>
          {CANCELAR}
        </Botao>
        <Botao variante="latao" onClick={onRefazer}>
          {C.REFAZER}
        </Botao>
      </div>
    </Dialogo>
  )
}
