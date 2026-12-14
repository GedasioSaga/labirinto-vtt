import { useEffect, useId, useRef, type KeyboardEvent } from 'react'
import './copia.css'

/**
 * ESCOLHER UMA DATA PARA VOLTAR: a lista de datas e a confirmação, que diz o que
 * muda e o que não se perde. Serve à cópia do Prelúdio no Google Drive
 * (`preludio/copia/PainelDaCopia.tsx`) e ao "Voltar no tempo" da campanha
 * (`screens/VoltarNoTempo.tsx`). Quem chama guarda o que está escolhido.
 */

export interface DiaDaEscolha {
  /** O dia das linhas, para o leitor de tela: a linha já o diz por escrito. `null` = lista sem separação por dia. */
  nome: string | null
  datas: readonly { id: string; texto: string }[]
}

export interface EscolhaDaDataProps {
  legenda: string
  /** O que dizer quando não há data nenhuma. */
  semDatas: string
  dias: readonly DiaDaEscolha[]
  escolhida: string | null
  confirmando: boolean
  ocupado: boolean
  confirmacao: {
    /** O nome do grupo da confirmação, para o leitor de tela. */
    nome: string
    pergunta: string
    /** O botão que faz. O que abre a confirmação é o mesmo, com reticências. */
    fazer: string
    fazendo: string
  }
  onEscolher: (id: string) => void
  onConfirmar: (confirmando: boolean) => void
  onFazer: () => void
  /** Ausente = a lista é a própria tela: não há o que fechar, e o Esc fora da confirmação é dela. */
  onFechar?: () => void
}

export function EscolhaDaData({ legenda, semDatas, dias, escolhida, confirmando, ocupado, confirmacao, onEscolher, onConfirmar, onFazer, onFechar }: EscolhaDaDataProps) {
  const id = useId()
  const botaoQueAbre = useRef<HTMLButtonElement>(null)
  const estavaConfirmando = useRef(confirmando)
  const pergunta = escolhida !== null && confirmando
  const haDatas = dias.some(({ datas }) => datas.length > 0)

  // Desistir da confirmação devolve o foco ao botão que a abriu (senão ele cairia no body).
  useEffect(() => {
    if (estavaConfirmando.current && !confirmando) botaoQueAbre.current?.focus()
    estavaConfirmando.current = confirmando
  }, [confirmando])

  // O Esc é desta caixa: sem isto ele subiria até o `MenuShell`, que ouve Escape no `window` e tiraria o mestre da tela.
  const aoTeclar = (evento: KeyboardEvent<HTMLFieldSetElement>) => {
    if (evento.key !== 'Escape' || ocupado) return
    if (!confirmando && onFechar === undefined) return
    evento.preventDefault()
    evento.stopPropagation()
    if (confirmando) onConfirmar(false)
    else onFechar?.()
  }

  return (
    <fieldset className="pl-copia__datas" onKeyDown={aoTeclar} disabled={ocupado}>
      <legend className="pl-copia__legenda">{legenda}</legend>
      {haDatas ? (
        <div className="pl-copia__lista">
          {dias.map(({ nome, datas }) => (
            <ul key={nome ?? ''} className="pl-copia__dia" aria-label={nome ?? undefined}>
              {datas.map((data) => (
                <li key={data.id}>
                  <label className="pl-copia__data">
                    <input type="radio" name={`${id}-data`} checked={data.id === escolhida} onChange={() => onEscolher(data.id)} />
                    {data.texto}
                  </label>
                </li>
              ))}
            </ul>
          ))}
        </div>
      ) : (
        <p className="pl-copia__dica">{semDatas}</p>
      )}
      {pergunta ? (
        <div className="pl-copia__confirmar" role="group" aria-label={confirmacao.nome}>
          <p className="pl-copia__aviso">{confirmacao.pergunta}</p>
          <div className="pl-copia__linha">
            <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" onClick={onFazer}>
              {ocupado ? confirmacao.fazendo : confirmacao.fazer}
            </button>
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" autoFocus onClick={() => onConfirmar(false)}>
              Manter o de agora
            </button>
          </div>
        </div>
      ) : (
        <div className="pl-copia__linha">
          <button ref={botaoQueAbre} type="button" className="lb-btn lb-btn--compact" disabled={escolhida === null} onClick={() => onConfirmar(true)}>
            {confirmacao.fazer}…
          </button>
          {onFechar !== undefined && (
            <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={onFechar}>
              Fechar
            </button>
          )}
        </div>
      )}
    </fieldset>
  )
}
