import { Container } from 'pixi.js'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { selectionSingle } from '../../lib/selectionModel'
import type { Caixa } from '../../lib/texturas'
import { pisoDe } from '../../lib/pisoDaEntidade'
import { prediosComGente, prediosDoMapa, prediosNoMonumento, type PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'
import { portoesDePe, type PortaoDePe } from '../../regras/cidade/portoes'
import { aquecerAConta } from '../../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { pegarOnda } from '../../stores/cidade/onda'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import type { MovimentoDasPortas } from '../animadorDePortas'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { cidadeDoMapa } from './cenaDaCidade'
import { criarCidadeNoPalco } from './cidadeNoPalco'
import { criarNomesDosMonumentos, nomesDaCidade } from './nomesDosMonumentos'
import { criarPortoesNoPalco } from './portoesNoPalco'
import { criarTelhadosAbertos } from './telhadosAbertos'

export interface CidadeNoMapa {
  /** As ruas da cidade: moram dentro da camada do terreno, por cima dele. */
  readonly ruas: Container
  /** A faixa `cidadeQuintal`: a terra pisada e os fundos das casas. */
  /** As dunas em volta dela: a faixa mais funda do chão. */
  readonly terreno: Container
  readonly quintal: Container
  /** A faixa `cidadeTelhados`. */
  readonly telhados: Container
  ajustarAVista: (vista: Caixa | null) => void
}

const SEM_PORTOES: ReadonlyMap<string, PortaoDePe> = new Map()

function faixaDaCidade(nome: string, dentro: Container): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.addChild(dentro)
  return no
}

interface ContextoDaCidade {
  readonly el: HTMLElement
  readonly pedirQuadro: () => void
  /** O das outras portas: o portão da muralha abre, fecha e soa como elas. Ausente, troca de estado na hora. */
  readonly movimento?: MovimentoDasPortas
}

/** A CIDADE NO EDITOR (P30): só no térreo. Assina a store sozinha e se desliga com a camada dos telhados. */
export function criarCidadeNoMapa({ el, pedirQuadro, movimento }: ContextoDaCidade): CidadeNoMapa {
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
    aoGirar: pedirQuadro,
  })
  const terreno = faixaDaCidade('cidadeTerreno', palco.terreno)
  const ruas = faixaDaCidade('cidadeRuas', palco.ruas)
  const quintal = faixaDaCidade('cidadeQuintal', palco.quintal)
  const telhados = faixaDaCidade('cidadeTelhados', palco.telhados)
  // OS PORTÕES DA MURALHA (P32): por cima da passarela, com a cara da porta de agora. O escolhido acende.
  const portoes = criarPortoesNoPalco(movimento)
  telhados.addChild(portoes.no)
  function mostrarPortoes(): void {
    const { map, pisoAtivo, selection } = useMapStore.getState()
    const escolha = selectionSingle(selection)
    const dePe = pisoAtivo === 0 && map.cidade?.muralhas !== undefined ? portoesDePe(map) : SEM_PORTOES
    portoes.atualizar(map.id, dePe, map.cidade?.grade ?? 1, { escolhido: escolha?.kind === 'wall' ? escolha.id : null })
    pedirQuadro()
  }

  let quadro: number | null = null
  let naTela = ''

  function refazer(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    const { map, pisoAtivo } = useMapStore.getState()
    naTela = `${map.id}|${pisoAtivo}`
    const cidade = pisoAtivo === 0 ? cidadeDoMapa(map) : null
    palco.atualizar(cidade, map.id, { onda: pegarOnda(), emObra: useObraDaCidade.getState().obra !== null })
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
  terreno.visible = ruas.visible
  const pararDasRuas = useMapStore.subscribe(ruasAMostra, (sim) => {
    ruas.visible = sim
    terreno.visible = sim
  })

  const pararDaFerramenta = useMapStore.subscribe((s) => s.activeTool === 'bairro', (naMao) => {
    if (naMao) preparar()
    else palco.esfriar()
  }, { fireImmediately: true })

  mostrarPortoes()
  const pararDosPortoes = useMapStore.subscribe(
    (s) => [s.map.cidade?.muralhas, s.map.walls, s.selection, s.pisoAtivo] as const, // as const: a lista do que se compara
    (agora, antes) => {
      if (agora[0] !== undefined || antes[0] !== undefined) mostrarPortoes()
    },
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )

  // O TELHADO DO MONUMENTO (P57) some com qualquer ficha lá dentro, e com a chave Ver por dentro do cartão dele.
  const abertos = criarTelhadosAbertos(palco.telhados)
  const abrir = ({ map, pisoAtivo }: ReturnType<typeof useMapStore.getState>): readonly PredioDaObra[] => {
    if (pisoAtivo !== 0 || map.cidade?.obras === undefined) return []
    const { escolhido, verPorDentro } = useFerramentaDoBairro.getState()
    const olhado = verPorDentro && escolhido?.tipo === 'monumento' ? map.cidade.monumentos?.find((m) => m.id === escolhido.id) : undefined
    const comGente = prediosComGente(prediosDoMapa(map), map.tokens.filter((t) => pisoDe(t) === 0))
    return olhado === undefined ? comGente : [...new Set([...comGente, ...prediosNoMonumento(map, olhado)])]
  }
  const nomes = criarNomesDosMonumentos()
  telhados.addChild(nomes.no)
  function mostrarOsAbertos(): void {
    const [agora, daqui] = [useMapStore.getState(), abrir(useMapStore.getState())]
    abertos.abrir(daqui)
    nomes.mostrar(agora.pisoAtivo === 0 ? nomesDaCidade(agora.map) : [], daqui)
  }
  mostrarOsAbertos()
  const pararDosTelhados = useMapStore.subscribe(
    (s) => [s.map.cidade?.obras, s.map.cidade?.monumentos, s.map.tokens, s.pisoAtivo] as const, // as const: a lista do que se compara
    () => {
      mostrarOsAbertos()
      pedirQuadro()
    },
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )

  const pararDeOlhar = useFerramentaDoBairro.subscribe((s, antes) => {
    if (s.verPorDentro === antes.verPorDentro && (s.escolhido === antes.escolhido || !s.verPorDentro)) return
    mostrarOsAbertos()
    pedirQuadro()
  })

  refazer()
  const parar = useMapStore.subscribe(
    (s) => [s.map.cidade, s.map.floor, s.map.id, s.pisoAtivo, s.map.ambiente?.vento] as const,
    mudou,
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  telhados.on('destroyed', () => {
    parar()
    pararDosPortoes()
    pararDasRuas()
    pararDaFerramenta()
    pararDosTelhados()
    pararDeOlhar()
    if (quadro !== null) cancelAnimationFrame(quadro)
    portoes.destruir()
    palco.destruir()
  })
  return {
    terreno, ruas, quintal, telhados,
    ajustarAVista: (vista) => {
      palco.ajustarAVista(vista)
      nomes.ajustarOZoom(vista, el.clientWidth)
    },
  }
}
