import { useState } from 'react'
import { CampoFaixa } from '../grimorio/CampoFaixa'
import { CampoLiga } from '../grimorio/CampoLiga'
import { tresQuartosAtivo } from '../../lib/mobilia/vistaTresQuartos'
import { horaEscrita } from '../../regras/relogio'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'

const MEIO_DIA = 12
const ULTIMA_HORA = 23.75
const PASSO_DA_HORA = 0.25

const falarAHora = (hora: number): string => {
  const [h, m] = horaEscrita(hora).split('h')
  return m === '00' ? `${h} horas` : `${h} horas e ${Number(m)} minutos`
}

/** O RELÓGIO na ficha do objeto (31/12/2026): os ponteiros seguem a cena, ou param na hora que o mestre escolher. */
export function RelogioDoObjeto({ prop, onMudar }: { readonly prop: Prop; readonly onMudar: (relogio: { readonly hora: number } | null) => void }) {
  // Desligar e ligar de novo devolve a hora em que ele estava parado.
  const [ultima, setUltima] = useState(prop.relogio?.hora ?? MEIO_DIA)
  const parado = prop.relogio?.hora
  // Na 3/4 a torre é uma imagem só, com os ponteiros pintados nela (`pixi/pecasQueMexem.ts`).
  const semPonteiros = useMapStore((s) => tresQuartosAtivo(prop, s.map.vistaDosMoveis))
  return (
    <>
      <CampoLiga
        rotulo="Marca a hora da cena"
        ajuda={parado === undefined ? 'Os ponteiros seguem o período e o calendário.' : 'Desligado, ele fica parado na hora abaixo.'}
        ligado={parado === undefined}
        onChange={(liga) => onMudar(liga ? null : { hora: ultima })}
      />
      {parado !== undefined && (
        <CampoFaixa
          rotulo="Parado em"
          valor={parado}
          min={0}
          max={ULTIMA_HORA}
          passo={PASSO_DA_HORA}
          formatar={horaEscrita}
          falar={falarAHora}
          onChange={(hora) => {
            setUltima(hora)
            onMudar({ hora })
          }}
        />
      )}
      {semPonteiros && <p className="lb-field__hint">Na vista 3/4 os ponteiros ficam parados em 10h10. Para vê-los andar, desligue a Vista 3/4 desta torre.</p>}
    </>
  )
}
