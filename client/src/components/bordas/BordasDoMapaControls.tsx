import { useId } from 'react'
import { bordasNovas } from '../../regras/bordas/limites'
import { useMapStore } from '../../stores/mapStore'
import { Toggle } from '../Toggle'
import { BorrachaDoMato } from './BorrachaDoMato'
import './bordas.css'

const TEXTOS = {
  titulo: 'Bordas vivas',
  beira: 'Mato na beira de trilha e água',
  ligada: 'Capim, pedras e folhas nascem sozinhos na beira, e os jogadores veem igual.',
  desligada: 'Desligado, a beira de toda trilha e de toda água fica limpa. O que você escolheu em cada uma fica guardado.',
  // Sem ligação com a chave, a frase fica à vista em vez de virar balão (`lib/dicaDoPainel.ts`).
  onde: 'A força e o que nasce ficam na ficha de cada água e de cada trilha. Os da trilha pintada, na ferramenta Texturas.',
} as const

/**
 * A ficha "Bordas vivas" da página Cena (22/12/2026, itens 6 a 9): só a chave geral. Os ajustes moram na ficha de cada água e
 * de cada trilha (`MatoDaBeiraControls`, 24/12/2026). Desligar guarda os números. Traz a própria moldura.
 */
export function BordasDoMapaControls() {
  const beira = useMapStore((s) => s.map.bordas?.beira) ?? bordasNovas().beira
  const ligada = useMapStore((s) => s.map.bordas?.beira?.ligado === true)
  const definirBordas = useMapStore((s) => s.definirBordas)
  const sobreId = useId()
  if (beira === undefined) return null
  return (
    <div className="lb-field bv-ficha" data-bordas-do-mapa="">
      <h2 className="lb-eyebrow">{TEXTOS.titulo}</h2>
      <Toggle label={TEXTOS.beira} checked={ligada} describedBy={sobreId} onChange={(liga) => definirBordas({ beira: { ...beira, ligado: liga } })} />
      <p id={sobreId} className="lb-field__hint">
        {ligada ? TEXTOS.ligada : TEXTOS.desligada}
      </p>
      <p className="lb-field__hint">{TEXTOS.onde}</p>
      {ligada && <BorrachaDoMato />}
    </div>
  )
}
