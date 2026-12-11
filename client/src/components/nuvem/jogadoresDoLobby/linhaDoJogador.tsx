import { useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { ContaDeJogador } from '../../../lib/contasDosJogadores'
import type { Personagem } from '../../../lib/personagem'
import { problemaDoEmail } from '../contasNoLobby'
import { contaComOMesmoEmail, iniciais, listaDeNomes, recadoDeConvite } from '../textosDoLobby'
import { FichaNoQuadro } from './fichaNoQuadro'
import { TEXTO_DA_SITUACAO, type Envio, type Situacao } from './situacao'

interface LinhaDoJogadorProps {
  conta: ContaDeJogador
  contas: readonly ContaDeJogador[]
  nomeDaCampanha: string
  situacao: Situacao
  envio: Envio | undefined
  podeGravar: boolean
  publicada: boolean
  fichas: readonly Personagem[]
  emailAberto: boolean
  /** O arrasto parou sobre esta linha: o texto da vaga (o que acontece ao soltar); `null` = não está. */
  vaga: string | null
  /** A ficha que acabou de trocar de dono (entra com movimento). */
  chegou: string | null
  onAbrirEmail: (aberto: boolean) => void
  onTrocarEmail: (email: string | null) => Promise<void>
  /** Saiu do Lobby: o quadro avisa com Desfazer, que devolve `email` à conta. */
  onTirado: (email: string) => void
  onReenviar: () => void
  onTrocarDono: (fichaId: string, contaId: string | null) => Promise<void>
}

const COPIADO_MS = 2000

export function LinhaDoJogador(props: LinhaDoJogadorProps) {
  const { conta, contas, situacao, envio, podeGravar, publicada, fichas, emailAberto, vaga, chegou, onAbrirEmail, onTrocarEmail, onTirado, onReenviar, onTrocarDono } = props
  const id = useId()
  const [tirando, setTirando] = useState(false)
  const [erro, setErro] = useState<string | null>(null)
  const [copiado, setCopiado] = useState(false)
  const outra = contaComOMesmoEmail(contas, conta)
  const formAberto = emailAberto || conta.email === undefined
  const texto = TEXTO_DA_SITUACAO[situacao]

  useEffect(() => {
    if (!copiado) return
    const espera = setTimeout(() => setCopiado(false), COPIADO_MS)
    return () => clearTimeout(espera)
  }, [copiado])

  const copiar = async () => {
    setErro(null)
    try {
      await navigator.clipboard.writeText(recadoDeConvite(conta, props.nomeDaCampanha))
      setCopiado(true)
    } catch {
      setErro('Não deu para copiar o recado: o sistema recusou a área de transferência.')
    }
  }

  const tirar = async () => {
    setErro(null)
    const email = conta.email
    try {
      await onTrocarEmail(null)
      setTirando(false)
      if (email !== undefined) onTirado(email)
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : String(causa))
    }
  }

  const aparelhos = conta.aparelhos.length
  return (
    <li className="jl-jog" data-alvo={conta.id} data-sobre={vaga !== null || undefined} aria-labelledby={`${id}-nome`}>
      <span className="jl-av" aria-hidden="true">
        {iniciais(conta.nome).slice(0, 1)}
      </span>
      <div className="jl-jog__corpo">
        <div className="jl-jog__cab">
          <h5 className="jl-jog__nome" id={`${id}-nome`}>
            {conta.nome}
          </h5>
          <span className="jl-sit" data-sit={situacao}>
            <span className="jl-sit__marca">
              {situacao === 'enviando' && <span className="lby-giro" aria-hidden="true" />}
              {texto.marca}
            </span>
            {situacao === 'falhou' && envio?.t === 'falhou' ? <span className="jl-sit__mais">{envio.mensagem}</span> : texto.mais !== null && <span className="jl-sit__mais">{texto.mais}</span>}
          </span>
        </div>
        {formAberto ? (
          <FormDoEmail conta={conta} contas={contas} podeGravar={podeGravar} publicada={publicada} focar={emailAberto} onSalvar={onTrocarEmail} onFechar={() => onAbrirEmail(false)} />
        ) : (
          <>
            <p className="jl-jog__email">
              <span className="jl-email">{conta.email}</span>
              <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={situacao === 'enviando'} aria-label={`Trocar o e-mail de ${conta.nome}`} onClick={() => onAbrirEmail(true)}>
                Trocar
              </button>
            </p>
            {outra !== null && <p className="jl-alerta">Mesmo e-mail de {outra.nome}.</p>}
          </>
        )}
        <p className="jl-jog__conta">
          Conta do app: {conta.nome}, com PIN{aparelhos > 0 ? ` e ${aparelhos} ${aparelhos === 1 ? 'aparelho lembrado' : 'aparelhos lembrados'}` : ''}
        </p>
      </div>
      <div className="jl-jog__acoes">
        {situacao === 'falhou' && (
          <button type="button" className="lb-btn lb-btn--compact" onClick={onReenviar}>
            Enviar de novo
          </button>
        )}
        {conta.email !== undefined && !formAberto && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={`Copiar o recado de convite para ${conta.nome}`} onClick={() => void copiar()}>
            {copiado ? 'Copiado' : 'Copiar recado'}
          </button>
        )}
        {conta.email !== undefined && !tirando && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" disabled={!podeGravar || situacao === 'enviando'} aria-label={`Tirar ${conta.nome} do Lobby`} onClick={() => setTirando(true)}>
            Tirar do Lobby
          </button>
        )}
      </div>
      {tirando && <ConfirmarTirar conta={conta} fichas={fichas} onConfirmar={() => void tirar()} onCancelar={() => setTirando(false)} />}
      {erro !== null && (
        <p className="lb-field__error jl-jog__erro" role="alert">
          {erro}
        </p>
      )}
      <div className="jl-fichas-area">
        <ul className="jl-fichas" aria-label={`Fichas de ${conta.nome}`}>
          {fichas.length === 0 ? (
            <li className="jl-fichas__vazio">Nenhuma ficha. Arraste uma até aqui, ou escolha {conta.nome} no Dono dela.</li>
          ) : (
            fichas.map((ficha) => <FichaNoQuadro key={ficha.id} ficha={ficha} contas={contas} chegou={chegou === ficha.id} onTrocarDono={onTrocarDono} />)
          )}
          {vaga !== null && (
            <li className="jl-vaga" aria-hidden="true">
              {vaga}
            </li>
          )}
        </ul>
      </div>
    </li>
  )
}

function ConfirmarTirar({ conta, fichas, onConfirmar, onCancelar }: { conta: ContaDeJogador; fichas: readonly Personagem[]; onConfirmar: () => void; onCancelar: () => void }) {
  const id = useId()
  const nomes = fichas.map((ficha) => ficha.nome)
  let dasFichas = `Nenhuma ficha é de ${conta.nome}.`
  if (nomes.length === 1) dasFichas = `${nomes[0]} fica sem quem edite pelo site: só você edita, e os colegas continuam vendo.`
  if (nomes.length > 1) dasFichas = `${listaDeNomes(nomes)} ficam sem quem edite pelo site: só você edita, e os colegas continuam vendo.`
  return (
    <div
      className="jl-confirma"
      role="alertdialog"
      aria-modal="false"
      aria-labelledby={`${id}-t`}
      aria-describedby={`${id}-d`}
      onKeyDown={(event) => {
        if (event.key !== 'Escape') return
        // O Esc é desta pergunta: sem isto ele subiria até o `MenuShell`, que ouve Escape no `window` e tiraria o mestre da tela.
        event.preventDefault()
        event.stopPropagation()
        onCancelar()
      }}
    >
      <p className="jl-confirma__titulo" id={`${id}-t`}>
        Tirar {conta.nome} do Lobby?
      </p>
      <p id={`${id}-d`}>
        O e-mail sai da conta, e {conta.nome} deixa de entrar no site em todas as pastas publicadas. {dasFichas} Nada é apagado, e a conta do app de {conta.nome} continua valendo na mesa.
      </p>
      <div className="lby-linha">
        <button type="button" className="lb-btn lb-btn--danger lb-btn--compact" onClick={onConfirmar}>
          Tirar {conta.nome}
        </button>
        <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" autoFocus onClick={onCancelar}>
          Cancelar
        </button>
      </div>
    </div>
  )
}

interface FormDoEmailProps {
  conta: ContaDeJogador
  contas: readonly ContaDeJogador[]
  podeGravar: boolean
  publicada: boolean
  focar: boolean
  onSalvar: (email: string) => Promise<void>
  onFechar: () => void
}

function FormDoEmail({ conta, contas, podeGravar, publicada, focar, onSalvar, onFechar }: FormDoEmailProps) {
  const id = useId()
  const [valor, setValor] = useState(conta.email ?? '')
  const [erro, setErro] = useState<string | null>(null)
  const [salvando, setSalvando] = useState(false)
  const campo = useRef<HTMLInputElement>(null)
  const temAntes = conta.email !== undefined

  useEffect(() => {
    if (focar) campo.current?.focus()
  }, [focar])

  const salvar = async (event: FormEvent) => {
    event.preventDefault()
    const problema = problemaDoEmail(contas, conta.id, valor)
    if (problema !== null) {
      setErro(problema)
      campo.current?.focus()
      return
    }
    setErro(null)
    setSalvando(true)
    try {
      await onSalvar(valor)
      onFechar()
    } catch (causa) {
      setErro(causa instanceof Error ? causa.message : String(causa))
    } finally {
      setSalvando(false)
    }
  }

  return (
    <form
      className="jl-email-form"
      noValidate
      onSubmit={(event) => void salvar(event)}
      onKeyDown={(event) => {
        if (event.key !== 'Escape' || !temAntes) return
        // Mesmo motivo da confirmação de tirar: o Esc não pode subir até o `MenuShell`.
        event.preventDefault()
        event.stopPropagation()
        onFechar()
      }}
    >
      <label className="lby-rot" htmlFor={`${id}-email`}>
        E-mail Google de {conta.nome}
      </label>
      <div className="lby-linha">
        <input
          ref={campo}
          id={`${id}-email`}
          className="lby-input"
          type="text"
          inputMode="email"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          placeholder="nome@example.com"
          value={valor}
          aria-invalid={erro !== null}
          aria-describedby={erro !== null ? `${id}-erro` : publicada ? `${id}-dica` : undefined}
          onChange={(event) => {
            setValor(event.target.value)
            if (erro !== null && problemaDoEmail(contas, conta.id, event.target.value) === null) setErro(null)
          }}
        />
        <button type="submit" className="lb-btn lb-btn--primary lb-btn--compact" disabled={!podeGravar || salvando}>
          {salvando ? 'Salvando…' : temAntes ? 'Salvar' : 'Adicionar'}
        </button>
        {temAntes && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" onClick={onFechar}>
            Cancelar
          </button>
        )}
      </div>
      {erro !== null && (
        <p className="lby-erro" id={`${id}-erro`} role="alert">
          {erro}
        </p>
      )}
      {publicada && erro === null && (
        <p className="lby-dica" id={`${id}-dica`}>
          {temAntes
            ? 'O e-mail antigo deixa de entrar; o novo entra assim que estiver no grupo do Access.'
            : 'Ponha este e-mail também no grupo do Access, no painel Zero Trust da Cloudflare: sem isso o site não deixa entrar.'}
        </p>
      )}
    </form>
  )
}
