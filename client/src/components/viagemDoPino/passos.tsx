import { useState } from 'react'
import type { TravelPinOption } from '../../lib/pinTravel'
import { EXIT_LABEL_MAX_LENGTH } from '../../lib/pinTravel'
import { NOME_DA_CENA_MAX, NOVA_DICA_ID, NOVA_ERRO_ID, NOVA_ID, PINOS_ID } from './ids'

interface NomeDaSaidaProps {
  id: string
  rotulo: string
  placeholder: string
  onCommit: (rotulo: string) => void
}

/**
 * "Nome da saída": o que o jogador lê no botão da saída. Grava ao SAIR do
 * campo (Tab, clique fora) ou no Enter — gravar a cada tecla empilharia uma
 * entrada de desfazer por letra. Esc devolve o nome gravado sem mexer em nada
 * e não deixa o Esc chegar ao mapa (que largaria o pino inteiro).
 * A `key` de quem usa inclui o nome gravado: o desfazer que troca o nome
 * troca o campo junto.
 */
export function NomeDaSaida({ id, rotulo, placeholder, onCommit }: NomeDaSaidaProps) {
  const [rascunho, setRascunho] = useState(rotulo)
  const gravar = () => {
    if (rascunho.trim() !== rotulo) onCommit(rascunho)
  }
  return (
    <div className="lb-field">
      <label className="lb-label" htmlFor={id}>
        Nome da saída
      </label>
      <input
        id={id}
        type="text"
        className="lb-input"
        value={rascunho}
        placeholder={placeholder}
        maxLength={EXIT_LABEL_MAX_LENGTH}
        onChange={(event) => setRascunho(event.target.value)}
        onBlur={gravar}
        onKeyDown={(event) => {
          if (event.key === 'Enter') {
            event.preventDefault()
            event.currentTarget.blur()
          } else if (event.key === 'Escape') {
            event.preventDefault()
            event.stopPropagation()
            setRascunho(rotulo)
          }
        }}
      />
    </div>
  )
}

interface PassoDaCenaNovaProps {
  nome: string
  /** O mestre tentou criar com o nome vazio: o campo diz o que falta. */
  vazio: boolean
  onChange: (nome: string) => void
  onCreate: () => void
  onBack: () => void
  onCancel: () => void
}

/**
 * "+ Cena nova…" do "Leva a…": o nome da cena que ainda não existe. Enter ou
 * "Criar e ligar" cria a cena com o pino de chegada no centro e liga — o
 * mestre continua na cena onde está. Esc fecha a escolha (quem trata é o
 * grupo, como nos outros passos); as setas ficam com o campo.
 */
export function PassoDaCenaNova({ nome, vazio, onChange, onCreate, onBack, onCancel }: PassoDaCenaNovaProps) {
  return (
    <>
      <div className="lb-field">
        <label className="lb-label" htmlFor={NOVA_ID}>
          Nome da cena nova
        </label>
        <input
          id={NOVA_ID}
          type="text"
          className="lb-input"
          value={nome}
          maxLength={NOME_DA_CENA_MAX}
          placeholder="Casa do ferreiro"
          aria-invalid={vazio ? true : undefined}
          aria-describedby={vazio ? NOVA_ERRO_ID : NOVA_DICA_ID}
          onChange={(event) => onChange(event.target.value)}
          onKeyDown={(event) => {
            if (event.key !== 'Enter') return
            event.preventDefault()
            onCreate()
          }}
        />
      </div>
      {vazio ? (
        <p id={NOVA_ERRO_ID} className="lb-travel__error" role="alert">
          Dê um nome à cena.
        </p>
      ) : (
        <p id={NOVA_DICA_ID} className="lb-travel__hint">
          Nasce vazia, com o pino de chegada no centro, já ligado de volta. Você continua aqui.
        </p>
      )}
      <div className="lb-travel__row lb-travel__row--end">
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onBack}>
          Voltar
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onCancel}>
          Cancelar
        </button>
        <button type="button" className="lb-btn" onClick={onCreate}>
          Criar e ligar
        </button>
      </div>
    </>
  )
}

interface PassoDoPinoProps {
  sceneName: string
  /** "Esta cena" (atalho): a chegada nasce ao lado do pino, não no centro. */
  here: boolean
  pins: readonly TravelPinOption[]
  onCreate: () => void
  onPick: (pinId: string) => void
  onBack: () => void
  onCancel: () => void
}

/**
 * Passo 2 do "Leva a…": onde o pino chega na cena escolhida. Criar a chegada
 * vem primeiro — é o caminho da primeira ligação —, e os pinos de viagem que
 * já estão lá vêm depois; o que já leva a outro lugar aparece desabilitado,
 * com o motivo, em vez de sumir.
 */
export function PassoDoPino({ sceneName, here, pins, onCreate, onPick, onBack, onCancel }: PassoDoPinoProps) {
  return (
    <>
      <p className="lb-label">{here ? 'Chegada em outro ponto desta cena' : `Chegada em ${sceneName}`}</p>
      <button type="button" className="lb-btn lb-btn--block" onClick={onCreate}>
        Criar pino de chegada
      </button>
      <p className="lb-travel__hint">
        {here ? 'Nasce ao lado deste pino, já ligado de volta; arraste até o outro ponto.' : 'Nasce no centro da cena, já ligado de volta; depois é só arrastar.'}
      </p>
      {pins.length > 0 && (
        <>
          <p className="lb-label" id={PINOS_ID}>
            {here ? 'Ou um pino de viagem que já está aqui' : 'Ou um pino de viagem que já está lá'}
          </p>
          <ul className="lb-travel__options" aria-labelledby={PINOS_ID}>
            {pins.map((pin) => (
              <li key={pin.id} className="lb-travel__option">
                <button type="button" className="lb-btn lb-travel__choice" disabled={pin.note !== null} onClick={() => onPick(pin.id)}>
                  {pin.label}
                </button>
                {pin.note !== null && <span className="lb-travel__note">{pin.note}</span>}
              </li>
            ))}
          </ul>
        </>
      )}
      <div className="lb-travel__row lb-travel__row--end">
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onBack}>
          Voltar
        </button>
        <button type="button" className="lb-btn lb-btn--ghost" onClick={onCancel}>
          Cancelar
        </button>
      </div>
    </>
  )
}
