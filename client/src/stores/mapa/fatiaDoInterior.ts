/**
 * Fatia da store do mapa: os INTERIORES PRONTOS (Cidade viva, parte 4, I3). O mestre escolhe um modelo e a sala se
 * enche; "Outro" sorteia outro arranjo; trocar de modelo na mesma escolha refaz. Tudo isso é UM passo do Ctrl+Z: cada
 * clique passa pelo `withHistory` com a mesma `typingKey` da escolha (`interior:<sala>:<vez>`), o molde do
 * `setRoomLabelStyle` (`fatiaDasSalasEPinos.ts`). A regra é `regras/interior/aplicar.ts` (pura); a escolha aberta
 * (a vez, os móveis do último clique) é estado da tela, que os passa a cada pedido.
 */
import { avisarCamadaOculta, avisarCamadaTravada } from '../../lib/avisoCamadaTravada'
import { isLayerLocked, isLayerVisible } from '../../lib/layers'
import { mobiliarSala, type PedidoDoInterior, type ResultadoDoInterior } from '../../regras/interior/aplicar'
import type { LayerId } from '../../types/map'
import type { ContextoDaStore } from './contexto'

/** O que a tela recebe de cada sala mobiliada (o mapa fica na store). */
export type ResultadoDaEscolha = Omit<ResultadoDoInterior, 'map'>

export interface AcoesDoInterior {
  /**
   * Mobilia a sala com o modelo (ou sorteia outro arranjo, no `outro`). `chave` é a `typingKey` da escolha: o clique
   * seguinte com a mesma chave emenda no mesmo passo do Ctrl+Z. `null` = a camada Objetos recusou (travada ou oculta).
   */
  mobiliarSala: (pedido: PedidoDoInterior, chave: string) => ResultadoDaEscolha | null
  /** "Mobiliar a casa" e "Mobiliar todos os pisos": um cômodo por pedido, todos num passo só do Ctrl+Z. */
  mobiliarComodos: (pedidos: readonly PedidoDoInterior[], chave: string) => ResultadoDaEscolha[] | null
}

/** Onde os móveis nascem: a camada dos objetos, a mesma do móvel posto à mão (`stores/mobiliaNoPonto.ts`). */
const CAMADA_DO_MOVEL: LayerId = 'objetos'

const novoId = (): string => crypto.randomUUID()

function semMapa(resultado: ResultadoDoInterior): ResultadoDaEscolha {
  const { map: _mapa, ...resto } = resultado
  return resto
}

export function criarFatiaDoInterior(ctx: ContextoDaStore) {
  /** Travada, o móvel nasceria fora do alcance do Selecionar; oculta, invisível. O aviso traz o botão que libera. */
  const camadaRecusa = (): boolean => {
    const { map } = ctx.get()
    if (isLayerLocked(map.lockedLayers, CAMADA_DO_MOVEL)) {
      avisarCamadaTravada(CAMADA_DO_MOVEL)
      return true
    }
    if (!isLayerVisible(map.hiddenLayers, CAMADA_DO_MOVEL)) {
      avisarCamadaOculta(CAMADA_DO_MOVEL)
      return true
    }
    return false
  }

  /** Um cômodo: o resultado entra no passo da `chave`, com os móveis no piso da sala (não no piso em edição). */
  const umComodo = (pedido: PedidoDoInterior, chave: string): ResultadoDaEscolha => {
    const resultado = mobiliarSala(ctx.get().map, pedido, novoId)
    if (resultado.map !== ctx.get().map) ctx.withHistory(() => resultado.map, chave, resultado.piso)
    return semMapa(resultado)
  }

  /** O que saiu do mapa sai da seleção: o Delete seguinte não apagaria o que o mestre já não vê. */
  const limparSelecao = (): void => {
    const { map, selection, setSelection } = ctx.get()
    const existe = new Set(map.props.map((p) => p.id))
    const fica = selection.filter((item) => item.kind !== 'prop' || existe.has(item.id))
    if (fica.length !== selection.length) setSelection(fica)
  }

  return {
    mobiliarSala: (pedido: PedidoDoInterior, chave: string) => {
      if (camadaRecusa()) return null
      const resultado = umComodo(pedido, chave)
      limparSelecao()
      return resultado
    },
    mobiliarComodos: (pedidos: readonly PedidoDoInterior[], chave: string) => {
      if (camadaRecusa()) return null
      // Cada cômodo é um `withHistory` com a mesma chave: o primeiro abre o passo, os outros emendam nele, cada um
      // com o piso da sua sala (um `withHistory` só poria todos os móveis num piso).
      const resultados = pedidos.map((pedido) => umComodo(pedido, chave))
      limparSelecao()
      return resultados
    },
  } satisfies AcoesDoInterior
}
