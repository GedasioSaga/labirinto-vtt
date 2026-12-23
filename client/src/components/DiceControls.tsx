import { useId, useRef, useState } from 'react'
import type { FormEvent, ReactNode } from 'react'
import {
  DICE_COUNT_MAX,
  DICE_COUNT_MIN,
  DICE_FEED_VISIBLE,
  DICE_MODIFIER_LIMIT,
  DICE_SIDES,
  formatDiceExpression,
  formatDiceTotal,
  isDiceCount,
  isDiceModifier,
  lerFormulaDeDados,
  rollerLabel,
  sinalDeCadaDado,
  somarDadoNaFormula,
  type DiceRequest,
  type DiceSides,
  type ErroDaFormula,
  type HostDiceRoll,
} from '../lib/dice'
import { BotaoDoEstiloDoDado } from './batalha/ChavesDoCombate'
import { CampoDaFormula } from './dados/CampoDaFormula'
import './Dice.css'

/**
 * DADO ROLADO NA SALA, as peças que o mestre (`DiceDock`) e o jogador (aba
 * "Dados" do painel) dividem: o formulário e a lista de rolagens. Nenhuma das
 * duas rola nada — o formulário só PEDE; o resultado vem do host.
 */

/** O dado que o formulário abre marcado: o da maioria das jogadas. */
const DEFAULT_SIDES: DiceSides = 20

type FieldError = 'count' | 'modifier'

const ERROR_TEXT: Record<FieldError, string> = {
  count: `Quantidade de ${DICE_COUNT_MIN} a ${DICE_COUNT_MAX}.`,
  modifier: `Modificador de −${DICE_MODIFIER_LIMIT} a +${DICE_MODIFIER_LIMIT}.`,
}

/** Campo numérico como texto: vazio no modificador vale zero (é o "sem modificador"). */
function parseField(text: string, emptyValue: number | null): number | null {
  const trimmed = text.trim()
  if (trimmed === '') return emptyValue
  const value = Number(trimmed)
  return Number.isFinite(value) ? value : null
}

function countOf(text: string): number | null {
  const value = parseField(text, null)
  return isDiceCount(value) ? value : null
}

function modifierOf(text: string): number | null {
  const value = parseField(text, 0)
  return isDiceModifier(value) ? value : null
}

export interface DiceFormProps {
  /** `reservada`: a caixa de baixo está marcada. No mestre é a escondida; no jogador, a que só ele e o mestre veem. */
  onRoll: (request: DiceRequest, reservada: boolean) => void
  /** Só o mestre: mostra o "Rolar escondido". */
  allowHidden?: boolean
  /** Só o mestre (`DiceDock`): o que vai embaixo do Rolar, com a conta de agora (`null` = não se lê) e se ela é escondida. Vem de fora: a jogadora também usa este formulário, e a barra de atalhos não é dela. */
  depoisDoRolar?: (pedido: DiceRequest | null, escondida: boolean) => ReactNode
  /** Só o jogador: mostra o "Só para o mestre" (22/12/2026, item 41). */
  allowSoMestre?: boolean
}

/**
 * d4 a d20, Quantidade, Modificador e "Rolar". Escolher o dado NÃO rola:
 * rola o botão, ou Enter num campo. Valor fora da faixa não rola — o aviso
 * fica junto do campo, o que foi digitado continua lá e o foco vai até ele.
 *
 * VÁRIOS DADOS (22/12/2026, item 41): a chave troca Quantidade e Modificador por
 * uma conta só, "2d6+1d4+3". Ali o botão do dado soma um à conta, em vez de escolher.
 */
export function DiceForm({ onRoll, allowHidden = false, allowSoMestre = false, depoisDoRolar }: DiceFormProps) {
  const [sides, setSides] = useState<DiceSides>(DEFAULT_SIDES)
  const [count, setCount] = useState('1')
  const [modifier, setModifier] = useState('0')
  const [hidden, setHidden] = useState(false)
  const [error, setError] = useState<FieldError | null>(null)
  const [varios, setVarios] = useState(false)
  const [formula, setFormula] = useState('')
  const [erroDaFormula, setErroDaFormula] = useState<ErroDaFormula | null>(null)
  const formulaRef = useRef<HTMLInputElement | null>(null)
  const countRef = useRef<HTMLInputElement | null>(null)
  const modifierRef = useRef<HTMLInputElement | null>(null)
  const baseId = useId()
  const countId = `${baseId}-quantidade`
  const modifierId = `${baseId}-modificador`
  const hiddenId = `${baseId}-escondido`
  const variosId = `${baseId}-varios`
  const errorId = `${baseId}-erro`

  const reservada = (allowHidden || allowSoMestre) && hidden

  /** A conta dos campos como estão, sem reclamar deles: quem reclama é o Rolar. */
  function pedidoDeAgora(): DiceRequest | null {
    if (varios) {
      const lida = lerFormulaDeDados(formula)
      return lida.ok ? lida.pedido : null
    }
    const quantos = countOf(count)
    const numero = modifierOf(modifier)
    return quantos === null || numero === null ? null : { count: quantos, sides, modifier: numero }
  }

  function changeCount(text: string) {
    setCount(text)
    // O aviso sai assim que o valor fica bom, sem esperar outro "Rolar".
    if (error === 'count' && countOf(text) !== null) setError(null)
  }

  function changeModifier(text: string) {
    setModifier(text)
    if (error === 'modifier' && modifierOf(text) !== null) setError(null)
  }

  function mudarFormula(texto: string) {
    setFormula(texto)
    if (erroDaFormula !== null && lerFormulaDeDados(texto).ok) setErroDaFormula(null)
  }

  /** A conta já escolhida atravessa a chave: "2d6+3" vira a fórmula, e a fórmula de um dado só volta aos campos. */
  function trocarVarios(ligado: boolean) {
    setVarios(ligado)
    setError(null)
    setErroDaFormula(null)
    if (ligado) {
      const quantos = countOf(count)
      const numero = modifierOf(modifier)
      // O 1d20 com que o formulário abre não foi escolha: a conta começa vazia, e o primeiro dado clicado é o primeiro dela.
      const intocado = sides === DEFAULT_SIDES && quantos === 1 && numero === 0
      if (formula.trim() === '' && !intocado && quantos !== null && numero !== null) setFormula(formatDiceExpression({ count: quantos, sides, modifier: numero }))
      return
    }
    const lida = lerFormulaDeDados(formula)
    if (!lida.ok || lida.pedido.mais !== undefined) return
    setSides(lida.pedido.sides)
    setCount(String(lida.pedido.count))
    setModifier(String(lida.pedido.modifier))
    setFormula('')
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (varios) {
      const lida = lerFormulaDeDados(formula)
      setErroDaFormula(lida.ok ? null : lida.erro)
      if (lida.ok) onRoll(lida.pedido, reservada)
      else formulaRef.current?.focus()
      return
    }
    const parsedCount = countOf(count)
    if (parsedCount === null) {
      setError('count')
      countRef.current?.focus()
      return
    }
    const parsedModifier = modifierOf(modifier)
    if (parsedModifier === null) {
      setError('modifier')
      modifierRef.current?.focus()
      return
    }
    setError(null)
    onRoll({ count: parsedCount, sides, modifier: parsedModifier }, reservada)
  }

  return (
    <form className="lb-dice-form" onSubmit={submit} noValidate>
      <div className="lb-dice-form__dice" role="group" aria-label={varios ? 'Somar um dado' : 'Tipo de dado'}>
        {DICE_SIDES.map((option) => (
          <button
            key={option}
            type="button"
            className="lb-dice-form__die"
            // Em "Vários dados" o botão soma, não escolhe: sem estado de apertado, e o nome diz o que o clique faz.
            aria-pressed={varios ? undefined : sides === option}
            aria-label={varios ? `Somar 1d${option}` : undefined}
            onClick={() => (varios ? mudarFormula(somarDadoNaFormula(formula, option)) : setSides(option))}
          >
            d{option}
          </button>
        ))}
      </div>
      {varios ? (
        <CampoDaFormula valor={formula} erro={erroDaFormula} campoRef={formulaRef} onMudar={mudarFormula} />
      ) : (
        <div className="lb-dice-form__fields">
          <div className="lb-dice-form__field">
            <label className="lb-dice-form__label" htmlFor={countId}>
              Quantidade
            </label>
            <input
              ref={countRef}
              id={countId}
              className="lb-dice-form__input"
              type="number"
              inputMode="numeric"
              min={DICE_COUNT_MIN}
              max={DICE_COUNT_MAX}
              step={1}
              value={count}
              aria-invalid={error === 'count'}
              aria-describedby={error === 'count' ? errorId : undefined}
              onChange={(event) => changeCount(event.target.value)}
            />
          </div>
          <div className="lb-dice-form__field">
            <label className="lb-dice-form__label" htmlFor={modifierId}>
              Modificador
            </label>
            {/* Sem `inputMode`: o teclado numérico do celular não tem o sinal de menos. */}
            <input
              ref={modifierRef}
              id={modifierId}
              className="lb-dice-form__input"
              type="number"
              min={-DICE_MODIFIER_LIMIT}
              max={DICE_MODIFIER_LIMIT}
              step={1}
              value={modifier}
              aria-invalid={error === 'modifier'}
              aria-describedby={error === 'modifier' ? errorId : undefined}
              onChange={(event) => changeModifier(event.target.value)}
            />
          </div>
        </div>
      )}
      <div className="lb-dice-form__hidden">
        <input id={variosId} type="checkbox" checked={varios} onChange={(event) => trocarVarios(event.target.checked)} />
        <label htmlFor={variosId}>Vários dados</label>
      </div>
      {(allowHidden || allowSoMestre) && (
        <div className="lb-dice-form__hidden">
          <input id={hiddenId} type="checkbox" checked={hidden} onChange={(event) => setHidden(event.target.checked)} />
          <label htmlFor={hiddenId}>{allowHidden ? 'Rolar escondido' : 'Só para o mestre'}</label>
        </div>
      )}
      {error !== null && (
        <p id={errorId} className="lb-dice-form__error" role="alert">
          {ERROR_TEXT[error]}
        </p>
      )}
      <button type="submit" className="lb-dice-form__roll">
        {/* A caixa fica marcada para a próxima: o botão diz quem vai ver antes do clique. */}
        {allowSoMestre && hidden ? 'Rolar só para o mestre' : 'Rolar'}
      </button>
      {depoisDoRolar?.(pedidoDeAgora(), hidden)}
      {/* E7 dos dados 3D: o mesmo botão do rodapé da batalha; a escolha vale para todas as mesas 3D deste computador. */}
      <BotaoDoEstiloDoDado variante="painel" />
    </form>
  )
}

/** Uma linha da lista: a rolagem da mesa, ou a escondida do mestre (só na tela dele). */
export type DiceFeedRoll = HostDiceRoll

/** As faces na ordem da conta, com o menos nas que tiram: "6, 5, −4". */
function facesDaRolagem(roll: HostDiceRoll): string {
  const sinais = sinalDeCadaDado(roll)
  return roll.results.map((face, i) => formatDiceTotal(face * (sinais[i] ?? 1))).join(', ')
}

/**
 * As últimas rolagens da mesa, a mais nova embaixo: quem rolou, a expressão e
 * o total (e as faces, quando há mais de um dado). É um `log`: o leitor de
 * tela anuncia a rolagem que chega. A lista existe mesmo vazia — região viva
 * que nasce junto com o primeiro item nem sempre é anunciada.
 */
export function DiceFeed({ rolls, className }: { rolls: readonly DiceFeedRoll[]; className?: string }) {
  const shown = rolls.slice(-DICE_FEED_VISIBLE)
  return (
    <ol className={className === undefined ? 'lb-dice-feed' : `lb-dice-feed ${className}`} role="log" aria-label="Rolagens" aria-live="polite">
      {shown.map((roll) => (
        <li key={roll.id} className={roll.master === true ? 'lb-dice-feed__item lb-dice-feed__item--master' : 'lb-dice-feed__item'}>
          {/* Espaços em texto, e não só no CSS: quem lê o texto (leitor de tela, copiar) lê "Ana 2d6+3 = 12". */}
          <span className="lb-dice-feed__who">{rollerLabel(roll)}</span>{' '}
          <span className="lb-dice-feed__expr">{formatDiceExpression(roll)}</span> <span aria-hidden="true">=</span>{' '}
          <strong className="lb-dice-feed__total">{formatDiceTotal(roll.total)}</strong>
          {roll.results.length > 1 && (
            <>
              {' '}
              <span className="lb-dice-feed__faces">({facesDaRolagem(roll)})</span>
            </>
          )}
          {roll.hidden === true && (
            <>
              {' '}
              <span className="lb-dice-feed__hidden">escondido</span>
            </>
          )}
          {roll.soMestre === true && (
            <>
              {' '}
              <span className="lb-dice-feed__hidden lb-dice-feed__reservada">só para o mestre</span>
            </>
          )}
        </li>
      ))}
    </ol>
  )
}
