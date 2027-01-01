import { FEATURES } from '../../lib/features'
import { normalizarParaBusca } from '../../lib/buscaNoLivro'
import { useMapStore } from '../../stores/mapStore'
import { BairroIcon } from '../icons'
import { TOOL_LABELS } from '../labels'

/** O que alguém digita quando quer fazer uma cidade. */
const PALAVRAS = ['cidade', 'bairro', 'vila', 'casas', 'imperio', 'capital', 'costeira', 'arquipelago', 'murada', 'muralha', 'ruas'] as const
const MENOR_BUSCA = 3

export function procuraACidade(digitado: string): boolean {
  const busca = normalizarParaBusca(digitado)
  return busca.length >= MENOR_BUSCA && PALAVRAS.some((p) => p.startsWith(busca) || busca.split(' ').includes(p))
}

/** "Procurar" acha a ferramenta também: ela não está no mapa, e a lista de objetos só diria que não há nenhum. */
export function CidadeNaBusca({ digitado }: { readonly digitado: string }) {
  if (!FEATURES.bairro || !procuraACidade(digitado)) return null
  return (
    <button type="button" className="lb-objetos__item" onClick={() => useMapStore.getState().setActiveTool('construtor')}>
      <BairroIcon size={16} />
      <span className="lb-objetos__nome">{`Ferramenta ${TOOL_LABELS.construtor}`}</span>
      <span className="lb-objetos__detalhe">Fazer uma cidade neste mapa</span>
    </button>
  )
}
