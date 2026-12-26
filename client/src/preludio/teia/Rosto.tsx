import { memo } from 'react'
import { ROTULO_DO_TIPO } from '../../lib/preparo/enciclopedia'
import type { RostoDaTeia } from '../../lib/preparo/teia'
import { Retrato } from '../enciclopedia/Imagens'

/** Quem tem mais fios aparece maior: o olho acha o centro da história antes de ler um nome. */
export function tamanhoDoRosto(grau: number): 'p' | 'm' | 'g' {
  return grau >= 6 ? 'g' : grau >= 3 ? 'm' : 'p'
}

interface RostoProps {
  rosto: RostoDaTeia
  /** Entra no Tab da página (um só por vez; as setas andam pelos outros). */
  noTab: boolean
  /** O escolhido, ou trazido para perto dele: acima do véu. */
  perto: boolean
  escolhido: boolean
  /** Vai junto quando se arrasta outro marcado. */
  marcado: boolean
  /** Fora do que a busca ou o filtro procura. */
  apagado: boolean
  /** Dá para puxar um fio daqui. */
  puxavel: boolean
}

/** UM ROSTO NA PAREDE. O lugar dele é do `ControleDaParede`; os gestos, da `Parede` (um só ouvinte para todos). */
export const Rosto = memo(function Rosto({ rosto, noTab, perto, escolhido, marcado, apagado, puxavel }: RostoProps) {
  const { id, nome, tipo, midia, grau } = rosto
  const classe = ['tp-rosto', `tp-rosto--${tamanhoDoRosto(grau)}`, `tp-rosto--${tipo}`, perto && 'tp-rosto--perto', apagado && 'tp-rosto--apagado'].filter(Boolean).join(' ')
  return (
    <button
      type="button"
      className={classe}
      data-rosto={id}
      data-marcado={marcado ? '' : undefined}
      tabIndex={noTab ? 0 : -1}
      aria-pressed={escolhido}
      aria-label={`${nome}, ${ROTULO_DO_TIPO[tipo].um.toLowerCase()}, ${grau === 0 ? 'sem ligação' : grau === 1 ? '1 ligação' : `${grau} ligações`}${marcado ? ', marcado' : ''}`}
    >
      <span className="tp-rosto__foto">
        <Retrato nome={nome} midia={midia} tamanho="p" />
      </span>
      <span className="tp-rosto__nome">{nome}</span>
      {puxavel && (
        <span className="tp-puxar" data-puxar="" title="Puxe daqui até outro rosto para ligar os dois">
          <svg viewBox="0 0 20 20" aria-hidden="true" focusable="false">
            <path d="M4.5 15.5c0-6 11-3 11-11" />
            <circle cx="4.5" cy="15.5" r="2" />
            <circle cx="15.5" cy="4.5" r="2" />
          </svg>
        </span>
      )}
    </button>
  )
})
