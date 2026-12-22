import { Container } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { mapaDoPiso } from '../../lib/pisos'
import { contaDasBordas, pecasDasBordas, type MapaDasBordas } from '../../regras/bordas/pecas'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { BlocoDeBordas } from '../../types/mapa/bordas'
import { criarDesenhoDasBordas, type DesenhoDasBordas } from './desenhoDasBordas'

export interface BordasNoEditor {
  readonly camada: Container
  ajustarAVista: (vista: Caixa | null) => void
  /** As peças da imagem exportada, do mapa DELA (já sem segredo), com os desenhos prontos. `null` = nenhuma. Quem chama destrói. */
  pintarAParte: (map: MapData) => Promise<Container | null>
}

/** Quanto a conta pode gastar de cada vez: o mapa grande que abre é feito em pedaços, sem travar a tela. */
const FATIA_MS = 8

/** O que muda as peças. Objeto, carimbo e ficha ficam de fora: arrastar móvel não refaz o mato. */
function chaves(map: MapaDasBordas, piso: number): readonly unknown[] {
  return [map.id, map.width, map.height, map.grid, map.bordas, map.floor, map.texturas, map.regions, map.drawings, map.walls, map.aguas, map.stairs, map.penhascos, piso]
}

/**
 * BORDAS VIVAS NO EDITOR (22/12/2026, itens 6 e 7): o capim, a pedra e a sujeira que nascem na beira e no pé da parede.
 * Assina a store sozinho e se desliga quando a camada é destruída.
 */
export function criarBordasNoEditor({ el }: { el: HTMLElement }): BordasNoEditor {
  const camada = new Container()
  camada.label = 'bordasDoMapa'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  // O atlas só abre quando há o que desenhar: o mapa sem bordas não paga a memória dele.
  let desenho: DesenhoDasBordas | null = null
  let vista: Caixa | null = null
  let relogio: ReturnType<typeof setTimeout> | null = null

  function mostrar(blocos: readonly BlocoDeBordas[], grid: number): void {
    if (blocos.length === 0) {
      desenho?.destruir()
      desenho = null
    } else {
      if (desenho === null) {
        desenho = criarDesenhoDasBordas()
        desenho.ajustarAVista(vista)
        camada.addChild(desenho.no)
      }
      desenho.atualizar(blocos, grid)
    }
    el.dataset.bordas = String(desenho?.quantas() ?? 0)
  }

  function refazer(map: MapData, piso: number): void {
    if (relogio !== null) clearTimeout(relogio)
    relogio = null
    const doPiso = mapaDoPiso(map, piso)
    const conta = contaDasBordas(doPiso)
    const andar = (): void => {
      relogio = null
      const fim = performance.now() + FATIA_MS
      for (;;) {
        const passo = conta.next()
        if (passo.done === true) {
          mostrar(passo.value, doPiso.grid)
          return
        }
        if (performance.now() < fim) continue
        relogio = setTimeout(andar, 0)
        return
      }
    }
    andar()
  }

  const inicial = useMapStore.getState()
  refazer(inicial.map, inicial.pisoAtivo)
  const parar = useMapStore.subscribe(
    (s) => chaves(s.map, s.pisoAtivo),
    () => {
      const { map, pisoAtivo } = useMapStore.getState()
      refazer(map, pisoAtivo)
    },
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  camada.on('destroyed', () => {
    parar()
    if (relogio !== null) clearTimeout(relogio)
    desenho?.destruir()
    desenho = null
  })

  return {
    camada,
    ajustarAVista(nova) {
      vista = nova
      desenho?.ajustarAVista(nova)
    },
    async pintarAParte(map) {
      const blocos = pecasDasBordas(map)
      if (blocos.length === 0) return null
      const daImagem = criarDesenhoDasBordas()
      daImagem.atualizar(blocos, map.grid)
      // Quem chama destrói o nó, e com ele o uso do atlas.
      daImagem.no.on('destroyed', () => daImagem.destruir())
      await daImagem.pronto()
      return daImagem.no
    },
  }
}
