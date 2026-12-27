import { useId, useState } from 'react'
import { OBJETO_VIRA_VEICULO_LIGADO } from '../../lib/veiculo/objetoViraVeiculoLigado'
import { pecaQueAnda } from '../../regras/veiculo/corpo'
import { podeTerVolante } from '../../regras/veiculo/conversao'
import { selectionSingle } from '../../lib/selectionModel'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import type { Prop, Token } from '../../types/map'
import '../TokenControls.css'
import './veiculo.css'

/** A ficha do bote, do carro e das outras peças que andam tem a seção "Veículo"? */
export const temVirarVeiculo = (prop: Prop): boolean => OBJETO_VIRA_VEICULO_LIGADO && podeTerVolante(prop)

/** O botão que converte e, quando não dá, o motivo embaixo dele. O clique que dá certo troca a ficha aberta. */
function BotaoDaConversao({ texto, ajuda, converter }: { texto: string; ajuda: string; converter: () => string | null }) {
  const id = useId()
  const [recusa, setRecusa] = useState<string | null>(null)
  return (
    <div className="lb-field">
      <button type="button" className="lb-btn lb-btn--block" aria-describedby={id} onClick={() => setRecusa(converter())}>
        {texto}
      </button>
      <span className="lb-label" id={id} role="status">
        {recusa ?? ajuda}
      </span>
    </div>
  )
}

/**
 * Vira, e a ficha nova já abre no cartão Veículo: os lugares e quem dirige são o que o mestre escolhe em seguida. Uma volta do
 * laço depois, porque a seleção nova faz o livro abrir a Ficha pelo começo (`mostrarODiaDela`, em `vida/soltarJeito.ts`).
 */
function virarEAbrir(propId: string): string | null {
  const recusa = useMapStore.getState().virarVeiculo(propId)
  const nova = recusa === null ? selectionSingle(useMapStore.getState().selection) : null
  if (nova?.kind === 'token') window.setTimeout(() => useLivroDoMestreStore.getState().abrirSubFicha(nova.id, 'veiculo'), 0)
  return recusa
}

/** "VIRAR VEÍCULO" (V3 dos veículos, 26/12/2026): o objeto do mapa vira uma ficha em que se sobe e se dirige. */
export function VirarVeiculo({ prop }: { prop: Prop }) {
  const lugares = pecaQueAnda(prop.mobilia)?.lugares ?? 0
  return (
    <BotaoDaConversao
      texto="Virar veículo"
      ajuda={`Cabem ${lugares} (dá para mudar). Quem joga sobe e dirige, e o desenho vira para onde anda. "Virar objeto de novo" desfaz.`}
      converter={() => virarEAbrir(prop.id)}
    />
  )
}

/** A volta, no cartão Veículo da ficha que nasceu de um objeto. */
export function VirarObjeto({ token }: { token: Token }) {
  return (
    <section className="lb-section">
      <BotaoDaConversao
        texto="Virar objeto de novo"
        ajuda="Volta a ser o objeto de antes, parado onde está. Quem vai a bordo desce, e o nome trocado nesta ficha não fica."
        converter={() => useMapStore.getState().virarObjeto(token.id)}
      />
    </section>
  )
}
