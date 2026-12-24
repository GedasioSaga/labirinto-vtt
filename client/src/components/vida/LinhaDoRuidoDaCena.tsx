import { useId } from 'react'
import { fichasComVidaDe, temGente } from '../../lib/vida/naCena'
import { MODOS_DO_BARULHO, vidaDaCenaCompleta } from '../../types/mapa/vida'
import { useMapStore } from '../../stores/mapStore'
import { classes } from '../grimorio/comum'
import { DICA_DO_MODO, NINGUEM_REAGE_AO_RUIDO, NOME_DO_MODO, ROTULO_DO_RUIDO } from './rotulosDoRuido'

/**
 * A LINHA "RUÍDO DO MESTRE" DA CENA (R3.3, `docs/design/imersao/rotina/DESENHO.md` §3): Não, Me avisa ou Ouvem, só
 * desta cena. Diz se os NPCs reagem ao Ruído da Mesa; os jogadores ouvem igual nos três. Lê e grava a cena aberta
 * direto na store, com desfazer (como a chave "Clicar para andar" ao lado).
 */
export function LinhaDoRuidoDaCena() {
  const id = useId()
  const modo = useMapStore((state) => vidaDaCenaCompleta(state.map.vidaDaCena).ruido)
  const alguemReage = useMapStore((state) => fichasComVidaDe(state.map).size > 0 || temGente(state.map))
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
      <p id={`${id}-dica`} className={classes('lb-field__hint', !alguemReage && 'lb-field__hint--fixa')}>
        {alguemReage ? DICA_DO_MODO[modo] : NINGUEM_REAGE_AO_RUIDO}
      </p>
    </div>
  )
}
