import { useId } from 'react'
import { definirVisualNovoSempre } from '../stores/visualNovo'
import { useVisualNovoSempre } from '../stores/visualNovoSempreStore'
import { Toggle } from './Toggle'

/**
 * VISUAL NOVO EM TODOS OS MAPAS (Configurações do mapa, pedido de 23/12/2026: "deixa o ligar visual novo como padrão sempre
 * ativado"). Vale para todo mapa, neste computador (`stores/visualNovoSempreStore.ts`), como o Andar novo. As chaves de
 * cada efeito continuam na página Cena.
 */
export function VisualNovoSempreControls() {
  const ligado = useVisualNovoSempre((state) => state.ligado)
  const explicacaoId = useId()
  return (
    <section className="lb-section">
      <h2 className="lb-eyebrow">Visual novo</h2>
      <div className="lb-field">
        <Toggle label="Visual novo em todos os mapas" checked={ligado} onChange={definirVisualNovoSempre} describedBy={explicacaoId} />
        <p id={explicacaoId} className="lb-field__hint">
          {ligado
            ? 'Todo mapa abre com sombras, luzes, bordas, telhados e fichas do desenho novo, para você e para os jogadores. O que você desligar numa cena continua desligado.'
            : 'Vale para os mapas que você abrir daqui em diante: eles abrem como foram salvos, e cada cena tem o botão “Ligar o visual novo”.'}
        </p>
      </div>
    </section>
  )
}
