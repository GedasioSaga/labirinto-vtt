/**
 * O BAIRRO no editor (P30, P31, P32), com os modos do cartão: Mover escolhe no clique e anda no arrasto; Bairro, Rua e Muralha
 * traçam, à mão ou quina por quina; Apagar tira a casa, a rua ou a muralha do clique. Onde há mar (P58), Cais traça o cais e põe o
 * farol no clique, e Água pinta mar ou terra; na capital (P57), Monumento põe um
 * monumento no clique. A conta corre fora da página
 * (`stores/cidade/fazerACidade.ts`): o traço fica na tela até as casas chegarem.
 *
 * Na SELECIONAR (P45) a casa também se pega: o telhado está por cima do chão, e o clique nele levava a grama.
 */
import type { Graphics } from 'pixi.js'
import { avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada } from '../lib/camadas/trava'
import { resolverAtalhoDeSom } from '../lib/keymap'
import { findSelectableAt } from '../lib/selectionHitTest'
import { casaPeloNumero } from '../regras/cidade/abertas'
import type { Ponto } from '../regras/cidade/contas'
import { N } from '../regras/cidade/modelos'
import { MONUMENTOS } from '../regras/cidade/imperio/monumentos'
import { moinhoPeloNumero } from '../regras/cidade/moinho'
import { pecaEscolhida } from '../regras/cidade/pecasDaPraca'
import { ruaDaCidade } from '../regras/cidade/ruas'
import { alternarTelhado, aquecerCasa } from '../stores/cidade/abrirCasa'
import { fazerNaCidade, outraSemente } from '../stores/cidade/fazerACidade'
import { SO_COM_MAR, TECLA_DO_MODO, useFerramentaDoBairro, type EscolhidoNaCidade, type ModoDoBairro } from '../stores/ferramentaDoBairro'
import { useMapStore } from '../stores/mapStore'
import type { GestoPedido } from '../regras/cidade/gestos'
import type { RegionPoint } from '../types/map'
import { pontoDaIlha } from '../regras/cidade/mar/ilhas/noMapa'
import { FEITIOS_DO_CAIS } from '../regras/cidade/mar/travessias'
import { marDaCosta } from '../regras/cidade/obstaculos'
import { aguaNaSeta, casaDaCidadeNoPonto, fichaNoPonto, gradeDaCidade, moinhoNoPonto, monumentoNaSeta, muralhaNoPonto, noPonto, pecaDaPracaNoPonto, telhadoNoPonto } from './bairro/noPonto'
import { criarMoinhoNaMao } from './bairro/moinhoNaMao'
import { criarPecaDaPracaNaMao } from './bairro/pecaDaPracaNaMao'
import { criarPontosDaIlha } from './bairro/pontosDaIlha'
import { criarPontosDaMuralha } from './bairro/pontosDaMuralha'
import { criarPontosDoMonumento } from './bairro/pontosDoMonumento'
import { riscarARoda, riscarAsBalsas, riscarEscolhido, riscarSobOMouse, riscarTraco, type TracoNaTela } from './bairro/riscos'

export { criarPassadaNasCasas } from './bairro/passadaNasCasas'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
const PASSO_DA_MAO = 0.4
/** O clique perto da primeira quina fecha o contorno do bairro e a volta da muralha, em px da tela. */
const FECHA_ATE_PX = 12
const MODOS: readonly ModoDoBairro[] = ['mover', 'bairro', 'rua', 'muralha', 'apagar', 'cais', 'agua', 'monumento']
/** O chão que o farol abre em volta dele, em casas. */
const RODA_DO_FAROL = 2.8
const AVISO_DO_TERREO = 'O bairro fica no térreo. Volte para o térreo e mexa nele lá.'

export interface GestoDoBairroNoEditor {
  comecar: (p: RegionPoint) => void
  /** `true` = o arrasto é de andar no mapa: quem chama passa a mover a câmera. */
  mover: (p: RegionPoint) => boolean
  /** `null` = soltou fora do palco: o que já foi traçado vale. */
  soltar: (p: RegionPoint | null) => void
  /** O ponteiro sem botão: a linha da próxima quina segue ele, e o que ele toca acende. */
  pairar: (p: RegionPoint) => void
  /** Dois cliques num telhado abrem a casa, ou a cobrem de novo. `true` = havia uma casa. */
  duploClique: (p: RegionPoint) => boolean
  /** Quantas quinas o traçado aberto tem. */
  quinasDoTracado: () => number
  /** Quantas ele precisa para terminar, e o nome dele. */
  minimoDoTracado: () => { readonly minimo: number; readonly oQue: string }
  terminar: () => void
  tirarUltimaQuina: () => void
  cancelar: () => void
  redesenhar: () => void
  /** Há um telhado ou uma muralha neste ponto para a Selecionar pegar? A ficha por cima ganha. */
  telhadoNaSeta: (p: RegionPoint) => boolean
  /** Há um moinho ou uma peça da praça neste ponto, sem nada por cima? */
  pecaNaSeta: (p: RegionPoint) => boolean
  /** Escolhe o moinho ou a peça da praça deste ponto e o põe na mão: o arrasto a leva, e solto no lugar fica só a escolha. `false` = não há. */
  pegarNaSeta: (p: RegionPoint) => boolean
  /** O clique da Selecionar no vão da muralha pega o portão, que é uma porta como as outras. Num telhado pega a casa, e só ela: o bairro sai do botão do cartão, para o Delete nunca levar 300 casas por um clique a mais. */
  escolherNaSeta: (p: RegionPoint) => void
  /** `true` = havia uma casa, uma rua ou um bairro escolhido, e ele saiu. */
  apagarEscolhido: () => boolean
  soltarEscolhido: () => void
  destruir: () => void
}

const nomeDa = (coisa: EscolhidoNaCidade): string => (coisa.tipo === 'casa' ? `casa ${coisa.n}` : coisa.tipo === 'ilha' ? `ilha ${coisa.x} ${coisa.y}` : coisa.tipo === 'peca' ? `peca ${coisa.bairro} ${coisa.qual.peca} ${coisa.qual.x} ${coisa.qual.y}` : `${coisa.tipo} ${coisa.id}`)
const mesmaCoisa = (a: EscolhidoNaCidade | null, b: EscolhidoNaCidade | null): boolean => a === b || (a !== null && b !== null && nomeDa(a) === nomeDa(b))

const distancia = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

export function criarGestoDoBairro({ rascunho, avisar }: { readonly rascunho: Graphics; readonly avisar: (texto: string) => void }): GestoDoBairroNoEditor {
  let mao: { readonly pontos: RegionPoint[]; arrastou: boolean } | null = null
  let quinas: RegionPoint[] = []
  let cursor: RegionPoint | null = null
  /** O traço entregue, enquanto a conta corre. */
  let esperando: TracoNaTela | null = null
  /** Onde está o pincel, ou o farol ou o monumento que o clique vai pôr. */
  let roda: RegionPoint | null = null
  /** O que o clique pegaria agora. */
  let sobOMouse: EscolhidoNaCidade | null = null

  const daPraca = criarPecaDaPracaNaMao(() => redesenhar())
  const doMoinho = criarMoinhoNaMao(() => redesenhar())
  const alcas = [doMoinho, criarPontosDaMuralha(() => redesenhar()), criarPontosDaIlha(() => redesenhar()), daPraca, criarPontosDoMonumento(() => redesenhar())]

  /** Havia algo da cidade riscado com a Selecionar na mão. */
  let riscadoNaSeta = false

  /**
   * De 1 a 8 trocam o modo do cartão. É a régua das teclas de som (fora de campo de texto, sem modificador nem diálogo), e
   * quem ouve aqui ouve antes dela: com a Bairro na mão o número é da cidade.
   */
  function aoTeclar(evento: KeyboardEvent): void {
    if (!naMao()) return
    const alvo = evento.target instanceof HTMLElement ? evento.target : null
    const tecla = resolverAtalhoDeSom({
      key: evento.key, code: evento.code, ctrlKey: evento.ctrlKey, metaKey: evento.metaKey, shiftKey: evento.shiftKey, altKey: evento.altKey, repeticao: evento.repeat,
      targetTagName: alvo?.tagName ?? '', targetInputType: alvo instanceof HTMLInputElement ? alvo.type : undefined, targetContentEditable: alvo?.isContentEditable === true,
      modalAberto: document.querySelector('[aria-modal="true"]') !== null,
    })
    const modo = MODOS.find((m) => TECLA_DO_MODO[m] === tecla)
    if (modo === undefined || (SO_COM_MAR.has(modo) && !temMar()) || (modo === 'monumento' && !ehCapital())) return
    evento.preventDefault()
    useFerramentaDoBairro.getState().setModo(modo)
  }
  window.addEventListener('keydown', aoTeclar, true)

  const naMao = (): boolean => useMapStore.getState().activeTool === 'bairro'
  const naSeta = (): boolean => useMapStore.getState().activeTool === 'select'
  const temMar = (): boolean => marDaCosta(useMapStore.getState().map) !== undefined
  const ehCapital = (): boolean => useMapStore.getState().map.cidade?.imperio !== undefined
  const poeMonumento = (): boolean => useFerramentaDoBairro.getState().modo === 'monumento'
  const poeFarol = (): boolean => {
    const { modo, caisNovo } = useFerramentaDoBairro.getState()
    return modo === 'cais' && caisNovo.oQue === 'farol'
  }
  const pincelaAgua = (): boolean => {
    const { modo, aguaNova } = useFerramentaDoBairro.getState()
    return modo === 'agua' && aguaNova.jeito === 'pincel'
  }
  /** `null` = o arrasto anda no mapa, e quem vale é o clique. */
  const oQueTraca = (): TracoNaTela['tipo'] | null => {
    const { modo } = useFerramentaDoBairro.getState()
    return modo === 'mover' || modo === 'apagar' || modo === 'monumento' || poeFarol() ? null : modo
  }
  const pxDaTela = (): number => 1 / useMapStore.getState().camera.scale

  const fechaNoComeco = (p: RegionPoint): boolean => ['bairro', 'muralha', 'agua'].includes(oQueTraca() ?? '') && quinas.length > 2 && distancia(p, quinas[0]) < FECHA_ATE_PX * pxDaTela()

  function tracoDeAgora(): TracoNaTela | null {
    const tipo = oQueTraca()
    if (tipo === null) return null
    if (mao !== null && mao.arrastou) return { tipo, pontos: mao.pontos, livre: true, fecha: false }
    if (quinas.length > 0) return { tipo, pontos: cursor === null ? quinas : [...quinas, cursor], livre: false, fecha: cursor !== null && fechaNoComeco(cursor) }
    return esperando
  }

  /** A Selecionar só risca a casa e o bairro: não há traço em curso. Sem nada dela na tela, o rascunho fica como está. */
  function redesenharNaSeta(): void {
    const { map, pisoAtivo } = useMapStore.getState()
    const { escolhido } = useFerramentaDoBairro.getState()
    const riscar = pisoAtivo === 0 && (escolhido !== null || sobOMouse !== null || daPraca.puxando() || doMoinho.puxando())
    if (riscar || riscadoNaSeta) rascunho.clear()
    riscadoNaSeta = riscar
    if (!riscar) return
    const pena = { g: rascunho, z: pxDaTela() }
    if (escolhido !== null) riscarEscolhido(pena, map, escolhido)
    if (sobOMouse !== null && !mesmaCoisa(sobOMouse, escolhido)) riscarSobOMouse(pena, map, sobOMouse, false)
    daPraca.riscar(pena, map)
    doMoinho.riscar(pena, map)
  }

  function redesenhar(): void {
    if (naSeta()) redesenharNaSeta()
    // O rascunho é de todas as ferramentas: só mexe nele quem está na mão.
    if (!naMao()) return
    rascunho.clear()
    const { map, pisoAtivo } = useMapStore.getState()
    const { escolhido, ruaNova, muralhaNova, caisNovo, aguaNova, monumentoNovo, modo } = useFerramentaDoBairro.getState()
    const pena = { g: rascunho, z: pxDaTela() }
    const traco = tracoDeAgora()
    if (traco !== null) {
      const doCais = traco.tipo === 'cais' && caisNovo.oQue !== 'farol' ? { largura: caisNovo.larguras[caisNovo.oQue], chao: FEITIOS_DO_CAIS[caisNovo.oQue].chao } : null
      riscarTraco(pena, map, traco, { rua: doCais ?? ruaNova, muralha: muralhaNova, agua: aguaNova })
      return
    }
    if (pisoAtivo !== 0) return
    if (roda !== null) riscarARoda(pena, roda, gradeDaCidade(map) * (poeFarol() ? RODA_DO_FAROL : modo === 'monumento' ? Math.min(MONUMENTOS[monumentoNovo].w, MONUMENTOS[monumentoNovo].d) / 2 : aguaNova.tamanho / 2))
    riscarAsBalsas(pena, map)
    if (escolhido !== null) riscarEscolhido(pena, map, escolhido)
    if (sobOMouse !== null && !mesmaCoisa(sobOMouse, modo === 'mover' ? escolhido : null)) riscarSobOMouse(pena, map, sobOMouse, modo === 'apagar')
    for (const alca of alcas) alca.riscar(pena, map)
  }

  /** O cartão diz como terminar enquanto o mestre põe quina por quina. */
  function dizerQueRisca(): void {
    const { riscando, setRiscando } = useFerramentaDoBairro.getState()
    if (riscando !== quinas.length > 0) setRiscando(quinas.length > 0)
  }

  function gestoDoTraco(tipo: TracoNaTela['tipo'], traco: readonly Ponto[]): GestoPedido {
    const { escolhas, paleta, ruaNova, muralhaNova, caisNovo: { oQue, larguras }, aguaNova } = useFerramentaDoBairro.getState()
    switch (tipo) {
      case 'bairro': return { tipo: 'contornar', contorno: traco, semente: outraSemente(), escolhas, paleta }
      case 'rua': return { tipo: 'puxarRua', id: crypto.randomUUID(), traco, ...ruaNova }
      case 'muralha': return { tipo: 'puxarMuralha', traco, medidas: muralhaNova }
      case 'agua': return { tipo: 'puxarABeira', traco, ...aguaNova }
      case 'cais': return oQue === 'farol' ? { tipo: 'porFarol', em: traco[0] } : { tipo: 'puxarRua', id: crypto.randomUUID(), traco, feitio: oQue, largura: larguras[oQue], chao: FEITIOS_DO_CAIS[oQue].chao }
    }
  }

  function entregar(tipo: TracoNaTela['tipo'], pontos: readonly RegionPoint[], livre: boolean): void {
    const { map } = useMapStore.getState()
    const g = gradeDaCidade(map)
    const traco = pontos.map((p): Ponto => [p.x / g, p.y / g])
    const [x, y] = traco[traco.length - 1]
    const este: TracoNaTela = { tipo, pontos, livre, fecha: false }
    esperando = este
    const aoAcabar = (): void => {
      if (esperando !== este) return
      esperando = null
      redesenhar()
    }
    fazerNaCidade(gestoDoTraco(tipo, traco), { onda: { x, y }, aoAcabar })
    redesenhar()
  }

  /** Segura o gesto antes de ele começar: o contorno perdido no fim dá raiva. */
  function impedido(): boolean {
    const { map, pisoAtivo } = useMapStore.getState()
    if (pisoAtivo !== 0) {
      avisar(AVISO_DO_TERREO)
      return true
    }
    const travada = camadaTravada(map, 'telhados') ?? camadaTravada(map, 'terreno')
    if (travada === null) return false
    avisarCamadaTravada(travada)
    return true
  }

  function largar(): void {
    mao = null
    quinas = []
    cursor = null
    sobOMouse = null
    roda = null
    for (const alca of alcas) alca.largar()
    dizerQueRisca()
  }

  function apagar(coisa: EscolhidoNaCidade, onda?: { readonly x: number; readonly y: number }): void {
    const como = onda === undefined ? {} : { onda }
    if (coisa.tipo === 'casa') fazerNaCidade({ tipo: 'apagarCasas', casas: [coisa.n] }, como)
    else if (coisa.tipo === 'rua') fazerNaCidade({ tipo: 'apagarRua', id: coisa.id }, como)
    else if (coisa.tipo === 'muralha') fazerNaCidade({ tipo: 'apagarMuralha', id: coisa.id }, como)
    else if (coisa.tipo === 'peca') fazerNaCidade({ tipo: 'mexerNaPraca', bairro: coisa.bairro, qual: coisa.qual, faz: { tirar: true } }, como)
    else if (coisa.tipo === 'ilha') fazerNaCidade({ tipo: 'apagarIlha', em: [coisa.x, coisa.y] }, como)
    else if (coisa.tipo === 'monumento') fazerNaCidade({ tipo: 'apagarMonumento', id: coisa.id }, como)
    else if (coisa.tipo === 'moinho') fazerNaCidade({ tipo: 'tirarMoinho', id: coisa.id }, como)
    else if (coisa.tipo === 'agua') useMapStore.getState().apagarAgua(coisa.id)
    else fazerNaCidade({ tipo: 'apagarBairro', bairro: coisa.id }, como)
  }

  const telhadoNaSeta = (p: RegionPoint): boolean => {
    const { map, pisoAtivo } = useMapStore.getState()
    return pisoAtivo === 0 && map.cidade !== undefined && (telhadoNoPonto(map, p) !== null || muralhaNoPonto(map, p) !== null || monumentoNaSeta(map, p) !== null) && !fichaNoPonto(map, p)
  }

  /** Na praça, o calçamento é chão: quem ganha do clique é a peça em cima dele, e dela só a ficha, o objeto ou outra coisa posta por cima. */
  const pecaNaSeta = (p: RegionPoint): boolean => {
    const { map, pisoAtivo } = useMapStore.getState()
    if (pisoAtivo !== 0 || camadaTravada(map, 'telhados') !== null || fichaNoPonto(map, p)) return false
    if (moinhoNoPonto(map, p) === null && (telhadoNoPonto(map, p) !== null || (pecaDaPracaNoPonto(map, p) === null && aguaNaSeta(map, p) === null))) return false
    const porCima = findSelectableAt(map, p)
    return porCima === null || porCima.kind === 'region'
  }

  /** O que a Selecionar pega da cidade aqui: a casa, a muralha ou a peça da praça. No vão do portão, a porta dele. */
  function naSetaNoPonto(p: RegionPoint): { readonly coisa: EscolhidoNaCidade | null; readonly portao: string | null } {
    const { map } = useMapStore.getState()
    const moinho = moinhoNoPonto(map, p)
    if (moinho !== null) return { coisa: { tipo: 'moinho', id: moinho.id }, portao: null }
    const casa = telhadoNoPonto(map, p)
    if (casa !== null) return { coisa: { tipo: 'casa', n: casa[N] }, portao: null }
    const muralha = muralhaNoPonto(map, p)
    if (muralha === null) {
      const monumento = monumentoNaSeta(map, p)
      if (monumento !== null) return { coisa: { tipo: 'monumento', id: monumento }, portao: null }
      const peca = pecaDaPracaNoPonto(map, p)
      const agua = peca === null ? aguaNaSeta(map, p) : null
      return { coisa: peca !== null ? { tipo: 'peca', bairro: peca.bairro, qual: peca.qual } : agua === null ? null : { tipo: 'agua', id: agua.id }, portao: null }
    }
    return muralha.portao === null ? { coisa: { tipo: 'muralha', id: muralha.id }, portao: null } : { coisa: null, portao: muralha.portao }
  }

  /** A escolha da cidade é exclusiva, como a do pino e a do papel: pegar outra coisa, ou outra ferramenta, solta a casa. */
  function soltarNaSeta(s: ReturnType<typeof useMapStore.getState>, antes: ReturnType<typeof useMapStore.getState>): void {
    const pegouOutra =
      (s.selection !== antes.selection && s.selection.length > 0) ||
      (s.selectedPinId !== antes.selectedPinId && s.selectedPinId !== null) ||
      (s.selectedConcealZoneId !== antes.selectedConcealZoneId && s.selectedConcealZoneId !== null)
    const largou = s.activeTool !== antes.activeTool && s.activeTool !== 'bairro' && s.activeTool !== 'select'
    const subiu = s.activeTool === 'select' && s.pisoAtivo !== antes.pisoAtivo
    if ((pegouOutra || largou || subiu) && useFerramentaDoBairro.getState().escolhido !== null) useFerramentaDoBairro.getState().escolher(null)
  }

  function clicar(p: RegionPoint): void {
    const { map, pisoAtivo } = useMapStore.getState()
    const { modo, escolher, dizer } = useFerramentaDoBairro.getState()
    const coisa = pisoAtivo === 0 ? noPonto(map, p) : null
    if (modo === 'mover') {
      escolher(coisa)
      // Quem escolhe a casa costuma abri-la em seguida: a planta já vai sendo feita.
      if (coisa?.tipo === 'casa') aquecerCasa(coisa.n)
      return
    }
    if (impedido()) return
    if (poeFarol()) {
      const g = gradeDaCidade(map)
      fazerNaCidade({ tipo: 'porFarol', em: [p.x / g, p.y / g] }, { onda: { x: p.x / g, y: p.y / g } })
      return
    }
    if (modo === 'monumento') {
      const [g, { monumentoNovo }] = [gradeDaCidade(map), useFerramentaDoBairro.getState()]
      fazerNaCidade({ tipo: 'porMonumento', qual: monumentoNovo, em: [p.x / g, p.y / g] }, { onda: { x: p.x / g, y: p.y / g } })
      return
    }
    if (coisa === null) dizer('Não há nada para apagar aqui.')
    // Um bairro inteiro nunca some num clique solto: o botão dele fica no cartão.
    else if (coisa.tipo === 'bairro' || coisa.tipo === 'ilha') dizer(`Clique numa casa, numa rua ou na muralha. Para apagar ${coisa.tipo === 'ilha' ? 'a ilha inteira, escolha a ilha' : 'o bairro inteiro, escolha o bairro'} em A cidade.`)
    else {
      sobOMouse = null
      const g = gradeDaCidade(map)
      apagar(coisa, { x: p.x / g, y: p.y / g })
    }
  }

  /** O que estava escolhido saiu do mapa (apagado ou desfeito): o cartão volta ao começo. */
  function soltarOQueSumiu(): void {
    const { escolhido, escolher } = useFerramentaDoBairro.getState()
    const { map } = useMapStore.getState()
    if (escolhido === null) return
    const existe = escolhido.tipo === 'moinho' ? moinhoPeloNumero(map.cidade, escolhido.id) !== null : escolhido.tipo === 'peca' ? pecaEscolhida(map, escolhido.bairro, escolhido.qual) !== null : escolhido.tipo === 'ilha' ? pontoDaIlha(map, [escolhido.x, escolhido.y]) !== null : escolhido.tipo === 'muralha' ? map.cidade?.muralhas?.some((m) => m.id === escolhido.id) === true : escolhido.tipo === 'casa' ? casaPeloNumero(map, escolhido.n) !== undefined : escolhido.tipo === 'rua' ? ruaDaCidade(map, escolhido.id) !== undefined : escolhido.tipo === 'agua' ? map.aguas?.some((a) => a.id === escolhido.id) === true : escolhido.tipo === 'monumento' ? map.cidade?.monumentos?.some((m) => m.id === escolhido.id) === true : map.cidade?.bairros.some((b) => b.id === escolhido.id) === true
    if (!existe) escolher(null)
  }

  const minimoDoTracado = (): { readonly minimo: number; readonly oQue: string } => {
    const tipo = oQueTraca()
    if (tipo === 'bairro' || tipo === 'agua') return { minimo: 3, oQue: tipo === 'bairro' ? 'O bairro' : 'O contorno' }
    return { minimo: 2, oQue: tipo === 'muralha' ? 'A muralha' : tipo === 'cais' ? 'O cais' : 'A rua' }
  }

  function terminar(): void {
    const pontos = quinas
    const tipo = oQueTraca()
    const { minimo } = minimoDoTracado()
    largar()
    if (tipo !== null && pontos.length >= minimo) entregar(tipo, pontos, false)
    else redesenhar()
  }

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    if (s.map.id !== antes.map.id) {
      largar()
      esperando = null
      useFerramentaDoBairro.getState().escolher(null)
    } else if (s.map.cidade !== antes.map.cidade || s.map.floor !== antes.map.floor || s.map.aguas !== antes.map.aguas) {
      sobOMouse = null
      soltarOQueSumiu()
    }
    // O mar saiu do mapa: o Cais e a Água saem do cartão com ele.
    if (s.map.aguas !== antes.map.aguas && SO_COM_MAR.has(useFerramentaDoBairro.getState().modo) && !temMar()) useFerramentaDoBairro.getState().setModo('mover')
    if (s.map.cidade !== antes.map.cidade && poeMonumento() && !ehCapital()) useFerramentaDoBairro.getState().setModo('mover')
    soltarNaSeta(s, antes)
    if (s.activeTool !== antes.activeTool) sobOMouse = null
    if (s.activeTool !== 'bairro' && s.activeTool !== 'select') return
    if (s.camera.scale !== antes.camera.scale || s.map !== antes.map || s.pisoAtivo !== antes.pisoAtivo || s.activeTool !== antes.activeTool) redesenhar()
  })
  const pararDeOuvirAFerramenta = useFerramentaDoBairro.subscribe((s, antes) => {
    // Trocar de modo no meio de um traço quina por quina desiste dele.
    if (s.modo !== antes.modo) largar()
    if (s.riscando === antes.riscando) redesenhar()
  })

  return {
    comecar(p) {
      if (oQueTraca() !== null) {
        if (quinas.length === 0 && impedido()) return
        esperando = null
      } else if (alcas.some((alca) => alca.pegar(p, pxDaTela()))) {
        if (impedido()) for (const alca of alcas) alca.largar()
        return
      }
      mao = { pontos: [{ x: p.x, y: p.y }], arrastou: false }
    },
    mover(p) {
      for (const alca of alcas) if (alca.puxando()) alca.levar(p)
      if (mao === null) return false
      const andou = distancia(p, mao.pontos[mao.pontos.length - 1])
      if (oQueTraca() === null) {
        if (andou < TREMOR_PX * pxDaTela()) return false
        mao = null
        return true
      }
      if (quinas.length > 0) {
        cursor = { x: p.x, y: p.y }
        redesenhar()
        return false
      }
      if (andou < (mao.arrastou ? PASSO_DA_MAO * gradeDaCidade(useMapStore.getState().map) : TREMOR_PX * pxDaTela())) return false
      mao.arrastou = true
      mao.pontos.push({ x: p.x, y: p.y })
      redesenhar()
      return false
    },
    soltar(p) {
      for (const alca of alcas) alca.soltar()
      const solto = mao
      mao = null
      if (solto === null) return
      const tipo = oQueTraca()
      const em = p ?? solto.pontos[0]
      if (tipo === null) {
        clicar(em)
        return
      }
      if (solto.arrastou || pincelaAgua()) {
        entregar(tipo, solto.pontos, true)
        return
      }
      if (fechaNoComeco(em)) {
        // O contorno do bairro é sempre fechado; a muralha só dá a volta se a linha voltar ao começo.
        if (tipo === 'muralha') quinas = [...quinas, quinas[0]]
        terminar()
        return
      }
      if (quinas.length === 0) useFerramentaDoBairro.getState().escolher(null)
      const ultima = quinas[quinas.length - 1]
      // O segundo clique do duplo cai no mesmo lugar: não é quina nova.
      if (ultima === undefined || distancia(em, ultima) > TREMOR_PX * pxDaTela()) quinas = [...quinas, { x: em.x, y: em.y }]
      cursor = null
      dizerQueRisca()
      redesenhar()
    },
    pairar(p) {
      if (quinas.length > 0) {
        cursor = { x: p.x, y: p.y }
        redesenhar()
        return
      }
      if (naMao() && (poeFarol() || poeMonumento() || pincelaAgua())) {
        roda = { x: p.x, y: p.y }
        redesenhar()
        return
      }
      const { map, pisoAtivo } = useMapStore.getState()
      const agora: EscolhidoNaCidade | null = naSeta() ? (telhadoNaSeta(p) || pecaNaSeta(p) ? naSetaNoPonto(p).coisa : null) : naMao() && oQueTraca() === null && pisoAtivo === 0 ? noPonto(map, p) : null
      if (mesmaCoisa(agora, sobOMouse)) return
      sobOMouse = agora
      redesenhar()
    },
    duploClique(p) {
      const { map, pisoAtivo, activeTool } = useMapStore.getState()
      if (pisoAtivo !== 0) return false
      const casa = activeTool === 'bairro' ? (oQueTraca() === null && useFerramentaDoBairro.getState().modo === 'mover' ? casaDaCidadeNoPonto(map, p) : null) : telhadoNoPonto(map, p)
      if (casa === null) return false
      if (impedido()) return true
      alternarTelhado(casa[N])
      return true
    },
    quinasDoTracado: () => quinas.length,
    minimoDoTracado,
    terminar,
    tirarUltimaQuina() {
      if (quinas.length === 0) return
      quinas = quinas.slice(0, -1)
      dizerQueRisca()
      redesenhar()
    },
    cancelar() {
      largar()
      esperando = null
    },
    redesenhar,
    telhadoNaSeta,
    pecaNaSeta,
    pegarNaSeta(p) {
      if (!pecaNaSeta(p)) return false
      const { coisa } = naSetaNoPonto(p)
      if (coisa?.tipo !== 'peca' && coisa?.tipo !== 'moinho') return false
      useFerramentaDoBairro.getState().escolher(coisa)
      return (coisa.tipo === 'moinho' ? doMoinho : daPraca).pegar(p, pxDaTela())
    },
    escolherNaSeta(p) {
      const { coisa, portao } = naSetaNoPonto(p)
      if (portao !== null) useMapStore.getState().setSelection([{ kind: 'wall', id: portao }])
      if (portao !== null || coisa !== null) useFerramentaDoBairro.getState().escolher(coisa)
      if (coisa?.tipo === 'casa') aquecerCasa(coisa.n)
    },
    apagarEscolhido() {
      const { escolhido } = useFerramentaDoBairro.getState()
      if (escolhido === null) return false
      if (!impedido()) apagar(escolhido)
      return true
    },
    soltarEscolhido: () => useFerramentaDoBairro.getState().escolher(null),
    destruir() {
      window.removeEventListener('keydown', aoTeclar, true)
      pararDeOuvirOMapa()
      pararDeOuvirAFerramenta()
    },
  }
}
