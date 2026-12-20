import { useId } from 'react'
import { comportaFechada, CORTE_PADRAO, cortaAAgua, SEGUNDOS_DA_COMPORTA, segundosDoCorte } from '../../lib/agua/comporta'
import { useMapStore } from '../../stores/mapStore'
import type { Prop } from '../../types/map'
import { Toggle } from '../Toggle'
import { MovidaPor } from '../aoAcionar/MovidaPor'

/**
 * A COMPORTA na ficha do objeto (pedido de 14/12/2026, `lib/agua/comporta.ts`): abrir e fechar (a versão do desenho,
 * por `trocarComporta`; é o ÚNICO controle disso na ficha: o seletor genérico de Versão não aparece na comporta,
 * `MobiliaControls.tsx`) e o "Corta a água", ligado com os segundos que o canal leva para esvaziar. Só o mestre
 * mexe: o jogador vê o rio secar ou encher.
 */
export function ComportaDoObjetoFicha({ prop }: { prop: Prop }) {
  const trocarComporta = useMapStore((state) => state.trocarComporta)
  const setPropCortaAgua = useMapStore((state) => state.setPropCortaAgua)
  const ids = useId()
  const fechada = comportaFechada(prop)
  const corta = cortaAAgua(prop)
  const segundos = segundosDoCorte(prop.cortaAgua)
  const trocarCorte = (liga: boolean) => {
    const { desligado: _desligado, ...ajustes } = prop.cortaAgua ?? CORTE_PADRAO
    setPropCortaAgua(prop.id, liga ? ajustes : { ...ajustes, desligado: true })
  }
  const mostra = `${String(segundos).replace('.', ',')} s`
  return (
    <section className="lb-section">
      {/* Fatia d2 da automação: quem move esta comporta, com o clique que leva até a alavanca. */}
      <MovidaPor alvo={{ tipo: 'objeto', id: prop.id }} />
      <div className="lb-field">
        <span className="lb-label" id={`${ids}-estado`}>
          Comporta
        </span>
        <div className="lb-seg" role="radiogroup" aria-labelledby={`${ids}-estado`}>
          {([
            ['aberta', 'Aberta', !fechada],
            ['fechada', 'Fechada', fechada],
          ] as const).map(([versao, nome, marcada]) => (
            <button key={versao} type="button" role="radio" aria-checked={marcada} className="lb-seg__option" onClick={() => trocarComporta(prop.id, versao)}>
              {nome}
            </button>
          ))}
        </div>
      </div>
      <Toggle label="Corta a água" checked={corta} describedBy={`${ids}-corta`} onChange={trocarCorte} />
      <p className="lb-field__hint" id={`${ids}-corta`}>
        Fechada sobre um rio, o rio seca dela até a foz e dá para andar no leito. Abriu, a água volta.
      </p>
      {/* Volta 4 do conselho (14/12/2026): o desenho diz fechada, e o rio corre. Aviso no fluxo, não balão. */}
      {fechada && !corta && (
        <p className="lb-field__hint lb-field__hint--fixa" role="status">
          Fechada, mas a água passa: ligue “Corta a água” para secar o rio.
        </p>
      )}
      {corta && (
        <div className="lb-field">
          <div className="lb-section__row">
            <label className="lb-label" htmlFor={`${ids}-segundos`}>
              Esvazia em
            </label>
            <span className="lb-num">{mostra}</span>
          </div>
          <input
            id={`${ids}-segundos`}
            className="lb-range"
            type="range"
            min={SEGUNDOS_DA_COMPORTA.min}
            max={SEGUNDOS_DA_COMPORTA.max}
            step={0.5}
            value={segundos}
            aria-valuetext={mostra}
            onChange={(event) => setPropCortaAgua(prop.id, { segundos: Number(event.target.value) }, 'segundos')}
          />
        </div>
      )}
    </section>
  )
}

/** O resumo da seção fechada: aberta ou fechada, e se corta a água. */
export function resumoDaComporta(prop: Prop): string {
  const estado = comportaFechada(prop) ? 'Fechada' : 'Aberta'
  return cortaAAgua(prop) ? `${estado}, corta a água` : estado
}
