import { useId, useMemo, type RefObject } from 'react'
import { pecasDeFora } from '../../lib/foraDoMapa/fora'
import { useAvisarForaDoMapa } from '../../stores/avisarForaDoMapaStore'
import type { MapData } from '../../types/map'
import { Toggle } from '../Toggle'
import { ListaDeFora, type AcoesDaListaDeFora } from './ListaDeFora'

/** O que a seção "Tamanho do mapa" precisa para mostrar a prévia e a lista, além dos dois campos. */
export interface ForaDoMapaNoPainel extends AcoesDaListaDeFora {
  mapa: MapData
  /** O piso que a prévia mostra. */
  piso: number
}

/** Embaixo dos campos do tamanho: o que já está fora da borda de hoje, e a chave do aviso do arrasto. */
export function ForaNoTamanho({ mapa, onIr, onTrazer, focoDeVolta }: AcoesDaListaDeFora & { mapa: MapData; focoDeVolta: RefObject<HTMLElement | null> }) {
  const ligado = useAvisarForaDoMapa((state) => state.ligado)
  const definir = useAvisarForaDoMapa((state) => state.definir)
  const explicacaoId = useId()
  const deFora = useMemo(() => pecasDeFora(mapa), [mapa])
  return (
    <>
      {deFora.fora.length + deFora.cortadas.length > 0 && (
        <div className="lb-field">
          <h3 className="lb-label lb-de-fora__titulo">Fora do mapa</h3>
          <ListaDeFora mapa={mapa} deFora={deFora} onIr={onIr} onTrazer={onTrazer} focoDeVolta={focoDeVolta} />
        </div>
      )}
      <div className="lb-field">
        <Toggle label="Avisar quando algo sair do mapa" checked={ligado} onChange={definir} describedBy={explicacaoId} />
        <p id={explicacaoId} className="lb-field__hint">
          Um aviso curto quando você leva uma peça para além da borda. Vale neste computador.
        </p>
      </div>
    </>
  )
}
