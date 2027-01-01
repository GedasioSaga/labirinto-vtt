/**
 * A CAVERNA no editor, com os modos do cartão: Mover anda no mapa; Cavar e Encher pincelam (Alt troca um pelo outro, e
 * `[` `]` mudam o pincel); Salão e Túnel traçam, à mão ou ponto a ponto, com a prévia dourada do que vai abrir. A Água pincela
 * (Alt tira), a Luz põe com um clique, Plantas e pedras tira e põe o que está solto no chão, e o Apagar tira só o que a Caverna pôs. Nos três e no Mover, o clique escolhe para o cartão.
 * Níveis e Abismo também pincelam (Alt volta ao chão de sempre), e a Ponte liga dois lugares (`caverna/ponteNaMao.ts`).
 *
 * O clique parado escolhe o salão, o túnel, o nível, o abismo, a água, a luz ou a ponte que está ali, em qualquer modo; o arrasto é do modo. Na Luz e em
 * Plantas e pedras o clique no chão já é o gesto. Com outra forma no cartão, quem traça é `caverna/porForma.ts`; levar com a mão o que está escolhido, no
 * Mover, é `caverna/edicao/levarAEscolhida.ts`, e puxar o contorno, os cantos e o giro dele, `caverna/edicao/alcasDaCaverna.ts`.
 *
 * Na SELECIONAR (a seta), a parte, a ponte ou a rocha em volta do que se cavou se escolhem na ordem de `canvas/ponteiro/ordemDoClique.ts`, e a escolhida
 * se puxa, se gira e se leva como no Mover, sem trocar de ferramenta. A rocha que enche o mapa todo não se pega. Na BORRACHA, a passada que começa na caverna
 * tira caverna; a que começa em outra coisa só apaga coisas.
 */
import { Graphics } from 'pixi.js'
import { FEATURES } from '../lib/features'
import { isEditableTarget, resolverAtalhoDeSom } from '../lib/keymap'
import { PINCEL_DA_CAVERNA, porSalao, porTunel, type GestoFeito } from '../regras/caverna/gestos'
import { CELULAS, ROCHA, ehAberta, ehDaCaverna } from '../regras/caverna/malha'
import { cavernaDoPiso, celulaDoMapa, gradeDaCaverna, larguraDaRocha } from '../regras/caverna/noMapa'
import { celulasDe, tem } from '../regras/caverna/partes/celulas'
import { voltasDoQueAbriu } from '../regras/caverna/previa'
import type { Ponto } from '../regras/cidade/contas'
import { PONTOS_DO_POLIGONO } from '../regras/formaDoTraco/formaDoTraco'
import { outraSemente } from '../stores/cidade/fazerACidade'
import { TECLA_DO_MODO_DA_CAVERNA, useFerramentaDaCaverna, type ModoDaCaverna } from '../stores/ferramentaDaCaverna'
import { porLuzNaCaverna } from '../stores/luzNaCaverna'
import { useMapStore } from '../stores/mapStore'
import { apagarAEscolhida, copiarAParte, GRANDE, modoNaMao, parteEscolhida, pegarAParteEm } from '../stores/parteEscolhida'
import { useToastStore } from '../stores/toastStore'
import type { MapData, RegionPoint } from '../types/map'
import type { CoisaNoPonto } from './canvas/ponteiro/descerNaOrdem'
import { criarAguaNaMao } from './caverna/aguaNaMao'
import type { CavernaNoMapa } from './caverna/cavernaNoMapa'
import { criarAlcasDaCaverna } from './caverna/edicao/alcasDaCaverna'
import { criarLevarAEscolhida } from './caverna/edicao/levarAEscolhida'
import { criarEnfeitesNaMao } from './caverna/enfeitesNaMao'
import { criarApagarNaMao, escolherNoPonto, noPonto, riscarDaCaverna } from './caverna/luzENoApagar'
import { criarPorForma } from './caverna/porForma'
import { cenaDoGesto, criarPincelada, gravarNaCaverna, terrenoTravado, type CenaDoGesto, type OQuePincela } from './caverna/pincelada'
import { criarPonteNaMao } from './caverna/ponteNaMao'
import { riscarPincel, riscarPrevia, type PreviaDaCaverna } from './caverna/riscosDaCaverna'
import type { GestoDasSoltas } from './soltas/gestoDasSoltas'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
/** O traço à mão guarda um ponto a cada tantos quadrados. */
const PASSO_DA_MAO = 0.4
/** O clique perto do primeiro ponto fecha o contorno do salão, em px da tela. */
const FECHA_ATE_PX = 12
const MODOS: readonly ModoDaCaverna[] = ['mover', 'cavar', 'encher', 'salao', 'tunel', 'niveis', 'abismo', 'ponte', 'agua', 'luz', 'enfeites', 'apagar']
/** Nestes o aperto em cima do que já existe espera: parado, é um clique que escolhe; andando, é o traço do modo. */
const ESPERAM: ReadonlySet<ModoDaCaverna> = new Set(['cavar', 'encher', 'niveis', 'abismo', 'agua'])

export interface GestoDaCavernaNoEditor {
  comecar: (p: RegionPoint, alt: boolean) => void
  /** Todos os pontos que o navegador juntou neste movimento. `iguala`: o Shift. `true` = o arrasto é de andar no mapa. */
  mover: (pontos: readonly RegionPoint[], iguala?: boolean) => boolean
  /** `null` = soltou fora do palco: o que já foi feito vale. `true` = com a seta, foi um clique parado na escolhida: quem decide é a ordem do clique. */
  soltar: (p: RegionPoint | null) => boolean
  pairar: (p: RegionPoint) => void
  pontosDoTracado: () => number
  minimoDoTracado: () => { readonly minimo: number; readonly oQue: string }
  terminar: () => void
  tirarUltimoPonto: () => void
  cancelar: () => void
  redesenhar: () => void
  /** O segundo clique numa planta: a parte da caverna que está embaixo dela. */
  escolherEmbaixo: (p: RegionPoint) => void
  /** O contorno e as alças da escolhida com a seta na mão, por cima do mapa. */
  readonly contorno: Graphics
  /** Com a seta: o aperto caiu numa alça da escolhida, ou o pincel da parte está ligado? Então o gesto é dela. */
  pegarAlcaNaSeta: (p: RegionPoint, alt: boolean) => boolean
  /** Com a seta: o aperto caiu no corpo da escolhida? Então ela vai com a mão. */
  pegarNaSeta: (p: RegionPoint) => boolean
  /** O dedo está no que a seta escolheu? */
  dedoNaEscolhida: (p: RegionPoint) => boolean
  /** O que a seta pega neste ponto, de cima para baixo. */
  noPonto: (p: RegionPoint) => readonly CoisaNoPonto[]
  soltarEscolhida: () => void
  /** `true` = havia caverna escolhida: ela saiu inteira do andar, ou o cadeado avisou. */
  apagarEscolhida: () => boolean
  /** Há caverna neste ponto para a borracha tirar? */
  temCavernaEm: (p: RegionPoint) => boolean
  /** A passada da borracha que começou na caverna. */
  readonly borracha: { readonly comecar: (p: RegionPoint) => void; readonly mover: (p: RegionPoint) => void; readonly soltar: () => void }
  destruir: () => void
}

const distancia = (a: RegionPoint, b: RegionPoint): number => Math.hypot(a.x - b.x, a.y - b.y)

export function criarGestoDaCaverna({ rascunho, noMapa, soltas }: { readonly rascunho: Graphics; readonly noMapa: Pick<CavernaNoMapa, 'rascunhar' | 'marcarOnda' | 'mostrarPlacas'>; readonly soltas: Pick<GestoDasSoltas, 'clicar'> }): GestoDaCavernaNoEditor {
  const pincelada = criarPincelada(noMapa)
  const agua = criarAguaNaMao()
  const enfeites = criarEnfeitesNaMao(noMapa)
  const apagar = criarApagarNaMao()
  const ponte = criarPonteNaMao(noMapa)
  /** O aperto em cima do que já existe, até a mão andar. */
  let toque: RegionPoint | null = null
  let mao: { readonly pontos: RegionPoint[]; arrastou: boolean } | null = null
  let quinas: RegionPoint[] = []
  let cursor: RegionPoint | null = null
  let alt = false
  /** A cena e o sorteio das colunas do traço em curso: a prévia mostra exatamente o que o soltar vai abrir. */
  let doTraco: (CenaDoGesto & { readonly map: MapData; readonly sorteio: number }) | null = null
  let quadro: number | null = null

  const naMao = (): boolean => useMapStore.getState().activeTool === 'caverna'
  const comASeta = (): boolean => useMapStore.getState().activeTool === 'select'
  /** A seta com uma parte ou uma ponte escolhida: as alças, o arrasto e as teclas são dela. */
  const naSeta = (): boolean => {
    const { tocada, parte } = useFerramentaDaCaverna.getState()
    return comASeta() && (tocada !== null || parte !== null)
  }
  const modo = modoNaMao
  const contorno = new Graphics()
  contorno.label = 'contornoDaParte'
  contorno.eventMode = 'none'
  let riscado = false
  const oQueTraca = (): 'salao' | 'tunel' | null => {
    const m = modo()
    return m === 'salao' || m === 'tunel' ? m : null
  }
  const oQuePincela = (): Exclude<OQuePincela, 'tirar'> | null => {
    switch (modo()) {
      case 'encher': return 'encher'
      case 'cavar': return alt ? 'encher' : 'cavar'
      case 'niveis': return alt ? 'planar' : 'nivel'
      case 'abismo': return alt ? 'planar' : 'abismo'
      default: return null
    }
  }
  const porForma = criarPorForma({ noMapa, alt: () => alt, oQuePincela })
  const levar = criarLevarAEscolhida()
  const alcas = criarAlcasDaCaverna()
  let comPlaca = false
  const pxDaTela = (): number => 1 / useMapStore.getState().camera.scale
  const gradeDeAgora = (): number => {
    const { map, pisoAtivo } = useMapStore.getState()
    return gradeDaCaverna(map, pisoAtivo)
  }
  const emQuadrados = ({ x, y }: RegionPoint): Ponto => [x / gradeDeAgora(), y / gradeDeAgora()]
  /** Com um traço aberto, o aperto é dele, e não das alças. */
  const semTraco = (): boolean => quinas.length === 0 && porForma.quantosCantos() === 0 && !ponte.temComeco()
  const dizerQuePuxa = (): void => useFerramentaDaCaverna.getState().setPuxando(levar.levando() || alcas.emGesto())

  // ---------------------------------------------------------------- teclado

  function aoTeclar(evento: KeyboardEvent): void {
    if (!naMao() && !naSeta()) return
    if (evento.key === 'Alt') {
      segurarAlt(true)
      return
    }
    const alvo = evento.target instanceof HTMLElement ? evento.target : null
    const modalAberto = document.querySelector('[aria-modal="true"]') !== null
    const [targetTagName, targetInputType, targetContentEditable] = [alvo?.tagName ?? '', alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo?.isContentEditable === true]
    const livre = !modalAberto && !isEditableTarget(targetTagName, targetInputType, targetContentEditable)
    if (livre && teclaDaEscolhida(evento)) {
      evento.preventDefault()
      evento.stopImmediatePropagation()
      return
    }
    // Com a seta, o `[` e o `]` só são do pincel de Aumentar e de Tirar um pedaço; o resto do teclado é o do editor.
    if (!naMao() && useFerramentaDaCaverna.getState().mexer === 'nada') return
    if ((evento.key === '[' || evento.key === ']') && !evento.ctrlKey && !evento.metaKey && livre) {
      evento.preventDefault()
      const { pincel, setPincel } = useFerramentaDaCaverna.getState()
      setPincel(pincel + (evento.key === ']' ? PINCEL_DA_CAVERNA.passo : -PINCEL_DA_CAVERNA.passo))
      return
    }
    if (!naMao()) return
    const numero = resolverAtalhoDeSom({ key: evento.key, code: evento.code, ctrlKey: evento.ctrlKey, metaKey: evento.metaKey, shiftKey: evento.shiftKey, altKey: evento.altKey, repeticao: evento.repeat, targetTagName, targetInputType, targetContentEditable, modalAberto })
    const semMais = !evento.ctrlKey && !evento.metaKey && !evento.altKey && !evento.shiftKey && livre
    const tecla = numero !== null ? String(numero) : semMais ? evento.key.toUpperCase() : null
    const novo = MODOS.find((m) => TECLA_DO_MODO_DA_CAVERNA[m] === tecla)
    if (novo === undefined) return
    evento.preventDefault()
    // O L e o X também são da Linha e da Zona oculta: com a Caverna na mão, valem o que o cartão dela diz.
    evento.stopImmediatePropagation()
    if (!evento.repeat) useFerramentaDaCaverna.getState().setModo(novo)
  }
  /** Esc larga, Delete apaga e Ctrl+D copia o que o clique escolheu. Com um traço aberto, as teclas são dele. `false` = não é com a escolhida. */
  function teclaDaEscolhida(evento: KeyboardEvent): boolean {
    const { tocada, mexer, setMexer, tocar } = useFerramentaDaCaverna.getState()
    const comTecla = evento.ctrlKey || evento.metaKey
    if (evento.key === 'Escape' && (levar.levando() || alcas.emGesto() || porForma.aberto() || toque !== null)) {
      largar()
      pedirRisco()
      return true
    }
    if (quinas.length > 0 || ponte.temComeco() || porForma.aberto() || mao !== null || pincelada.oQue() !== null) return false
    const escolheu = tocada !== null || parteEscolhida() !== null
    if (!escolheu) return false
    if (evento.key === 'Escape') {
      if (mexer === 'nada') tocar(null)
      else setMexer('nada')
      return true
    }
    if (!comTecla && (evento.key === 'Delete' || evento.key === 'Backspace')) return apagarAEscolhida()
    return comTecla && !evento.shiftKey && evento.key.toLowerCase() === 'd' && copiarAParte()
  }
  const aoSoltarTecla = (evento: KeyboardEvent): void => {
    if (evento.key === 'Alt') segurarAlt(false)
  }
  /** Trocou de janela com a tecla no fundo: o soltar dela nunca chega. */
  const aoSairDaJanela = (): void => segurarAlt(false)
  window.addEventListener('keydown', aoTeclar, true)
  window.addEventListener('keyup', aoSoltarTecla, true)
  window.addEventListener('blur', aoSairDaJanela)

  function segurarAlt(sim: boolean): void {
    if (alt === sim) return
    alt = sim
    pedirRisco()
  }

  // ---------------------------------------------------------------- o que se vê

  const fechaNoComeco = (p: RegionPoint): boolean => oQueTraca() === 'salao' && quinas.length > 2 && distancia(p, quinas[0]) < FECHA_ATE_PX * pxDaTela()

  function calcular(tipo: 'salao' | 'tunel', pontos: readonly RegionPoint[]): { readonly feito: GestoFeito; readonly com: CenaDoGesto } {
    const { map, pisoAtivo } = useMapStore.getState()
    if (doTraco === null || doTraco.map !== map) doTraco = { ...cenaDoGesto(map, pisoAtivo, true), map, sorteio: doTraco?.sorteio ?? outraSemente() }
    const { colunas, tunel } = useFerramentaDaCaverna.getState()
    const g = gradeDaCaverna(map, pisoAtivo)
    const traco = pontos.map((p): Ponto => [p.x / g, p.y / g])
    return { feito: tipo === 'salao' ? porSalao(doTraco.cena, traco, colunas, doTraco.sorteio) : porTunel(doTraco.cena, traco, tunel), com: doTraco }
  }

  function previaDeAgora(): PreviaDaCaverna | null {
    const tipo = oQueTraca()
    if (tipo === null) return null
    const livre = mao !== null && mao.arrastou && quinas.length === 0
    const pontos = livre && mao !== null ? mao.pontos : quinas.length > 0 && cursor !== null ? [...quinas, cursor] : quinas
    if (pontos.length === 0) return null
    const { feito, com } = calcular(tipo, pontos)
    return {
      voltas: feito.caixa === null ? [] : voltasDoQueAbriu(com.cena, feito.cena.celulas, feito.caixa),
      pontos,
      fechado: tipo === 'salao',
      quinas: livre ? [] : quinas,
      fecha: cursor !== null && fechaNoComeco(cursor),
    }
  }

  function redesenhar(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    if (riscado) contorno.clear()
    riscado = false
    // O rascunho é de todas as ferramentas, e com a seta é do laço: só mexe nele quem está na mão.
    if (!naMao() && !naSeta()) {
      if (comPlaca) noMapa.mostrarPlacas([])
      comPlaca = false
      return
    }
    const g = naMao() ? rascunho : contorno
    if (naMao()) rascunho.clear()
    else riscado = true
    const pena = { g, z: pxDaTela() }
    const { pincel, enfeites: { jeito } } = useFerramentaDaCaverna.getState()
    if (modo() === 'apagar' && cursor !== null) riscarDaCaverna(g, pena.z, noPonto(cursor))
    else {
      levar.riscar(g, pena.z, alcas.noAr())
      // Uma alça por cima do que ele está levando, ou do traço aberto, só atrapalha.
      const puxa = !levar.levando() && semTraco() && useFerramentaDaCaverna.getState().levada === null
      const placas = puxa ? alcas.riscar({ ...pena, grade: gradeDeAgora() }) : []
      if (placas.length > 0 || comPlaca) noMapa.mostrarPlacas(placas)
      comPlaca = placas.length > 0
    }
    agua.riscar(g)
    if (alcas.emGesto() || (!naMao() && useFerramentaDaCaverna.getState().mexer === 'nada')) return
    if (porForma.riscar(pena)) return
    if (porForma.vale()) {
      if (cursor !== null && porForma.forma() === 'pincel') riscarPincel(pena, cursor, (pincel / 2) * gradeDeAgora(), (useFerramentaDaCaverna.getState().mexer === 'tirar') !== alt)
      return
    }
    if (modo() === 'ponte') {
      ponte.riscar(pena)
      return
    }
    const previa = previaDeAgora()
    if (previa !== null) {
      riscarPrevia(pena, previa, gradeDeAgora())
      return
    }
    const oQue = pincelada.oQue() ?? oQuePincela()
    if (cursor !== null && (oQue !== null || modo() === 'agua' || modo() === 'enfeites')) riscarPincel(pena, cursor, (pincel / 2) * gradeDeAgora(), oQue === null ? (modo() === 'enfeites' ? (jeito === 'tirar') !== alt : alt) : oQue === 'encher' || oQue === 'planar')
  }
  /** A prévia refaz a conta do gesto: uma vez por quadro, e não por movimento. */
  function pedirRisco(): void {
    quadro ??= requestAnimationFrame(redesenhar)
  }

  /** O cartão diz como terminar enquanto o mestre põe ponto por ponto. */
  function dizerQueRisca(): void {
    const { riscando, setRiscando } = useFerramentaDaCaverna.getState()
    const aberto = quinas.length > 0 || porForma.quantosCantos() > 0 || (ponte.temComeco() && !ponte.puxando())
    if (riscando !== aberto) setRiscando(aberto)
  }

  // ---------------------------------------------------------------- o traço

  function largar(): void {
    pincelada.desistir()
    agua.desistir()
    enfeites.desistir()
    apagar.desistir()
    ponte.desistir()
    porForma.desistir()
    levar.desistir()
    alcas.cancelar()
    dizerQuePuxa()
    toque = null
    mao = null
    quinas = []
    doTraco = null
    dizerQueRisca()
  }

  function entregar(tipo: 'salao' | 'tunel', pontos: readonly RegionPoint[]): void {
    const { feito, com } = calcular(tipo, pontos)
    const ultimo = pontos[pontos.length - 1]
    const g = gradeDeAgora()
    noMapa.marcarOnda({ x: ultimo.x / g, y: ultimo.y / g })
    largar()
    useFerramentaDaCaverna.getState().pegarParte(null)
    gravarNaCaverna({ ...feito, nascida: com.nascida }, com.nascer, [feito.aviso])
    redesenhar()
  }

  const minimoDoTracado = (): { readonly minimo: number; readonly oQue: string } => (porForma.quantosCantos() > 0 ? { minimo: PONTOS_DO_POLIGONO, oQue: 'O polígono' } : modo() === 'ponte' ? { minimo: 2, oQue: 'A ponte' } : oQueTraca() === 'tunel' ? { minimo: 2, oQue: 'O túnel' } : { minimo: 3, oQue: 'O salão' })

  function terminar(): void {
    if (porForma.quantosCantos() > 0) {
      porForma.fechar()
      dizerQueRisca()
      redesenhar()
      return
    }
    if (modo() === 'ponte') {
      ponte.terminar()
      dizerQueRisca()
      redesenhar()
      return
    }
    const pontos = quinas
    const tipo = oQueTraca()
    if (tipo !== null && pontos.length >= minimoDoTracado().minimo) entregar(tipo, pontos)
    else {
      largar()
      redesenhar()
    }
  }

  // ---------------------------------------------------------------- quem mexe por fora

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    const outroLugar = s.map.id !== antes.map.id || s.pisoAtivo !== antes.pisoAtivo
    if (outroLugar) largar()
    // O recado é do último gesto, e a água ou a luz do cartão, deste andar: nem um nem outro vale na outra cena, no outro andar ou com outra ferramenta.
    if (outroLugar || (s.activeTool !== antes.activeTool && antes.activeTool === 'caverna')) {
      const { recado, dizer, tocar } = useFerramentaDaCaverna.getState()
      if (recado !== '') dizer('')
      tocar(null)
    }
    // A caverna é escolha exclusiva, como o pino e o papel: pegar outra coisa, outra ferramenta ou outro andar a solta.
    const pegouOutra = (s.selection !== antes.selection && s.selection.length > 0) || (s.selectedPinId !== antes.selectedPinId && s.selectedPinId !== null) || (s.selectedConcealZoneId !== antes.selectedConcealZoneId && s.selectedConcealZoneId !== null)
    if (antes.activeTool === 'select' && (s.activeTool !== 'select' || pegouOutra)) largarAParte()
    const { escolhida, escolher, parte, pegarParte } = useFerramentaDaCaverna.getState()
    // O Ctrl+Z, ou outra caverna, pode ter levado a parte que estava na mão.
    if (parte !== null && s.map.cavernas !== antes.map.cavernas && parteEscolhida() === null) pegarParte(null)
    if (escolhida && (outroLugar || pegouOutra || s.activeTool !== 'select' || cavernaDoPiso(s.map, s.pisoAtivo) === undefined)) escolher(false)
    if (s.activeTool !== 'caverna' && !naSeta()) return
    if (s.camera.scale !== antes.camera.scale || s.map !== antes.map || outroLugar || s.activeTool !== antes.activeTool) pedirRisco()
  })
  const pararDeOuvirAFerramenta = useFerramentaDaCaverna.subscribe((s, antes) => {
    // Trocar de modo no meio de um traço desiste dele.
    if (s.modo !== antes.modo || s.formas !== antes.formas || s.mexer !== antes.mexer) largar()
    if (s.riscando === antes.riscando && s.recado === antes.recado) pedirRisco()
  })

  // ---------------------------------------------------------------- o aperto

  /** O aperto caiu no que já existe, e o modo espera para saber se é clique ou arrasto? */
  function espera(p: RegionPoint): boolean {
    if (alt || porForma.aberto() || useFerramentaDaCaverna.getState().mexer !== 'nada') return false
    const porAqui = porForma.vale()
    if (porAqui ? porForma.forma() === 'poligono' || modo() === 'enfeites' : !ESPERAM.has(modo())) return false
    const { map, pisoAtivo } = useMapStore.getState()
    return ehAberta(celulaDoMapa(map, pisoAtivo, p)) || noPonto(p, modo() !== 'agua') !== null
  }

  /** A planta, o cogumelo ou a pedra debaixo do dedo: escolhida, a parte da caverna que estava na mão solta. */
  function escolherPlanta(p: RegionPoint): boolean {
    if (!soltas.clicar(p)) return false
    useFerramentaDaCaverna.getState().tocar(null)
    useFerramentaDaCaverna.getState().dizer('Só esta está escolhida. Clique nela de novo para escolher a parte da caverna que está embaixo.')
    return true
  }

  /** O clique parado escolhe o que está ali. `false` = não há o que escolher. Quem pinta água ou põe luz em cima da ponte não a escolhe. */
  const escolherAqui = (p: RegionPoint): boolean => escolherNoPonto(p, modo() !== 'agua' && modo() !== 'luz') || escolherPlanta(p) || pegarAParteEm(p, modo() === 'mover') === 'pegou'

  /** O gesto do modo começa neste ponto. */
  function agir(p: RegionPoint): void {
    const oQue = oQuePincela()
    if (porForma.vale()) porForma.comecar(p)
    else if (oQue !== null) pincelada.comecar(oQue, p)
    else if (modo() === 'agua') agua.comecar(p, alt)
    else if (modo() === 'enfeites') enfeites.comecar(p, alt)
    else if (modo() === 'apagar') apagar.comecar(p)
    else if (modo() === 'ponte') ponte.comecar(p)
    else {
      if (oQueTraca() === null || quinas.length > 0 || !terrenoTravado(useMapStore.getState().map)) mao = { pontos: [{ x: p.x, y: p.y }], arrastou: false }
      return
    }
    redesenhar()
  }

  function comecar(p: RegionPoint, comAlt: boolean): void {
    alt = comAlt
    cursor = p
    if ((semTraco() && alcas.apertar(emQuadrados(p), comAlt)) || levar.pegar(p)) return
    if (espera(p)) toque = { x: p.x, y: p.y }
    else agir(p)
  }

  // ---------------------------------------------------------------- a seta

  /** Solta a parte e a ponte. Sem nada na mão não mexe na store: todo aperto da seta passa aqui. */
  function largarAParte(): void {
    const { tocada, parte, tocar } = useFerramentaDaCaverna.getState()
    if (tocada !== null || parte !== null) tocar(null)
  }
  function naParte(p: RegionPoint): boolean {
    const parte = parteEscolhida()
    const [x, y] = emQuadrados(p)
    return parte !== null && tem(celulasDe(parte), Math.floor(x * CELULAS), Math.floor(y * CELULAS))
  }
  function dedoNaEscolhida(p: RegionPoint): boolean {
    const { map, pisoAtivo } = useMapStore.getState()
    const { tocada, escolhida } = useFerramentaDaCaverna.getState()
    if (escolhida) return celulaDoMapa(map, pisoAtivo, p) === ROCHA
    if (tocada === null) return naParte(p)
    const aqui = noPonto(p)
    return aqui !== null && aqui.que === tocada.que && aqui.id === tocada.id
  }
  /** A água e a luz da caverna são peças comuns para a seta, com a ficha delas. */
  function asDaSeta(p: RegionPoint): readonly CoisaNoPonto[] {
    const { map, pisoAtivo } = useMapStore.getState()
    if (!FEATURES.caverna || terrenoTravado(map)) return []
    const { tocada, escolhida } = useFerramentaDaCaverna.getState()
    const [ponto, celula] = [noPonto(p), celulaDoMapa(map, pisoAtivo, p)]
    const coisas: CoisaNoPonto[] = ponto?.que === 'ligacao' ? [{ escolhida: tocada?.que === 'ligacao' && tocada.id === ponto.id, escolher: () => useFerramentaDaCaverna.getState().tocar(ponto) }] : []
    if (ehAberta(celula)) {
      coisas.push({
        escolhida: naParte(p),
        escolher: () => {
          if (pegarAParteEm(p) === 'grande') useToastStore.getState().push('info', GRANDE)
        },
      })
    }
    if (celula === ROCHA && larguraDaRocha(map, pisoAtivo) !== null) coisas.push({ escolhida, escolher: () => useFerramentaDaCaverna.getState().escolher(true) })
    return coisas
  }

  return {
    contorno,
    comecar,
    pegarAlcaNaSeta(p, comAlt) {
      if (!naSeta() || terrenoTravado(useMapStore.getState().map)) return false
      if (useFerramentaDaCaverna.getState().mexer === 'nada' && alcas.cursorEm(emQuadrados(p)) === null) return false
      comecar(p, comAlt)
      return true
    },
    pegarNaSeta(p) {
      if (!naSeta() || terrenoTravado(useMapStore.getState().map) || !levar.pegar(p)) return false
      cursor = p
      return true
    },
    dedoNaEscolhida,
    noPonto: asDaSeta,
    mover(pontos, iguala = false) {
      const p = pontos[pontos.length - 1]
      if (p === undefined) return false
      cursor = p
      if (levar.levando() || alcas.emGesto()) {
        if (alcas.emGesto()) alcas.mover(emQuadrados(p), iguala)
        else levar.mover(p)
        dizerQuePuxa()
        pedirRisco()
        return false
      }
      if (toque !== null) {
        if (distancia(p, toque) < TREMOR_PX * pxDaTela()) return false
        const de = toque
        toque = null
        agir(de)
      }
      if (porForma.aberto()) {
        porForma.mover(pontos, iguala)
        pedirRisco()
        return false
      }
      if (pincelada.oQue() !== null) {
        pincelada.mover(pontos)
        pedirRisco()
        return false
      }
      if (enfeites.pintando()) {
        enfeites.mover(pontos)
        pedirRisco()
        return false
      }
      if (modo() === 'ponte') {
        ponte.mover(p)
        pedirRisco()
        return false
      }
      agua.mover(pontos)
      if (apagar.apagando()) apagar.mover(pontos)
      if (agua.pintando() || apagar.apagando()) {
        pedirRisco()
        return false
      }
      if (mao === null) return false
      const ultimo = mao.pontos[mao.pontos.length - 1]
      if (oQueTraca() === null) {
        if (distancia(p, ultimo) < TREMOR_PX * pxDaTela()) return false
        mao = null
        // No modo Luz a mão que arrastou desistiu do clique; só o Mover anda no mapa.
        return modo() === 'mover'
      }
      if (quinas.length === 0) {
        for (const q of pontos) {
          if (distancia(q, mao.pontos[mao.pontos.length - 1]) < (mao.arrastou ? PASSO_DA_MAO * gradeDeAgora() : TREMOR_PX * pxDaTela())) continue
          mao.arrastou = true
          mao.pontos.push({ x: q.x, y: q.y })
        }
      }
      pedirRisco()
      return false
    },
    soltar(p) {
      if (alcas.emGesto()) {
        alcas.soltar()
        dizerQuePuxa()
        redesenhar()
        return false
      }
      if (levar.levando()) {
        const parado = !levar.soltar() && p !== null
        if (parado && !comASeta() && !escolherAqui(p)) useFerramentaDaCaverna.getState().tocar(null)
        dizerQuePuxa()
        redesenhar()
        return parado && comASeta()
      }
      if (toque !== null) {
        const em = toque
        toque = null
        if (escolherAqui(em)) {
          redesenhar()
          return false
        }
        // Grande demais para escolher: o clique continua sendo o gesto do modo.
        agir(em)
      }
      if (porForma.aberto()) {
        const primeiro = porForma.quantosCantos() === 0
        porForma.soltar()
        if (primeiro && porForma.quantosCantos() === 1 && p !== null && naMao()) escolherAqui(p)
        dizerQueRisca()
        redesenhar()
        return false
      }
      if (pincelada.oQue() !== null) {
        pincelada.soltar()
        redesenhar()
        return false
      }
      if (modo() === 'enfeites') {
        enfeites.soltar()
        redesenhar()
        return false
      }
      if (modo() === 'ponte') {
        // Soltou fora do palco: não há outra ponta, e o que já estava posto continua esperando.
        if (p === null) ponte.desistir()
        else ponte.soltar(p)
        if (p !== null && ponte.temComeco()) pegarAParteEm(p)
        dizerQueRisca()
        redesenhar()
        return false
      }
      if (agua.pintando()) agua.soltar()
      if (apagar.apagando()) apagar.soltar()
      const solto = mao
      mao = null
      const tipo = oQueTraca()
      if (solto === null || tipo === null) {
        if (solto !== null && p !== null && modo() === 'luz' && !escolherNoPonto(p, false)) porLuzNaCaverna(p)
        if (solto !== null && p !== null && modo() === 'mover' && naMao()) escolherAqui(p)
        redesenhar()
        return false
      }
      const em = p ?? solto.pontos[0]
      if (solto.arrastou) {
        entregar(tipo, solto.pontos)
        return false
      }
      if (fechaNoComeco(em)) {
        terminar()
        return false
      }
      const ultima = quinas[quinas.length - 1]
      // O segundo clique do duplo cai no mesmo lugar: não é ponto novo.
      if (ultima === undefined || distancia(em, ultima) > TREMOR_PX * pxDaTela()) quinas = [...quinas, { x: em.x, y: em.y }]
      if (ultima === undefined) escolherAqui(em)
      dizerQueRisca()
      redesenhar()
      return false
    },
    pairar(p) {
      // A seta sem nada da caverna na mão: nenhuma conta no movimento do mouse.
      if (!naMao() && !naSeta()) return
      cursor = { x: p.x, y: p.y }
      ponte.pairar(cursor)
      porForma.pairar(cursor)
      useFerramentaDaCaverna.getState().setCursorDaAlca(semTraco() ? alcas.cursorEm(emQuadrados(cursor)) : null)
      if (oQueTraca() === null || quinas.length > 0 || porForma.vale()) pedirRisco()
    },
    pontosDoTracado: () => (ponte.temComeco() ? 1 : Math.max(quinas.length, porForma.quantosCantos())),
    minimoDoTracado,
    terminar,
    tirarUltimoPonto() {
      if (porForma.quantosCantos() > 0) {
        porForma.tirarUltimo()
        dizerQueRisca()
        redesenhar()
        return
      }
      if (ponte.temComeco()) {
        largar()
        redesenhar()
      }
      if (quinas.length === 0) return
      quinas = quinas.slice(0, -1)
      dizerQueRisca()
      redesenhar()
    },
    cancelar: largar,
    escolherEmbaixo(p) {
      pegarAParteEm(p, modo() === 'mover')
      redesenhar()
    },
    redesenhar,
    soltarEscolhida() {
      const { escolhida, escolher } = useFerramentaDaCaverna.getState()
      if (escolhida) escolher(false)
      if (comASeta()) largarAParte()
    },
    apagarEscolhida() {
      if (naSeta()) return apagarAEscolhida()
      const { escolhida, escolher } = useFerramentaDaCaverna.getState()
      if (!escolhida) return false
      if (!useMapStore.getState().apagarACaverna()) return true
      escolher(false)
      useToastStore.getState().push('info', 'A caverna deste andar saiu. Ctrl+Z traz de volta.')
      return true
    },
    temCavernaEm(p) {
      const { map, pisoAtivo } = useMapStore.getState()
      return FEATURES.caverna && ehDaCaverna(celulaDoMapa(map, pisoAtivo, p))
    },
    borracha: {
      comecar: (p) => void pincelada.comecar('tirar', p),
      mover: (p) => pincelada.mover([p]),
      soltar: pincelada.soltar,
    },
    destruir() {
      largar()
      if (quadro !== null) cancelAnimationFrame(quadro)
      window.removeEventListener('keydown', aoTeclar, true)
      window.removeEventListener('keyup', aoSoltarTecla, true)
      window.removeEventListener('blur', aoSairDaJanela)
      pararDeOuvirOMapa()
      pararDeOuvirAFerramenta()
      contorno.destroy()
    },
  }
}
