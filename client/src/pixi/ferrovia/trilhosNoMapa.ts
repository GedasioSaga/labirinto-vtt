import { Container } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { mapaDoPiso } from '../../lib/pisos'
import { blocosDosTrilhos } from '../../regras/ferrovia/blocos'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Trilho } from '../../types/map'
import { criarDesenhoDosTrilhos, type DesenhoDosTrilhos } from './desenhoDosTrilhos'

export interface TrilhosNoMapa {
  readonly camada: Container
  ajustarAVista: (vista: Caixa | null) => void
  /** Mostra estas linhas no lugar das do mapa, no meio de um arrasto; `null` volta às do mapa. */
  prever: (trilhos: readonly Trilho[] | null) => void
}

/** OS TRILHOS NO EDITOR (28/12/2026): os do piso em edição, com o túnel tracejado. Assina a store sozinho e se desliga com a camada. */
export function criarTrilhosNoMapa({ el }: { el: HTMLElement }): TrilhosNoMapa {
  const camada = new Container()
  camada.label = 'trilhosDoMapa'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  // As pinturas só nascem quando a cena tem trilho: a que não tem não paga a memória delas.
  let desenho: DesenhoDosTrilhos | null = null
  let vista: Caixa | null = null
  let previa: readonly Trilho[] | null = null

  function refazer(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    const trilhos = previa?.filter((t) => (t.piso ?? 0) === pisoAtivo) ?? (map.trilhos === undefined ? [] : (mapaDoPiso(map, pisoAtivo).trilhos ?? []))
    if (trilhos.length === 0) {
      desenho?.destruir()
      desenho = null
    } else {
      if (desenho === null) {
        desenho = criarDesenhoDosTrilhos()
        desenho.ajustarAVista(vista)
        camada.addChild(desenho.no)
      }
      desenho.atualizar(blocosDosTrilhos(trilhos, map.grid, true), map.grid)
    }
    el.dataset.trilhos = String(desenho?.quantos() ?? 0)
  }

  refazer()
  const parar = useMapStore.subscribe(
    (s) => [s.map.trilhos, s.map.grid, s.pisoAtivo] as const,
    refazer,
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  camada.on('destroyed', () => {
    parar()
    desenho?.destruir()
    desenho = null
  })

  return {
    camada,
    ajustarAVista(nova) {
      vista = nova
      desenho?.ajustarAVista(nova)
    },
    prever(trilhos) {
      previa = trilhos
      refazer()
    },
  }
}

/** Os trilhos à parte (a imagem exportada, o andar de baixo), de um mapa já de um piso só e sem segredo. `null` = nenhum. Quem chama destrói. */
export function trilhosAParte({ trilhos, grid }: Pick<MapData, 'trilhos' | 'grid'>): Container | null {
  if (trilhos === undefined || trilhos.length === 0) return null
  const desenho = criarDesenhoDosTrilhos()
  desenho.atualizar(blocosDosTrilhos(trilhos, grid, false), grid)
  // Quem chama destrói o nó, e com ele o uso das pinturas.
  desenho.no.on('destroyed', () => desenho.destruir())
  return desenho.no
}
