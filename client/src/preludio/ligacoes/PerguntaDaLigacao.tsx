import { useId, useRef, useState, type KeyboardEvent } from 'react'
import './ligacoes.css'

/**
 * A PERGUNTA DA LIGAÇÃO, a mesma nos três lugares onde uma nasce: a seta
 * desenhada entre dois cartões do quadro (fatia F3b), o "Ligar a…" da página do
 * verbete e o fio puxado de um rosto a outro na Teia. Serve também para mudar
 * ou apagar a que já existe.
 *
 * No quadro ela não toma o foco de quem está desenhando (`focar` ausente): chega
 * pelo Tab ou pelo clique. Enter grava; Esc ou "Agora não" desiste.
 */

export interface PerguntaDeLigacao {
  readonly de: string
  readonly para: string
  readonly tipo: string
  readonly segredo?: boolean
}

export interface PerguntaDaLigacaoProps {
  pergunta: PerguntaDeLigacao
  /** Os tipos para sugerir no campo. */
  tipos: readonly string[]
  /** Por que as ligações não podem ser gravadas agora; `null` = podem. */
  bloqueio: string | null
  /** Grava a ligação; devolve o motivo se o disco recusou. */
  aoCriar: (tipo: string, segredo: boolean) => Promise<string | null>
  aoDispensar: () => void
  /** Nasceu de uma seta do quadro: a frase diz isso, e a direção é a da seta. */
  daSeta?: boolean
  /** O campo já recebe o foco (quem abriu está esperando a pergunta). */
  focar?: boolean
  /** Dentro de uma janela ou de um bloco, e não solta por cima da tela. */
  encaixada?: boolean
  /** Troca quem é o "de" e quem é o "para". */
  aoInverter?: () => void
  /** A ligação já existe: os botões viram Salvar e Apagar. */
  aoApagar?: () => void
}

const SEM_TIPO = 'Falta dizer como: conhece, aliado de, mora em…'

export function PerguntaDaLigacao({ pergunta, tipos, bloqueio, aoCriar, aoDispensar, daSeta = false, focar = false, encaixada = false, aoInverter, aoApagar }: PerguntaDaLigacaoProps) {
  const [tipo, setTipo] = useState(pergunta.tipo)
  const [segredo, setSegredo] = useState(pergunta.segredo ?? false)
  const [criando, setCriando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const campo = useRef<HTMLInputElement>(null)
  const idDaLista = useId()
  const idDoTexto = useId()
  const limpo = tipo.trim()
  const mudando = aoApagar !== undefined

  const criar = async () => {
    if (criando) return
    if (limpo === '') {
      setErro(SEM_TIPO)
      campo.current?.focus()
      return
    }
    setCriando(true)
    setErro(null)
    const motivo = await aoCriar(limpo, segredo)
    setCriando(false)
    if (motivo !== null) setErro(motivo)
  }

  const aoTeclar = (evento: KeyboardEvent<HTMLDivElement>) => {
    if (evento.key === 'Escape') {
      evento.preventDefault()
      evento.stopPropagation()
      aoDispensar()
    }
  }

  return (
    <div className={`pr-pergunta${encaixada ? ' pr-pergunta--encaixada' : ''}`} role={encaixada ? 'group' : 'dialog'} aria-labelledby={idDoTexto} onKeyDown={aoTeclar}>
      {daSeta ? (
        <p id={idDoTexto} className="pr-pergunta__texto">
          Seta de <b>{pergunta.de}</b> para <b>{pergunta.para}</b>.{' '}
          {bloqueio === null ? 'Criar a ligação entre os verbetes?' : 'A seta fica só no quadro:'}
        </p>
      ) : (
        <p id={idDoTexto} className="pr-pergunta__frase">
          <b>{pergunta.de}</b> <span data-vazio={limpo === '' ? '' : undefined}>{limpo === '' ? 'se liga a' : limpo}</span> <b>{pergunta.para}</b>
        </p>
      )}
      {bloqueio !== null ? (
        <div className="pr-pergunta__linha">
          <p className="pr-pergunta__bloqueio">{bloqueio}</p>
          <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoDispensar}>
            Entendi
          </button>
        </div>
      ) : (
        <form
          className="pr-pergunta__form"
          onSubmit={(evento) => {
            evento.preventDefault()
            void criar()
          }}
        >
          <div className="pr-pergunta__linha">
            <input
              ref={campo}
              className="pr-pergunta__campo"
              list={idDaLista}
              aria-label="Tipo da ligação"
              placeholder="Tipo: conhece, aliado de, mentor de…"
              autoComplete="off"
              autoFocus={focar}
              value={tipo}
              maxLength={60}
              aria-invalid={erro === SEM_TIPO}
              onChange={(evento) => {
                setTipo(evento.target.value)
                if (erro === SEM_TIPO) setErro(null)
              }}
            />
            <datalist id={idDaLista}>
              {tipos.map((cada) => (
                <option key={cada} value={cada} />
              ))}
            </datalist>
            {aoInverter !== undefined && (
              <button
                type="button"
                className="gr-bt gr-bt--p gr-bt--fantasma"
                title={`Trocar os lados: ${pergunta.para} vem primeiro`}
                onClick={() => {
                  aoInverter()
                  campo.current?.focus()
                }}
              >
                Trocar os lados
              </button>
            )}
          </div>
          <div className="pr-pergunta__linha pr-pergunta__pe">
            <label className="pr-pergunta__segredo">
              <input type="checkbox" checked={segredo} onChange={(evento) => setSegredo(evento.target.checked)} />
              Secreta (só para mim)
            </label>
            {aoApagar !== undefined && (
              <button type="button" className="gr-bt gr-bt--p gr-bt--perigo" onClick={aoApagar}>
                Apagar
              </button>
            )}
            <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={aoDispensar}>
              {mudando ? 'Cancelar' : 'Agora não'}
            </button>
            <button type="submit" className="gr-bt gr-bt--p gr-bt--primario" disabled={criando} aria-busy={criando}>
              {mudando ? 'Salvar' : criando ? 'Criando…' : 'Criar ligação'}
            </button>
          </div>
        </form>
      )}
      {erro !== null && (
        <p className="pr-pergunta__erro" role="alert">
          {erro}
        </p>
      )}
    </div>
  )
}
