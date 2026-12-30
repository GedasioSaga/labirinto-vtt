import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { ROCHA, celulaEm, ehAberta, lerBlocos } from '../../regras/caverna/malha'
import { voltasDasCelulas } from '../../regras/caverna/previa'
import { naSala } from '../../regras/caverna/salas'
import { ONDA_DO_GESTO_MS } from '../../stores/cidade/onda'
import { useFerramentaDaCaverna } from '../../stores/ferramentaDaCaverna'
import { useMapStore } from '../../stores/mapStore'
import type { CavernaParaPintar } from '../../texturas/caverna/cenaDaPintura'
import type { MapData } from '../../types/map'
import { LATAO } from '../bairro/riscos'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { criarPlacas, type Placa } from '../relevo/placasDoRelevo'
import { aguasAVista, cavernaDoMapa } from './cavernaDoMapa'
import { criarCavernaNoPalco, type JeitoDeAparecer } from './cavernaNoPalco'
import { criarMargemMolhada } from './margemMolhada'
import { criarPonteSobreAFicha } from './ponteSobreAFicha'

/** Um lugar do mapa, em quadrados. */
export interface LugarNaCaverna {
  readonly x: number
  readonly y: number
}

export interface CavernaNoMapa {
  /** A faixa `cavernaChao`: o piso, as pedras e as plantas, por baixo da água e dos trilhos. */
  readonly chao: Container
  /** A faixa `cavernaRocha`: a massa de pedra, e a linha da caverna escolhida. */
  readonly rocha: Container
  /** O pedaço de ponte que cobre cada ficha que passa embaixo: mora na faixa `relevoPontesPorCima`. */
  readonly pontesPorCima: Container
  /** As placas de texto do gesto em curso, por cima de tudo. */
  readonly placas: Container
  mostrarPlacas: (placas: readonly Placa[]) => void
  ajustarAVista: (vista: Caixa | null) => void
  /** A pincelada em curso: um mapa que ainda não é o da cena. `null` = volta ao da cena, no quadro seguinte. */
  rascunhar: (rascunho: MapData | null, mao: LugarNaCaverna | null) => void
  /** O que o próximo passo mudar abre em círculo a partir daqui. */
  marcarOnda: (lugar: LugarNaCaverna) => void
}

function faixaDaCaverna(nome: string, ...dentro: Container[]): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.addChild(...dentro)
  return no
}

/** Tudo o que é caverna, para a linha em volta dela. */
function voltasDaCaverna(caverna: CavernaParaPintar, vale: (celula: number) => boolean): ReturnType<typeof voltasDasCelulas> {
  const { L, A, blocos, falta, salas } = caverna
  const leitura = lerBlocos(blocos, falta)
  return voltasDasCelulas(caverna, (q) => {
    const i = q % L
    const j = (q - i) / L
    return vale(celulaEm(leitura, i, j)) && !naSala(salas, i, j)
  }, [0, 0, L, A])
}

/** A CAVERNA NO EDITOR: a do andar em edição. Assina a store sozinha e se desliga com a faixa da rocha. */
export function criarCavernaNoMapa({ el, pedirQuadro }: { readonly el: HTMLElement; readonly pedirQuadro: () => void }): CavernaNoMapa {
  const contar = (): void => {
    const { naVista, faltam } = palco.conta()
    el.dataset.azulejosDaCaverna = String(naVista)
    el.dataset.cavernaFaltam = String(faltam)
  }
  const palco = criarCavernaNoPalco({
    semMovimento: prefersReducedMotion,
    aoMudar: () => {
      contar()
      pedirQuadro()
    },
  })
  const linha = new Graphics()
  const margem = criarMargemMolhada()
  const deCima = criarPonteSobreAFicha()
  const placas = criarPlacas()
  const chao = faixaDaCaverna('cavernaChao', palco.chao, margem.no)
  const rocha = faixaDaCaverna('cavernaRocha', palco.rocha, linha)

  let quadro: number | null = null
  let naTela = ''
  let rascunho: MapData | null = null
  let mao: LugarNaCaverna | null = null
  let onda: JeitoDeAparecer['onda'] = null
  let riscada: { readonly blocos: unknown; readonly escala: number } | null = null

  /** A linha dourada da caverna escolhida: em volta de tudo e na beira de cada buraco. */
  function riscarEscolhida(): void {
    const { map, pisoAtivo, camera } = useMapStore.getState()
    const caverna = useFerramentaDaCaverna.getState().escolhida ? cavernaDoMapa(map, pisoAtivo) : null
    if (caverna === null) {
      if (riscada === null) return
      riscada = null
      linha.clear()
      pedirQuadro()
      return
    }
    if (riscada?.blocos === caverna.blocos && riscada.escala === camera.scale) return
    riscada = { blocos: caverna.blocos, escala: camera.scale }
    linha.clear()
    for (const volta of [...voltasDaCaverna(caverna, ehAberta), ...voltasDaCaverna(caverna, (celula) => celula === ROCHA)]) linha.poly(volta.map(([x, y]) => ({ x: x * caverna.grade, y: y * caverna.grade })), true)
    linha.stroke({ width: 2 / camera.scale, color: LATAO, join: 'round' })
    pedirQuadro()
  }

  function acertarPontes(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    if (deCima.atualizar(map, pisoAtivo, cavernaDoMapa(map, pisoAtivo))) pedirQuadro()
  }

  function refazer(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    const { map, pisoAtivo } = useMapStore.getState()
    naTela = `${map.id}|${pisoAtivo}`
    const doGesto = onda
    onda = null
    palco.atualizar(cavernaDoMapa(rascunho ?? map, pisoAtivo), naTela, rascunho !== null ? { mao } : { onda: doGesto })
    margem.atualizar(aguasAVista(map, pisoAtivo), map.grid)
    riscarEscolhida()
    acertarPontes()
  }

  /** O gesto entra no quadro seguinte, fora da tarefa dos painéis. Outra cena ou piso troca na hora. */
  function mudou(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    if (`${map.id}|${pisoAtivo}` === naTela) quadro ??= requestAnimationFrame(refazer)
    else {
      rascunho = null
      onda = null
      refazer()
    }
  }

  refazer()
  const parar = useMapStore.subscribe(
    (s) => [s.map.cavernas, s.map.regions, s.map.width, s.map.height, s.map.id, s.map.grid, s.map.aguas, s.map.hiddenLayers, s.map.modeloCamadas, s.pisoAtivo] as const,
    mudou,
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  const pararDaEscolha = useFerramentaDaCaverna.subscribe((s, antes) => {
    if (s.escolhida !== antes.escolhida) riscarEscolhida()
  })
  const pararDoZoom = useMapStore.subscribe((s) => s.camera.scale, riscarEscolhida)
  const pararDasFichas = useMapStore.subscribe((s) => s.map.tokens, acertarPontes)
  rocha.on('destroyed', () => {
    parar()
    pararDaEscolha()
    pararDoZoom()
    pararDasFichas()
    if (quadro !== null) cancelAnimationFrame(quadro)
    palco.destruir()
  })
  return {
    chao,
    rocha,
    pontesPorCima: deCima.no,
    placas: placas.camada,
    mostrarPlacas: (lista) => placas.mostrar(lista, useMapStore.getState().camera.scale),
    ajustarAVista: palco.ajustarAVista,
    rascunhar(novo, onde) {
      rascunho = novo
      mao = onde
      if (novo === null) quadro ??= requestAnimationFrame(refazer)
      else refazer()
    },
    marcarOnda({ x, y }) {
      onda = { x, y, dura: ONDA_DO_GESTO_MS }
    },
  }
}
