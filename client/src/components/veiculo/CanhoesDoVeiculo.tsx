import { useId } from 'react'
import { canhaoDoCasco, canhoesDeBordo, LADOS_DO_CASCO, livreDoLado } from '../../regras/veiculo/canhoesDeBordo'
import type { FichaComCorpo } from '../../regras/veiculo/corpo'
import { useCanhaoStore } from '../../stores/canhaoStore'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { AjustesDoCanhao } from '../canhao/AjustesDoCanhao'
import * as R from '../canhao/rotulosDoCanhao'
import { Toggle } from '../Toggle'
import '../aoAcionar/aoAcionar.css'

/**
 * OS CANHÕES DE BORDO (30/12/2026), no cartão do dirigível de guerra: a chave de todos, os botões que põem o mestre no 1º canhão livre de cada
 * lado, quem está em qual, e um ajuste só para todos. As mesmas palavras e os mesmos controles do canhão do chão.
 */
export function CanhoesDoVeiculo({ token }: { token: Token & FichaComCorpo }) {
  const id = useId()
  const grid = useMapStore((s) => s.map.grid)
  const gravar = useMapStore((s) => s.darCanhaoAPeca)
  const quemUsa = useCanhaoStore((s) => s.quemUsa)
  const pegado = useCanhaoStore((s) => s.pegado)
  const daqui = new Set(canhoesDeBordo(token, grid).map((canhao) => canhao.id))
  if (daqui.size === 0) return null
  const canhao = canhaoDoCasco(token.corpo.objeto)
  const ligado = canhao.desligado !== true
  const naMao = pegado !== null && daqui.has(pegado)
  const trocarLigado = (liga: boolean) => {
    const { desligado: _d, ...resto } = canhao
    gravar(token.id, liga ? resto : { ...resto, desligado: true })
    if (!liga && naMao) useCanhaoStore.getState().largar()
  }
  return (
    <section className="lb-section lb-canhao-ficha">
      <Toggle label={R.CANHOES_DE_BORDO} checked={ligado} describedBy={id} onChange={trocarLigado} />
      <p className="lb-field__hint" id={id}>
        {R.DICA_DOS_CANHOES_DE_BORDO}
      </p>
      {ligado && (
        <>
          {naMao ? (
            <button type="button" className="lb-btn lb-btn--primary lb-canhao-ficha__pegar" onClick={() => useCanhaoStore.getState().largar()}>
              {R.LARGAR_O_CANHAO}
              <kbd className="lb-canhao-ficha__tecla">{R.TECLA_LARGAR}</kbd>
            </button>
          ) : (
            LADOS_DO_CASCO.map((lado) => {
              const livre = livreDoLado(token, grid, lado, (peca) => quemUsa.some((quem) => quem.peca === peca))
              return (
                <button key={lado} type="button" className="lb-btn lb-canhao-ficha__pegar" disabled={livre === null} onClick={() => livre !== null && useCanhaoStore.getState().pegar(livre.id)}>
                  {R.PEGAR_DO_LADO[lado]}
                </button>
              )
            })
          )}
          {quemUsa.flatMap(({ peca, nome }) =>
            daqui.has(peca)
              ? [
                  <div key={peca} className="lb-canhao-ficha__quem">
                    <span role="status">{R.comQuemABordo(nome)}</span>
                    <button type="button" className="lb-btn lb-btn--compact" aria-label={R.TIRAR_DO_CANHAO(nome)} onClick={() => useCanhaoStore.getState().tirar(peca)}>
                      {R.TIRAR}
                    </button>
                  </div>,
                ]
              : [],
          )}
          <details className="lb-ao-acionar__mais">
            <summary>Ajustes dos canhões</summary>
            <AjustesDoCanhao canhao={canhao} gravar={(novo, arrasto) => gravar(token.id, novo, arrasto)} />
          </details>
        </>
      )}
    </section>
  )
}
