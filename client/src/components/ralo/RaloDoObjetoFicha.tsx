import { useId } from 'react'
import { GAS_TODOS, RALO_ALCANCE, raloPadrao } from '../../regras/ralo'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { Toggle } from '../Toggle'
import { MovidaPor } from '../aoAcionar/MovidaPor'
import * as R from './rotulosDoRalo'

/** O valor do "Qual gás" quando o gás escolhido foi apagado da cena (o ralo não suga nada até o mestre trocar). */
const GAS_QUE_SUMIU = '__sumiu__'

/**
 * O RALO QUE SUGA O GÁS na ficha do objeto (21/12/2026; regra em `regras/ralo.ts`, plano
 * `docs/planos/ralo-que-suga/PLANO.md` §3): "Suga gás", "Sugar agora" ou "Parar", o alcance, qual gás, a parede da
 * sala e quem o move. Cada troca é um passo do Ctrl+Z (`stores/mapa/fatiaDoRalo.ts`); o arrasto do alcance, um só.
 * Nada anima aqui: é controle de mesa, usado toda hora.
 */
export function RaloDoObjetoFicha({ prop }: { prop: Prop }) {
  const ids = useId()
  const mudarRalo = useMapStore((s) => s.mudarRalo)
  const ligarRalo = useMapStore((s) => s.ligarRalo)
  const gases = useMapStore((s) => s.map.gas?.gases)
  const ralo = prop.ralo ?? raloPadrao()
  const sugando = ralo.sugando === true
  const lista = gases ?? []
  const escolhido = lista.find((g) => g.id === ralo.gas)
  const valorDoGas = ralo.gas === GAS_TODOS ? GAS_TODOS : escolhido === undefined ? GAS_QUE_SUMIU : escolhido.id
  return (
    <section className="lb-section">
      <MovidaPor alvo={{ tipo: 'objeto', id: prop.id }} />
      <Toggle label={R.SUGA_GAS} checked={ralo.ligado} describedBy={`${ids}-suga`} onChange={(ligado) => mudarRalo(prop.id, { ligado })} />
      <p className="lb-field__hint" id={`${ids}-suga`}>
        {R.DICA_DO_SUGA}
      </p>
      {ralo.ligado && (
        <>
          <div className="lb-field">
            <button type="button" className="lb-btn lb-btn--primary" aria-pressed={sugando} aria-describedby={`${ids}-sugar`} onClick={() => ligarRalo(prop.id, !sugando)}>
              {sugando ? R.PARAR : R.SUGAR_AGORA}
            </button>
            <p className="lb-field__hint" id={`${ids}-sugar`}>
              {R.DICA_DO_SUGAR}
            </p>
          </div>
          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={`${ids}-alcance`}>
                {R.ALCANCE}
              </label>
              <span className="lb-num">{R.casas(ralo.alcance)}</span>
            </div>
            <input
              id={`${ids}-alcance`}
              className="lb-range"
              type="range"
              min={RALO_ALCANCE.minimo}
              max={RALO_ALCANCE.maximo}
              step={1}
              value={ralo.alcance}
              aria-valuetext={R.casas(ralo.alcance)}
              onChange={(event) => mudarRalo(prop.id, { alcance: Number(event.target.value) }, 'alcance')}
            />
          </div>
          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={`${ids}-gas`}>
                {R.QUAL_GAS}
              </label>
              {escolhido !== undefined && (
                <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" focusable="false">
                  <circle cx="7" cy="7" r="5.5" fill={escolhido.cor} stroke="currentColor" strokeWidth="1" strokeOpacity="0.45" />
                </svg>
              )}
            </div>
            <select id={`${ids}-gas`} className="lb-input" value={valorDoGas} onChange={(event) => {
                if (event.target.value !== GAS_QUE_SUMIU) mudarRalo(prop.id, { gas: event.target.value })
              }}>
              <option value={GAS_TODOS}>{R.TODOS_PERTO}</option>
              {lista.map((g, i) => (
                <option key={g.id} value={g.id}>
                  {R.nomeDoGasNaFicha(i, lista.length)}
                </option>
              ))}
              {valorDoGas === GAS_QUE_SUMIU && (
                <option value={GAS_QUE_SUMIU} disabled>
                  {R.GAS_QUE_SUMIU}
                </option>
              )}
            </select>
            {lista.length === 0 && <p className="lb-field__hint">{R.SEM_GAS_NA_CENA}</p>}
          </div>
          <Toggle label={R.PARA_NA_PAREDE} checked={ralo.paraNaParede} describedBy={`${ids}-parede`} onChange={(paraNaParede) => mudarRalo(prop.id, { paraNaParede })} />
          <p className="lb-field__hint" id={`${ids}-parede`}>
            {R.DICA_DA_PAREDE}
          </p>
        </>
      )}
    </section>
  )
}
