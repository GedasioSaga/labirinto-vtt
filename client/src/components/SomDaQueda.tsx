import type { Liquido } from '../lib/agua/dados'
import { PREFIXO_DO_SOM_PRONTO } from '../lib/sons/sonsDosObjetos/listaDosProntos'
import type { SomDoObjeto } from '../types/map'
import { AjustesDoSom } from './livro/BrilhoESomDoObjetoFicha'
import { Toggle } from './Toggle'

/** O SOM DA QUEDA de um rio, do Relevo ou da Caverna: mora na água e toca em cada queda dela. Desligado, as escolhas ficam. */
const DE_FABRICA: Readonly<Record<Liquido, SomDoObjeto>> = {
  agua: { fonte: `${PREFIXO_DO_SOM_PRONTO}cachoeira`, volume: 0.6, alcance: 12 },
  lava: { fonte: `${PREFIXO_DO_SOM_PRONTO}lava`, volume: 0.6, alcance: 12 },
}

export function SomDaQuedaNoCartao({ som, liquido, aoMudar }: { readonly som: SomDoObjeto | undefined; readonly liquido: Liquido; readonly aoMudar: (som: SomDoObjeto, juntar?: string) => void }) {
  const toca = som !== undefined && som.desligado !== true
  const trocar = (ligar: boolean): void => {
    const { desligado: _desligado, ...ajustes } = som ?? DE_FABRICA[liquido]
    aoMudar(ligar ? ajustes : { ...ajustes, desligado: true })
  }
  return (
    <>
      <Toggle label="Som da queda" checked={toca} onChange={trocar} />
      <p className="lb-field__hint">Toca em cada queda deste rio. O jogador só ouve a que já conhece.</p>
      {toca && <AjustesDoSom som={som} mudar={(novo, arrasto) => aoMudar(novo, arrasto === undefined ? undefined : `som-${arrasto}`)} />}
    </>
  )
}
