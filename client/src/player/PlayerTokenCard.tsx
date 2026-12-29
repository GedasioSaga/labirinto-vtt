import { useContext, useEffect, useId, useRef, useState, type FormEvent } from 'react'
import type { CarriedItem, Token } from '../types/map'
import { TOKEN_ACTIONS, TOKEN_ACTION_LABELS, TOKEN_ACTION_PROMPTS, TOKEN_ACTION_TEXT_MAX_LENGTH, type TokenAction } from '../lib/tokenActions'
import { ImagemOuIniciais } from '../components/FichaPecas'
import { tokenCardName } from './tokenCard'
import { foiFora } from './toqueFora'
import { NoTeste } from './visaoDeTeste/noTeste'

/**
 * O que "Dar item" pode fazer com esta ficha. O host só aceita o `item.give`
 * para a ficha de um COLEGA encostada numa ficha do jogador (NPC é do
 * mestre): a tela diz por quê ANTES do toque (decisão 2 do mestre, 12/11),
 * em vez de mandar algo que voltaria recusado.
 */
export type TokenCardGive =
  | { kind: 'ready'; items: readonly CarriedItem[]; onGive: (itemId: string) => void }
  | { kind: 'empty' }
  | { kind: 'far' }
  | { kind: 'npc' }

interface PlayerTokenCardProps {
  /** A ficha como o JOGADOR a recebe (recorte do host): o nome é o "Nome para os jogadores". */
  token: Token
  onClose: () => void
  /** Manda o pedido ao mestre. `text` vem aparado e nunca vazio. */
  onSend: (action: TokenAction, text: string) => void
  /** Já há um pedido esperando o mestre: "Falar" e "Ação" ficam desligadas ("Dar item" não passa pelo mestre). */
  waiting: boolean
  give: TokenCardGive
}

type Chosen = TokenAction | 'entregar'

/** Controles focáveis dentro do cartão, na ordem do DOM: é por eles que o Tab circula. */
const FOCUSABLE = 'button:not(:disabled), input:not(:disabled)'

/** No teste há um jogador só: a ficha de um colega não tem quem a jogue. */
export const SEM_COLEGA_NO_TESTE = 'No teste não há outro jogador para receber.'

/**
 * Por que "Dar item" está apagado, na voz do jogador; `null` = o botão nem
 * aparece. Desde 02/12 (N1 da troca com NPC; revoga a decisão 2) o NPC
 * recebe, com o "Aceitar" do mestre. Na janela de teste, a ficha que seria de
 * um colega (`semColegaNoTeste`) mostra o botão apagado com o porquê.
 */
function giveBlockedText(give: Exclude<TokenCardGive, { kind: 'ready' }>, name: string, semColegaNoTeste: boolean): string | null {
  switch (give.kind) {
    case 'empty':
      return 'Sua mochila está vazia.'
    case 'far':
      return `Chegue perto de ${name} para dar um item.`
    case 'npc':
      return semColegaNoTeste ? SEM_COLEGA_NO_TESTE : null
  }
}

/**
 * CARTÃO DA FICHA ALHEIA (NPC ou colega): o retrato DELA ao lado do que ele
 * pode fazer com ela. "Falar" e "Ação" (agir com ou contra a ficha: beijar,
 * lutar) pedem o texto e viram pedido na Caixa do mestre; "Dar item" (só
 * para colega: some para o NPC) abre a mochila e o item vai direto, pelo
 * `item.give`, sem pergunta. O
 * mesmo lugar e a mesma pintura do cartão do pino (`PlayerPinCard`): encostado
 * à direita, com o mapa à vista, e fecha por Escape, pelo "Fechar" e por
 * tocar fora.
 *
 * O nome vai como TEXTO (o React escapa): é o mestre quem o escreve, e ele
 * chega pela rede.
 */
export function PlayerTokenCard({ token, onClose, onSend, waiting, give }: PlayerTokenCardProps) {
  const cardRef = useRef<HTMLDivElement | null>(null)
  const actionsRef = useRef<HTMLDivElement | null>(null)
  const fieldRef = useRef<HTMLInputElement | null>(null)
  const firstItemRef = useRef<HTMLButtonElement | null>(null)
  const backRef = useRef<HTMLButtonElement | null>(null)
  const [chosen, setChosen] = useState<Chosen | null>(null)
  const [text, setText] = useState('')
  const fieldId = useId()
  const giveReasonId = useId()
  const name = tokenCardName(token)
  const teste = useContext(NoTeste)
  const semColegaNoTeste = teste !== null && teste.fichasDeJogador.has(token.id)
  /** Por que "Dar item" está apagado; `null` com ele aceso. */
  // N1 da troca com NPC: na janela de teste, a ficha do colega não é NPC (não há quem receba), mesmo "pronta".
  const giveReason = semColegaNoTeste ? SEM_COLEGA_NO_TESTE : give.kind === 'ready' ? null : giveBlockedText(give, name, semColegaNoTeste)
  /** O botão aparece aceso (`ready`) ou apagado com o porquê; para o NPC, some. */
  const showGive = give.kind === 'ready' || giveReason !== null

  useEffect(() => {
    // Foco dentro do cartão ao abrir e a cada troca de vista: quem chegou pelo teclado segue daqui.
    if (chosen === 'entregar') (firstItemRef.current ?? backRef.current)?.focus()
    else if (chosen !== null) fieldRef.current?.focus()
    // Esperando o mestre, Falar e Ação estão desligadas: o foco vai ao primeiro que responde.
    else actionsRef.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus()
  }, [chosen])

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        onClose()
        return
      }
      if (event.key !== 'Tab') return
      // Tab não sai do cartão: do último controle volta ao primeiro, e ao contrário.
      const card = cardRef.current
      if (card === null) return
      const controls = [...card.querySelectorAll<HTMLElement>(FOCUSABLE)]
      const first = controls[0]
      const last = controls[controls.length - 1]
      if (first === undefined || last === undefined) return
      const inside = document.activeElement instanceof Node && card.contains(document.activeElement)
      if (event.shiftKey && (!inside || document.activeElement === first)) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && (!inside || document.activeElement === last)) {
        event.preventDefault()
        first.focus()
      }
    }
    document.addEventListener('keydown', onKeyDown)
    return () => document.removeEventListener('keydown', onKeyDown)
  }, [onClose])

  useEffect(() => {
    // Tocar fora fecha. No mapa, o toque só fecha: não arrasta o mapa nem abre outra ficha.
    const onPointerDown = (event: PointerEvent) => {
      const alvo = event.target
      if (!foiFora(alvo, cardRef.current)) return
      onClose()
      if (alvo instanceof HTMLCanvasElement) {
        event.preventDefault()
        event.stopPropagation()
      }
    }
    window.addEventListener('pointerdown', onPointerDown, true)
    return () => window.removeEventListener('pointerdown', onPointerDown, true)
  }, [onClose])

  const said = text.trim()
  const asking = chosen === 'falar' || chosen === 'acao' ? chosen : null
  const canSend = asking !== null && !waiting && said !== ''
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (asking === null || !canSend) return
    onSend(asking, said)
  }
  const back = () => {
    setChosen(null)
    setText('')
  }

  return (
    <div className="pp-pincard__backdrop">
      <div ref={cardRef} className="pp-pincard pp-tokencard" role="dialog" aria-modal="true" aria-label={`Ficha: ${name}`}>
        <p className="pp-tokencard__name">{name}</p>
        <div className="pp-tokencard__body">
          {/* O nome já está no título: aqui vai só a foto da ficha tocada, como o jogador a vê no mapa. */}
          <span className="pp-tokencard__face">
            <ImagemOuIniciais imagem={token.imageData ?? null} nome={name} />
          </span>
          <div className="pp-tokencard__main">
            {waiting && asking === null && chosen !== 'entregar' && (
              <p className="pp-pincard__locked">
                {/* "continua valendo" só quando vale: com o botão apagado ou sumido, a frase mentiria. */}
                {give.kind === 'ready' ? 'Você já tem um pedido esperando o mestre. Dar item continua valendo.' : 'Você já tem um pedido esperando o mestre.'}
              </p>
            )}
            {chosen === null && (
              <>
                <div ref={actionsRef} className="pp-tokencard__actions" role="group" aria-label="O que você faz">
                  {TOKEN_ACTIONS.map((action) => (
                    <button
                      key={action}
                      type="button"
                      className="pp-pincard__travel"
                      disabled={waiting}
                      onClick={() => setChosen(action)}
                    >
                      {TOKEN_ACTION_LABELS[action]}
                    </button>
                  ))}
                  {showGive && (
                    <button
                      type="button"
                      className="pp-pincard__travel"
                      disabled={give.kind !== 'ready'}
                      aria-describedby={giveReason === null ? undefined : giveReasonId}
                      onClick={() => setChosen('entregar')}
                    >
                      Dar item
                    </button>
                  )}
                </div>
                {giveReason !== null && (
                  <p id={giveReasonId} className="pp-pincard__watch-hint">
                    {giveReason}
                  </p>
                )}
              </>
            )}
            {asking !== null && (
              <form className="pp-pincard__confirm" onSubmit={submit}>
                <label className="pp-pincard__question" htmlFor={fieldId}>
                  {TOKEN_ACTION_LABELS[asking]}: {TOKEN_ACTION_PROMPTS[asking]}
                </label>
                <input
                  ref={fieldRef}
                  id={fieldId}
                  className="pp-tokencard__field"
                  type="text"
                  value={text}
                  maxLength={TOKEN_ACTION_TEXT_MAX_LENGTH}
                  required
                  placeholder={asking === 'acao' ? 'beijar, atacar com a espada…' : undefined}
                  aria-describedby={`${fieldId}-count`}
                  onChange={(event) => setText(event.target.value)}
                />
                <p id={`${fieldId}-count`} className="pp-tokencard__count" aria-live="polite">
                  Faltam {TOKEN_ACTION_TEXT_MAX_LENGTH - text.length} caracteres
                </p>
                <div className="pp-pincard__choices">
                  <button type="submit" className="pp-pincard__travel" disabled={!canSend}>
                    Enviar ao mestre
                  </button>
                  <button type="button" className="pp-pincard__close pp-pincard__close--inline" onClick={back}>
                    Voltar
                  </button>
                </div>
              </form>
            )}
            {chosen === 'entregar' && (
              <div className="pp-pincard__confirm">
                <p className="pp-pincard__question">Dar a {name}</p>
                {give.kind === 'ready' ? (
                  <ul className="pp-tokencard__items" aria-label="Itens da sua mochila">
                    {give.items.map((item, index) => (
                      <li key={item.id}>
                        <button ref={index === 0 ? firstItemRef : undefined} type="button" className="pp-tokencard__item" onClick={() => give.onGive(item.id)}>
                          <span className="pp-tokencard__item-face">
                            <ImagemOuIniciais imagem={item.imagem} nome={item.nome} />
                          </span>
                          <span className="pp-tokencard__item-name">{item.nome}</span>
                          {item.quantidade !== undefined && item.quantidade > 1 && <span className="pp-tokencard__item-qty">×{item.quantidade}</span>}
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  // O colega se afastou ou a mochila esvaziou com a lista aberta: diz por quê.
                  <p className="pp-empty">{giveReason ?? 'Não dá para dar um item agora.'}</p>
                )}
                <div className="pp-pincard__choices">
                  <button ref={backRef} type="button" className="pp-pincard__close pp-pincard__close--inline" onClick={back}>
                    Voltar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
        <button type="button" className="pp-pincard__close" onClick={onClose}>
          Fechar
        </button>
      </div>
    </div>
  )
}
