import { Container } from 'pixi.js'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import type { Caixa } from '../../lib/texturas'
import { aquecerAConta } from '../../stores/cidade/fazerACidade'
import { pegarOnda } from '../../stores/cidade/onda'
import { useMapStore } from '../../stores/mapStore'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { cidadeDoMapa } from './cenaDaCidade'
import { criarCidadeNoPalco } from './cidadeNoPalco'

export interface CidadeNoMapa {
  /** As ruas da cidade: moram dentro da camada do terreno, por cima dele. */
  readonly ruas: Container
  /** A faixa `cidadeQuintal`: a terra pisada e os fundos das casas. */
  readonly quintal: Container
  /** A faixa `cidadeTelhados`. */
  readonly telhados: Container
  ajustarAVista: (vista: Caixa | null) => void
}

function faixaDaCidade(nome: string, dentro: Container): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.addChild(dentro)
  return no
}

/** A CIDADE NO EDITOR (P30): só no térreo. Assina a store sozinha e se desliga com a camada dos telhados. */
export function criarCidadeNoMapa({ el, pedirQuadro }: { readonly el: HTMLElement; readonly pedirQuadro: () => void }): CidadeNoMapa {
  const contar = (): void => {
    const { casas, faltam } = palco.conta()
    el.dataset.casasDaCidade = String(casas)
    el.dataset.cidadeFaltam = String(faltam)
  }
  const palco = criarCidadeNoPalco({
    semMovimento: prefersReducedMotion,
    aoMudar: () => {
      contar()
      pedirQuadro()
    },
  })
  const ruas = faixaDaCidade('cidadeRuas', palco.ruas)
  const quintal = faixaDaCidade('cidadeQuintal', palco.quintal)
  const telhados = faixaDaCidade('cidadeTelhados', palco.telhados)

  let quadro: number | null = null
  let naTela = ''

  function refazer(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    const { map, pisoAtivo } = useMapStore.getState()
    naTela = `${map.id}|${pisoAtivo}`
    const cidade = pisoAtivo === 0 ? cidadeDoMapa(map) : null
    palco.atualizar(cidade, map.id, pegarOnda())
    if (cidade === null) preparar()
  }

  const bairroNaMao = (): boolean => useMapStore.getState().activeTool === 'bairro'

  /** Com a ferramenta Bairro na mão, quem conta e quem pinta já se preparam: o primeiro bairro não espera por eles. */
  function preparar(): void {
    if (!bairroNaMao()) return
    void aquecerAConta()?.then((deMentira) => {
      const cidade = cidadeDoMapa(deMentira)
      if (cidade !== null && bairroNaMao() && !telhados.destroyed) palco.aquecer(cidade)
    })
  }

  /** O gesto entra no quadro seguinte: na mesma tarefa dos painéis, a cidade cheia segurava a tela. Outra cena ou piso troca na hora. */
  function mudou(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    if (`${map.id}|${pisoAtivo}` === naTela) quadro ??= requestAnimationFrame(refazer)
    else refazer()
  }

  /** As ruas são chão: somem com a camada dele, e no mapa que se pinta inteiro numa imagem elas já estão na imagem. */
  const ruasAMostra = ({ map }: ReturnType<typeof useMapStore.getState>): boolean => contextoDeCamadas(map).mestreVe('chao') && map.floorStyle.renderMode !== 'raster'
  ruas.visible = ruasAMostra(useMapStore.getState())
  const pararDasRuas = useMapStore.subscribe(ruasAMostra, (sim) => {
    ruas.visible = sim
  })

  const pararDaFerramenta = useMapStore.subscribe((s) => s.activeTool === 'bairro', (naMao) => {
    if (naMao) preparar()
    else palco.esfriar()
  }, { fireImmediately: true })

  refazer()
  const parar = useMapStore.subscribe(
    (s) => [s.map.cidade, s.map.floor, s.map.id, s.pisoAtivo] as const,
    mudou,
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  telhados.on('destroyed', () => {
    parar()
    pararDasRuas()
    pararDaFerramenta()
    if (quadro !== null) cancelAnimationFrame(quadro)
    palco.destruir()
  })
  return { ruas, quintal, telhados, ajustarAVista: palco.ajustarAVista }
}
