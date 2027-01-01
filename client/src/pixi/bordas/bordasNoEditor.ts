import { Container } from 'pixi.js'
import { noOcioso } from '../../lib/noOcioso'
import type { Caixa } from '../../lib/texturas'
import { mapaDoPiso } from '../../lib/pisos'
import { contaDaImagem, contaDasBordas, osQueAindaTemBeira, type MapaDasBordas } from '../../regras/bordas/pecas'
import { semOsTirados } from '../../regras/bordas/semMato'
import { blocosDosTrilhos } from '../../regras/ferrovia/blocos'
import { useMapStore } from '../../stores/mapStore'
import type { MapData } from '../../types/map'
import type { BlocoDeBordas } from '../../types/mapa/bordas'
import type { BlocoDeTrilhos } from '../../types/mapa/ferrovia'
import { criarDesenhoDasBordas, type DesenhoDasBordas } from './desenhoDasBordas'

export interface BordasNoEditor {
  readonly camada: Container
  ajustarAVista: (vista: Caixa | null) => void
  /** As peças da imagem exportada, do mapa DELA (já sem segredo), com os desenhos prontos. `null` = nenhuma. Quem chama destrói. */
  pintarAParte: (map: MapData) => Promise<Container | null>
}

/** Quanto a conta pode gastar de cada vez: o mapa grande que abre é feito em pedaços, sem travar a tela. */
const FATIA_MS = 8
const FATIA_MINIMA_MS = 3
/** A página que não folga (um mapa pesado abrindo) dá uma fatia à conta de tanto em tanto. */
const PRAZO_DA_FATIA_MS = 250
/** A edição não espera tanto: o chão e as sombras do que o mestre acabou de mexer se pintam ao mesmo tempo, e a página quase não folga. */
const PRAZO_DA_EDICAO_MS = 32

/** Anda a conta em fatias, na folga da página, e entrega as peças no fim. `jaComeca`: a primeira fatia é agora. Devolve quem desiste. */
function andarEmFatias(conta: ReturnType<typeof contaDasBordas>, jaComeca: boolean, aoFim: (blocos: readonly BlocoDeBordas[]) => void): () => void {
  let desistir: (() => void) | null = null
  const prazo = jaComeca ? PRAZO_DA_EDICAO_MS : PRAZO_DA_FATIA_MS
  const andar = (sobra: number): void => {
    desistir = null
    const fim = performance.now() + Math.min(FATIA_MS, Math.max(FATIA_MINIMA_MS, sobra))
    for (;;) {
      const passo = conta.next()
      if (passo.done === true) {
        aoFim(passo.value)
        return
      }
      if (performance.now() < fim) continue
      desistir = noOcioso(andar, prazo)
      return
    }
  }
  if (jaComeca) andar(FATIA_MS)
  else desistir = noOcioso(andar, prazo)
  return () => desistir?.()
}

/** O que muda as peças. Objeto, carimbo e ficha ficam de fora: arrastar móvel não refaz o mato. */
function chaves(map: MapaDasBordas, piso: number): readonly unknown[] {
  return [map.id, map.width, map.height, map.grid, map.bordas, map.floor, map.texturas, map.regions, map.drawings, map.walls, map.aguas, map.stairs, map.penhascos, piso]
}

/** Os trilhos que tiram o mato de cima deles: os do piso em edição (`matoNoTrilho.ts`). */
function trilhosDoPiso(): readonly BlocoDeTrilhos[] {
  const { map, pisoAtivo } = useMapStore.getState()
  return map.trilhos === undefined ? [] : blocosDosTrilhos(mapaDoPiso(map, pisoAtivo).trilhos ?? [], map.grid, true)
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
  let desistir: (() => void) | null = null
  let contando = false
  let blocosNaTela: readonly BlocoDeBordas[] = []

  function mostrar(blocos: readonly BlocoDeBordas[], grid: number): void {
    camada.visible = true
    blocosNaTela = blocos
    const { map, pisoAtivo } = useMapStore.getState()
    const aMostra = semOsTirados(blocos, mapaDoPiso(map, pisoAtivo).semMato, grid)
    if (aMostra.length === 0) {
      desenho?.destruir()
      desenho = null
    } else {
      if (desenho === null) {
        desenho = criarDesenhoDasBordas()
        desenho.ajustarAVista(vista)
        camada.addChild(desenho.no)
      }
      desenho.atualizar(aMostra, grid, trilhosDoPiso())
    }
    el.dataset.bordas = String(desenho?.quantas() ?? 0)
  }

  /**
   * A edição aparece na hora. O mapa que ABRE espera a página folgar: o mato é enfeite, e feito junto com o resto ele
   * atrasava o chão e os telhados e segurava a tela a 30 quadros por segundo (24/12/2026).
   */
  function refazer(map: MapData, piso: number, abrindo: boolean): void {
    desistir?.()
    desistir = null
    const doPiso = mapaDoPiso(map, piso)
    // Até a conta do mapa que abre acabar, o mato que está na tela é o da cena de antes.
    if (abrindo) camada.visible = false
    else {
      // O mato do lugar que saiu dali some já: a conta do mapa inteiro acaba bem depois de as peças mudarem de canto.
      const ficam = osQueAindaTemBeira(doPiso, blocosNaTela)
      if (ficam !== blocosNaTela) mostrar(ficam, doPiso.grid)
    }
    contando = true
    desistir = andarEmFatias(contaDasBordas(doPiso), !abrindo, (blocos) => {
      contando = false
      mostrar(blocos, doPiso.grid)
    })
  }

  const inicial = useMapStore.getState()
  let naTela = inicial.map.id
  refazer(inicial.map, inicial.pisoAtivo, true)
  const parar = useMapStore.subscribe(
    (s) => chaves(s.map, s.pisoAtivo),
    () => {
      const { map, pisoAtivo } = useMapStore.getState()
      const outroMapa = map.id !== naTela
      naTela = map.id
      refazer(map, pisoAtivo, outroMapa)
    },
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  // O trilho e a borracha do mato não mudam a conta, só o que se desenha dela. Com uma conta em curso, ela mesma mostra no fim.
  const pararDoQueTapa = useMapStore.subscribe(
    (s) => [s.map.trilhos, s.map.semMato],
    () => {
      if (!contando && blocosNaTela.length > 0) mostrar(blocosNaTela, useMapStore.getState().map.grid)
    },
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  camada.on('destroyed', () => {
    parar()
    pararDoQueTapa()
    desistir?.()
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
      // Em fatias: a miniatura da cidade grande que abre segurava a tela por 9 segundos nesta conta.
      const todos = await new Promise<readonly BlocoDeBordas[]>((pronto) => {
        andarEmFatias(contaDaImagem(map), true, pronto)
      })
      const blocos = semOsTirados(todos, map.semMato, map.grid)
      if (blocos.length === 0) return null
      const daImagem = criarDesenhoDasBordas()
      daImagem.atualizar(blocos, map.grid, blocosDosTrilhos(map.trilhos ?? [], map.grid, false))
      // Quem chama destrói o nó, e com ele o uso do atlas.
      daImagem.no.on('destroyed', () => daImagem.destruir())
      await daImagem.pronto()
      return daImagem.no
    },
  }
}
