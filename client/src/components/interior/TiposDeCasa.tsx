import { useId } from 'react'
import { TIPOS_DE_CASA, type TipoDeCasa } from '../../regras/interior/planta/programa'
import { porQueNaoServe } from '../../regras/interior/planta/tipoDaCasa'
import type { Epoca, PadraoDaZona } from '../../types/mapa/epoca'
import * as P from './rotulosDaPlanta'

/*
 * OS TIPOS DE CASA (24/12/2026, o conselho dos cômodos, item 16): os cinco à vista, a Casa de família sempre a que abre.
 * O que não serve à época, à riqueza ou ao tamanho fica parado, e a linha de baixo diz por quê.
 */

interface Props {
  tipo: TipoDeCasa
  epoca: Epoca
  padrao: PadraoDaZona
  /** Quantas casas da grade a casa tem; `null` = ainda não se sabe, e todos esperam. */
  casas: number | null
  onEscolher: (tipo: TipoDeCasa) => void
}

export function TiposDeCasa({ tipo, epoca, padrao, casas, onEscolher }: Props) {
  const idDoRotulo = useId()
  const idDaDica = useId()
  const idDosParados = useId()
  const parados = TIPOS_DE_CASA.flatMap((t) => {
    const parado = casas === null ? null : porQueNaoServe(t, epoca, padrao, casas)
    return parado === null ? [] : [{ t, texto: P.textoDoTipoParado(t, parado) }]
  })
  const estaParado = (t: TipoDeCasa): boolean => parados.some((p) => p.t === t)
  return (
    <div className="lb-field">
      <span id={idDoRotulo} className="lb-label">
        {P.ROTULO_DO_TIPO}
      </span>
      <div className="lb-seg lb-seg--grid" role="radiogroup" aria-labelledby={idDoRotulo} aria-describedby={idDaDica}>
        {TIPOS_DE_CASA.map((t) => (
          <button key={t} type="button" role="radio" aria-checked={tipo === t} disabled={estaParado(t)} aria-describedby={estaParado(t) ? idDosParados : undefined} className="lb-seg__option" onClick={() => onEscolher(t)}>
            {P.NOME_DO_TIPO[t]}
          </button>
        ))}
      </div>
      <p id={idDaDica} className="lb-field__hint">
        {P.O_QUE_TEM[tipo]}
      </p>
      {parados.length > 0 && (
        <p id={idDosParados} className="lb-field__hint lb-field__hint--fixa">
          {parados.map((p) => p.texto).join(' ')}
        </p>
      )}
    </div>
  )
}
