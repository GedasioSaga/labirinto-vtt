import { useEffect, useId, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { NOME_DA_CAMPANHA_MAX, nomeDaCampanhaLimpo } from '../../lib/preparo/campanhaESistema'
import type { Campanha } from '../../lib/preparo/tipos'
import { useRascunhoAberto } from '../estado/rascunhos'

/**
 * O NOME DA CAMPANHA (28/12/2026), na página Campanhas e sistemas: "Nova campanha" e "Renomear". Quem monta grava e devolve
 * o motivo de não ter gravado. Não há apagar nesta entrega.
 */

const RASCUNHO = 'Em Campanhas e sistemas há uma campanha nova que ainda não foi criada: crie ou cancele antes.'

interface NovaCampanhaProps {
  readonly parado: boolean
  /** O que criar muda nas campanhas que já existem; `null` = nada. */
  readonly aviso: string | null
  /** Devolve o motivo quando não criou; `null` = criou. */
  readonly aoCriar: (nome: string) => Promise<string | null>
}

export function NovaCampanha({ parado, aviso, aoCriar }: NovaCampanhaProps) {
  const [aberta, setAberta] = useState(false)
  const [nome, setNome] = useState('')
  const [motivo, setMotivo] = useState<string | null>(null)
  const [criando, setCriando] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  const id = useId()
  useRascunhoAberto(aberta && nome.trim() !== '' ? RASCUNHO : null)

  // O botão clicado sai da tela, e o campo toma o lugar; na volta, o contrário. Ao montar a página, ninguém pega o foco.
  const mexeu = useRef(false)
  useEffect(() => {
    if (!mexeu.current) return
    if (aberta) campo.current?.focus()
    else botao.current?.focus()
  }, [aberta])
  const mostrar = (abrir: boolean) => {
    mexeu.current = true
    setAberta(abrir)
    setNome('')
    setMotivo(null)
  }

  const criar = async (evento: FormEvent) => {
    evento.preventDefault()
    if (criando) return
    setCriando(true)
    const recusa = await aoCriar(nome)
    setCriando(false)
    if (recusa === null) return mostrar(false)
    // O texto fica: quem errou o nome conserta uma letra, e não escreve tudo de novo.
    setMotivo(recusa)
    campo.current?.focus()
  }

  if (!aberta) {
    return (
      <button ref={botao} type="button" className="gr-bt gr-bt--p gr-bt--latao cp-nova__abrir" disabled={parado} onClick={() => mostrar(true)}>
        Nova campanha
      </button>
    )
  }
  return (
    <form
      className="cp-nova"
      onSubmit={(evento) => void criar(evento)}
      onKeyDown={(evento) => {
        if (evento.key !== 'Escape') return
        evento.preventDefault()
        evento.stopPropagation()
        mostrar(false)
      }}
    >
      <label htmlFor={id}>Nome da campanha</label>
      <div className="cp-nova__linha">
        <input
          ref={campo}
          id={id}
          className="pr-campo__entrada"
          value={nome}
          maxLength={NOME_DA_CAMPANHA_MAX}
          autoComplete="off"
          aria-invalid={motivo !== null}
          aria-describedby={`${aviso === null ? '' : `${id}-aviso`} ${motivo === null ? '' : `${id}-motivo`}`.trim() || undefined}
          onChange={(evento) => {
            setNome(evento.target.value)
            setMotivo(null)
          }}
        />
        <button type="submit" className="gr-bt gr-bt--p gr-bt--latao" disabled={parado || criando}>
          Criar
        </button>
        <button type="button" className="gr-bt gr-bt--p gr-bt--fantasma" onClick={() => mostrar(false)}>
          Cancelar
        </button>
      </div>
      {motivo !== null && (
        <p id={`${id}-motivo`} className="cp-aviso" role="alert">
          {motivo}
        </p>
      )}
      {aviso !== null && (
        <p id={`${id}-aviso`} className="cp-explica cp-nova__aviso">
          {aviso}
        </p>
      )}
    </form>
  )
}

interface NomeDaCampanhaProps {
  readonly campanha: Campanha
  /** O id do título: o cartão se anuncia por ele. */
  readonly tituloId: string
  readonly parado: boolean
  /** Devolve o motivo quando não gravou; `null` = gravou. */
  readonly aoRenomear: (nome: string) => Promise<string | null>
}

/** O nome no alto do cartão. Enter, ou sair do campo, grava; Esc desiste. Recusado, volta ao nome de antes e diz por quê. */
export function NomeDaCampanha({ campanha, tituloId, parado, aoRenomear }: NomeDaCampanhaProps) {
  /** O que está escrito no campo; `null` = o nome está só à mostra. */
  const [escrito, setEscrito] = useState<string | null>(null)
  const [motivo, setMotivo] = useState<string | null>(null)
  const campo = useRef<HTMLInputElement>(null)
  const botao = useRef<HTMLButtonElement>(null)
  /** Pelo teclado, o foco volta ao "Renomear"; por um clique fora, fica onde a pessoa clicou. */
  const voltarAoBotao = useRef(false)
  const editando = escrito !== null
  useEffect(() => {
    if (editando) {
      campo.current?.focus()
      campo.current?.select()
    } else if (voltarAoBotao.current) botao.current?.focus()
    voltarAoBotao.current = false
  }, [editando])

  const fechar = (peloTeclado: boolean) => {
    voltarAoBotao.current = peloTeclado
    setEscrito(null)
  }
  const gravar = async (peloTeclado: boolean) => {
    // Fechado pelo Enter ou pelo Esc, o campo ainda perde o foco ao sair da tela: a segunda vez não grava nada.
    if (escrito === null || voltarAoBotao.current) return
    fechar(peloTeclado)
    const mudou = escrito !== campanha.nome && nomeDaCampanhaLimpo(escrito) !== campanha.nome
    if (mudou) setMotivo(await aoRenomear(escrito))
  }
  const aoTeclar = (evento: KeyboardEvent<HTMLInputElement>) => {
    if (evento.key !== 'Enter' && evento.key !== 'Escape') return
    evento.preventDefault()
    evento.stopPropagation()
    if (evento.key === 'Enter') void gravar(true)
    else fechar(true)
  }

  return (
    <div className="cp-nome">
      <h3 className="cp-cartao__nome" id={tituloId} hidden={editando}>
        {campanha.nome || 'Campanha sem nome'}
      </h3>
      {editando ? (
        <input
          ref={campo}
          className="pr-campo__entrada cp-nome__campo"
          aria-label={`Nome da campanha ${campanha.nome}`}
          value={escrito}
          maxLength={NOME_DA_CAMPANHA_MAX}
          autoComplete="off"
          onChange={(evento) => setEscrito(evento.target.value)}
          onKeyDown={aoTeclar}
          onBlur={() => void gravar(false)}
        />
      ) : (
        <button
          ref={botao}
          type="button"
          className="gr-bt gr-bt--p gr-bt--fantasma"
          aria-label={`Renomear ${campanha.nome || 'campanha sem nome'}`}
          disabled={parado}
          onClick={() => {
            setMotivo(null)
            setEscrito(campanha.nome)
          }}
        >
          Renomear
        </button>
      )}
      {motivo !== null && (
        <p className="cp-aviso cp-nome__motivo" role="alert">
          {motivo}
        </p>
      )}
    </div>
  )
}
