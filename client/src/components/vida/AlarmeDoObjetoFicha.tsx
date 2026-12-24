import { useId, useRef } from 'react'
import { alarmeDoMapa } from '../../lib/vida/alarmes'
import { ALARME_PADRAO, ALCANCE_DO_ALARME, alarmeLigado, alcanceDoAlarme, consertarCorda, cortarCorda, podeCortarACorda } from '../../regras/vida/alarme'
import { useMapStore } from '../../stores/mapStore'
import { useVidaStore } from '../../stores/vidaStore'
import type { Prop } from '../../types/map'
import { Toggle } from '../Toggle'
import { useAlarmeDaCenaAberta } from './AlarmeNoCartao'
import { PrecisaDaFurtividade } from './PrecisaDaFurtividade'
import * as A from './rotulosDoAlarme'

/**
 * "ESTE É UM ALARME" na ficha do objeto (R4.3): qualquer peça vira alarme, liga e desliga sem perder o alcance (salvo
 * no mapa, com Ctrl+Z). Ligado: até onde o toque se ouve, "Tocar agora" e a corda (cortar só com uma ficha de jogador a
 * 1,6 casa; consertar sempre). A corda é da sessão.
 */
export function AlarmeDoObjetoFicha({ prop }: { prop: Prop }) {
  const ids = useId()
  const chave = useRef<HTMLDivElement>(null)
  const darAlarmeAPeca = useMapStore((s) => s.darAlarmeAPeca)
  const alarme = useAlarmeDaCenaAberta()
  // A corda: re-desenha quando as fichas dos jogadores andam perto (a chave é só o sim/não).
  const podeCortar = useVidaStore((s) => {
    const map = useMapStore.getState().map
    const a = alarmeDoMapa(map, prop.id)
    return a !== null && podeCortarACorda(a.centro, map.tokens.filter((t) => s.fichasDosJogadores.has(t.id)), map.grid)
  })
  const ligado = alarmeLigado(prop)
  const alcance = alcanceDoAlarme(prop)
  const cortada = alarme.cortadas.includes(prop.id)
  const trocar = (liga: boolean) => {
    const { desligado: _d, ...ajustes } = prop.alarme ?? ALARME_PADRAO
    darAlarmeAPeca(prop.id, liga ? ajustes : { ...ajustes, desligado: true })
  }
  const mudarCorda = (cortar: boolean) => useVidaStore.getState().mudarOAlarme((a) => (cortar ? cortarCorda(a, prop.id) : consertarCorda(a, prop.id)))
  return (
    <section className="lb-section">
      <div ref={chave} className="lb-field">
        <Toggle label={A.ESTE_E_UM_ALARME} checked={ligado} describedBy={`${ids}-dica`} onChange={trocar} />
        <p className="lb-field__hint" id={`${ids}-dica`}>
          {A.DICA_DO_ALARME}
        </p>
        {ligado && <PrecisaDaFurtividade controle={chave}>{A.ALARME_SEM_FURTIVIDADE}</PrecisaDaFurtividade>}
      </div>
      {ligado && (
        <>
          <div className="lb-field">
            <div className="lb-section__row">
              <label className="lb-label" htmlFor={`${ids}-alcance`}>
                {A.ALCANCE_DO_TOQUE}
              </label>
              <span className="lb-num">{alcance} casas</span>
            </div>
            <input
              id={`${ids}-alcance`}
              className="lb-range"
              type="range"
              min={ALCANCE_DO_ALARME.min}
              max={ALCANCE_DO_ALARME.max}
              step={1}
              value={alcance}
              aria-valuetext={`${alcance} casas`}
              onChange={(event) => darAlarmeAPeca(prop.id, { alcance: Number(event.target.value) }, 'alcance')}
            />
          </div>
          <div className="lb-section__row">
            <button type="button" className="lb-btn lb-btn--ghost" disabled={cortada} onClick={() => useVidaStore.getState().tocarAlarme(prop.id)}>
              {A.TOCAR_AGORA}
            </button>
            {cortada ? (
              <button type="button" className="lb-btn lb-btn--ghost" onClick={() => mudarCorda(false)}>
                {A.CONSERTAR_A_CORDA}
              </button>
            ) : (
              <button type="button" className="lb-btn lb-btn--ghost" disabled={!podeCortar} aria-describedby={`${ids}-corda`} onClick={() => mudarCorda(true)}>
                {A.CORTAR_A_CORDA}
              </button>
            )}
          </div>
          <p className="lb-field__hint" id={`${ids}-corda`}>
            {cortada ? A.CORDA_CORTADA : A.CORTA_DE_PERTO}
          </p>
        </>
      )}
    </section>
  )
}
