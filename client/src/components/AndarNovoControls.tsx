import { useId } from 'react'
import { ROTULO_TRAZER_PAREDES, useAndarNovoStore } from '../stores/andarNovoStore'
import { Toggle } from './Toggle'

/**
 * ANDAR NOVO (Configurações do mapa, pedido de 07/12/2026: "da para desligar
 * nas configurações"): o padrão de "Trazer as paredes do prédio", com que a
 * escolha do botão "Criar andar" da escada nasce. Vale para todo mapa, neste
 * computador (`stores/andarNovoStore.ts`), como o Sistema de RPG vale para a mesa.
 */
export function AndarNovoControls() {
  const ligado = useAndarNovoStore((state) => state.trazerParedes)
  const definir = useAndarNovoStore((state) => state.definir)
  const explicacaoId = useId()
  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Andar novo</h2>
      <div className="lb-field">
        <Toggle label={ROTULO_TRAZER_PAREDES} checked={ligado} onChange={definir} describedBy={explicacaoId} />
        <p id={explicacaoId} className="lb-field__hint">
          Como a escolha do botão “Criar andar” da escada nasce. A grade do andar novo vem igual à do andar de onde a escada sai.
        </p>
      </div>
    </section>
  )
}
