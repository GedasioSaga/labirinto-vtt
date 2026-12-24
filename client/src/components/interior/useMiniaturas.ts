import { useEffect, useRef, useState } from 'react'
import { chaveDeQuemEsta } from '../../regras/interior/emPeNaSala'
import type { PedidoDoInterior } from '../../regras/interior/aplicar'
import type { OpcoesDaFaixa } from '../../regras/interior/faixaLivre'
import { useMapStore } from '../../stores/mapStore'
import { desenhoDaMiniatura, faixaDaSala, type DesenhoDaMiniatura, type FaixaDaSala } from './desenhoDaMiniatura'

/*
 * AS MINIATURAS SAEM UMA POR QUADRO OCIOSO (PARTE-4, "Rede, segredo e desempenho"): cada miniatura é um arranjo
 * inteiro (até 50 ms numa sala de 20x20). Calcular os 12 modelos e as versões de uma vez travaria o painel; a fila roda uma por
 * `requestIdleCallback` e entrega cada uma assim que fica pronta. Mudou a sala, a vez ou um ajuste: a fila recomeça, e o
 * desenho de antes fica na tela até o novo chegar (o cartão não pisca vazio).
 */

/** Espera máxima de cada passo da fila: com o app ocupado, a miniatura sai mesmo assim depois disto. */
const PRAZO_DO_OCIOSO_MS = 600
/** Sem `requestIdleCallback` (teste, navegador antigo): um passo por quadro. */
const UM_QUADRO_MS = 16

export type Alca = { readonly tipo: 'ocioso'; readonly id: number } | { readonly tipo: 'tempo'; readonly id: ReturnType<typeof setTimeout> }

export function quandoOcioso(fazer: () => void): Alca {
  if (typeof window !== 'undefined' && typeof window.requestIdleCallback === 'function') {
    return { tipo: 'ocioso', id: window.requestIdleCallback(fazer, { timeout: PRAZO_DO_OCIOSO_MS }) }
  }
  return { tipo: 'tempo', id: setTimeout(fazer, UM_QUADRO_MS) }
}

export function cancelar(alca: Alca): void {
  if (alca.tipo === 'ocioso') window.cancelIdleCallback(alca.id)
  else clearTimeout(alca.id)
}

/** Uma miniatura a calcular: o id do cartão (o modelo, ou o modelo e a versão) e o clique que ele faria. */
export interface ItemDaMiniatura {
  readonly id: string
  readonly pedido: PedidoDoInterior
}

export interface Miniaturas {
  /** O desenho de cada cartão pelo id do item; o que ainda não saiu da fila falta. */
  readonly desenhos: ReadonlyMap<string, DesenhoDaMiniatura>
  readonly faixa: FaixaDaSala | null
}

/**
 * Os desenhos dos `itens` (um por cartão, na ordem da fila: quem vem primeiro sai primeiro), calculados fora do
 * caminho do clique. `chave` diz quando a fila recomeça: tudo o que muda um pedido (modo, vez, ajustes, modelos,
 * versões) tem de estar nela. O mapa entra pelas referências da sala (objetos, salas, paredes, grade) e por quem está
 * de pé nela: a ficha que anda fora da sala não recomeça nada.
 */
export function useMiniaturas(salaId: string, itens: readonly ItemDaMiniatura[], faixa: OpcoesDaFaixa, chave: string): Miniaturas {
  const props = useMapStore((s) => s.map.props)
  const regions = useMapStore((s) => s.map.regions)
  const walls = useMapStore((s) => s.map.walls)
  const grid = useMapStore((s) => s.map.grid)
  const emPe = useMapStore((s) => chaveDeQuemEsta(s.map, salaId))
  const [desenhos, setDesenhos] = useState<ReadonlyMap<string, DesenhoDaMiniatura>>(() => new Map())
  const [faixaDesenhada, setFaixaDesenhada] = useState<FaixaDaSala | null>(null)
  // A fila lê os itens e a faixa da hora em que roda; quem diz quando recomeçar é a `chave`.
  const itensAgora = useRef(itens)
  itensAgora.current = itens
  const faixaAgora = useRef(faixa)
  faixaAgora.current = faixa

  useEffect(() => {
    let viva = true
    let alca: Alca | null = null
    const fila = [...itensAgora.current]
    // O primeiro passo é a faixa livre (a mesma em todo cartão); depois, um cartão por passo.
    let faixaFeita = false
    const passo = (): void => {
      alca = null
      if (!viva) return
      const { map } = useMapStore.getState()
      if (!faixaFeita) {
        faixaFeita = true
        // Os do clique anterior saem pelo filtro do clique (`tirarOsSoltos`): o mantido continua ocupando casas.
        const primeiro = fila[0]?.pedido
        setFaixaDesenhada(faixaDaSala(map, salaId, faixaAgora.current, primeiro?.tirarAntes, primeiro?.fora))
      } else {
        const item = fila.shift()
        if (item === undefined) return
        const desenho = desenhoDaMiniatura(map, item.pedido)
        setDesenhos((antes) => new Map(antes).set(item.id, desenho))
      }
      if (fila.length > 0) alca = quandoOcioso(passo)
    }
    alca = quandoOcioso(passo)
    return () => {
      viva = false
      if (alca !== null) cancelar(alca)
    }
  }, [salaId, chave, props, regions, walls, grid, emPe])

  return { desenhos, faixa: faixaDesenhada }
}
