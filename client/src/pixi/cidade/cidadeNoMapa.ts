import { Container } from 'pixi.js'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { periodoDaCena } from '../../lib/periodo'
import { selectionSingle } from '../../lib/selectionModel'
import type { Caixa } from '../../lib/texturas'
import { portoesDePe, type PortaoDePe } from '../../regras/cidade/portoes'
import { periodoDaSessao, useAdventureStore } from '../../stores/adventureStore'
import { aquecerAConta } from '../../stores/cidade/fazerACidade'
import { useObraDaCidade } from '../../stores/cidade/obra'
import { pegarOnda } from '../../stores/cidade/onda'
import { useFerramentaDoBairro } from '../../stores/ferramentaDoBairro'
import { useMapStore } from '../../stores/mapStore'
import { useTintaNoEditor } from '../../stores/tintaNoEditor'
import type { Periodo } from '../../types/map'
import type { MovimentoDasPortas } from '../animadorDePortas'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { cidadeDoMapa, solDaCidade } from './cenaDaCidade'
import { criarCanhoesNoPalco } from './canhoesNoPalco'
import { criarCidadeNoPalco } from './cidadeNoPalco'
import { criarNomesDosMonumentos, nomesDaCidade } from './nomesDosMonumentos'
import { criarPortoesNoPalco } from './portoesNoPalco'
import { criarTelhadosAbertos, prediosAMostra } from './telhadosAbertos'
import type { PredioDaObra } from '../../regras/cidade/imperio/tetosDasObras'

export interface CidadeNoMapa {
  /** As ruas da cidade: moram dentro da camada do terreno, por cima dele. */
  readonly ruas: Container
  /** As dunas em volta dela: a faixa mais funda do chão. */
  readonly terreno: Container
  /** A faixa `cidadeQuintal`: a terra pisada e os fundos das casas. */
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

/** O período que o editor mostra: o da prévia do painel da luz, ou o de verdade da cena. */
function horaNoEditor(): Periodo {
  const [{ map }, { previa }] = [useMapStore.getState(), useTintaNoEditor.getState()]
  return previa ?? periodoDaCena(map, periodoDaSessao(useAdventureStore.getState()))
}

interface ContextoDaCidade {
  readonly el: HTMLElement
  readonly pedirQuadro: () => void
  /** O das outras portas: o portão da muralha abre, fecha e soa como elas. Ausente, troca de estado na hora. */
  readonly movimento?: MovimentoDasPortas
  /** Os prédios de telhado aberto mudaram: o que passa por cima do mapa os deixa livres. */
  readonly aoAbrir?: (predios: readonly PredioDaObra[]) => void
}

/** A CIDADE NO EDITOR (P30): só no térreo. Assina a store sozinha e se desliga com a camada dos telhados. */
export function criarCidadeNoMapa({ el, pedirQuadro, movimento, aoAbrir }: ContextoDaCidade): CidadeNoMapa {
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
  const canhoes = criarCanhoesNoPalco()
  telhados.addChild(portoes.no, canhoes.no)
  function mostrarCanhoes(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    canhoes.mostrar(map, pisoAtivo === 0 && map.cidade?.muralhas !== undefined ? map.props : [])
    pedirQuadro()
  }
  mostrarCanhoes()
  const pararDosCanhoes = useMapStore.subscribe(
    (s) => [s.map.props, s.map.cidade?.muralhas, s.map.hiddenLayers, s.pisoAtivo, s.map.vistaDosMoveis] as const, // as const: a lista do que se compara
    (agora, antes) => {
      if (agora[1] !== undefined || antes[1] !== undefined) mostrarCanhoes()
    },
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  function mostrarPortoes(): void {
    const { map, pisoAtivo, selection } = useMapStore.getState()
    const escolha = selectionSingle(selection)
    const dePe = pisoAtivo === 0 && map.cidade?.muralhas !== undefined ? portoesDePe(map) : SEM_PORTOES
    portoes.atualizar(map.id, dePe, map.cidade?.grade ?? 1, { escolhido: escolha?.kind === 'wall' ? escolha.id : null })
    pedirQuadro()
  }

  let quadro: number | null = null
  let naTela = ''
  let solPintado = ''
  const solAgora = (): object => solDaCidade(useMapStore.getState().map, horaNoEditor())

  function refazer(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    const { map, pisoAtivo } = useMapStore.getState()
    naTela = `${map.id}|${pisoAtivo}`
    solPintado = JSON.stringify(solAgora())
    const cidade = pisoAtivo === 0 ? cidadeDoMapa(map, horaNoEditor()) : null
    palco.atualizar(cidade, map.id, { onda: pegarOnda(), emObra: useObraDaCidade.getState().obra !== null })
    if (cidade === null) preparar()
  }

  const fazCidade = ({ activeTool }: ReturnType<typeof useMapStore.getState>): boolean => activeTool === 'bairro' || activeTool === 'construtor'
  const cidadeNaMao = (): boolean => fazCidade(useMapStore.getState())

  /** Com o Construtor ou a Cidade pronta na mão, quem conta e quem pinta já se preparam: o primeiro bairro não espera por eles. */
  function preparar(): void {
    if (!cidadeNaMao()) return
    void aquecerAConta()?.then((deMentira) => {
      const cidade = cidadeDoMapa(deMentira)
      if (cidade !== null && cidadeNaMao() && !telhados.destroyed) palco.aquecer(cidade)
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

  const pararDaFerramenta = useMapStore.subscribe(fazCidade, (naMao) => {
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
  const nomes = criarNomesDosMonumentos()
  telhados.addChild(nomes.no)
  function mostrarOsAbertos(): void {
    const agora = useMapStore.getState()
    const daqui = prediosAMostra(agora.map, agora.pisoAtivo)
    abertos.abrir(daqui)
    aoAbrir?.(daqui)
    nomes.mostrar(agora.pisoAtivo === 0 ? nomesDaCidade(agora.map) : [], daqui)
  }
  mostrarOsAbertos()
  const pararDosTelhados = useMapStore.subscribe(
    (s) => [s.map.cidade?.obras, s.map.cidade?.monumentos, s.map.cidade?.construtor, s.map.tokens, s.pisoAtivo] as const, // as const: a lista do que se compara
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
    // A caverna e a pintura tiram as plantas de cima delas: sem cidade, não há nenhuma.
    (s) => [s.map.cidade, s.map.floor, s.map.id, s.pisoAtivo, s.map.ambiente?.vento, s.map.aguas, s.map.cidade && s.map.cavernas, s.map.cidade && s.map.texturas] as const, // as const: a mesma lista de campos, na mesma ordem
    mudou,
    { equalityFn: (a, b) => a.every((v, i) => v === b[i]) },
  )
  // A HORA (31/12/2026): à tarde o sol baixo estica a sombra. Só repinta quando o comprimento dela muda.
  const mudouAHora = (): void => { if (JSON.stringify(solAgora()) !== solPintado) mudou() }
  const pararDaHora = [
    useMapStore.subscribe((s) => `${String(s.map.externa)}|${s.map.periodoFixo ?? ''}`, mudouAHora),
    useAdventureStore.subscribe(mudouAHora),
    useTintaNoEditor.subscribe(mudouAHora),
  ]
  telhados.on('destroyed', () => {
    parar()
    for (const para of pararDaHora) para()
    pararDosPortoes()
    pararDosCanhoes()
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
      if (vista !== null) canhoes.ajustarOZoom(el.clientWidth / Math.max(1, vista.maxX - vista.minX))
    },
  }
}
