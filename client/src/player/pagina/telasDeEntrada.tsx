// As telas de texto da página do jogador (`main.tsx`): o formulário de entrar, a espera pelo mestre e o "Você saiu da mesa".

import { type ReactNode, useState, useRef, useEffect, type FormEvent } from 'react'
import { LabyrinthMark, ChevronDownIcon } from '../../components/icons'
import { JOIN_CODE_LENGTH, NAME_MAX_LENGTH, type SeatOption } from '../../net/protocol'
import { type LastJoin, JOIN_NOTICE, normalizeJoinCode, codigoDoTexto } from './memoriaDaEntrada'
import type { Notice } from './tipos'
import { PIN_MAX_DIGITOS, PIN_MIN_DIGITOS } from '../../lib/contasDosJogadores'
import { flushSync } from 'react-dom'
import { ENDERECO_DO_LOBBY } from '../../components/nuvem/textosDoLobby'
import type { SeatClaimNotice } from '../playerConnection'
import { SeatPicker } from '../SeatPicker'

/**
 * Casca de toda tela de texto do jogador. O fundo — pedra, halo de lampião,
 * grade do mapa e a ficha acesa — é inteiro do CSS de `.pe-page`, sem markup
 * nenhum. É isso que deixa `ErrorBoundary.tsx` ter a MESMA tela sem importar
 * nada daqui: importar criaria ciclo, porque é este módulo que importa a
 * boundary.
 */
export function Screen({ children }: { children: ReactNode }) {
  return (
    <main className="pe-page">
      <div className="pe-card">
        <header className="pe-brand">
          <span className="pe-brand__mark" aria-hidden="true">
            <LabyrinthMark size={20} />
          </span>
          <h1 className="pe-title">Labirinto</h1>
        </header>
        {children}
      </div>
    </main>
  )
}

/**
 * Dica do campo de código. Campo vazio é convite (diz o formato e que dá para
 * colar); campo pela metade é contagem, porque o botão Entrar só acende com o
 * código fechado e sem dizer quanto falta a desabilitação vira mistério.
 * Não é região viva de propósito: o leitor de tela lê esta frase pelo
 * `aria-describedby` quando o campo recebe foco, e reler a cada tecla seria
 * tagarelice.
 */
function codeHint(typed: number): string {
  if (typed === 0) return `${JOIN_CODE_LENGTH} letras e números. Pode colar o código ou o link que o mestre mandou.`
  if (typed < JOIN_CODE_LENGTH) return `Faltam ${JOIN_CODE_LENGTH - typed} de ${JOIN_CODE_LENGTH} caracteres.`
  return `Código completo, ${JOIN_CODE_LENGTH} de ${JOIN_CODE_LENGTH} caracteres.`
}

interface JoinFormProps {
  initial: LastJoin
  notice: Notice
  /** CONTAS: o nome da conta lembrada neste aparelho; `null` = nenhuma (nome, e PIN se tiver conta). */
  remembered: string | null
  /** `pin` vazio = entrar só com o nome, como sempre. */
  onJoin: (code: string, name: string, pin: string) => void
  onJoinRemembered: (code: string) => void
  /** "Não é você?": este aparelho esquece a conta e volta a pedir nome (e PIN). */
  onForgetAccount: () => void
}

/** Só dígitos, até o teto: o PIN é o que se digita no teclado numérico. */
function pinDigits(text: string): string {
  return text.replace(/\D/g, '').slice(0, PIN_MAX_DIGITOS)
}

/** Recusas do mestre em que o PIN é o próximo passo: o formulário volta com ele aberto e o cursor nele. */
const RECUSAS_QUE_PEDEM_PIN: ReadonlySet<string> = new Set(['account_required', 'account_invalid', 'account_device', 'account_locked'])

/** A sala recusa conta: o PIN volta recolhido, e o Entrar entra só pelo nome. */
const SALA_SEM_CONTA = 'account_unavailable'

const LINK_SEM_CODIGO = 'Esse link abre esta página, mas não traz o código da mesa online. Peça o código ao mestre.'

export function JoinForm({ initial, notice, remembered, onJoin, onJoinRemembered, onForgetAccount }: JoinFormProps) {
  const [code, setCode] = useState(initial.code)
  const [name, setName] = useState(initial.name)
  const [pin, setPin] = useState('')
  /** Colou um link sem código: um aviso diz o que fazer, em vez de virar um código inventado. */
  const [linkSemCodigo, setLinkSemCodigo] = useState(false)
  /**
   * Conta os links sem código colados. Vira a `key` do aviso: colar o MESMO link
   * de novo monta um aviso novo, e o leitor de tela fala outra vez — com o texto
   * igual, a região viva não teria o que anunciar.
   */
  const [linksSemCodigo, setLinksSemCodigo] = useState(0)
  const recusa = notice.tone === 'error' ? (notice.reason ?? '') : ''
  const pedePin = RECUSAS_QUE_PEDEM_PIN.has(recusa)
  // O PIN mora recolhido: quem não tem conta nem o vê. Abre sozinho quando ele
  // é o próximo passo — o último jogo foi com conta, o mestre pediu conta, o
  // PIN não bateu — e nunca quando a sala recusa conta.
  const [pinAberto, setPinAberto] = useState(() => remembered === null && recusa !== SALA_SEM_CONTA && (initial.conta || pedePin))
  const codeRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const pinRef = useRef<HTMLInputElement>(null)
  const entrarRef = useRef<HTMLButtonElement>(null)

  // Só na montagem (deps vazias de propósito): o cursor cai no próximo passo,
  // e o que já foi lembrado do último jogo não pede nada — um Enter entra.
  useEffect(() => {
    const alvo = alvoInicial()
    alvo?.focus()
    if (alvo instanceof HTMLInputElement) alvo.select()
  }, [])

  function alvoInicial(): HTMLInputElement | HTMLButtonElement | null {
    if (pinAberto && pedePin) return pinRef.current
    // Erro que não é de conta = código errado: o campo vem selecionado, e a letra trocada não apaga o resto.
    if ((notice.tone === 'error' && !recusa.startsWith('account_')) || code.length !== JOIN_CODE_LENGTH) return codeRef.current
    if (remembered !== null) return entrarRef.current
    // Sem nome, ou o mestre pediu outro ("Escolha outro nome"): o nome, já selecionado.
    if (name.trim().length === 0 || (notice !== JOIN_NOTICE && recusa === '')) return nameRef.current
    if (pinAberto && pin.length === 0) return pinRef.current
    return entrarRef.current
  }

  function submit(event: FormEvent) {
    event.preventDefault()
    if (remembered !== null) onJoinRemembered(normalizeJoinCode(code))
    // PIN recolhido não vai: fechar é dizer "hoje entro só com o nome".
    else onJoin(normalizeJoinCode(code), name.trim(), pinAberto ? pin : '')
  }

  function alternarPin() {
    if (pinAberto) {
      setPinAberto(false)
      return
    }
    // Quem abriu quer digitar: o cursor vai direto ao PIN. `flushSync` porque o
    // campo só deixa de ser `inert` quando a abertura chega ao DOM.
    flushSync(() => setPinAberto(true))
    pinRef.current?.focus()
  }

  function mudarCodigo(texto: string) {
    const novo = codigoDoTexto(texto)
    setLinkSemCodigo(novo === null)
    if (novo === null) setLinksSemCodigo((n) => n + 1)
    else setCode(novo)
  }

  const nameAtLimit = name.length >= NAME_MAX_LENGTH
  const pinIncomplete = pinAberto && pin.length > 0 && pin.length < PIN_MIN_DIGITOS
  const canJoin = code.length === JOIN_CODE_LENGTH && (remembered !== null || (name.trim().length > 0 && !pinIncomplete))

  return (
    <Screen>
      <div className="pe-intro">
        <h2 className="pe-heading">Entrar na mesa</h2>
        <p className={notice.tone === 'error' ? 'pe-notice pe-notice--error' : 'pe-lead'} role="status" aria-live="polite">
          {notice.text}
        </p>
      </div>
      <form onSubmit={submit} className="pe-form">
        <div className="pe-field">
          <label className="pe-label" htmlFor="lb-join-code">
            Código da mesa online
          </label>
          <input
            id="lb-join-code"
            className="pe-input pe-input--code"
            ref={codeRef}
            value={code}
            // Sem `maxLength`: o corte é da normalização, que tira o espaço ANTES de
            // contar, e o link colado inteiro precisa chegar todo para achar o `c=`.
            onChange={(e) => mudarCodigo(e.target.value)}
            aria-describedby={linkSemCodigo ? 'lb-join-code-erro' : 'lb-join-code-hint'}
            aria-invalid={linkSemCodigo || undefined}
            autoCapitalize="characters"
            autoComplete="off"
            autoCorrect="off"
            spellCheck={false}
            enterKeyHint="next"
            required
          />
          {/* O tropeço ocupa a linha da dica, mas é outro parágrafo: `role="alert"`
              é anunciado ao entrar, com o cursor ainda no campo; a dica comum
              continua sem região viva. */}
          {linkSemCodigo ? (
            <p key={linksSemCodigo} id="lb-join-code-erro" className="pe-hint pe-hint--alerta" role="alert">
              {LINK_SEM_CODIGO}
            </p>
          ) : (
            <p id="lb-join-code-hint" className="pe-hint">
              {codeHint(code.length)}
            </p>
          )}
        </div>
        {remembered !== null ? (
          <div className="pe-field">
            <p className="pe-lead">
              Você entra como <strong>{remembered}</strong>: este aparelho está lembrado.
            </p>
            <button type="button" className="pe-btn pe-btn--quieto" onClick={onForgetAccount}>
              Não é você? Sair desta conta
            </button>
          </div>
        ) : (
          <>
            <div className="pe-field">
              <label className="pe-label" htmlFor="lb-join-name">
                Seu nome
              </label>
              <input
                id="lb-join-name"
                className="pe-input"
                ref={nameRef}
                value={name}
                onChange={(e) => setName(e.target.value)}
                maxLength={NAME_MAX_LENGTH}
                aria-describedby="lb-join-name-hint"
                autoComplete="nickname"
                enterKeyHint="next"
                required
              />
              <p id="lb-join-name-hint" className="pe-hint">
                {nameAtLimit ? `Limite de ${NAME_MAX_LENGTH} caracteres: o resto não entra.` : 'É assim que o mestre e os outros jogadores vão te ver.'}
              </p>
            </div>
            <div className="pe-conta">
              <button type="button" className="pe-disclosure" aria-expanded={pinAberto} aria-controls="lb-join-pin-area" onClick={alternarPin}>
                Tenho conta (PIN)
                <span className="pe-disclosure__chevron">
                  <ChevronDownIcon size={18} />
                </span>
              </button>
              {/* Recolhido fica `inert`: fora do Tab e do leitor de tela, mas no DOM para a gaveta abrir deslizando. */}
              <div id="lb-join-pin-area" className="pe-collapse" data-open={pinAberto} inert={!pinAberto}>
                <div className="pe-collapse__inner">
                  <div className="pe-field">
                    <label className="pe-label" htmlFor="lb-join-pin">
                      Seu PIN
                    </label>
                    <input
                      id="lb-join-pin"
                      className="pe-input"
                      ref={pinRef}
                      type="password"
                      value={pin}
                      onChange={(e) => setPin(pinDigits(e.target.value))}
                      inputMode="numeric"
                      aria-describedby="lb-join-pin-hint"
                      autoComplete="off"
                      enterKeyHint="go"
                    />
                    <p id="lb-join-pin-hint" className="pe-hint">
                      {pinIncomplete ? `O PIN tem pelo menos ${PIN_MIN_DIGITOS} números.` : 'O PIN que o mestre te passou. Com ele, este aparelho fica lembrado.'}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </>
        )}
        <button ref={entrarRef} type="submit" className="pe-btn pe-btn--primary pe-btn--entrar" disabled={!canJoin}>
          Entrar
        </button>
      </form>
      {/* O aparelho lembrado já entra com um toque: a dica do Lobby só serve a quem digita. */}
      {remembered === null && (
        <p className="pe-lobby">
          Tem conta no Lobby?{' '}
          <a href={`https://${ENDERECO_DO_LOBBY}`} target="_blank" rel="noopener noreferrer">
            Entre por lá
          </a>{' '}
          com um clique.
        </p>
      )}
    </Screen>
  )
}

/** Quanto tempo esta tela está no ar, em segundos. Tela parada sem contador parece travada. */
function useElapsedSeconds(): number {
  const [startedAt] = useState(() => Date.now())
  const [seconds, setSeconds] = useState(0)
  useEffect(() => {
    const timer = setInterval(() => setSeconds(Math.floor((Date.now() - startedAt) / 1000)), 1000)
    return () => clearInterval(timer)
  }, [startedAt])
  return seconds
}

function elapsedLabel(seconds: number): string {
  if (seconds < 60) return `Esperando há ${seconds} s.`
  const minutes = Math.floor(seconds / 60)
  return `Esperando há ${minutes} min.`
}

/**
 * Depois disto a tela diz o que pedir ao mestre. Meio minuto é o ponto em que
 * "já vai abrir" vira "será que esqueceram de mim?" — os dois passeios cegos
 * ficaram 2 min 45 s e mais de 15 min sem nunca saber o que faltava.
 */
const NUDGE_AFTER_SECONDS = 30

interface WaitingScreenProps {
  code: string
  typedName: string
  hostName: string | null
  /** O mestre fechou o mapa em que ela estava: ela já tem personagem, e espera o próximo mapa. */
  semMapa?: boolean
  /** Fichas livres que o mestre oferece (vazio = nenhuma) e o pedido de uma delas. */
  seatOptions: readonly SeatOption[]
  seatClaim: SeatClaimNotice | undefined
  onClaimSeat: (tokenId: string) => void
  onRename: () => void
  onLeave: () => void
}

export const NO_SEAT_OPTIONS: readonly SeatOption[] = []

/**
 * Tela de espera. Dois passeios cegos travaram aqui por 2 min 45 s e 15 min
 * diante de uma frase solta: nada dizia quem ele era, em que sala estava, se a
 * conexão vivia, nem dava o que fazer. Agora diz as três coisas e tem saída.
 */
export function WaitingScreen({ code, typedName, hostName, semMapa = false, seatOptions, seatClaim, onClaimSeat, onRename, onLeave }: WaitingScreenProps) {
  const shownName = hostName ?? typedName
  const renamed = hostName !== null && hostName !== typedName
  const seconds = useElapsedSeconds()

  return (
    <Screen>
      <dl className="pe-id">
        <dt>Você é</dt>
        <dd>{shownName}</dd>
        <dt>Mesa online</dt>
        <dd className="pe-code">{code}</dd>
      </dl>
      {renamed && (
        <p role="alert" className="pe-notice">
          Já havia um “{typedName}” nesta mesa online. Para o mestre e os outros jogadores você é <strong>{shownName}</strong>.
        </p>
      )}
      {/* O ponto que pulsa é a única prova de vida numa tela que não muda: sem
          ele, "aguardando" e "travado" têm exatamente a mesma aparência. */}
      <p className="pe-live">
        <span className="pe-dot" aria-hidden="true" />
        <span>Conectado à mesa online do mestre.</span>
      </p>
      <p role="status" aria-live="polite" className="pe-waiting">
        {semMapa ? 'O mestre fechou o mapa em que você estava.' : 'Aguardando o mestre atribuir um personagem.'}
      </p>
      <p className="pe-hint">
        {semMapa ? 'O próximo abre sozinho aqui, com o seu personagem.' : 'O mapa abre sozinho aqui assim que ele atribuir.'} {elapsedLabel(seconds)}
      </p>
      {!semMapa && seconds >= NUDGE_AFTER_SECONDS && (
        // Frase pronta para mandar no grupo: diz ONDE o mestre clica, porque
        // "avisa lá" sem endereço devolve o jogador para a mesma espera.
        <p className="pe-hint">Demorou? Peça ao mestre para abrir o Grupo e escolher um personagem para {shownName}.</p>
      )}
      <SeatPicker options={seatOptions} claim={seatClaim} onClaim={onClaimSeat} />
      <div className="pe-actions">
        <button type="button" className="pe-btn" onClick={onRename}>
          Trocar de nome
        </button>
        <button type="button" className="pe-btn" onClick={onLeave}>
          Sair da mesa online
        </button>
      </div>
    </Screen>
  )
}

/**
 * VOLTO JÁ: a ficha está travada e o pedido espera no mestre. Um botão só,
 * com o foco nele: quem volta ao celular aperta sem procurar.
 */
export function AwayScreen({ onBack }: { onBack: () => void }) {
  return (
    <Screen>
      <p role="status" aria-live="polite" className="pe-lead">
        Você está fora da mesa
      </p>
      <p className="pe-hint">Sua ficha fica parada, e o seu pedido espera o mestre até você voltar.</p>
      <div className="pe-actions">
        <button type="button" className="pe-btn pe-btn--primary" autoFocus onClick={onBack}>
          Voltar
        </button>
      </div>
    </Screen>
  )
}
