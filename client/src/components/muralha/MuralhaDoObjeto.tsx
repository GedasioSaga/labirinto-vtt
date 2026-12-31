import type { Prop } from '../../types/map'
import { ALTURA_DA_MURALHA, alturaDaPeca } from '../../regras/muralha/geometria'
import { useMapStore } from '../../stores/mapStore'
import { CampoFaixa } from '../grimorio/CampoFaixa'

export const resumoDaMuralha = (prop: Prop): string => `${alturaDaPeca(prop)} casas de altura`

/** O que a peça faz, na frase que o mestre lê: por onde se sobe e por onde se passa. */
function comoSeUsa({ mobilia, mobiliaVersao }: Prop): string {
  if (mobilia === 'muralhaTorre') return mobiliaVersao === 'semEscada' ? 'Sem escada: chega-se aqui pela muralha encostada nela.' : 'A escada fica do lado de baixo da peça. Gire a torre para virar a escada para dentro.'
  if (mobilia === 'muralhaPortao') return 'No chão, a ficha passa por baixo da passarela. Em cima, atravessa por ela.'
  if (mobilia === 'muralhaReta' && mobiliaVersao === 'rompida') return 'O rombo do meio é chão: por ele se passa, e em cima não se atravessa.'
  return 'Encoste uma torre com escada para subir. Canhão, objeto e ficha postos aqui ficam no alto.'
}

/** A ficha da MURALHA COM ANDAR (31/12/2026): a altura, que levanta o chão embaixo da peça e vai junto quando ela anda. */
export function MuralhaDoObjeto({ prop }: { readonly prop: Prop }) {
  const setAlturaDaMuralha = useMapStore((s) => s.setAlturaDaMuralha)
  return (
    <>
      <CampoFaixa
        rotulo="Altura"
        valor={alturaDaPeca(prop)}
        min={ALTURA_DA_MURALHA.min}
        max={ALTURA_DA_MURALHA.max}
        unidade="casas"
        desativado={prop.locked === true}
        onChange={(altura) => setAlturaDaMuralha(prop.id, altura)}
      />
      <p className="lb-field__hint">{comoSeUsa(prop)}</p>
    </>
  )
}
