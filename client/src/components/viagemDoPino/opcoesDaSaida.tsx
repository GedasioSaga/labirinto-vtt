import type { PinTravel } from '../../lib/pinTravel'
import { isArrivalOnly, travelExitsOf, travelPlaceName } from '../../lib/pinTravel'
import { passageOf } from '../../lib/pins'
import type { PinPassage } from '../../types/map'
import { clampDaVista, DA_VISTA_MAX_CASAS, DA_VISTA_MIN_CASAS, DA_VISTA_PADRAO_CASAS, ESPIAR_DURACAO_MS } from '../../lib/espiar'
import { IconeDoLivro } from '../livro/icones'
import { DOIS_LADOS_ID, STATUS_ID } from './ids'
import type { PinTravelExitView } from './tipos'

type Ligada = Extract<PinTravel, { status: 'ligado' }>

interface MaoUnicaProps {
  id: string
  travel: Ligada
  onChange: (on: boolean) => void
}

/**
 * "Mão única" de UMA saída ligada: botão de alternar (`aria-pressed`), e não
 * o `Toggle` da casa — o checkbox dele é um input de 1 px sem ponteiro, e o
 * alvo do clique precisa ser o próprio controle. O estado mora no PAR (a
 * marca de chegada oculta), então o botão lê o par e nunca guarda cópia.
 *
 * Par que é encruzilhada não pode virar chegada oculta: esconder o pino dele
 * esconderia do jogador também as outras saídas. O botão fica desabilitado,
 * com o motivo dito embaixo.
 */
export function MaoUnica({ id, travel, onChange }: MaoUnicaProps) {
  const marcada = isArrivalOnly(travel.partner)
  const parComSaidas = !marcada && travelExitsOf(travel.partner).length > 1
  const efeito = `${id}-efeito`
  return (
    <>
      <button
        type="button"
        className="lb-btn lb-btn--ghost lb-btn--block"
        aria-pressed={marcada}
        aria-describedby={efeito}
        disabled={parComSaidas}
        onClick={() => onChange(!marcada)}
      >
        Mão única
      </button>
      <p id={efeito} className="lb-travel__hint">
        {parComSaidas
          ? `O pino de chegada em ${travelPlaceName(travel)} tem outras saídas: não dá para escondê-lo.`
          : marcada
            ? `Não volta: o jogador chega em ${travelPlaceName(travel)} e não vê o pino de chegada.`
            : 'Marque para a passagem não voltar (alçapão, teleporte).'}
      </p>
    </>
  )
}

interface DoisLadosProps {
  passage: PinPassage
  exits: readonly PinTravelExitView[]
  onChange: (trancar: boolean) => void
}

/**
 * "Trancar os dois lados" / "Destrancar os dois lados": um toque neste pino
 * e no par de cada saída ligada. Destrancar só é oferecido quando TODOS os
 * lados já estão trancados; com qualquer um aberto, o toque tranca o que
 * falta. Sem saída ligada não há outro lado, e o botão não aparece.
 */
export function DoisLados({ passage, exits, onChange }: DoisLadosProps) {
  const ligadas = exits.flatMap((exit) => (exit.travel.status === 'ligado' ? [{ exit, travel: exit.travel }] : []))
  if (ligadas.length === 0) return null
  // MODO POR SAÍDA: "trancados" só quando nenhuma saída abre por conta
  // própria — nem a extra deste pino, nem a volta do par.
  const trancados =
    passage === 'trancada' &&
    ligadas.every(({ exit, travel }) => (exit.passagem ?? passage) === 'trancada' && (exit.modoDaVolta ?? passageOf(travel.partner)) === 'trancada')
  const cenas = [...new Set(ligadas.map(({ travel }) => travel.sceneName))].join(', ')
  const deLa = ligadas.length === 1 ? `o de ${cenas}` : `os de ${cenas}`
  return (
    <>
      {/* O cartãozinho de ícone do grimório (o `icones` do protótipo), ao lado do "Dá vista". */}
      <button type="button" className="gr-icone-tg" aria-describedby={DOIS_LADOS_ID} onClick={() => onChange(!trancados)}>
        <IconeDoLivro nome="cadeado" />
        <span>{trancados ? 'Destrancar os dois lados' : 'Trancar os dois lados'}</span>
      </button>
      <p id={DOIS_LADOS_ID} className="lb-travel__hint">
        {trancados ? `Este pino e ${deLa} voltam a pedir a você.` : `Tranca este pino e ${deLa} de uma vez.`}
      </p>
    </>
  )
}

const DA_VISTA_ID = 'lb-pin-travel-peek'

interface DaVistaProps {
  casas: number | null
  encruzilhada: boolean
  onChange: (casas: number | null) => void
}

/**
 * "Dá vista": grade, fresta, boca do poço. Botão de alternar (`aria-pressed`),
 * no molde do "Mão única"; ligado, o campo de casas logo abaixo. O que o
 * jogador ganha e o que NÃO ganha vai dito embaixo, com o número de casas.
 */
export function DaVista({ casas, encruzilhada, onChange }: DaVistaProps) {
  const ligado = casas !== null
  const efeito = `${DA_VISTA_ID}-efeito`
  const campo = `${DA_VISTA_ID}-casas`
  return (
    <>
      <button
        type="button"
        className="gr-icone-tg"
        aria-pressed={ligado}
        aria-describedby={efeito}
        onClick={() => onChange(ligado ? null : DA_VISTA_PADRAO_CASAS)}
      >
        <IconeDoLivro nome="olho" />
        <span>Dá vista</span>
      </button>
      {ligado && (
        <>
          <label className="lb-label" htmlFor={campo}>
            Casas em volta do pino de chegada
          </label>
          <input
            id={campo}
            className="lb-input"
            type="number"
            min={DA_VISTA_MIN_CASAS}
            max={DA_VISTA_MAX_CASAS}
            step={1}
            value={casas}
            onChange={(event) => {
              const lido = Number(event.currentTarget.value)
              // Campo vazio ou no meio da digitação: espera um número de verdade.
              if (event.currentTarget.value !== '' && Number.isFinite(lido)) onChange(clampDaVista(lido))
            }}
          />
        </>
      )}
      <p id={efeito} className="lb-travel__hint">
        {ligado
          ? `Com a ficha encostada, o jogador espia por ${ESPIAR_DURACAO_MS / 1000} s até ${casas} ${casas === 1 ? 'casa' : 'casas'} do outro lado${encruzilhada ? ' da saída principal' : ''}. Não vê o nome da cena e não guarda nada na memória; você recebe o aviso.`
          : 'Marque para o jogador poder olhar o outro lado sem passar (grade, fresta, boca do poço).'}
      </p>
    </>
  )
}

/**
 * O painel da CHEGADA OCULTA: o que ela é e de onde vem, sem nada para
 * escolher. Desfazer é pelo pino de origem — é lá que a mão única mora para
 * o mestre, que marcou pensando na passagem, não na chegada.
 */
export function SoChegada({ origem }: { origem: PinTravel | null }) {
  const deOnde = origem !== null && origem.status === 'ligado' ? travelPlaceName(origem) : null
  return (
    <div className="lb-travel lb-travel--chegada" role="group" aria-label="Destino da viagem">
      <p id={STATUS_ID} className="lb-travel__status" tabIndex={-1} aria-live="polite">
        <span className="lb-travel__title">Só chegada</span>
        <span className="lb-travel__detail">
          {deOnde === null ? 'Mão única: não leva de volta.' : `Mão única vinda de ${deOnde}: não leva de volta.`}
        </span>
      </p>
      <p className="lb-travel__hint">O jogador não vê este pino. Para desfazer, desmarque “Mão única” no pino de origem.</p>
    </div>
  )
}
