import { useId } from 'react'
import { MODOS_DO_BARULHO, vidaDaCenaCompleta } from '../../types/mapa/vida'
import { useMapStore } from '../../stores/mapStore'
import { DICA_DO_MODO, NOME_DO_MODO, ROTULO_DO_RUIDO } from './rotulosDoRuido'

/**
 * A LINHA "RUÍDO DO MESTRE" DA CENA (R3.3, `docs/design/imersao/rotina/DESENHO.md` §3): Não, Me avisa ou Ouvem, só
 * desta cena. Diz se os NPCs reagem ao Ruído da Mesa; os jogadores ouvem igual nos três. Lê e grava a cena aberta
 * direto na store, com desfazer (como a chave "Clicar para andar" ao lado).
 */
export function LinhaDoRuidoDaCena() {
  const id = useId()
  const modo = useMapStore((state) => vidaDaCenaCompleta(state.map.vidaDaCena).ruido)
  const setRuidoDaCena = useMapStore((state) => state.setRuidoDaCena)
  return (
    <div className="lb-field">
      <span id={id} className="lb-field__title">
        {ROTULO_DO_RUIDO}
      </span>
      <div className="lb-seg" role="radiogroup" aria-labelledby={id} aria-describedby={`${id}-dica`}>
        {MODOS_DO_BARULHO.map((m) => (
          <button key={m} type="button" role="radio" aria-checked={modo === m} className="lb-seg__option" onClick={() => setRuidoDaCena(m)}>
            {NOME_DO_MODO[m]}
          </button>
        ))}
      </div>
      <p id={`${id}-dica`} className="lb-field__hint">
        {DICA_DO_MODO[modo]}
      </p>
    </div>
  )
}
