import { AlphaFilter, Container } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { mapaDoPiso } from '../../lib/pisos'
import { blocosDosTrilhos } from '../../regras/ferrovia/blocos'
import { useFerramentaDosTrilhos } from '../../stores/ferramentaDosTrilhos'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, TipoDoTrilho, Trilho } from '../../types/map'
import { SECRET_ITEM_ALPHA } from '../constants'
import { aquecerPinturas } from './atlasDosTrilhos'
import { criarEstacoesDoMapa } from './desenhoDasEstacoes'
import { criarDesenhoDosTrilhos, type DesenhoDosTrilhos } from './desenhoDosTrilhos'

export interface TrilhosNoMapa {
  readonly camada: Container
  ajustarAVista: (vista: Caixa | null) => void
  /** Mostra estas linhas no lugar das do mapa, no meio de um arrasto; `null` volta às do mapa. */
  prever: (trilhos: readonly Trilho[] | null) => void
}

interface LinhasDesenhadas {
  readonly no: Container
  atualizar: (trilhos: readonly Trilho[], grid: number) => void
  ajustarAVista: (vista: Caixa | null) => void
  quantos: () => number
  destruir: () => void
}

/**
 * As linhas que os jogadores veem e, por baixo, as ocultas a 50%, como o objeto e a escada ocultos. Cada grupo é desenhado sem saber do
 * outro: o desvio que sai para uma oculta mostra os dormentes que a jogadora vê. `tunel`: o tracejado do que passa por baixo do morro.
 */
function desenharAsLinhas(tunel: boolean): LinhasDesenhadas {
  const no = new Container()
  no.label = 'trilhos-linhas'
  const aVista = criarDesenhoDosTrilhos()
  no.addChild(aVista.no)
  let vista: Caixa | null = null
  let ocultas: { desenho: DesenhoDosTrilhos; camada: Container; filtro: AlphaFilter } | null = null

  function esconder(): void {
    if (ocultas === null) return
    const { desenho, camada, filtro } = ocultas
    ocultas = null
    desenho.destruir()
    if (!camada.destroyed) camada.destroy()
    filtro.destroy()
  }

  function mostrarOcultas(): DesenhoDosTrilhos {
    if (ocultas !== null) return ocultas.desenho
    const desenho = criarDesenhoDosTrilhos()
    desenho.ajustarAVista(vista)
    // O filtro, e não o `alpha`: brita, dormente e aço são camadas, e a opacidade em cada uma somaria até quase não clarear.
    const filtro = new AlphaFilter({ alpha: SECRET_ITEM_ALPHA, resolution: 'inherit' })
    const camada = new Container({ label: 'trilhos-ocultos' })
    camada.filters = [filtro]
    camada.addChild(desenho.no)
    no.addChildAt(camada, 0)
    ocultas = { desenho, camada, filtro }
    return desenho
  }

  return {
    no,
    atualizar(trilhos, grid) {
      const temOculta = trilhos.some((t) => t.secret === true)
      // Sem oculta, a mesma lista de sempre: as contas das linhas são guardadas por ela.
      aVista.atualizar(blocosDosTrilhos(temOculta ? trilhos.filter((t) => t.secret !== true) : trilhos, grid, tunel), grid)
      if (!temOculta) esconder()
      else mostrarOcultas().atualizar(blocosDosTrilhos(trilhos.filter((t) => t.secret === true), grid, tunel), grid)
    },
    ajustarAVista(nova) {
      vista = nova
      aVista.ajustarAVista(nova)
      ocultas?.desenho.ajustarAVista(nova)
    },
    quantos: () => aVista.quantos() + (ocultas?.desenho.quantos() ?? 0),
    destruir() {
      esconder()
      aVista.destruir()
      if (!no.destroyed) no.destroy()
    },
  }
}

/** OS TRILHOS NO EDITOR (28/12/2026): os do piso em edição, com o túnel tracejado. Assina a store sozinho e se desliga com a camada. */
export function criarTrilhosNoMapa({ el }: { el: HTMLElement }): TrilhosNoMapa {
  const camada = new Container()
  camada.label = 'trilhosDoMapa'
  camada.eventMode = 'none'
  camada.interactiveChildren = false
  // As pinturas só nascem quando a cena tem trilho: a que não tem não paga a memória delas.
  let desenho: LinhasDesenhadas | null = null
  // As plataformas ficam debaixo das linhas: uma que cruza a estação passa por cima do piso.
  const estacoes = criarEstacoesDoMapa()
  camada.addChild(estacoes.no)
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
        desenho = desenharAsLinhas(true)
        desenho.ajustarAVista(vista)
        camada.addChild(desenho.no)
      }
      desenho.atualizar(trilhos, map.grid)
    }
    estacoes.atualizar({ trilhos: trilhos === map.trilhos ? map.trilhos : [...trilhos], estacoes: map.estacoes, grid: map.grid })
    el.dataset.trilhos = String(desenho?.quantos() ?? 0)
  }

  /** Com a ferramenta na mão, as pinturas do tipo escolhido já ficam prontas: feitas ao soltar a primeira linha, elas travavam a tela. */
  let quente: { tipo: TipoDoTrilho; largar: () => void } | null = null
  function aquecer(): void {
    const tipo = useMapStore.getState().activeTool === 'trilhos' ? useFerramentaDosTrilhos.getState().tipo : null
    if (tipo === (quente?.tipo ?? null)) return
    const antes = quente
    quente = tipo === null ? null : { tipo, largar: aquecerPinturas(tipo) }
    // A de antes só sai depois: a folha de peças é a mesma nas duas.
    antes?.largar()
  }

  refazer()
  aquecer()
  const pararDeAquecer = [useMapStore.subscribe((s) => s.activeTool, aquecer), useFerramentaDosTrilhos.subscribe(aquecer)]
  const parar = useMapStore.subscribe(
    (s) => [s.map.trilhos, s.map.estacoes, s.map.grid, s.pisoAtivo] as const,
    refazer,
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  camada.on('destroyed', () => {
    parar()
    for (const largar of pararDeAquecer) largar()
    quente?.largar()
    quente = null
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

/** Os trilhos e as estações à parte (a imagem exportada, o andar de baixo), de um mapa já de um piso só. Na imagem dos jogadores as linhas ocultas já saíram dele. `null` = nenhum. Quem chama destrói. */
export function trilhosAParte(map: Pick<MapData, 'trilhos' | 'estacoes' | 'estacoesVistas' | 'grid'>): Container | null {
  const { trilhos = [], grid } = map
  const estacoes = criarEstacoesDoMapa()
  const temEstacao = estacoes.atualizar(map)
  if (trilhos.length === 0 && !temEstacao) {
    estacoes.no.destroy({ children: true })
    return null
  }
  const desenho = desenharAsLinhas(false)
  desenho.atualizar(trilhos, grid)
  desenho.no.addChildAt(estacoes.no, 0)
  // Quem chama destrói o nó, e com ele o uso das pinturas.
  desenho.no.on('destroyed', () => desenho.destruir())
  return desenho.no
}
