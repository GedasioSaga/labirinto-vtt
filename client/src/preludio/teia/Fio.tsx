import { memo } from 'react'
import type { FioNaParede } from '../../lib/preparo/teia'

interface FioProps {
  fio: Pick<FioNaParede, 'id' | 'cor' | 'traco' | 'segredo'>
  aberto: boolean
  apagado: boolean
}

/** UM FIO: a cor e o traço são do tipo; o tracejado, do segredo. O `d` é do `ControleDaParede`. O duplo é um fio largo com um risco da parede por cima. */
export const Fio = memo(function Fio({ fio, aberto, apagado }: FioProps) {
  const classe = ['tp-fio', `tp-cor--${fio.cor}`, `tp-fio--${fio.traco}`, fio.segredo && 'tp-fio--secreto', aberto && 'tp-fio--aberto', apagado && 'tp-fio--apagado'].filter(Boolean).join(' ')
  return (
    <>
      <path className={classe} data-fio={fio.id} />
      {fio.traco === 'duplo' && <path className={`tp-fio tp-fio--miolo${apagado ? ' tp-fio--apagado' : ''}`} data-fio={fio.id} />}
    </>
  )
})
