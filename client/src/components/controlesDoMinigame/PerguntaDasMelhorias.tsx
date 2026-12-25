import { useEffect, useRef } from 'react'
import { Acoes, Botao } from '../grimorio/Botao'
import './barcoDoMapa.css'

interface PropsDaPergunta {
  quantas: number
  /** O que está para acontecer: "Apagar “Cais”?". */
  aviso: string
  /** O botão que desiste: "Não apagar". */
  desistir: string
  /** Segue em frente. `tirar`: as melhorias saem do barco junto; senão, ficam, e dá para tirá-las pela ficha dele. */
  onEscolher: (tirar: boolean) => void
  onDesistir: () => void
}

/**
 * APAGAR OU TROCAR UM PUZZLE COM MELHORIA NO BARCO (25/12/2026): o puzzle vai embora, e o que ele somou no barco do mapa
 * precisa de uma resposta. Sem melhoria nenhuma, quem chama nem pergunta.
 */
export function PerguntaDasMelhorias({ quantas, aviso, desistir, onEscolher, onDesistir }: PropsDaPergunta) {
  const caixa = useRef<HTMLDivElement>(null)
  // O botão que a abriu saiu da tela: o foco vem para a pergunta, e o leitor de tela a lê.
  // E as três respostas vêm à vista: no pé da ficha, a prévia do jogador ficaria por cima delas.
  useEffect(() => {
    caixa.current?.focus({ preventScroll: true })
    caixa.current?.scrollIntoView?.({ block: 'center' })
  }, [])
  const texto = `${aviso} O barco tem ${quantas === 1 ? '1 melhoria' : `${quantas} melhorias`} deste puzzle.`
  return (
    <div ref={caixa} className="pdp-pergunta" role="group" aria-label={texto} tabIndex={-1}>
      <p>{texto}</p>
      <Acoes>
        <Botao variante="latao" onClick={() => onEscolher(false)}>
          Deixar no barco
        </Botao>
        <Botao variante="latao" onClick={() => onEscolher(true)}>
          Tirar do barco
        </Botao>
        <Botao variante="fantasma" onClick={onDesistir}>
          {desistir}
        </Botao>
      </Acoes>
    </div>
  )
}
