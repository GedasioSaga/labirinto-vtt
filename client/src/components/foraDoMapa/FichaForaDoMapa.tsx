import { useDeferredValue, useMemo } from 'react'
import { pecasDeFora } from '../../lib/foraDoMapa/fora'
import { contaDasPecas } from '../../lib/foraDoMapa/textos'
import { FICHA_FORA_DO_MAPA } from '../../stores/mapa/avisoDeFora'
import type { MapData } from '../../types/map'
import { FichaDaPagina } from '../livro/FichaDaPagina'
import { ListaDeFora, type AcoesDaListaDeFora } from './ListaDeFora'

/**
 * FORA DO MAPA, no alto da página Cena: só existe enquanto há peça inteira além da borda, e não some sozinha. É aonde
 * leva o "Ver a lista" dos avisos.
 *
 * O mapa atrasado (`useDeferredValue`): a conta passa por todas as peças, e o arrasto não espera por ela.
 */
export function FichaForaDoMapa({ map, onIr, onTrazer }: AcoesDaListaDeFora & { map: MapData }) {
  const mapa = useDeferredValue(map)
  const deFora = useMemo(() => pecasDeFora(mapa), [mapa])
  const { fora, cortadas, casaPartida } = deFora
  if (fora.length === 0 && !casaPartida) return null
  const resumo = contaDasPecas((fora.length === 0 ? cortadas : fora).map((peca) => peca.item.kind))
  return (
    <div className="gr-paginas lb-de-fora__cartao">
      <FichaDaPagina id={FICHA_FORA_DO_MAPA} titulo="Fora do mapa" icone="mira" padrao resumo={resumo}>
        <ListaDeFora mapa={mapa} deFora={deFora} onIr={onIr} onTrazer={onTrazer} />
      </FichaDaPagina>
    </div>
  )
}
