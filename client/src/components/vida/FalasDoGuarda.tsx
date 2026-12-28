import { Fragment, useId } from 'react'
import { FALA_MAX_LETRAS } from '../../lib/npcPatrol'
import { FALAS_DE_FABRICA } from '../../lib/vida/falaDoGuarda'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { type FalasDoGuarda as Falas, type MomentoDaFala, MOMENTOS_DA_FALA } from '../../types/mapa/vida'
import { CampoDeTexto } from '../controlesDoMinigame/campos'
import * as R from './rotulosDoGuarda'

/** As falas com a frase desta hora trocada. A de fábrica não vai ao arquivo; a vazia vai (nessa hora ele não fala). */
function comFrase(falas: Falas, momento: MomentoDaFala, frase: string): Falas {
  const novas: Falas = { ...falas, [momento]: frase }
  if (frase === FALAS_DE_FABRICA[momento]) delete novas[momento]
  return novas
}

/**
 * O GUARDA FALA EM BALÃO (28/12/2026): a chave e uma frase para cada hora, já preenchidas com a que vale. Desligada, as
 * frases ficam guardadas. Cada mudança é um passo do Ctrl+Z.
 */
export function FalasDoGuarda({ token }: { token: Token }) {
  const id = useId()
  const falas: Falas = token.vida?.falas ?? { ligada: false }
  const mudar = (novas: Falas) => useMapStore.getState().darFalasDoGuarda(token.id, novas)
  return (
    <div className="lb-falas-do-guarda">
      <label className="lb-falas-do-guarda__chave">
        <input type="checkbox" checked={falas.ligada} aria-describedby={falas.ligada ? `${id}-dica` : undefined} onChange={(e) => mudar({ ...falas, ligada: e.target.checked })} />
        <span>{R.FALA_EM_BALAO}</span>
      </label>
      {falas.ligada && (
        <>
          <div className="lb-falas-do-guarda__frases">
            {MOMENTOS_DA_FALA.map((momento) => (
              <Fragment key={momento}>
                <label className="lb-label" htmlFor={`${id}-${momento}`}>
                  {R.QUANDO_FALA[momento]}
                </label>
                <CampoDeTexto id={`${id}-${momento}`} valor={falas[momento] ?? FALAS_DE_FABRICA[momento]} max={FALA_MAX_LETRAS} onCommit={(frase) => mudar(comFrase(falas, momento, frase))} />
              </Fragment>
            ))}
          </div>
          <p id={`${id}-dica`} className="lb-field__hint">
            {R.DICA_DAS_FALAS}
          </p>
        </>
      )}
    </div>
  )
}
