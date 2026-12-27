import { useId } from 'react'
import { PROP_PLAYER_LABEL_MAX } from '../lib/propPlayerLook'
import { Toggle } from './Toggle'
import { MotivoDeEstarParado } from './controleParado/ControleParado'

export interface PropPlayerControlsProps {
  /** Rótulo gravado no objeto; '' = sem rótulo. */
  label: string
  /** A cópia pequena da imagem está gravada ("Mostrar imagem ao jogador" ligado). */
  showImage: boolean
  /** Móvel desenhado pelo programa: não há arquivo de imagem para mostrar, e o jogador já vê o desenho. */
  semArquivo?: boolean
  onLabelChange: (label: string) => void
  onShowImageChange: (show: boolean) => void
}

/** O que os dois controles mudam — e o que continua escondido. */
export const PROP_PLAYER_HINT = 'Só quem enxerga o objeto recebe. Oculto, sob teto fechado ou fora da visão, nada chega.'

/**
 * OBJETO COM RÓTULO OU IMAGEM — o que o jogador fica sabendo do objeto
 * selecionado além da silhueta. Efeito imediato e sem botão Salvar, como o
 * nome da ficha (`TokenNameControls`) e os interruptores de "Travado"/"Oculto".
 * Mora na ficha "Para os jogadores" do objeto (fatia 16a), que já tem o título.
 */
export function PropPlayerControls({ label, showImage, semArquivo = false, onLabelChange, onShowImageChange }: PropPlayerControlsProps) {
  const inputId = useId()
  const hintId = useId()
  const paradoId = useId()
  // A imagem que já foi gravada (o objeto virou móvel depois) continua dando para tirar.
  const parado = semArquivo && !showImage
  return (
    <section className="lb-section">
      <div className="lb-field">
        <label className="lb-label" htmlFor={inputId}>
          Rótulo para jogadores
        </label>
        <input
          id={inputId}
          className="lb-input"
          value={label}
          maxLength={PROP_PLAYER_LABEL_MAX}
          placeholder="Ex.: Guarda-roupa"
          aria-describedby={hintId}
          onChange={(event) => onLabelChange(event.target.value)}
        />
      </div>
      <Toggle label="Mostrar imagem ao jogador" checked={showImage} onChange={onShowImageChange} describedBy={parado ? paradoId : hintId} disabled={parado} />
      {parado && <MotivoDeEstarParado id={paradoId}>Este objeto é desenhado pelo programa: o jogador já vê o desenho, e não há arquivo de imagem para mostrar.</MotivoDeEstarParado>}
      <p className="lb-field__hint" id={hintId}>
        {PROP_PLAYER_HINT}
      </p>
    </section>
  )
}
