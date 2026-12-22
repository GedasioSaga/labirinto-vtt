import { useId } from 'react'
import type { RefObject } from 'react'
import { DICE_COUNT_MAX, DICE_FORMULA_MAX, DICE_MODIFIER_LIMIT, DICE_SIDES, DICE_TERMOS_MAX, type ErroDaFormula } from '../../lib/dice'
import './campoDaFormula.css'

/** O jeito de escrever, na dica e nos avisos: um exemplo só, para quem lê reconhecer. */
const EXEMPLO = '2d6+1d4+3'

/** Cada aviso diz o que escrever, não só que está errado. */
const TEXTO_DO_ERRO: Record<ErroDaFormula, string> = {
  vazia: `Escreva os dados, como ${EXEMPLO}.`,
  torta: `Não entendi essa conta. Escreva assim: ${EXEMPLO}.`,
  dado: `Os dados da mesa são ${DICE_SIDES.map((lados) => `d${lados}`).join(', ')}.`,
  quantidade: `De 1 a ${DICE_COUNT_MAX} dados na conta toda.`,
  modificador: `O número somado vai de −${DICE_MODIFIER_LIMIT} a +${DICE_MODIFIER_LIMIT}.`,
  termos: `Até ${DICE_TERMOS_MAX + 1} tipos de dado por vez.`,
  sem_dado: 'Falta um dado que some, como 1d20.',
}

export interface CampoDaFormulaProps {
  valor: string
  erro: ErroDaFormula | null
  campoRef: RefObject<HTMLInputElement | null>
  onMudar: (texto: string) => void
}

/** O campo de "Vários dados" (22/12/2026, item 41), no mestre e no jogador: a conta escrita, o Limpar e o aviso junto dela. */
export function CampoDaFormula({ valor, erro, campoRef, onMudar }: CampoDaFormulaProps) {
  const id = useId()
  return (
    <div className="lb-formula">
      <label className="lb-dice-form__label" htmlFor={`${id}-conta`}>
        Conta
      </label>
      <div className="lb-formula__linha">
        <input
          ref={campoRef}
          id={`${id}-conta`}
          className="lb-dice-form__input lb-formula__campo"
          type="text"
          value={valor}
          placeholder={EXEMPLO}
          maxLength={DICE_FORMULA_MAX}
          autoComplete="off"
          autoCapitalize="off"
          spellCheck={false}
          enterKeyHint="go"
          aria-invalid={erro !== null}
          aria-describedby={`${id}-ajuda`}
          onChange={(event) => onMudar(event.target.value)}
        />
        <button
          type="button"
          className="lb-formula__limpar"
          disabled={valor === ''}
          onClick={() => {
            onMudar('')
            campoRef.current?.focus()
          }}
        >
          Limpar
        </button>
      </div>
      {/* A dica e o aviso no mesmo lugar: o formulário não pula quando o erro aparece. */}
      <p id={`${id}-ajuda`} className={erro === null ? 'lb-formula__ajuda' : 'lb-dice-form__error lb-formula__ajuda'} role={erro === null ? undefined : 'alert'}>
        {erro === null ? 'Cada clique num dado soma mais um à conta.' : TEXTO_DO_ERRO[erro]}
      </p>
    </div>
  )
}
