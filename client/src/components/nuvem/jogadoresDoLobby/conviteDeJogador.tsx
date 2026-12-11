import { useId, useRef, useState, type FormEvent } from 'react'
import { NOME_DA_CONTA_MAX, PIN_MAX_DIGITOS, PIN_MIN_DIGITOS, pinValido, type ContaDeJogador } from '../../../lib/contasDosJogadores'
import { useContasStore } from '../../../stores/contasStore'
import { problemaDoEmail } from '../contasNoLobby'

function soDigitos(texto: string): string {
  return texto.replace(/\D/g, '').slice(0, PIN_MAX_DIGITOS)
}

/** "Bia Souza" a partir de "bia.souza@example.com": só sugestão, o mestre troca. */
function nomeDoEmail(email: string): string {
  const local = email.split('@')[0] ?? ''
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((parte) => parte[0].toUpperCase() + parte.slice(1))
    .join(' ')
    .slice(0, NOME_DA_CONTA_MAX)
}

interface ConviteDeJogadorProps {
  contas: readonly ContaDeJogador[]
  podeGravar: boolean
  onConvidar: (contaId: string, email: string) => Promise<void>
}

/**
 * Convidar = criar a conta do app (nome e PIN, para a mesa) já com o e-mail
 * Google (para o site). Desvio do protótipo, que criava a conta sem PIN: a
 * conta do app de hoje exige o PIN (`contasDosJogadores.ts`).
 */
export function ConviteDeJogador({ contas, podeGravar, onConvidar }: ConviteDeJogadorProps) {
  const id = useId()
  const [email, setEmail] = useState('')
  const [nome, setNome] = useState('')
  const [nomeTocado, setNomeTocado] = useState(false)
  const [pin, setPin] = useState('')
  const [erros, setErros] = useState<{ email?: string; nome?: string; pin?: string; geral?: string }>({})
  const [convidando, setConvidando] = useState(false)
  const [feito, setFeito] = useState<string | null>(null)
  const refs = { email: useRef<HTMLInputElement>(null), nome: useRef<HTMLInputElement>(null), pin: useRef<HTMLInputElement>(null) }

  const convidar = async (event: FormEvent) => {
    event.preventDefault()
    setFeito(null)
    const novos: typeof erros = {}
    const problema = problemaDoEmail(contas, null, email)
    if (problema !== null) novos.email = problema
    if (nome.trim() === '') novos.nome = 'Escreva o nome do jogador na mesa.'
    if (!pinValido(pin)) novos.pin = `O PIN tem de ${PIN_MIN_DIGITOS} a ${PIN_MAX_DIGITOS} números.`
    setErros(novos)
    const primeiro = (['email', 'nome', 'pin'] as const).find((campo) => novos[campo] !== undefined)
    if (primeiro !== undefined) {
      refs[primeiro].current?.focus()
      return
    }
    setConvidando(true)
    const antes = new Set(useContasStore.getState().arquivo.contas.map((conta) => conta.id))
    try {
      await useContasStore.getState().criarConta(nome, pin)
      const nova = useContasStore.getState().arquivo.contas.find((conta) => !antes.has(conta.id))
      if (nova === undefined) throw new Error('A conta não apareceu na lista depois de criada.')
      await onConvidar(nova.id, email)
      setFeito(`${nova.nome} entrou. Diga o nome e o PIN para a mesa, e mande o recado do site.`)
      setEmail('')
      setNome('')
      setNomeTocado(false)
      setPin('')
    } catch (causa) {
      setErros({ geral: causa instanceof Error ? causa.message : String(causa) })
    } finally {
      setConvidando(false)
    }
  }

  return (
    <form className="jl-convite" noValidate onSubmit={(event) => void convidar(event)} aria-labelledby={`${id}-t`}>
      <p className="jl-convite__rot" id={`${id}-t`}>
        Convidar pelo e-mail Google
      </p>
      <div className="jl-convite__campos">
        <div className="lby-campo jl-convite__email">
          <label className="lby-rot" htmlFor={`${id}-email`}>
            E-mail Google
          </label>
          <input
            ref={refs.email}
            id={`${id}-email`}
            className="lby-input"
            type="text"
            inputMode="email"
            autoComplete="off"
            autoCapitalize="none"
            spellCheck={false}
            placeholder="nome@example.com"
            value={email}
            aria-invalid={erros.email !== undefined}
            aria-describedby={erros.email !== undefined ? `${id}-email-erro` : undefined}
            onChange={(event) => setEmail(event.target.value)}
            onBlur={() => {
              if (!nomeTocado && nome === '' && email.includes('@')) setNome(nomeDoEmail(email.trim().toLowerCase()))
            }}
          />
          {erros.email !== undefined && (
            <p className="lby-erro" id={`${id}-email-erro`}>
              {erros.email}
            </p>
          )}
        </div>
        <div className="lby-campo">
          <label className="lby-rot" htmlFor={`${id}-nome`}>
            Nome na mesa
          </label>
          <input
            ref={refs.nome}
            id={`${id}-nome`}
            className="lby-input"
            value={nome}
            maxLength={NOME_DA_CONTA_MAX}
            autoComplete="off"
            aria-invalid={erros.nome !== undefined}
            aria-describedby={erros.nome !== undefined ? `${id}-nome-erro` : undefined}
            onChange={(event) => {
              setNomeTocado(true)
              setNome(event.target.value)
            }}
          />
          {erros.nome !== undefined && (
            <p className="lby-erro" id={`${id}-nome-erro`}>
              {erros.nome}
            </p>
          )}
        </div>
        <div className="lby-campo jl-convite__pin">
          <label className="lby-rot" htmlFor={`${id}-pin`}>
            PIN
          </label>
          <input
            ref={refs.pin}
            id={`${id}-pin`}
            className="lby-input"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            aria-invalid={erros.pin !== undefined}
            aria-describedby={erros.pin !== undefined ? `${id}-pin-erro` : undefined}
            onChange={(event) => setPin(soDigitos(event.target.value))}
          />
          {erros.pin !== undefined && (
            <p className="lby-erro" id={`${id}-pin-erro`}>
              {erros.pin}
            </p>
          )}
        </div>
        <button type="submit" className="lb-btn lb-btn--primary lb-btn--compact jl-convite__enviar" disabled={!podeGravar || convidando}>
          {convidando ? 'Convidando…' : 'Convidar'}
        </button>
      </div>
      {erros.geral !== undefined && (
        <p className="lb-field__error" role="alert">
          {erros.geral}
        </p>
      )}
      {feito !== null && (
        <p className="lby-ok" role="status">
          {feito}
        </p>
      )}
      <p className="lby-dica">
        O jogador ganha a conta do app (nome e PIN, para a mesa) com este e-mail (para o site). Até o convite automático chegar, ponha o mesmo e-mail também no grupo do Access, no painel Zero Trust da Cloudflare: sem isso o site não deixa entrar.
      </p>
    </form>
  )
}
