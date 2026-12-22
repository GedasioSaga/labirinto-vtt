import { useEffect, useId, useState } from 'react'
import { numeroDeCasas } from '../../regras/movimento/rotulo'
import './movimento.css'

export interface CampoDeCasasProps {
  rotulo: string
  valor: number
  minimo: number
  maximo: number
  /** Quanto cada clique em − e + anda. Digitando, vale de meia em meia casa. */
  passo: number
  onChange: (valor: number) => void
}

/** "2,5" ou "2.5"; torto ou vazio = `null`. */
function casasDigitadas(texto: string): number | null {
  const limpo = texto.trim().replace(',', '.')
  const valor = Number(limpo)
  return limpo === '' || !Number.isFinite(valor) ? null : valor
}

/** Um número de casas numa linha: o nome à esquerda, − número + à direita. */
export function CampoDeCasas({ rotulo, valor, minimo, maximo, passo, onChange }: CampoDeCasasProps) {
  const id = useId()
  // `null` = ninguém digitando: o campo mostra o valor gravado.
  const [digitando, setDigitando] = useState<string | null>(null)
  // Outra ficha, desfazer ou o jogador trocando: o campo larga o que estava escrito.
  useEffect(() => setDigitando(null), [valor])
  const naFaixa = (v: number): number => Math.min(maximo, Math.max(minimo, v))
  // De 2,5 o − vai a 2 e o + a 3: os botões andam nos números redondos do passo.
  const menos = naFaixa((Math.ceil(valor / passo) - 1) * passo)
  const mais = naFaixa((Math.floor(valor / passo) + 1) * passo)
  const gravar = (): void => {
    const novo = digitando === null ? null : casasDigitadas(digitando)
    setDigitando(null)
    if (novo !== null && naFaixa(novo) !== valor) onChange(naFaixa(novo))
  }
  return (
    <div className="lb-casas">
      <label className="lb-casas__rotulo" htmlFor={id}>
        {rotulo}
      </label>
      <button type="button" className="lb-btn lb-casas__botao" aria-label={`${rotulo}: menos`} disabled={valor <= minimo} onClick={() => onChange(menos)}>
        −
      </button>
      <input
        id={id}
        className="lb-input lb-casas__numero"
        type="text"
        inputMode="decimal"
        autoComplete="off"
        value={digitando ?? numeroDeCasas(valor)}
        onChange={(event) => setDigitando(event.target.value)}
        onFocus={(event) => event.target.select()}
        onBlur={gravar}
        onKeyDown={(event) => {
          if (event.key === 'Enter') event.currentTarget.blur()
        }}
      />
      <button type="button" className="lb-btn lb-casas__botao" aria-label={`${rotulo}: mais`} disabled={valor >= maximo} onClick={() => onChange(mais)}>
        +
      </button>
    </div>
  )
}
