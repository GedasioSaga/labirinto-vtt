import { useRef, type CSSProperties, type KeyboardEvent } from 'react'
import { MATERIAIS, type IdDoMaterial } from '../../texturas/meioTermo/materiais'

type EstiloDaAmostra = CSSProperties & { '--amostra': string }

/** Para onde a tecla leva a partir da amostra `i`; `null` = não é tecla de andar. */
function destino(tecla: string, i: number, ultimo: number): number | null {
  if (tecla === 'ArrowRight' || tecla === 'ArrowDown') return i === ultimo ? 0 : i + 1
  if (tecla === 'ArrowLeft' || tecla === 'ArrowUp') return i === 0 ? ultimo : i - 1
  if (tecla === 'Home') return 0
  if (tecla === 'End') return ultimo
  return null
}

interface AmostrasDeMaterialProps {
  opcoes: readonly IdDoMaterial[]
  /** O material de todos os escolhidos; `null` = há materiais diferentes entre eles. */
  marcado: IdDoMaterial | null
  disabled: boolean
  'aria-labelledby': string
  onEscolher: (id: IdDoMaterial) => void
}

/**
 * As amostras de material de VÁRIOS móveis (22/12/2026, item 26), com a cara das da ficha de um móvel só
 * (`MaterialDaPeca.css`, `MobiliaControls.css`). Um grupo de rádio: Tab entra pela marcada (com materiais misturados, pela
 * primeira) e as setas andam.
 */
export function AmostrasDeMaterial({ opcoes, marcado, disabled, onEscolher, 'aria-labelledby': rotulo }: AmostrasDeMaterialProps) {
  const amostras = useRef<(HTMLButtonElement | null)[]>([])
  const entrada = marcado ?? opcoes[0]

  const andar = (evento: KeyboardEvent<HTMLButtonElement>, i: number): void => {
    const alvo = destino(evento.key, i, opcoes.length - 1)
    if (alvo === null) return
    evento.preventDefault()
    // A tecla é das amostras: solta, a seta chegaria ao atalho do mapa e empurraria os escolhidos.
    evento.stopPropagation()
    onEscolher(opcoes[alvo])
    amostras.current[alvo]?.focus()
  }

  return (
    <div className="lb-material__amostras" role="radiogroup" aria-labelledby={rotulo}>
      {opcoes.map((id, i) => {
        const { nome, tom } = MATERIAIS[id]
        const estilo: EstiloDaAmostra = { '--amostra': tom }
        return (
          <button
            key={id}
            ref={(amostra) => {
              amostras.current[i] = amostra
            }}
            type="button"
            role="radio"
            aria-checked={id === marcado}
            aria-label={nome}
            title={nome}
            className="lb-paleta__amostra lb-material__amostra"
            style={estilo}
            tabIndex={id === entrada ? 0 : -1}
            disabled={disabled}
            onClick={() => onEscolher(id)}
            onKeyDown={(evento) => andar(evento, i)}
          />
        )
      })}
    </div>
  )
}
