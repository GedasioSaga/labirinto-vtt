import { useId } from 'react'
import { canhaoLigado, canhaoPadraoDaPeca } from '../../regras/canhao'
import { useCanhaoStore } from '../../stores/canhaoStore'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import type { CanhaoDoObjeto } from '../../types/mapa/objetos'
import { Toggle } from '../Toggle'
import { AjustesDoCanhao } from './AjustesDoCanhao'
import * as R from './rotulosDoCanhao'
import './canhao.css'

/**
 * "CANHÃO QUE ATIRA" na ficha do objeto-canhão (ideia 18). Liga e desliga sem perder os números (salvo no mapa, com
 * Ctrl+Z). Ligado: a especialidade, o alcance, o dano de cada bala, o tremor, o lado e quem usa; e o "Pegar o canhão",
 * que põe a mira no mapa. O dano nunca sai sozinho: o tiro abre a carta e o mestre aplica.
 */
export function CanhaoDoObjetoFicha({ prop }: { prop: Prop }) {
  const ids = useId()
  const darCanhaoAPeca = useMapStore((s) => s.darCanhaoAPeca)
  const pegado = useCanhaoStore((s) => s.pegado === prop.id)
  const quem = useCanhaoStore((s) => s.quemUsa.find((q) => q.peca === prop.id)?.nome)
  const ligado = canhaoLigado(prop)
  const atual: CanhaoDoObjeto = prop.canhao ?? canhaoPadraoDaPeca(prop.mobilia)
  const trocarLigado = (liga: boolean) => {
    const { desligado: _d, ...resto } = atual
    darCanhaoAPeca(prop.id, liga ? resto : { ...resto, desligado: true })
    if (!liga && pegado) useCanhaoStore.getState().largar()
  }
  return (
    <section className="lb-section lb-canhao-ficha">
      <Toggle label={R.ESTE_ATIRA} checked={ligado} describedBy={`${ids}-dica`} onChange={trocarLigado} />
      <p className="lb-field__hint" id={`${ids}-dica`}>
        {R.DICA_DO_CANHAO}
      </p>
      {ligado && (
        <>
          {quem === undefined ? (
            <button
              type="button"
              className="lb-btn lb-btn--primary lb-canhao-ficha__pegar"
              aria-pressed={pegado}
              onClick={() => (pegado ? useCanhaoStore.getState().largar() : useCanhaoStore.getState().pegar(prop.id))}
            >
              {pegado ? R.LARGAR : R.PEGAR}
              {pegado && <kbd className="lb-canhao-ficha__tecla">{R.TECLA_LARGAR}</kbd>}
            </button>
          ) : (
            <div className="lb-canhao-ficha__quem">
              <span role="status">{R.comQuem(quem)}</span>
              <button type="button" className="lb-btn lb-btn--compact" aria-label={R.TIRAR_DO_CANHAO(quem)} onClick={() => useCanhaoStore.getState().tirar(prop.id)}>
                {R.TIRAR}
              </button>
            </div>
          )}
          <AjustesDoCanhao canhao={atual} gravar={(novo, arrasto) => darCanhaoAPeca(prop.id, novo, arrasto)} />
        </>
      )}
    </section>
  )
}
