import { useId } from 'react'
import { faltaVisualNovo } from '../../lib/mapaNovo'
import { useMapStore } from '../../stores/mapStore'
import { ligarVisualNovo } from '../../stores/visualNovo'
import './ligarVisualNovo.css'

/**
 * LIGAR O VISUAL NOVO (22/12/2026): o botão do mapa de antes, no topo da página Cena, e só enquanto faltar algum campo do
 * visual novo nesta cena (`lib/mapaNovo.ts`): desde 23/12/2026, só com "Visual novo em todos os mapas" desligado nas
 * Configurações do mapa. Só acrescenta o que falta: o que o mestre desligou continua desligado. Regra de jogo (custo do
 * terreno, efeito das condições) fica fora do botão, cada uma com a própria chave.
 */
export function LigarVisualNovo() {
  const dicaId = useId()
  const falta = useMapStore((state) => faltaVisualNovo(state.map))
  if (!falta) return null
  return (
    <div className="lb-field gr-paginas__visual-novo">
      <button type="button" className="lb-btn lb-btn--block" aria-describedby={dicaId} onClick={ligarVisualNovo}>
        Ligar o visual novo
      </button>
      <p id={dicaId} className="lb-field__hint">
        Sombras, luzes, bordas, telhados e fichas desta cena ganham o desenho novo. Os jogadores veem igual. Ctrl+Z desfaz.
      </p>
    </div>
  )
}
