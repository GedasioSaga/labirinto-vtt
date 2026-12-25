import { useState } from 'react'
import type { CartaDoTiro } from '../../stores/canhaoStore'
import { ChevronDownIcon } from '../icons'
import * as R from './rotulosDoCanhao'

/**
 * OS TIROS DE ANTES (25/12/2026): a carta aplicada sai da tela no tiro seguinte, e o mestre ainda desfaz os últimos. Uma
 * linha fechada no alto do mapa; aberta, cada tiro com quem levou, o dano e o "Desfazer". "Esquecer" só limpa a lista.
 */
export interface TirosDeAntesProps {
  readonly tiros: readonly CartaDoTiro[]
  readonly onDesfazer: (tiro: CartaDoTiro) => void
  readonly onEsquecer: () => void
}

/** Quantos alvos cabem na linha; o resto vira "e mais 3". */
const ALVOS_NA_LINHA = 3

/** Quem o tiro pegou e quanto cada um levou, uma parte por alvo. */
function partesDoTiro({ atingidos, portas }: CartaDoTiro): string[] {
  const comVida = atingidos.filter((a) => a.personagemId !== undefined)
  const demais = comVida.length - ALVOS_NA_LINHA
  return [
    ...comVida.slice(0, ALVOS_NA_LINHA).map((a) => `${a.nome} −${a.dano}`),
    ...(demais > 0 ? [R.eMais(demais)] : []),
    ...(portas === undefined ? [] : [R.arrombou(portas.length)]),
  ]
}

export function TirosDeAntes({ tiros, onDesfazer, onEsquecer }: TirosDeAntesProps) {
  const [aberta, setAberta] = useState(false)
  return (
    <section className="lb-canhao-antes" aria-label={R.TIROS_DE_ANTES} data-aberta={aberta || undefined}>
      <div className="lb-canhao-antes__cab">
        <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-expanded={aberta} onClick={() => setAberta(!aberta)}>
          {R.TIROS_DE_ANTES} ({tiros.length})
          <span className="lb-canhao-antes__seta">
            <ChevronDownIcon />
          </span>
        </button>
        {aberta && (
          <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" title={R.DICA_DE_ESQUECER} onClick={onEsquecer}>
            {R.ESQUECER}
          </button>
        )}
      </div>
      {aberta && (
        <ul className="lb-canhao-antes__lista">
          {tiros.map((tiro) => {
            const partes = partesDoTiro(tiro)
            return (
              <li key={tiro.id} className="lb-canhao-antes__linha">
                <span className="lb-canhao-antes__alvos">
                  {partes.map((parte) => (
                    <span key={parte}>{parte}</span>
                  ))}
                </span>
                <button type="button" className="lb-btn lb-btn--ghost lb-btn--compact" aria-label={R.desfazerOTiroEm(partes.join(', '))} onClick={() => onDesfazer(tiro)}>
                  {R.DESFAZER}
                </button>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
