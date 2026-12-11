import { EXIT_PASSAGE_ORDER, isExitPassage } from '../../lib/pinTravel'
import { PIN_BLOCK_REASON_LABELS, PIN_BLOCK_REASON_NONE_LABEL, PIN_BLOCK_REASON_ORDER, PIN_PASSAGE_LABELS, PIN_PASSAGE_ORDER } from '../../lib/pins'
import type { ExitPassage, PinBlockReason, PinPassage } from '../../types/map'
import type { OpcaoDoSeg } from '../grimorio/CampoSeg'

/** A Passagem, no seg do grimório (o `.seg` do protótipo). */
export const OPCOES_DA_PASSAGEM: readonly OpcaoDoSeg<PinPassage>[] = PIN_PASSAGE_ORDER.map((passagem) => ({ valor: passagem, rotulo: PIN_PASSAGE_LABELS[passagem] }))

/** O "Trancada" sem motivo: o seg pede um valor de texto para a opção que grava `undefined`. */
export const SEM_MOTIVO = 'trancada'
type EscolhaDoMotivo = PinBlockReason | typeof SEM_MOTIVO

export const OPCOES_DO_MOTIVO: readonly OpcaoDoSeg<EscolhaDoMotivo>[] = [
  { valor: SEM_MOTIVO, rotulo: PIN_BLOCK_REASON_NONE_LABEL },
  ...PIN_BLOCK_REASON_ORDER.map((motivo) => ({ valor: motivo, rotulo: PIN_BLOCK_REASON_LABELS[motivo] })),
]

/** O que cada modo faz, dito ao mestre logo abaixo da escolha. */
export const EFEITO_DA_PASSAGEM: Record<PinPassage, string> = {
  pede: 'O jogador pede e você decide se ele passa.',
  livre: 'O jogador passa sozinho; você só lê que ele chegou.',
  trancada: 'Ninguém passa por aqui, e nenhum pedido chega a você.',
  passe: 'Quem tem o passe passa sozinho; quem não tem pede, e você lê “sem passe”.',
}

/** Trancada que aceita tentativas: o jogador ainda pode pedir. */
export const EFEITO_TRANCADA_COM_PEDIDO = 'Ninguém passa sozinho; o jogador pode pedir e você decide.'

/** O mesmo, dito das saídas extras trancadas quando o pino está em outro modo. */
export const EFEITO_SAIDA_TRANCADA_COM_PEDIDO = 'Nas saídas trancadas, ninguém passa sozinho; o jogador pode pedir e você decide.'
export const EFEITO_SAIDA_TRANCADA_MUDA = 'Nas saídas trancadas, ninguém passa, e nenhum pedido chega a você.'

export const TENTATIVAS_ID = 'lb-pin-travel-attempts'

/** "Aceita tentativas": ligada, o jogador pode pedir pela passagem trancada; desligada, ela é muda. */
export function AceitaTentativas({ on, onChange }: { on: boolean; onChange: (on: boolean) => void }) {
  return (
    <button
      type="button"
      className="lb-btn lb-btn--ghost lb-btn--block"
      aria-pressed={on}
      aria-describedby={TENTATIVAS_ID}
      onClick={() => onChange(!on)}
    >
      Aceita tentativas
    </button>
  )
}
export const MODO_DA_SAIDA_ID = 'lb-pin-travel-exit-passage'

/** O valor da opção "Como a principal" no `<select>`: a ausência do modo próprio. */
const COMO_A_PRINCIPAL = ''

interface ModoDaSaidaProps {
  id: string
  /** O modo próprio da saída; `undefined` = como a principal. */
  passagem: ExitPassage | undefined
  /** O modo da principal (o do pino), dito na opção "Como a principal". */
  principal: PinPassage
  onChange: (passagem: ExitPassage | undefined) => void
}

/**
 * MODO POR SAÍDA — "Passagem desta saída" de uma saída extra. Um `<select>`,
 * e não o segmented da "Passagem": são até onze saídas empilhadas no poço, e
 * quatro linhas por saída empurrariam o resto do painel para longe.
 */
export function ModoDaSaida({ id, passagem, principal, onChange }: ModoDaSaidaProps) {
  return (
    <div className="lb-travel__exit-passage">
      <label className="lb-label" htmlFor={id}>
        Passagem desta saída
      </label>
      <select
        id={id}
        className="lb-input"
        value={passagem ?? COMO_A_PRINCIPAL}
        onChange={(event) => {
          const valor = event.target.value
          onChange(isExitPassage(valor) ? valor : undefined)
        }}
      >
        <option value={COMO_A_PRINCIPAL}>Como a principal ({PIN_PASSAGE_LABELS[principal]})</option>
        {EXIT_PASSAGE_ORDER.map((option) => (
          <option key={option} value={option}>
            {PIN_PASSAGE_LABELS[option]}
          </option>
        ))}
      </select>
    </div>
  )
}
