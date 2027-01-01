import { Container, Graphics } from 'pixi.js'
import type { Caixa } from '../../lib/texturas'
import { comprimento, type Ponto } from '../../regras/cidade/contas'
import { tokenRadiusOf } from '../../lib/doorReach'
import { quedaPerto } from '../../regras/relevo/altura'
import { relevoDoAndar, soORelevo } from '../../regras/relevo/dePe'
import { numerosDosAndares, type MalhaDoRelevo } from '../../regras/relevo/malha'
import { dizerAltura, dizerQueda, NAO_DA_PARA_VER_O_FUNDO } from '../../regras/relevo/medidas'
import { andaresDa } from '../../regras/relevo/aMao/andares'
import { parteQueVale } from '../../regras/relevo/aMao/contorno'
import { cenaDoRelevo } from '../../regras/relevo/noMapa'
import { estaTrancada } from '../../regras/relevo/partesDoVulcao'
import { comOVoo } from '../../regras/veiculo/noAr'
import { idsEscolhidos, useFerramentaDoRelevo } from '../../stores/ferramentaDoRelevo'
import { useMapStore } from '../../stores/mapStore'
import { blocosDeEnfeites, enfeitesDoBloco, type Enfeite } from '../../texturas/relevo/enfeites'
import type { RelevoParaPintar } from '../../texturas/relevo/cenaDaPintura'
import { LATAO } from '../bairro/riscos'
import { prefersReducedMotion } from '../canvas/apoioDoCanvas'
import { criarPlacas, type Placa } from './placasDoRelevo'
import { doQueOChaoDepende, quemPassaEmbaixo, relevoDoMapa } from './relevoDoMapa'
import { criarRelevoNoPalco } from './relevoNoPalco'
import { contornosDaParte, riscarLevada, riscarLinha, riscarParte, riscarPuxada } from './edicao/riscosDaEdicao'
import type { PenaDoRelevo } from './penaDoRelevo'
import { riscarForma } from './riscosDoRelevo'

/** De longe, o andar pequeno perde o número: a menor mancha que ganha um, em meios quadrados. */
const MENOR_ANDAR_DE_LONGE = 90
const MENOR_ANDAR_DE_PERTO = 24
/** Px da tela por quadrado: abaixo disto a vista é de longe. */
const DE_LONGE_PX = 12
/** O contorno da forma trancada: apagado, porque nada nela se puxa. */
const TRANCADA = 0xa39c8d
/** A placa da queda fica acima da placa que conta os quadrados do arrasto, em px da tela. */
const ACIMA_DA_FICHA_PX = 46

export interface RelevoNoCanvas {
  /** As cinco faixas, de baixo para cima (`lib/camadas/ordem.ts`). */
  readonly base: Container
  readonly chao: Container
  readonly pedra: Container
  readonly pontes: Container
  readonly pontesPorCima: Container
  /** As placas de texto, por cima de tudo. */
  readonly placas: Container
  ajustarAVista: (vista: Caixa | null) => void
  /** As placas do gesto em curso. */
  mostrarPlacas: (placas: readonly Placa[]) => void
  /** O tamanho da queda ao lado da ficha que o mestre arrasta. `null` = soltou. */
  dizerAQueda: (ficha: string | null) => void
  /** As plantas e pedras pintadas agora que o pincel de raio `raio` alcança neste ponto, em quadrados: a que nasceu debaixo dele e aquela cuja copa está no meio dele. */
  plantasPerto: (p: Ponto, raio: number) => readonly Enfeite[]
}

/** As cinco faixas, para quem esconde ou mostra o relevo inteiro. */
export const faixasDoRelevo = ({ base, chao, pedra, pontes, pontesPorCima }: Pick<RelevoNoCanvas, 'base' | 'chao' | 'pedra' | 'pontes' | 'pontesPorCima'>): Container[] => [base, chao, pedra, pontes, pontesPorCima]

function faixaDoRelevo(nome: string, ...dentro: Container[]): Container {
  const no = new Container({ label: nome })
  no.eventMode = 'none'
  no.interactiveChildren = false
  no.addChild(...dentro)
  return no
}

/** O RELEVO NO EDITOR: o do andar em edição. Assina a store sozinho e se desliga com a faixa da pedra. */
export function criarRelevoNoMapa({ el, pedirQuadro }: { readonly el: HTMLElement; readonly pedirQuadro: () => void }): RelevoNoCanvas {
  const palco = criarRelevoNoPalco({
    semMovimento: prefersReducedMotion,
    aoMudar: () => {
      contar()
      pedirQuadro()
    },
  })
  function contar(): void {
    const { naVista, faltam } = palco.conta()
    el.dataset.azulejosDoRelevo = String(naVista)
    el.dataset.relevoFaltam = String(faltam)
  }
  const linha = new Graphics()
  const [numeros, doGesto, daQueda] = [criarPlacas(), criarPlacas(), criarPlacas()]
  const placas = faixaDoRelevo('placasDoRelevo', numeros.camada, doGesto.camada, daQueda.camada)
  const pedra = faixaDoRelevo('relevoPedra', palco.pedra, linha)

  let quadro: number | null = null
  let quadroDaLinha: number | null = null
  let naTela = ''
  let cena: RelevoParaPintar | null = null
  let contados: { readonly malha: MalhaDoRelevo; readonly menor: number; readonly lista: ReturnType<typeof numerosDosAndares> } | null = null

  function riscarEscolhida(): void {
    const { map, pisoAtivo, camera } = useMapStore.getState()
    const { escolhido, parte, naMao, ...outras } = useFerramentaDoRelevo.getState()
    if (quadroDaLinha !== null) cancelAnimationFrame(quadroDaLinha)
    quadroDaLinha = null
    linha.clear()
    if (escolhido !== null) {
      const { piso, medida } = cenaDoRelevo(map, pisoAtivo)
      const pena: PenaDoRelevo = { g: linha, z: 1 / camera.scale, grade: piso.grade }
      const ids = idsEscolhidos({ escolhido, junto: outras.junto })
      for (const forma of piso.formas) {
        if (!ids.includes(forma.id)) continue
        if (naMao?.tipo === 'leva') {
          riscarLevada(pena, forma, naMao.leva)
          continue
        }
        riscarForma(pena, forma, medida, ...(estaTrancada(piso, forma.id) ? [TRANCADA] : []))
        if (forma.id !== escolhido) continue
        if (naMao?.tipo === 'voltas') riscarPuxada(pena, naMao.voltas)
        else if (naMao?.tipo === 'linha') riscarLinha(pena, forma, naMao.linha)
        // O andar que os pontos puxam, à vista sobre o contorno da montanha inteira.
        else if (forma.tipo === 'montanha' && ids.length === 1 && (andaresDa(forma).length > 1 || parte === 'cratera')) riscarParte(pena, contornosDaParte(forma, parteQueVale(forma, parte)))
      }
    }
    pedirQuadro()
  }
  /** A forma acompanha a mão uma vez por quadro, e não por movimento do mouse. */
  function pedirLinha(): void {
    quadroDaLinha ??= requestAnimationFrame(riscarEscolhida)
  }

  /** Um número por andar, no meio dele: só com a ferramenta na mão. */
  function escreverAlturas(): void {
    const { map, pisoAtivo, camera, activeTool } = useMapStore.getState()
    const r = activeTool === 'relevo' && useFerramentaDoRelevo.getState().alturaEscrita ? relevoDoAndar(map, pisoAtivo) : undefined
    if (r === undefined) {
      numeros.mostrar([], camera.scale)
      pedirQuadro()
      return
    }
    const menor = r.grade * camera.scale < DE_LONGE_PX ? MENOR_ANDAR_DE_LONGE : MENOR_ANDAR_DE_PERTO
    if (contados?.malha !== r.malha || contados.menor !== menor) contados = { malha: r.malha, menor, lista: numerosDosAndares(r.malha, menor) }
    numeros.mostrar(contados.lista.map(({ x, y, altura }) => ({ x: x * r.grade, y: y * r.grade, texto: dizerAltura(altura) })), camera.scale)
    pedirQuadro()
  }

  function acertarPontes(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    const r = relevoDoAndar(soORelevo(map), pisoAtivo)
    palco.quemEstaEmbaixo(r === undefined ? [] : quemPassaEmbaixo(map, r, pisoAtivo))
  }

  function refazer(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    const { map, pisoAtivo } = useMapStore.getState()
    naTela = `${map.id}|${pisoAtivo}`
    cena = relevoDoMapa(map, pisoAtivo)
    palco.atualizar(cena, naTela)
    acertarPontes()
    riscarEscolhida()
    escreverAlturas()
  }

  /** O gesto entra no quadro seguinte, fora da tarefa dos painéis. Outra cena ou piso troca na hora. */
  function mudou(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    if (`${map.id}|${pisoAtivo}` === naTela) quadro ??= requestAnimationFrame(refazer)
    else refazer()
  }

  refazer()
  const iguais = (a: readonly unknown[], b: readonly unknown[]): boolean => a.every((v, i) => v === b[i])
  const parar = [
    // Sem relevo no mapa, sala e parede que mudam não acordam nada daqui.
    useMapStore.subscribe((s) => [s.map.alturas, s.map.id, s.pisoAtivo, ...(s.map.alturas === undefined ? [] : [s.map.texturas, ...doQueOChaoDepende(s.map)])], mudou, { equalityFn: (a, b) => a.length === b.length && iguais(a, b) }),
    useMapStore.subscribe((s) => s.map.tokens, acertarPontes),
    useMapStore.subscribe((s) => s.camera.scale, () => {
      riscarEscolhida()
      escreverAlturas()
    }),
    useMapStore.subscribe((s) => s.activeTool, escreverAlturas),
    useFerramentaDoRelevo.subscribe((s, antes) => {
      if (s.escolhido !== antes.escolhido || s.junto !== antes.junto || s.parte !== antes.parte || (s.naMao === null && antes.naMao !== null)) riscarEscolhida()
      else if (s.naMao !== antes.naMao) pedirLinha()
      if (s.alturaEscrita !== antes.alturaEscrita) escreverAlturas()
    }),
  ]
  pedra.on('destroyed', () => {
    for (const p of parar) p()
    if (quadro !== null) cancelAnimationFrame(quadro)
    if (quadroDaLinha !== null) cancelAnimationFrame(quadroDaLinha)
    palco.destruir()
  })
  return {
    base: faixaDoRelevo('relevoBase', palco.base),
    chao: faixaDoRelevo('relevoChao', palco.chao),
    pedra,
    pontes: faixaDoRelevo('relevoPontes', palco.pontes),
    pontesPorCima: faixaDoRelevo('relevoPontesPorCima', palco.pontesPorCima),
    placas,
    ajustarAVista: palco.ajustarAVista,
    mostrarPlacas: (lista) => doGesto.mostrar(lista, useMapStore.getState().camera.scale),
    plantasPerto([x, y], raio) {
      // O clique que chega antes do quadro do gesto de antes conta com o que ele mudou.
      if (quadro !== null) refazer()
      const daqui = cena
      if (daqui === null) return []
      return blocosDeEnfeites(daqui, x, y, raio).flatMap(([i, j]) => enfeitesDoBloco(daqui, i, j)).filter((e) => comprimento(e.x - x, e.y - y) <= Math.max(raio, e.raio))
    },
    dizerAQueda(id) {
      const { map, camera } = useMapStore.getState()
      const ficha = id === null ? undefined : map.tokens.find((t) => t.id === id)
      const queda = ficha === undefined ? null : quedaPerto(map, comOVoo(map, ficha))
      if (ficha === undefined || queda === null) {
        daQueda.mostrar([], camera.scale)
        return
      }
      const texto = queda === 'semFundo' ? NAO_DA_PARA_VER_O_FUNDO : dizerQueda(queda)
      daQueda.mostrar([{ x: ficha.x, y: ficha.y, texto, cor: LATAO, acima: tokenRadiusOf(ficha, map.grid) * camera.scale + ACIMA_DA_FICHA_PX }], camera.scale)
    },
  }
}
