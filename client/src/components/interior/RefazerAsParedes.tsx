import { useRef, useState, type RefObject } from 'react'
import type { MudancasNaPlanta } from '../../regras/interior/planta/oQueOMestreMudou'
import { Botao } from '../grimorio/Botao'
import { CampoLiga } from '../grimorio/CampoLiga'
import { Dialogo } from '../grimorio/Dialogo'
import { CANCELAR } from './rotulosDaPlanta'
import * as C from './rotulosDosComodos'

/** O que está dentro da casa com as paredes do dono, na hora da pergunta. */
export interface OQueHaNaCasa {
  /** As paredes e portas dele: a planta nova as tira. */
  readonly paredes: MudancasNaPlanta
  /** Quantos móveis o Trocar tiraria: só saem se ele ligar a chave. */
  readonly soltos: number
}

interface Props {
  /** `null` = nada a perguntar. */
  casa: OQueHaNaCasa | null
  onCancelar: () => void
  onRefazer: (tirarSoltos: boolean) => void
}

/** Antes de trocar a planta da casa que tem as paredes do dono (27/12/2026): o que sai, em palavras, e a saída segura com o foco. */
export function RefazerAsParedes({ casa, onCancelar, onRefazer }: Props) {
  const cancelar = useRef<HTMLButtonElement>(null)
  // Na saída da janela a pergunta já sumiu: o que ela dizia fica até o fim da animação.
  const ultima = useRef<OQueHaNaCasa | null>(null)
  if (casa !== null) ultima.current = casa
  const mostrada = casa ?? ultima.current
  return (
    <Dialogo aberto={casa !== null} titulo={C.REFAZER_AS_PAREDES} descricao={mostrada === null ? '' : C.textoDoRefazer(mostrada.paredes, mostrada.soltos)} alerta pequeno focoInicial={cancelar} onFechar={onCancelar}>
      <Resposta cancelar={cancelar} soltos={mostrada?.soltos ?? 0} onCancelar={onCancelar} onRefazer={onRefazer} />
    </Dialogo>
  )
}

interface PropsDaResposta extends Pick<Props, 'onCancelar' | 'onRefazer'> {
  cancelar: RefObject<HTMLButtonElement | null>
  soltos: number
}

/** A chave dos móveis e os botões. O `Dialogo` a remonta a cada abertura: a chave começa sempre desligada. */
function Resposta({ cancelar, soltos, onCancelar, onRefazer }: PropsDaResposta) {
  const [tirar, setTirar] = useState(false)
  return (
    <>
      {soltos > 0 && <CampoLiga rotulo={C.tirarOsSoltos(soltos)} ajuda={C.DICA_DOS_SOLTOS} ligado={tirar} onChange={setTirar} />}
      <div className="lb-planta__pergunta">
        <Botao ref={cancelar} onClick={onCancelar}>
          {CANCELAR}
        </Botao>
        <Botao variante="latao" onClick={() => onRefazer(tirar)}>
          {C.REFAZER}
        </Botao>
      </div>
    </>
  )
}
