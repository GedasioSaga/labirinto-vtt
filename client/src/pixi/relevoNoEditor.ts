/**
 * O RELEVO no editor. Em QUALQUER modo do cartão, o clique numa forma que já existe a escolhe (com Shift, soma), e as alças dela puxam o contorno,
 * esticam e giram (`relevo/edicao/gestoDaEdicao.ts`). O arrasto é do modo: Escolher anda no mapa, abre a caixa ou leva o que está escolhido;
 * Montanha, Penhasco e Passagem se puxam, com a maquete do que vai nascer; Subir e descer e Material pincelam (Alt inverte, `[` `]` mudam o
 * pincel); Água puxa o rio e pincela o lago; Vulcão nasce como a montanha, com a lava e a cinza dele; Apagar tira o que o clique pega. Com o
 * pincel que soma ou tira ligado no cartão da forma, o traço é dela. Com o Retângulo, o Círculo, o Polígono ou o À mão, o traço dá a área do que
 * nasce (`relevo/criarPorForma.ts`), e no Polígono todo clique é um canto. Esc desiste, F vira o lado alto do penhasco, e cada gesto é um Ctrl+Z.
 *
 * Enquanto ele puxa, só os riscos andam: o relevo de verdade, com a pedra, a sombra e o passo, muda uma vez, ao soltar.
 *
 * COM A SETA (01/01/2027) a forma escolhida se puxa, se estica, se gira e se leva do mesmo jeito: a seta vale como o Escolher, e quem decide o que o
 * clique pega é a ordem de `canvas/ponteiro/ordemDoClique.ts`.
 */
import { Graphics } from 'pixi.js'

import { aguaNoPonto } from '../lib/agua/forma'
import { isEditableTarget, resolverAtalhoDeSom } from '../lib/keymap'
import { pisoDe } from '../lib/pisoDaEntidade'
import { DE_OUTRO } from '../regras/caverna/gestos'
import { comprimento, entre, type Ponto } from '../regras/cidade/contas'
import type { AreaDoTraco } from '../regras/formaDoTraco/formaDoTraco'
import { colunaDe, linhaDe } from '../regras/relevo/celulas'
import { andarNoPonto } from '../regras/relevo/aMao/andares'
import { parteQueVale, type ParteDaForma } from '../regras/relevo/aMao/contorno'
import { meioDaForma, somarOuTirar } from '../regras/relevo/aMao/editar'
import { apagarForma, celulasDoTraco, celulasNaArea, formaNoPonto, ladoDeCima, linhaDoRio, montanhaDe, mudarForma, outraSemente, passarPincel, pintar, porLago, porMontanha, porPassagem, porPenhasco, porRio, preverPassagem, preverRio, type CenaDoRelevo, type FeitoNoRelevo } from '../regras/relevo/gestos'
import { cadaUma, celulaEm, ehPedra, malhaDoPiso } from '../regras/relevo/malha'
import { dizerAltura, FUNDO, RAIO_DA_MONTANHA, TETO } from '../regras/relevo/medidas'
import { cenaDoRelevo, comOGestoNoRelevo, semChaoNenhum, type RelevoNoMapa } from '../regras/relevo/noMapa'
import { oQueSegura, vulcaoDaParte } from '../regras/relevo/partesDoVulcao'
import { montanhaDoVulcao } from '../regras/relevo/vulcao'
import { caraDaProxima, formaDeCriar, idsEscolhidos, LARGURA_DO_RIO_NO_RELEVO, PINCEL_DA_FORMA, PINCEL_DE_PLANTAS, PINCEL_DO_RELEVO, TECLA_DO_MODO_DO_RELEVO, useFerramentaDoRelevo, type ModoDoRelevo } from '../stores/ferramentaDoRelevo'
import { useMapStore } from '../stores/mapStore'
import { apagarEscolhidas, copiarEscolhidas, levaAte, moverEscolhidas, mudarEscolhida } from '../stores/formaEscolhida'
import { fazerOVulcao } from '../stores/vulcaoPronto'
import { TINTA_DO_MATERIAL } from '../texturas/relevo/medidas'
import type { Agua, MapData, RegionPoint } from '../types/map'
import type { FormaDoRelevo, MaterialDoRelevo } from '../types/mapa/relevo'
import { BRASA, LATAO } from './bairro/riscos'
import type { CoisaNoPonto } from './canvas/ponteiro/descerNaOrdem'
import { terrenoTravado } from './caverna/pincelada'
import { corDoHex } from './luz/partePura'
import { criarGestoDaEdicao } from './relevo/edicao/gestoDaEdicao'
import { longeDe, riscarCaixa } from './relevo/edicao/riscosDaEdicao'
import { criarNaArea, criarTracoPorForma } from './relevo/criarPorForma'
import { criarPincelDePlantas } from './relevo/pincelDePlantas'
import type { PenaDoRelevo } from './relevo/penaDoRelevo'
import type { Placa } from './relevo/placasDoRelevo'
import { reservasDoAndar } from './relevo/relevoDoMapa'
import type { RelevoNoCanvas } from './relevo/relevoNoMapa'
import { moldarMontanha, riscarForma, riscarMancha, riscarMontanha, riscarPassagem, riscarPenhasco, riscarPincel, riscarRio, type Maquete } from './relevo/riscosDoRelevo'
import type { GestoDasSoltas } from './soltas/gestoDasSoltas'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
/** O traço guarda um ponto a cada tantos quadrados. */
const PASSO_DA_MAO = 0.4
/** A maquete muda de tamanho de quarto em quarto de quadrado: abaixo disso o olho não vê, e a conta pesa. */
const PASSO_DO_RAIO = 0.25
/** A cor do pincel que volta o chão ao Automático. */
const TINTA_DO_AUTOMATICO = 0xeceae4
const CLARO = 0xfffaee
const MODOS: readonly ModoDoRelevo[] = ['mover', 'montanha', 'altura', 'penhasco', 'passagem', 'material', 'apagar', 'agua', 'vulcao', 'plantas']

const MATERIAL_POR_BAIXO = 'Aqui já há Sala, piso ou Caminho: o material fica por baixo e não aparece.'

const AJUDA = {
  rio: 'Puxe pelo caminho do rio e solte. Ele corre para o lado mais baixo.',
  montanha: 'Puxe para o tamanho e solte. Esc desiste.',
  penhasco: 'Solte para erguer. F troca o lado alto, Esc desiste.',
  caixa: 'Solte para escolher o que tem o meio dentro da caixa.',
  somar: 'O que o pincel cobrir entra na forma. Alt tira.',
  tirar: 'O que o pincel cobrir sai da forma. Alt soma.',
  poligono: 'Clique o próximo canto. Enter fecha, Backspace tira o último e Esc desiste.',
  outros: 'Solte para valer. Esc desiste.',
}
const AREA_PEQUENA = 'Ficou pequeno demais: puxe uma área maior.'
const SO_NO_ESCOLHER: ReadonlySet<FormaDoRelevo['tipo']> = new Set(['pincel', 'tinta'])
/** O chão pintado e o chão subido no pincel cobrem muito mapa: nos modos de criar, o clique neles vale para a montanha que está embaixo, ou cria como sempre. */
const sePega = (modo: ModoDoRelevo) => (f: FormaDoRelevo): boolean => modo === 'mover' || !SO_NO_ESCOLHER.has(f.tipo) || vulcaoDaParte(cenaDeAgora().piso, f.id) !== undefined

/** No mapa em branco a forma nasce de grama, a cor que a maquete já mostrava ao puxar; o cartão muda depois. */
const comChao = <T extends { readonly material?: MaterialDoRelevo }>(escolhas: T): T =>
  escolhas.material === undefined && semChaoNenhum(useMapStore.getState().map) ? { ...escolhas, material: 'grama' } : escolhas

/** O que o clique pega: a forma e, na montanha, o andar debaixo do dedo. */
interface Tocada {
  readonly forma: FormaDoRelevo
  readonly parte: ParteDaForma
}

/**
 * O clique na lava ou na cinza de um vulcão pega o vulcão inteiro; com ele já na mão, o clique seguinte pega só o rio, a cinza ou a boca que está
 * debaixo do dedo. `sempreInteiro`: somar com Shift é com a forma toda.
 */
function tocar([x, y]: Ponto, modo: ModoDoRelevo, sempreInteiro = false): Tocada | null {
  const cena = cenaDeAgora()
  if (cena.piso.formas.length === 0) return null
  const forma = formaNoPonto(cena, x, y, sePega(modo))
  if (forma === null) return null
  const dono = vulcaoDaParte(cena.piso, forma.id)
  if (dono === undefined) return { forma, parte: forma.tipo === 'montanha' ? andarNoPonto(forma, x, y) : null }
  const { escolhido } = useFerramentaDoRelevo.getState()
  const jaNaMao = escolhido === dono.id || (escolhido !== null && dono.vulcao?.partes.includes(escolhido) === true)
  if (sempreInteiro || !jaNaMao) return { forma: dono, parte: null }
  return forma.tipo === 'lago' ? { forma: dono, parte: 'cratera' } : { forma, parte: null }
}

/** A montanha e o vulcão se puxam igual. São dois tipos, e não um com os dois nomes, para o compilador saber qual sobrou depois de cada `if`. */
interface TracoQueErgue<T extends 'montanha' | 'vulcao'> {
  readonly tipo: T
  readonly x: number
  readonly y: number
  readonly semente: number
  raio: number
}

type Traco =
  | TracoQueErgue<'montanha'>
  | TracoQueErgue<'vulcao'>
  | { readonly tipo: 'penhasco'; readonly pontos: Ponto[]; virado: boolean }
  | { readonly tipo: 'passagem'; readonly a: Ponto; b: Ponto }
  | { readonly tipo: 'altura' | 'material'; readonly pontos: Ponto[]; readonly desce: boolean; readonly celulas: Set<number> }
  | { readonly tipo: 'rio' | 'lago'; readonly pontos: Ponto[]; readonly celulas: Set<number> }
  /** O pincel que soma chão à forma escolhida, ou tira dela. */
  | { readonly tipo: 'mexida'; readonly pontos: Ponto[]; readonly tira: boolean; readonly celulas: Set<number> }
  /** A área de uma forma nova; os pontos dela moram no gesto da forma. */
  | { readonly tipo: 'area' }
  /** O pincel de plantas e pedras; o que ele já pegou mora nele. */
  | { readonly tipo: 'plantas' }
  /** Escolher e Apagar: o que está debaixo do dedo. `leva` = o que está escolhido vai junto com a mão. */
  | { readonly tipo: 'toque'; readonly de: Ponto; readonly forma: FormaDoRelevo | null; readonly leva: boolean; andou: Ponto | null }
  /** A caixa de seleção. */
  | { readonly tipo: 'caixa'; readonly de: Ponto; ate: Ponto }

/** O aperto, antes de se saber se é clique ou arrasto. */
interface Aperto {
  readonly de: Ponto
  readonly tocada: Tocada | null
  readonly shift: boolean
  andou: boolean
}

export interface GestoDoRelevoNoEditor {
  comecar: (p: RegionPoint, alt: boolean, shift?: boolean) => void
  /** `true` = o arrasto é de andar no mapa. */
  mover: (pontos: readonly RegionPoint[], shift?: boolean) => boolean
  /** `null` = soltou fora do palco: o que já foi puxado vale. `true` = com a seta, foi um clique parado na escolhida: quem decide é a ordem do clique. */
  soltar: (p: RegionPoint | null) => boolean
  pairar: (p: RegionPoint) => void
  cancelar: () => void
  redesenhar: () => void
  /** O contorno e as alças da escolhida com a seta na mão, por cima do mapa. */
  readonly contorno: Graphics
  /** Com a seta: o aperto caiu numa alça da escolhida, ou o pincel da forma está ligado? Então o gesto é dela. */
  pegarAlcaNaSeta: (p: RegionPoint, alt: boolean) => boolean
  /** Com a seta: o aperto caiu no corpo da escolhida? Então ela vai com a mão. */
  pegarNaSeta: (p: RegionPoint) => boolean
  /** O dedo está na escolhida? */
  dedoNaEscolhida: (p: RegionPoint) => boolean
  /** O que a seta pega neste ponto, de cima para baixo. */
  noPonto: (p: RegionPoint) => readonly CoisaNoPonto[]
  /** Há montanha, penhasco, rio, lago ou vulcão desenhado por cima do Chão que forra o mapa? A peça de Chão pequena fica por cima deles. */
  cobreOForro: (p: RegionPoint) => boolean
  soltarEscolhido: () => void
  /** O segundo clique numa planta: a forma que está embaixo dela. */
  escolherEmbaixo: (p: RegionPoint) => void
  /** `true` = havia forma escolhida: ela saiu, ou o cadeado avisou. */
  apagarEscolhido: () => boolean
  /** Ctrl+D. `true` = havia forma escolhida. */
  copiarEscolhido: () => boolean
  /** O polígono aberto: quantos cantos já tem, fechar e tirar o último. */
  pontosDoTracado: () => number
  terminar: () => void
  tirarUltimoPonto: () => void
  /** Há pedra, passagem ou ponte neste ponto? No alto liso quem responde é o que está em cima dele. */
  temRelevoEm: (p: RegionPoint) => boolean
  /** A Borracha: tira a forma deste ponto. */
  apagarEm: (p: RegionPoint) => void
  dizerAQueda: RelevoNoCanvas['dizerAQueda']
  destruir: () => void
}

const cenaDeAgora = (): CenaDoRelevo => {
  const { map, pisoAtivo } = useMapStore.getState()
  return cenaDoRelevo(map, pisoAtivo)
}

/** A água do andar em edição debaixo do dedo, do relevo ou não. */
function aguaAqui([x, y]: Ponto): Agua | null {
  const { map, pisoAtivo } = useMapStore.getState()
  const { grade } = cenaDoRelevo(map, pisoAtivo).piso
  return aguaNoPonto((map.aguas ?? []).filter((a) => pisoDe(a) === pisoAtivo), map.grid, x * grade, y * grade)
}

function formaPresa(p: RegionPoint): FormaDoRelevo | null {
  const cena = cenaDeAgora()
  if (cena.piso.formas.length === 0) return null
  const [x, y] = [p.x / cena.piso.grade, p.y / cena.piso.grade]
  const forma = formaNoPonto(cena, x, y)
  if (forma === null || forma.tipo === 'passagem' || forma.tipo === 'ponte') return forma
  const M = malhaDoPiso(cena.piso, cena.medida)
  return M.pass[celulaEm(M, x, y)] !== 0 || ehPedra(M, celulaEm(M, x, y)) ? forma : null
}

const CLIQUE_DE_NOVO = 'Só esta planta está escolhida. Clique nela de novo para escolher a forma que está embaixo.'

export function criarGestoDoRelevo({ rascunho, noMapa, soltas }: { readonly rascunho: Graphics; readonly noMapa: Pick<RelevoNoCanvas, 'mostrarPlacas' | 'dizerAQueda' | 'plantasPerto'>; readonly soltas: Pick<GestoDasSoltas, 'clicar'> }): GestoDoRelevoNoEditor {
  let traco: Traco | null = null
  let aperto: Aperto | null = null
  let cursor: Ponto | null = null
  let alt = false
  let quadro: number | null = null
  let maquete: { readonly chave: string; readonly molde: Maquete } | null = null
  /** A forma que o clique pegaria agora. */
  let passando: FormaDoRelevo | null = null
  let sementes = 0
  /** O Shift do movimento de agora: iguala os lados da área. */
  let igual = false

  const naMao = (): boolean => useMapStore.getState().activeTool === 'relevo'
  const comASeta = (): boolean => useMapStore.getState().activeTool === 'select'
  /** A seta com uma forma escolhida: as alças, o arrasto e as teclas são dela. */
  const naSeta = (): boolean => comASeta() && useFerramentaDoRelevo.getState().escolhido !== null
  /** A seta não cria nada: o modo que ficou ligado na ferramenta não vale, e ela age como o Escolher. */
  const ferramenta = (): ReturnType<typeof useFerramentaDoRelevo.getState> => {
    const f = useFerramentaDoRelevo.getState()
    return f.modo !== 'mover' && comASeta() ? { ...f, modo: 'mover' } : f
  }
  const contorno = new Graphics()
  contorno.label = 'contornoDaForma'
  contorno.eventMode = 'none'
  let [comPlacas, riscado] = [false, false]
  const limparContorno = (): void => {
    if (riscado) contorno.clear()
    riscado = false
  }
  const mostrarPlacas = (placas: readonly Placa[]): void => {
    if (placas.length > 0 || comPlacas) noMapa.mostrarPlacas(placas)
    comPlacas = placas.length > 0
  }
  const pxDaTela = (): number => 1 / useMapStore.getState().camera.scale
  const noQuadrado = (p: RegionPoint): Ponto => {
    const { grade } = cenaDeAgora().piso
    return [p.x / grade, p.y / grade]
  }
  const tremeu = (a: Ponto, b: Ponto): boolean => comprimento(a[0] - b[0], a[1] - b[1]) * cenaDeAgora().piso.grade <= TREMOR_PX * pxDaTela()
  const desce = (): boolean => ferramenta().novo.altura.desce !== alt
  const pxPorQuadrado = (): number => cenaDeAgora().piso.grade / pxDaTela()
  const edicao = criarGestoDaEdicao({ cena: cenaDeAgora, pxPorQuadrado })
  const porArea = criarTracoPorForma({ forma: () => formaDeCriar(ferramenta()), tamanho: () => ferramenta().pincelDaForma, pxPorQuadrado })
  const asPlantas = criarPincelDePlantas({ plantasPerto: noMapa.plantasPerto })
  /** O pincel que soma ou tira está na mão? O Alt troca um pelo outro. */
  const pincelNaForma = (): 'somar' | 'tirar' | null => {
    const { mexer, escolhido, modo } = ferramenta()
    if (mexer === 'pontos' || escolhido === null || modo === 'apagar') return null
    return (mexer === 'tirar') !== alt ? 'tirar' : 'somar'
  }

  function alturaEm([x, y]: Ponto): number {
    const { piso, medida } = cenaDeAgora()
    const M = malhaDoPiso(piso, medida)
    const q = celulaEm(M, x, y)
    return q < 0 ? 0 : M.pass[q] === 0 ? M.H[q] : M.Z[q]
  }

  // ---------------------------------------------------------------- gravar

  /** O gesto inteiro num passo do desfazer; o cartão diz o que o mestre precisa saber. */
  const gravar = (conta: (cena: CenaDoRelevo) => FeitoNoRelevo, escolhe: boolean): boolean => gravarNoMapa((map, piso) => comOGestoNoRelevo(map, piso, conta(cenaDoRelevo(map, piso))), escolhe)

  function gravarNoMapa(conta: (map: MapData, piso: number) => RelevoNoMapa, escolhe: boolean): boolean {
    const r = useMapStore.getState().noRelevo(conta)
    if (r === null) return false
    if (escolhe && r.id !== null) ferramenta().escolher(r.id)
    ferramenta().dizer(r.avisos.join(' '))
    return true
  }

  /** O vulcão sai do worker: a tela segue andando enquanto a lava acha o caminho. */
  async function nascerOVulcao(...pedido: Parameters<typeof fazerOVulcao>): Promise<void> {
    const r = await fazerOVulcao(...pedido)
    if (r === null) return
    if (r.id !== null) ferramenta().escolher(r.id)
    ferramenta().dizer(r.avisos.join(' '))
  }

  function apagar(forma: FormaDoRelevo): void {
    if (gravar((cena) => apagarForma(cena, forma.id), false)) passando = null
  }

  /** O clique numa forma. Com Shift, ela entra nas escolhidas ou sai delas. */
  function pegar({ forma, parte }: Tocada, shift: boolean): void {
    const { escolher, somar, setParte } = ferramenta()
    if (shift) somar(forma.id)
    else {
      escolher(forma.id)
      setParte(parte)
    }
  }

  function virar(): boolean {
    if (traco?.tipo === 'penhasco') {
      traco.virado = !traco.virado
      pedirRisco()
      return true
    }
    const { escolhido } = ferramenta()
    const forma = cenaDeAgora().piso.formas.find((f) => f.id === escolhido)
    if (forma?.tipo !== 'penhasco') return false
    if (forma.area !== undefined) {
      ferramenta().dizer('O contorno deste penhasco é seu: puxe os pontos para o lado que quiser.')
      return true
    }
    gravar((cena) => mudarForma(cena, forma.id, { lado: forma.lado === 1 ? -1 : 1 }), true)
    return true
  }

  // ---------------------------------------------------------------- teclado

  function aoTeclar(evento: KeyboardEvent): void {
    if (!naMao() && !naSeta()) return
    if (evento.key === 'Escape' && (traco !== null || edicao.emGesto() || porArea.aberto())) {
      // O Esc no meio do arrasto desfaz só o arrasto: a forma continua na mão.
      evento.preventDefault()
      evento.stopImmediatePropagation()
      desistir()
      pedirRisco()
      return
    }
    if (evento.key === 'Alt') {
      segurarAlt(true)
      return
    }
    const alvo = evento.target instanceof HTMLElement ? evento.target : null
    const modalAberto = document.querySelector('[aria-modal="true"]') !== null
    const [targetTagName, targetInputType, targetContentEditable] = [alvo?.tagName ?? '', alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo?.isContentEditable === true]
    const livre = !evento.ctrlKey && !evento.metaKey && !modalAberto && !isEditableTarget(targetTagName, targetInputType, targetContentEditable)
    const { modo, novo, mudarNovo, setModo } = ferramenta()
    if (livre && (evento.key === '[' || evento.key === ']') && (pincelNaForma() !== null || formaDeCriar(ferramenta()) === 'pincel')) {
      evento.preventDefault()
      const { min, max, passo } = PINCEL_DA_FORMA
      ferramenta().setPincelDaForma(entre(ferramenta().pincelDaForma + (evento.key === ']' ? passo : -passo), min, max))
      return
    }
    // Com a seta na mão, as letras e os números são os atalhos de sempre do editor.
    if (!naMao()) return
    if (livre && (evento.key === '[' || evento.key === ']') && modo === 'agua' && formaDeCriar(ferramenta()) === null) {
      evento.preventDefault()
      const rio = novo.agua.tipo === 'rio'
      const { min, max, passo } = rio ? LARGURA_DO_RIO_NO_RELEVO : PINCEL_DO_RELEVO
      const vai = entre((rio ? novo.agua.largura : novo.agua.tamanho) + (evento.key === ']' ? passo : -passo), min, max)
      mudarNovo('agua', rio ? { largura: vai } : { tamanho: vai })
      return
    }
    if (livre && (evento.key === '[' || evento.key === ']') && (modo === 'altura' || modo === 'material') && formaDeCriar(ferramenta()) === null) {
      evento.preventDefault()
      const { min, max, passo } = PINCEL_DO_RELEVO
      mudarNovo(modo, { tamanho: entre(novo[modo].tamanho + (evento.key === ']' ? passo : -passo), min, max) })
      return
    }
    if (livre && (evento.key === '[' || evento.key === ']') && modo === 'plantas') {
      evento.preventDefault()
      const { min, max, passo } = PINCEL_DE_PLANTAS
      mudarNovo('plantas', { tamanho: entre(novo.plantas.tamanho + (evento.key === ']' ? passo : -passo), min, max) })
      return
    }
    // O zero não é tecla de som, como as outras nove: só o Relevo na mão o usa, e o Ctrl+0 do zoom segue dele.
    if (livre && evento.key === '0' && !evento.altKey && !evento.shiftKey) {
      evento.preventDefault()
      setModo('plantas')
      return
    }
    // O F do mapa enquadra a cena: com um penhasco na mão ele é só o de virar.
    if (livre && !evento.altKey && !evento.shiftKey && evento.key.toLowerCase() === 'f' && virar()) {
      evento.preventDefault()
      evento.stopImmediatePropagation()
      return
    }
    const tecla = resolverAtalhoDeSom({ key: evento.key, code: evento.code, ctrlKey: evento.ctrlKey, metaKey: evento.metaKey, shiftKey: evento.shiftKey, altKey: evento.altKey, repeticao: evento.repeat, targetTagName, targetInputType, targetContentEditable, modalAberto })
    const outro = MODOS.find((m) => TECLA_DO_MODO_DO_RELEVO[m] === tecla)
    if (outro === undefined) return
    evento.preventDefault()
    setModo(outro)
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

  function riscarTraco(pena: PenaDoRelevo, t: Traco): readonly Placa[] {
    const { novo, setPuxando } = ferramenta()
    const ajudar = (texto: string, ruim = false): void => setPuxando({ texto, ruim })
    if (t.tipo === 'montanha' || t.tipo === 'vulcao') {
      ajudar(AJUDA.montanha)
      const m = t.tipo === 'vulcao' ? montanhaDoVulcao({ ...novo.vulcao, raio: t.raio }, [t.x, t.y], t.semente) : montanhaDe({ ...novo.montanha, x: t.x, y: t.y, raio: t.raio, semente: t.semente })
      const chave = JSON.stringify(m)
      if (maquete?.chave !== chave) maquete = { chave, molde: moldarMontanha(m) }
      return riscarMontanha(pena, maquete.molde, m)
    }
    if (t.tipo === 'penhasco') {
      ajudar(AJUDA.penhasco)
      return t.pontos.length < 2 ? [] : riscarPenhasco(pena, { linha: t.pontos, lado: ladoDoPenhasco(t), altura: novo.penhasco.altura, fundo: novo.penhasco.fundo })
    }
    if (t.tipo === 'passagem') {
      if (tremeu(t.a, t.b)) {
        ajudar(AJUDA.outros)
        return []
      }
      const prevista = preverPassagem(cenaDeAgora(), t.a, t.b, novo.passagem)
      const falta = prevista.recusa ?? prevista.aviso
      ajudar(falta ?? AJUDA.outros, falta !== null)
      return riscarPassagem(pena, t.a, t.b, prevista, alturaEm)
    }
    if (t.tipo === 'toque') return []
    if (t.tipo === 'plantas') {
      ajudar(AJUDA.outros)
      asPlantas.riscar(pena)
      return []
    }
    if (t.tipo === 'area') {
      ajudar(porArea.cantos().length > 0 ? AJUDA.poligono : AJUDA.outros)
      return porArea.riscarPrevia(pena)
    }
    if (t.tipo === 'caixa') {
      ajudar(AJUDA.caixa)
      riscarCaixa(pena, t.de, t.ate)
      return []
    }
    if (t.tipo === 'mexida') {
      ajudar(t.tira ? AJUDA.tirar : AJUDA.somar)
      riscarMancha(pena, t.celulas, t.tira ? BRASA : LATAO, 0.4)
      return []
    }
    if (t.tipo === 'rio') {
      ajudar(AJUDA.rio)
      const caminho = linhaDoRio(t.pontos)
      return caminho === null ? [] : riscarRio(pena, caminho, novo.agua.largura, corDoHex(caraDaProxima(novo.agua).cor), preverRio(cenaDeAgora(), caminho, novo.agua.largura))
    }
    ajudar(AJUDA.outros)
    if (t.tipo === 'lago') {
      riscarMancha(pena, t.celulas, corDoHex(caraDaProxima(novo.agua).cor), 0.6)
      return []
    }
    if (t.tipo === 'altura') riscarMancha(pena, t.celulas, t.desce ? BRASA : LATAO, 0.3)
    else riscarMancha(pena, t.celulas, novo.material.material === undefined ? TINTA_DO_AUTOMATICO : TINTA_DO_MATERIAL[novo.material.material], 0.5)
    return []
  }

  /** O anel do pincel e a forma debaixo do mouse. */
  function riscarMira(pena: PenaDoRelevo, [x, y]: Ponto): readonly Placa[] {
    const { modo, novo, pincelDaForma } = ferramenta()
    const naForma = pincelNaForma()
    if (naForma !== null) {
      riscarPincel(pena, [x, y], pincelDaForma, naForma === 'tirar' ? BRASA : LATAO)
      return []
    }
    // Quem vai pegar uma alça não vai criar nada: o pincel e o contorno da forma de trás só atrapalhariam.
    if (ferramenta().cursorDaAlca !== null) return []
    if (passando !== null && !idsEscolhidos(ferramenta()).includes(passando.id)) riscarForma(pena, passando, cenaDeAgora().medida, modo === 'apagar' ? BRASA : CLARO, 1.5)
    const area = formaDeCriar(ferramenta())
    if (area !== null) {
      if (area === 'pincel') riscarPincel(pena, [x, y], pincelDaForma, LATAO)
      return []
    }
    if (modo === 'altura') {
      riscarPincel(pena, [x, y], novo.altura.tamanho, desce() ? BRASA : LATAO)
      const h = Math.round(alturaEm([x, y]))
      const vai = entre(h + (desce() ? -novo.altura.degrau : novo.altura.degrau), FUNDO, TETO)
      return [{ x: x * pena.grade, y: (y - novo.altura.tamanho / 2) * pena.grade, texto: `${dizerAltura(h)} vira ${dizerAltura(vai)}`, acima: 18 }]
    }
    if (modo === 'plantas') asPlantas.mirar(pena, [x, y], alt)
    if (modo === 'agua') riscarPincel(pena, [x, y], novo.agua.tipo === 'rio' ? novo.agua.largura : novo.agua.tamanho, corDoHex(caraDaProxima(novo.agua).cor))
    if (modo === 'material') riscarPincel(pena, [x, y], novo.material.tamanho, novo.material.material === undefined ? TINTA_DO_AUTOMATICO : TINTA_DO_MATERIAL[novo.material.material])
    return []
  }

  /** O aperto em cima de uma forma ainda pode ser o clique que a escolhe: a maquete e a tinta esperam a mão andar. */
  const esperando = (): boolean => aperto !== null && !aperto.andou && aperto.tocada !== null

  function redesenhar(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    limparContorno()
    // O rascunho é de todas as ferramentas, e com a seta é do laço: só mexe nele quem está na mão.
    if (!naMao() && !naSeta()) {
      mostrarPlacas([])
      return
    }
    const g = naMao() ? rascunho : contorno
    if (naMao()) rascunho.clear()
    else riscado = true
    const pena: PenaDoRelevo = { g, z: pxDaTela(), grade: cenaDeAgora().piso.grade }
    if (traco === null && porArea.quantosCantos() > 0) {
      mostrarPlacas(riscarTraco(pena, { tipo: 'area' }))
      return
    }
    const placas = traco === null ? (cursor === null || edicao.emGesto() ? [] : riscarMira(pena, cursor)) : esperando() ? [] : riscarTraco(pena, traco)
    mostrarPlacas(traco === null || esperando() ? [...placas, ...edicao.riscar(pena)] : placas)
  }
  /** Os riscos refazem a conta do gesto: uma vez por quadro, e não por movimento. */
  function pedirRisco(): void {
    quadro ??= requestAnimationFrame(redesenhar)
  }

  // ---------------------------------------------------------------- o traço

  const ladoDoPenhasco = ({ pontos, virado }: Extract<Traco, { tipo: 'penhasco' }>): 1 | -1 => (ladoDeCima(pontos) === 1) === virado ? -1 : 1

  function largar(): void {
    traco = null
    aperto = null
    edicao.cancelar()
    asPlantas.cancelar()
    maquete = null
    ferramenta().setPuxando(null)
  }

  /** Larga também o polígono aberto. */
  function desistir(): void {
    porArea.cancelar()
    largar()
  }

  function pincelar(t: Extract<Traco, { tipo: 'altura' | 'material' }>, de: Ponto, ate: Ponto): void {
    for (const q of celulasDoTraco(cenaDeAgora().medida, [de, ate], ferramenta().novo[t.tipo].tamanho)) t.celulas.add(q)
  }

  function mexer(t: Extract<Traco, { tipo: 'mexida' }>, de: Ponto, ate: Ponto): void {
    for (const q of celulasDoTraco(cenaDeAgora().medida, [de, ate], ferramenta().pincelDaForma)) t.celulas.add(q)
  }

  /** O lago só pega o chão do andar em que começou: a prévia não promete água na parede. */
  function molhar(t: Extract<Traco, { tipo: 'rio' | 'lago' }>, de: Ponto, ate: Ponto): void {
    if (t.tipo === 'rio') return
    const { piso, medida } = cenaDeAgora()
    const M = malhaDoPiso(piso, medida)
    const nivel = M.H[celulaEm(M, ...t.pontos[0])]
    for (const c of celulasDoTraco(medida, [de, ate], ferramenta().novo.agua.tamanho)) {
      const q = linhaDe(c) * M.L + colunaDe(c)
      if (M.H[q] === nivel && M.face[q] === 0) t.celulas.add(c)
    }
  }

  function nascer(modo: ModoDoRelevo, p: Ponto, tocada: Tocada | null, shift: boolean): Traco {
    const { novo, arrastoNoVazio } = ferramenta()
    const naForma = pincelNaForma()
    if (naForma !== null) {
      const t = { tipo: 'mexida' as const, pontos: [p], tira: naForma === 'tirar', celulas: new Set<number>() } // `as const`: é o nome do traço, e não um texto qualquer
      mexer(t, p, p)
      return t
    }
    if (formaDeCriar(ferramenta()) !== null) {
      porArea.comecar(p)
      return { tipo: 'area' }
    }
    if (modo === 'montanha' || modo === 'vulcao') {
      sementes += 1
      const semente = (modo === 'vulcao' ? novo.vulcao.semente : undefined) ?? outraSemente(cenaDeAgora().piso, sementes)
      return { tipo: modo, x: p[0], y: p[1], semente, raio: novo[modo].raio }
    }
    if (modo === 'plantas') {
      asPlantas.comecar(p, alt)
      return { tipo: modo }
    }
    if (modo === 'penhasco') return { tipo: modo, pontos: [p], virado: false }
    if (modo === 'passagem') return { tipo: modo, a: p, b: p }
    if (modo === 'altura' || modo === 'material') {
      const t = { tipo: modo, pontos: [p], desce: modo === 'altura' && desce(), celulas: new Set<number>() }
      pincelar(t, p, p)
      return t
    }
    if (modo === 'agua') {
      const t = { tipo: novo.agua.tipo, pontos: [p], celulas: new Set<number>() }
      molhar(t, p, p)
      return t
    }
    if (modo === 'apagar') return { tipo: 'toque', de: p, forma: formaNoPonto(cenaDeAgora(), p[0], p[1]), leva: false, andou: null }
    // Só o que ele já escolheu vai com a mão: quem arrasta para andar no mapa não leva a montanha junto. A trancada não vai.
    const leva = tocada !== null && !shift && naEscolha(tocada.forma) && !idsEscolhidos(ferramenta()).some((id) => oQueSegura(cenaDeAgora().piso, id) !== null)
    if (!leva && (shift || (tocada === null && arrastoNoVazio === 'caixa'))) return { tipo: 'caixa', de: p, ate: p }
    return { tipo: 'toque', de: p, forma: tocada?.forma ?? null, leva, andou: null }
  }

  /** Está escolhida, ou é parte do vulcão que está? */
  function naEscolha(forma: FormaDoRelevo): boolean {
    const ids = idsEscolhidos(ferramenta())
    return ids.includes(forma.id) || ids.some((id) => vulcaoDaParte(cenaDeAgora().piso, id)?.id === forma.id)
  }

  function puxar(t: Traco, p: Ponto): boolean {
    if (t.tipo === 'montanha' || t.tipo === 'vulcao') {
      const raio = comprimento(p[0] - t.x, p[1] - t.y)
      if (!tremeu([t.x, t.y], p)) t.raio = entre(Math.round(raio / PASSO_DO_RAIO) * PASSO_DO_RAIO, ...RAIO_DA_MONTANHA)
    } else if (t.tipo === 'passagem') t.b = p
    else if (t.tipo === 'caixa') t.ate = p
    else if (t.tipo === 'area') porArea.mover(p, igual)
    else if (t.tipo === 'plantas') asPlantas.mover(p)
    else if (t.tipo === 'toque') {
      if (t.andou === null && tremeu(t.de, p)) return false
      if (!t.leva || t.forma === null) return true
      t.andou = [p[0] - t.de[0], p[1] - t.de[1]]
      ferramenta().setNaMao({ tipo: 'leva', leva: levaAte(...t.andou) })
    } else {
      const ultimo = t.pontos[t.pontos.length - 1]
      if (comprimento(p[0] - ultimo[0], p[1] - ultimo[1]) < PASSO_DA_MAO) return false
      t.pontos.push(p)
      if (t.tipo === 'rio' || t.tipo === 'lago') molhar(t, ultimo, p)
      else if (t.tipo === 'altura' || t.tipo === 'material') pincelar(t, ultimo, p)
      else if (t.tipo === 'mexida') mexer(t, ultimo, p)
    }
    return false
  }

  /** O clique na água que já existe a escolhe; o traço faz água nova. */
  function entregarAgua({ tipo, pontos }: Extract<Traco, { tipo: 'rio' | 'lago' }>): void {
    const { novo, escolher, tocarAgua } = ferramenta()
    const agua = pontos.length === 1 ? aguaAqui(pontos[0]) : null
    if (agua !== null) {
      const forma = cenaDeAgora().piso.formas.find((f) => (f.tipo === 'rio' || f.tipo === 'lago') && f.agua === agua.id)
      if (forma === undefined) tocarAgua(agua.id)
      else escolher(forma.id)
      return
    }
    const nova = { id: crypto.randomUUID(), cara: caraDaProxima(novo.agua) }
    if (tipo === 'rio') gravar((cena) => porRio(cena, pontos, { largura: novo.agua.largura, agua: nova }), true)
    else gravar((cena) => porLago(cena, pontos, { tamanho: novo.agua.tamanho, agua: nova }), true)
  }

  /** A área pronta vira a forma do modo. `null` = o polígono ainda está aberto, ou não deu área. */
  function entregarArea(area: AreaDoTraco | null): void {
    const { novo, modo, dizer } = ferramenta()
    if (area === null) {
      if (porArea.quantosCantos() === 0) dizer(AREA_PEQUENA)
      return
    }
    const como = { ...novo, montanha: comChao(novo.montanha), penhasco: comChao(novo.penhasco), altura: { ...novo.altura, desce: desce() } }
    const fez = gravar((cena) => criarNaArea(cena, modo, area, como), modo !== 'altura' && modo !== 'material')
    if (fez && modo === 'material' && novo.material.material !== undefined && ficaPorBaixo(celulasNaArea(cenaDeAgora().medida, area))) dizer(MATERIAL_POR_BAIXO)
  }

  /** Mais da metade do que o pincel tocou já é de outra ferramenta? Ali o material entra no mapa, mas não aparece. */
  function ficaPorBaixo(celulas: ReadonlySet<number>): boolean {
    const { map, pisoAtivo } = useMapStore.getState()
    const { piso: { grade }, medida } = cenaDeAgora()
    const reservas = reservasDoAndar(map, pisoAtivo, grade, medida)
    let [tocadas, deOutro] = [0, 0]
    cadaUma(medida, [...celulas], (q) => {
      tocadas += 1
      if (reservas[q] === DE_OUTRO) deOutro += 1
    })
    return deOutro * 2 > tocadas
  }

  function entregarMexida({ pontos, tira }: Extract<Traco, { tipo: 'mexida' }>): void {
    const { escolhido, parte, pincelDaForma } = ferramenta()
    const forma = cenaDeAgora().piso.formas.find((f) => f.id === escolhido)
    if (forma !== undefined) mudarEscolhida((cena) => somarOuTirar(cena, forma.id, parteQueVale(forma, parte), { tipo: 'pincel', traco: pontos, tamanho: pincelDaForma }, tira))
  }

  /** Entra quem tem o meio dentro da caixa: encostar nela não basta, e a montanha grande não vem por engano. */
  function entregarCaixa({ de, ate }: Extract<Traco, { tipo: 'caixa' }>, soma: boolean): void {
    const { piso } = cenaDeAgora()
    const dentro = (v: number, a: number, b: number): boolean => v >= Math.min(a, b) && v <= Math.max(a, b)
    const pegas = piso.formas.filter((f) => {
      if (f.tipo === 'muralha' || vulcaoDaParte(piso, f.id) !== undefined) return false
      const [x, y] = meioDaForma(f)
      return dentro(x, de[0], ate[0]) && dentro(y, de[1], ate[1])
    }).map((f) => f.id)
    ferramenta().escolherVarias(soma ? [...new Set([...idsEscolhidos(ferramenta()), ...pegas])] : pegas)
    if (pegas.length === 0) ferramenta().dizer('Nenhuma forma tem o meio dentro da caixa.')
  }

  function entregar(t: Traco): void {
    const { novo, modo } = ferramenta()
    if (t.tipo === 'montanha') gravar((cena) => porMontanha(cena, { ...comChao(novo.montanha), x: t.x, y: t.y, raio: t.raio, semente: t.semente }), true)
    else if (t.tipo === 'vulcao') void nascerOVulcao({ ...novo.vulcao, raio: t.raio }, { lugar: [t.x, t.y], semente: t.semente })
    else if (t.tipo === 'penhasco') gravar((cena) => porPenhasco(cena, t.pontos, { ...comChao(novo.penhasco), ...(t.pontos.length < 2 ? {} : { lado: ladoDoPenhasco(t) }) }), true)
    else if (t.tipo === 'passagem') gravar((cena) => porPassagem(cena, t.a, t.b, novo.passagem), true)
    else if (t.tipo === 'rio' || t.tipo === 'lago') entregarAgua(t)
    else if (t.tipo === 'altura') gravar((cena) => passarPincel(cena, t.pontos, { tamanho: novo.altura.tamanho, sobe: t.desce ? -novo.altura.degrau : novo.altura.degrau }), false)
    else if (t.tipo === 'area') entregarArea(porArea.soltar())
    else if (t.tipo === 'mexida' || t.tipo === 'caixa' || t.tipo === 'plantas') return
    else if (t.tipo !== 'toque') {
      const pintou = gravar((cena) => pintar(cena, t.pontos, novo.material), false)
      if (pintou && novo.material.material !== undefined && ficaPorBaixo(t.celulas)) ferramenta().dizer(MATERIAL_POR_BAIXO)
    } else if (t.andou !== null && t.leva) moverEscolhidas(...t.andou)
    else if (modo === 'mover') return
    else if (t.forma !== null) apagar(t.forma)
    else ferramenta().dizer('Não há nada para apagar aqui.')
  }

  /** Agora é certo que ele está criando: a forma que estava na mão solta. */
  function comecarATracar(t: Traco): void {
    if (t.tipo !== 'toque' && t.tipo !== 'caixa' && t.tipo !== 'mexida') ferramenta().escolher(null)
  }

  // ---------------------------------------------------------------- quem mexe por fora

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    const outroLugar = s.map.id !== antes.map.id || s.pisoAtivo !== antes.pisoAtivo
    if (outroLugar) desistir()
    if (s.map !== antes.map) passando = null
    const { escolhido, escolher, escolherVarias } = ferramenta()
    if (escolhido !== null) {
      // A forma é escolha exclusiva, como o pino e o papel: pegar outra coisa, outra ferramenta ou outro andar a solta.
      const pegouOutra = (s.selection !== antes.selection && s.selection.length > 0) || (s.selectedPinId !== antes.selectedPinId && s.selectedPinId !== null) || (s.selectedConcealZoneId !== antes.selectedConcealZoneId && s.selectedConcealZoneId !== null)
      const semMao = s.activeTool !== 'select' && s.activeTool !== 'relevo'
      if (outroLugar || pegouOutra || semMao) escolher(null)
      else if (s.map.alturas !== antes.map.alturas) {
        const ha = new Set(cenaDoRelevo(s.map, s.pisoAtivo).piso.formas.map((f) => f.id))
        const ids = idsEscolhidos(ferramenta())
        if (ids.some((id) => !ha.has(id))) escolherVarias(ids.filter((id) => ha.has(id)))
      }
    }
    if (s.activeTool !== 'relevo' && !naSeta()) {
      limparContorno()
      mostrarPlacas([])
      return
    }
    if (s.camera.scale !== antes.camera.scale || s.map !== antes.map || outroLugar || s.activeTool !== antes.activeTool) pedirRisco()
  })
  const pararDeOuvirAFerramenta = useFerramentaDoRelevo.subscribe((s, antes) => {
    // Trocar de modo ou de forma no meio de um traço desiste dele.
    if (s.modo !== antes.modo || s.formaPara !== antes.formaPara) {
      desistir()
      passando = null
    }
    const mudou = s.modo !== antes.modo || s.formaPara !== antes.formaPara || s.novo !== antes.novo || s.escolhido !== antes.escolhido || s.junto !== antes.junto || s.parte !== antes.parte || s.mexer !== antes.mexer || s.pincelDaForma !== antes.pincelDaForma
    if (mudou || s.cursorDaAlca !== antes.cursorDaAlca) pedirRisco()
  })

  /**
   * As formas deste ponto, de cima para baixo: a água, a passagem e a ponte antes da montanha em que elas estão. O vulcão vem inteiro, e a parte dele
   * debaixo do dedo logo depois.
   */
  function tocadasEm(aqui: Ponto): readonly Tocada[] {
    const cena = cenaDeAgora()
    const passaram = new Set<string>()
    const achadas: Tocada[] = []
    for (let forma = formaNoPonto(cena, ...aqui); forma !== null; forma = formaNoPonto(cena, ...aqui, (f) => !passaram.has(f.id))) {
      passaram.add(forma.id)
      const dono = vulcaoDaParte(cena.piso, forma.id)
      if (dono === undefined) achadas.push({ forma, parte: forma.tipo === 'montanha' ? andarNoPonto(forma, ...aqui) : null })
      else {
        if (!achadas.some((t) => t.forma.id === dono.id)) achadas.push({ forma: dono, parte: null })
        achadas.push(forma.tipo === 'lago' ? { forma: dono, parte: 'cratera' } : { forma, parte: null })
        passaram.add(dono.id)
      }
    }
    return achadas
  }
  const estaNaEscolha = (t: Tocada): boolean => {
    const { escolhido, parte, junto } = ferramenta()
    // No vulcão, o inteiro e a boca são a mesma forma: só a parte os separa.
    return t.forma.id === escolhido ? t.forma.tipo !== 'montanha' || t.forma.vulcao === undefined || (t.parte === 'cratera') === (parte === 'cratera') : junto.includes(t.forma.id)
  }
  const presaNoDedo = (p: RegionPoint): Tocada | undefined => (naSeta() ? tocadasEm(noQuadrado(p)).find((t) => naEscolha(t.forma)) : undefined)

  function comecar(p: RegionPoint, comAlt: boolean, shift = false): void {
    alt = comAlt
    const aqui = noQuadrado(p)
    cursor = aqui
    igual = shift
    const { modo, dizer } = ferramenta()
    const naAlca = !shift && !porArea.aberto() && edicao.cursorEm(aqui) !== null
    if ((modo !== 'mover' || naAlca) && terrenoTravado(useMapStore.getState().map)) return
    dizer('')
    if (naAlca && edicao.apertar(aqui, comAlt)) {
      redesenhar()
      return
    }
    // No modo Água, a água que não é do relevo vem antes da montanha debaixo dela.
    const noPoligono = formaDeCriar(ferramenta()) === 'poligono' && pincelNaForma() === null
    const tocada = modo === 'apagar' || modo === 'plantas' || noPoligono || (modo === 'agua' && aguaAqui(aqui) !== null) ? null : tocar(aqui, modo, shift)
    aperto = { de: aqui, tocada, shift, andou: false }
    traco = nascer(modo, aqui, tocada, shift)
    redesenhar()
  }

  return {
    contorno,
    comecar,
    pegarAlcaNaSeta(p, comAlt) {
      if (!naSeta() || terrenoTravado(useMapStore.getState().map) || (edicao.cursorEm(noQuadrado(p)) === null && pincelNaForma() === null)) return false
      comecar(p, comAlt)
      return true
    },
    pegarNaSeta(p) {
      const tocada = presaNoDedo(p)
      // A trancada não anda: o arrasto em cima dela é o laço, e o clique segue a ordem.
      if (tocada === undefined || terrenoTravado(useMapStore.getState().map) || idsEscolhidos(ferramenta()).some((id) => oQueSegura(cenaDeAgora().piso, id) !== null)) return false
      const de = noQuadrado(p)
      aperto = { de, tocada, shift: false, andou: false }
      traco = { tipo: 'toque', de, forma: tocada.forma, leva: true, andou: null }
      return true
    },
    dedoNaEscolhida: (p) => presaNoDedo(p) !== undefined,
    noPonto: (p) => (terrenoTravado(useMapStore.getState().map) ? [] : tocadasEm(noQuadrado(p)).map((t) => ({ escolhida: estaNaEscolha(t), escolher: () => pegar(t, false) }))),
    cobreOForro(p) {
      const { map, pisoAtivo } = useMapStore.getState()
      const { piso, medida } = cenaDeAgora()
      if (piso.formas.length === 0) return false
      const [x, y] = noQuadrado(p)
      if (formaNoPonto({ piso, medida }, x, y, (f) => !SO_NO_ESCOLHER.has(f.tipo)) === null) return false
      return reservasDoAndar(map, pisoAtivo, piso.grade, medida)[celulaEm(malhaDoPiso(piso, medida), x, y)] !== DE_OUTRO
    },
    mover(pontos, shift = false) {
      const p = pontos[pontos.length - 1]
      if (p === undefined) return false
      cursor = noQuadrado(p)
      igual = shift
      if (edicao.emGesto()) {
        edicao.mover(cursor, shift)
        pedirRisco()
        return false
      }
      if (traco === null) return false
      if (aperto !== null && !aperto.andou) {
        if (tremeu(aperto.de, cursor)) {
          if (aperto.tocada !== null) return false
        } else {
          aperto.andou = true
          comecarATracar(traco)
        }
      }
      for (const q of pontos) {
        if (!puxar(traco, noQuadrado(q))) continue
        largar()
        return true
      }
      pedirRisco()
      return false
    },
    soltar(p) {
      if (edicao.emGesto()) {
        edicao.soltar()
        redesenhar()
        return false
      }
      const [solto, toque] = [traco, aperto]
      if (solto === null) return false
      if (p !== null && solto.tipo !== 'toque') puxar(solto, noQuadrado(p))
      const clique = toque !== null && !toque.andou && (p === null || tremeu(toque.de, noQuadrado(p)))
      const passou = asPlantas.soltar()
      largar()
      if (clique && solto.tipo === 'toque' && comASeta()) {
        redesenhar()
        return p !== null
      }
      if (passou !== null) gravarNoMapa(passou, false)
      else if (solto.tipo === 'mexida') entregarMexida(solto)
      else if (clique && p !== null && !toque.shift && (toque.tocada !== null || ferramenta().modo === 'mover') && soltas.clicar(p)) {
        ferramenta().escolher(null)
        if (toque.tocada !== null) ferramenta().dizer(CLIQUE_DE_NOVO)
      }
      else if (clique && toque.tocada !== null) pegar(toque.tocada, toque.shift)
      else if (clique && toque.shift && ferramenta().escolhido !== null) ferramenta().dizer('Shift e clique numa forma a soma às escolhidas.')
      else if (solto.tipo === 'caixa' && !clique) entregarCaixa(solto, toque?.shift === true)
      else {
        if (toque?.andou !== true) comecarATracar(solto)
        if (clique && ferramenta().modo === 'mover') ferramenta().escolher(null)
        entregar(solto)
      }
      redesenhar()
      return false
    },
    pairar(p) {
      // A seta sem forma escolhida: nenhuma conta no movimento do mouse.
      if (comASeta() && !naSeta()) return
      const antes = cursor
      cursor = noQuadrado(p)
      if (antes !== null && longeDe(antes, cursor) === 0) return
      const { modo, setCursorDaAlca } = ferramenta()
      if (comASeta()) {
        // A seta só acende a alça: o realce do que está debaixo do mouse é o de sempre.
        passando = null
        setCursorDaAlca(edicao.cursorEm(cursor))
        pedirRisco()
        return
      }
      if (porArea.aberto()) {
        porArea.pairar(cursor)
        pedirRisco()
        return
      }
      setCursorDaAlca(edicao.cursorEm(cursor))
      passando = modo === 'plantas' || formaDeCriar(ferramenta()) === 'poligono' ? null : modo === 'apagar' ? formaNoPonto(cenaDeAgora(), cursor[0], cursor[1]) : (tocar(cursor, modo)?.forma ?? null)
      pedirRisco()
    },
    cancelar: desistir,
    escolherEmbaixo(p) {
      const embaixo = tocar(noQuadrado(p), 'mover')
      if (embaixo !== null) pegar(embaixo, false)
      redesenhar()
    },
    redesenhar,
    soltarEscolhido: () => ferramenta().escolher(null),
    apagarEscolhido: apagarEscolhidas,
    copiarEscolhido: copiarEscolhidas,
    pontosDoTracado: porArea.quantosCantos,
    terminar() {
      const area = porArea.fechar()
      largar()
      entregarArea(area)
      redesenhar()
    },
    tirarUltimoPonto() {
      if (porArea.quantosCantos() === 0) return
      porArea.tirarUltimo()
      if (porArea.quantosCantos() === 0) largar()
      pedirRisco()
    },
    temRelevoEm: (p) => formaPresa(p) !== null,
    apagarEm(p) {
      const forma = formaPresa(p)
      if (forma !== null) apagar(forma)
    },
    dizerAQueda: noMapa.dizerAQueda,
    destruir() {
      desistir()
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
