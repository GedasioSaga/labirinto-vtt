/**
 * O RELEVO no editor, com os nove modos do cartão: Mover anda no mapa e leva a forma escolhida; Montanha, Penhasco e Passagem se
 * puxam, com a maquete do que vai nascer; Subir e descer e Material pincelam (Alt inverte, `[` `]` mudam o pincel); Água puxa o rio e
 * pincela o lago, e o clique na água que já existe a escolhe; Vulcão nasce como a montanha, com a lava e a cinza dele; Apagar tira o
 * que o clique pega. Esc desiste, F vira o lado alto do penhasco, e cada gesto é um Ctrl+Z.
 *
 * Enquanto ele puxa, só os riscos andam: o relevo de verdade, com a pedra, a sombra e o passo, muda uma vez, ao soltar.
 */
import type { Graphics } from 'pixi.js'

import { aguaNoPonto } from '../lib/agua/forma'
import { isEditableTarget, resolverAtalhoDeSom } from '../lib/keymap'
import { pisoDe } from '../lib/pisoDaEntidade'
import { DE_OUTRO } from '../regras/caverna/gestos'
import { comprimento, entre, type Ponto } from '../regras/cidade/contas'
import { colunaDe, linhaDe } from '../regras/relevo/celulas'
import { apagarForma, celulasDoTraco, formaNoPonto, ladoDeCima, linhaDoRio, montanhaDe, mudarForma, outraSemente, passarPincel, pintar, porLago, porMontanha, porPassagem, porPenhasco, porRio, preverPassagem, preverRio, type CenaDoRelevo, type FeitoNoRelevo } from '../regras/relevo/gestos'
import { cadaUma, celulaEm, ehPedra, malhaDoPiso } from '../regras/relevo/malha'
import { dizerAltura, FUNDO, RAIO_DA_MONTANHA, TETO } from '../regras/relevo/medidas'
import { cenaDoRelevo, comOGestoNoRelevo, semChaoNenhum, type RelevoNoMapa } from '../regras/relevo/noMapa'
import { montanhaDoVulcao, moverNoMapa } from '../regras/relevo/vulcao'
import { caraDaProxima, LARGURA_DO_RIO_NO_RELEVO, PINCEL_DO_RELEVO, TECLA_DO_MODO_DO_RELEVO, useFerramentaDoRelevo, type ModoDoRelevo } from '../stores/ferramentaDoRelevo'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import { fazerOVulcao } from '../stores/vulcaoPronto'
import { TINTA_DO_MATERIAL } from '../texturas/relevo/medidas'
import type { Agua, MapData, RegionPoint } from '../types/map'
import type { FormaDoRelevo, MaterialDoRelevo } from '../types/mapa/relevo'
import { BRASA, LATAO } from './bairro/riscos'
import { terrenoTravado } from './caverna/pincelada'
import { corDoHex } from './luz/partePura'
import type { Placa } from './relevo/placasDoRelevo'
import { reservasDoAndar } from './relevo/relevoDoMapa'
import type { RelevoNoCanvas } from './relevo/relevoNoMapa'
import { moldarMontanha, riscarForma, riscarMancha, riscarMontanha, riscarPassagem, riscarPenhasco, riscarPincel, riscarRio, type Maquete, type PenaDoRelevo } from './relevo/riscosDoRelevo'

/** Quanto a mão pode tremer e ainda ser um clique, em px da tela. */
const TREMOR_PX = 4
/** O traço guarda um ponto a cada tantos quadrados. */
const PASSO_DA_MAO = 0.4
/** A maquete muda de tamanho de quarto em quarto de quadrado: abaixo disso o olho não vê, e a conta pesa. */
const PASSO_DO_RAIO = 0.25
/** A cor do pincel que volta o chão ao Automático. */
const TINTA_DO_AUTOMATICO = 0xeceae4
const CLARO = 0xfffaee
const MODOS: readonly ModoDoRelevo[] = ['mover', 'montanha', 'altura', 'penhasco', 'passagem', 'material', 'apagar', 'agua', 'vulcao']

const MATERIAL_POR_BAIXO = 'Aqui já há Sala, piso ou Caminho: o material fica por baixo e não aparece.'

const AJUDA = {
  rio: 'Puxe pelo caminho do rio e solte. Ele corre para o lado mais baixo.',
  montanha: 'Puxe para o tamanho e solte. Esc desiste.',
  penhasco: 'Solte para erguer. F troca o lado alto, Esc desiste.',
  outros: 'Solte para valer. Esc desiste.',
}
const NOMES: Readonly<Record<FormaDoRelevo['tipo'], string>> = { montanha: 'A montanha saiu', penhasco: 'O penhasco saiu', pincel: 'A pincelada saiu', tinta: 'A pintura saiu', passagem: 'A passagem saiu', ponte: 'A ponte saiu', rio: 'O rio saiu', lago: 'O lago saiu', muralha: 'A muralha saiu' }

/** No mapa em branco a forma nasce de grama, a cor que a maquete já mostrava ao puxar; o cartão muda depois. */
const comChao = <T extends { readonly material?: MaterialDoRelevo }>(escolhas: T): T =>
  escolhas.material === undefined && semChaoNenhum(useMapStore.getState().map) ? { ...escolhas, material: 'grama' } : escolhas

/** O clique na lava ou na cinza de um vulcão pega o vulcão; a água dele sozinha se escolhe no modo Água. */
function inteiro(forma: FormaDoRelevo | null): FormaDoRelevo | null {
  if (forma === null) return null
  return cenaDeAgora().piso.formas.find((f) => f.tipo === 'montanha' && f.vulcao?.partes.includes(forma.id) === true) ?? forma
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
  /** Mover e Apagar: o que está debaixo do dedo. `leva` = a forma vai junto com a mão. */
  | { readonly tipo: 'toque'; readonly de: Ponto; readonly forma: FormaDoRelevo | null; readonly leva: boolean; andou: Ponto | null }

export interface GestoDoRelevoNoEditor {
  comecar: (p: RegionPoint, alt: boolean) => void
  /** `true` = o arrasto é de andar no mapa. */
  mover: (pontos: readonly RegionPoint[]) => boolean
  /** `null` = soltou fora do palco: o que já foi puxado vale. */
  soltar: (p: RegionPoint | null) => void
  pairar: (p: RegionPoint) => void
  cancelar: () => void
  redesenhar: () => void
  /** O clique da Selecionar na pedra, na passagem ou na ponte escolhe a forma. `true` = escolheu. */
  escolherNaSeta: (p: RegionPoint) => boolean
  soltarEscolhido: () => void
  /** `true` = havia forma escolhida: ela saiu, ou o cadeado avisou. */
  apagarEscolhido: () => boolean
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

export function criarGestoDoRelevo({ rascunho, noMapa }: { readonly rascunho: Graphics; readonly noMapa: Pick<RelevoNoCanvas, 'mostrarPlacas' | 'arrastarEscolhida' | 'dizerAQueda'> }): GestoDoRelevoNoEditor {
  let traco: Traco | null = null
  let cursor: Ponto | null = null
  let alt = false
  let quadro: number | null = null
  let maquete: { readonly chave: string; readonly molde: Maquete } | null = null
  /** A forma debaixo do mouse, no Mover e no Apagar. */
  let passando: FormaDoRelevo | null = null
  let sementes = 0

  const naMao = (): boolean => useMapStore.getState().activeTool === 'relevo'
  const ferramenta = () => useFerramentaDoRelevo.getState()
  const pxDaTela = (): number => 1 / useMapStore.getState().camera.scale
  const noQuadrado = (p: RegionPoint): Ponto => {
    const { grade } = cenaDeAgora().piso
    return [p.x / grade, p.y / grade]
  }
  const tremeu = (a: Ponto, b: Ponto): boolean => comprimento(a[0] - b[0], a[1] - b[1]) * cenaDeAgora().piso.grade <= TREMOR_PX * pxDaTela()
  const desce = (): boolean => ferramenta().novo.altura.desce !== alt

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

  function apagar(forma: FormaDoRelevo): boolean {
    if (!gravar((cena) => apagarForma(cena, forma.id), false)) return false
    if (ferramenta().escolhido === forma.id) ferramenta().escolher(null)
    passando = null
    return true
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
    gravar((cena) => mudarForma(cena, forma.id, { lado: forma.lado === 1 ? -1 : 1 }), true)
    return true
  }

  // ---------------------------------------------------------------- teclado

  function aoTeclar(evento: KeyboardEvent): void {
    if (!naMao()) return
    if (evento.key === 'Alt') {
      segurarAlt(true)
      return
    }
    const alvo = evento.target instanceof HTMLElement ? evento.target : null
    const modalAberto = document.querySelector('[aria-modal="true"]') !== null
    const [targetTagName, targetInputType, targetContentEditable] = [alvo?.tagName ?? '', alvo instanceof HTMLInputElement ? alvo.type : undefined, alvo?.isContentEditable === true]
    const livre = !evento.ctrlKey && !evento.metaKey && !modalAberto && !isEditableTarget(targetTagName, targetInputType, targetContentEditable)
    const { modo, novo, mudarNovo, setModo } = ferramenta()
    if (livre && (evento.key === '[' || evento.key === ']') && modo === 'agua') {
      evento.preventDefault()
      const rio = novo.agua.tipo === 'rio'
      const { min, max, passo } = rio ? LARGURA_DO_RIO_NO_RELEVO : PINCEL_DO_RELEVO
      const vai = entre((rio ? novo.agua.largura : novo.agua.tamanho) + (evento.key === ']' ? passo : -passo), min, max)
      mudarNovo('agua', rio ? { largura: vai } : { tamanho: vai })
      return
    }
    if (livre && (evento.key === '[' || evento.key === ']') && (modo === 'altura' || modo === 'material')) {
      evento.preventDefault()
      const { min, max, passo } = PINCEL_DO_RELEVO
      mudarNovo(modo, { tamanho: entre(novo[modo].tamanho + (evento.key === ']' ? passo : -passo), min, max) })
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
    const { modo, novo, escolhido } = ferramenta()
    if (modo === 'altura') {
      riscarPincel(pena, [x, y], novo.altura.tamanho, desce() ? BRASA : LATAO)
      const h = Math.round(alturaEm([x, y]))
      const vai = entre(h + (desce() ? -novo.altura.degrau : novo.altura.degrau), FUNDO, TETO)
      return [{ x: x * pena.grade, y: (y - novo.altura.tamanho / 2) * pena.grade, texto: `${dizerAltura(h)} vira ${dizerAltura(vai)}`, acima: 18 }]
    }
    if (modo === 'agua') riscarPincel(pena, [x, y], novo.agua.tipo === 'rio' ? novo.agua.largura : novo.agua.tamanho, corDoHex(caraDaProxima(novo.agua).cor))
    if (modo === 'material') riscarPincel(pena, [x, y], novo.material.tamanho, novo.material.material === undefined ? TINTA_DO_AUTOMATICO : TINTA_DO_MATERIAL[novo.material.material])
    if (passando !== null && passando.id !== escolhido) riscarForma(pena, passando, cenaDeAgora().medida, modo === 'apagar' ? BRASA : CLARO, 1.5)
    return []
  }

  function redesenhar(): void {
    if (quadro !== null) cancelAnimationFrame(quadro)
    quadro = null
    // O rascunho é de todas as ferramentas: só mexe nele quem está na mão.
    if (!naMao()) return
    rascunho.clear()
    const pena: PenaDoRelevo = { g: rascunho, z: pxDaTela(), grade: cenaDeAgora().piso.grade }
    noMapa.mostrarPlacas(traco !== null ? riscarTraco(pena, traco) : cursor !== null ? riscarMira(pena, cursor) : [])
  }
  /** Os riscos refazem a conta do gesto: uma vez por quadro, e não por movimento. */
  function pedirRisco(): void {
    quadro ??= requestAnimationFrame(redesenhar)
  }

  // ---------------------------------------------------------------- o traço

  const ladoDoPenhasco = ({ pontos, virado }: Extract<Traco, { tipo: 'penhasco' }>): 1 | -1 => (ladoDeCima(pontos) === 1) === virado ? -1 : 1

  function largar(): void {
    traco = null
    maquete = null
    noMapa.arrastarEscolhida(0, 0)
    ferramenta().setPuxando(null)
  }

  function pincelar(t: Extract<Traco, { tipo: 'altura' | 'material' }>, de: Ponto, ate: Ponto): void {
    for (const q of celulasDoTraco(cenaDeAgora().medida, [de, ate], ferramenta().novo[t.tipo].tamanho)) t.celulas.add(q)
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

  function nascer(modo: ModoDoRelevo, p: Ponto): Traco {
    const { novo } = ferramenta()
    if (modo === 'montanha' || modo === 'vulcao') {
      sementes += 1
      const semente = (modo === 'vulcao' ? novo.vulcao.semente : undefined) ?? outraSemente(cenaDeAgora().piso, sementes)
      return { tipo: modo, x: p[0], y: p[1], semente, raio: novo[modo].raio }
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
    const tocada = formaNoPonto(cenaDeAgora(), p[0], p[1])
    const forma = modo === 'mover' ? inteiro(tocada) : tocada
    // Só a que ele já escolheu vai com a mão: quem arrasta para andar no mapa não leva a montanha junto.
    const leva = modo === 'mover' && forma?.id === ferramenta().escolhido && (forma?.tipo === 'montanha' || forma?.tipo === 'penhasco')
    return { tipo: 'toque', de: p, forma, leva, andou: null }
  }

  function puxar(t: Traco, p: Ponto): boolean {
    if (t.tipo === 'montanha' || t.tipo === 'vulcao') {
      const raio = comprimento(p[0] - t.x, p[1] - t.y)
      if (!tremeu([t.x, t.y], p)) t.raio = entre(Math.round(raio / PASSO_DO_RAIO) * PASSO_DO_RAIO, ...RAIO_DA_MONTANHA)
    } else if (t.tipo === 'passagem') t.b = p
    else if (t.tipo === 'toque') {
      if (t.andou === null && tremeu(t.de, p)) return false
      if (!t.leva || t.forma === null) return true
      t.andou = [p[0] - t.de[0], p[1] - t.de[1]]
      noMapa.arrastarEscolhida(...t.andou)
    } else {
      const ultimo = t.pontos[t.pontos.length - 1]
      if (comprimento(p[0] - ultimo[0], p[1] - ultimo[1]) < PASSO_DA_MAO) return false
      t.pontos.push(p)
      if (t.tipo === 'rio' || t.tipo === 'lago') molhar(t, ultimo, p)
      else if (t.tipo === 'altura' || t.tipo === 'material') pincelar(t, ultimo, p)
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

  /** Mais da metade do que o pincel tocou já é de outra ferramenta? Ali o material entra no mapa, mas não aparece. */
  function ficaPorBaixo(pontos: readonly Ponto[], tamanho: number): boolean {
    const { map, pisoAtivo } = useMapStore.getState()
    const { piso: { grade }, medida } = cenaDeAgora()
    const reservas = reservasDoAndar(map, pisoAtivo, grade, medida)
    let [tocadas, deOutro] = [0, 0]
    cadaUma(medida, [...celulasDoTraco(medida, pontos, tamanho)], (q) => {
      tocadas += 1
      if (reservas[q] === DE_OUTRO) deOutro += 1
    })
    return deOutro * 2 > tocadas
  }

  function entregar(t: Traco): void {
    const { novo, modo } = ferramenta()
    if (t.tipo === 'montanha') gravar((cena) => porMontanha(cena, { ...comChao(novo.montanha), x: t.x, y: t.y, raio: t.raio, semente: t.semente }), true)
    else if (t.tipo === 'vulcao') void nascerOVulcao({ ...novo.vulcao, raio: t.raio }, { lugar: [t.x, t.y], semente: t.semente })
    else if (t.tipo === 'penhasco') gravar((cena) => porPenhasco(cena, t.pontos, { ...comChao(novo.penhasco), ...(t.pontos.length < 2 ? {} : { lado: ladoDoPenhasco(t) }) }), true)
    else if (t.tipo === 'passagem') gravar((cena) => porPassagem(cena, t.a, t.b, novo.passagem), true)
    else if (t.tipo === 'rio' || t.tipo === 'lago') entregarAgua(t)
    else if (t.tipo === 'altura') gravar((cena) => passarPincel(cena, t.pontos, { tamanho: novo.altura.tamanho, sobe: t.desce ? -novo.altura.degrau : novo.altura.degrau }), false)
    else if (t.tipo !== 'toque') {
      const pintou = gravar((cena) => pintar(cena, t.pontos, novo.material), false)
      if (pintou && novo.material.material !== undefined && ficaPorBaixo(t.pontos, novo.material.tamanho)) ferramenta().dizer(MATERIAL_POR_BAIXO)
    } else if (t.andou !== null && t.forma !== null) {
      const [{ id }, [dx, dy]] = [t.forma, t.andou]
      gravarNoMapa((map, piso) => moverNoMapa(map, piso, id, dx, dy), true)
    } else if (modo === 'mover') ferramenta().escolher(t.forma?.id ?? null)
    else if (t.forma !== null) apagar(t.forma)
    else ferramenta().dizer('Não há nada para apagar aqui.')
  }

  // ---------------------------------------------------------------- quem mexe por fora

  const pararDeOuvirOMapa = useMapStore.subscribe((s, antes) => {
    const outroLugar = s.map.id !== antes.map.id || s.pisoAtivo !== antes.pisoAtivo
    if (outroLugar) largar()
    if (s.map !== antes.map) passando = null
    const { escolhido, escolher } = ferramenta()
    if (escolhido !== null) {
      // A forma é escolha exclusiva, como o pino e o papel: pegar outra coisa, outra ferramenta ou outro andar a solta.
      const pegouOutra = (s.selection !== antes.selection && s.selection.length > 0) || (s.selectedPinId !== antes.selectedPinId && s.selectedPinId !== null) || (s.selectedConcealZoneId !== antes.selectedConcealZoneId && s.selectedConcealZoneId !== null)
      const semMao = s.activeTool !== 'select' && s.activeTool !== 'relevo'
      if (outroLugar || pegouOutra || semMao || (s.map.alturas !== antes.map.alturas && !cenaDoRelevo(s.map, s.pisoAtivo).piso.formas.some((f) => f.id === escolhido))) escolher(null)
    }
    if (s.activeTool !== 'relevo') {
      if (antes.activeTool === 'relevo') noMapa.mostrarPlacas([])
      return
    }
    if (s.camera.scale !== antes.camera.scale || s.map !== antes.map || outroLugar || s.activeTool !== antes.activeTool) pedirRisco()
  })
  const pararDeOuvirAFerramenta = useFerramentaDoRelevo.subscribe((s, antes) => {
    // Trocar de modo no meio de um traço desiste dele.
    if (s.modo !== antes.modo) {
      largar()
      passando = null
    }
    if (s.modo !== antes.modo || s.novo !== antes.novo || s.escolhido !== antes.escolhido) pedirRisco()
  })

  return {
    comecar(p, comAlt) {
      alt = comAlt
      const aqui = noQuadrado(p)
      cursor = aqui
      const { modo, escolher, dizer } = ferramenta()
      if (modo !== 'mover' && terrenoTravado(useMapStore.getState().map)) return
      if (modo !== 'mover' && modo !== 'apagar') escolher(null)
      dizer('')
      traco = nascer(modo, aqui)
      redesenhar()
    },
    mover(pontos) {
      const p = pontos[pontos.length - 1]
      if (p === undefined) return false
      cursor = noQuadrado(p)
      if (traco === null) return false
      for (const q of pontos) {
        if (!puxar(traco, noQuadrado(q))) continue
        largar()
        return true
      }
      pedirRisco()
      return false
    },
    soltar(p) {
      const solto = traco
      if (solto === null) return
      if (p !== null && solto.tipo !== 'toque') puxar(solto, noQuadrado(p))
      largar()
      entregar(solto)
      redesenhar()
    },
    pairar(p) {
      cursor = noQuadrado(p)
      const { modo } = ferramenta()
      if (modo === 'mover' || modo === 'apagar') {
        const tocada = formaNoPonto(cenaDeAgora(), cursor[0], cursor[1])
        const forma = modo === 'mover' ? inteiro(tocada) : tocada
        if (forma?.id === passando?.id) return
        passando = forma
      } else if (modo !== 'altura' && modo !== 'material' && modo !== 'agua') return
      pedirRisco()
    },
    cancelar: largar,
    redesenhar,
    escolherNaSeta(p) {
      const forma = inteiro(formaPresa(p))
      if (forma === null) return false
      if (!terrenoTravado(useMapStore.getState().map)) ferramenta().escolher(forma.id)
      return true
    },
    soltarEscolhido: () => ferramenta().escolher(null),
    apagarEscolhido() {
      const { escolhido } = ferramenta()
      const forma = cenaDeAgora().piso.formas.find((f) => f.id === escolhido)
      if (forma === undefined) return false
      if (apagar(forma)) useToastStore.getState().push('info', `${NOMES[forma.tipo]}. Ctrl+Z traz de volta.`)
      return true
    },
    temRelevoEm: (p) => formaPresa(p) !== null,
    apagarEm(p) {
      const forma = formaPresa(p)
      if (forma !== null) apagar(forma)
    },
    dizerAQueda: noMapa.dizerAQueda,
    destruir() {
      largar()
      if (quadro !== null) cancelAnimationFrame(quadro)
      window.removeEventListener('keydown', aoTeclar, true)
      window.removeEventListener('keyup', aoSoltarTecla, true)
      window.removeEventListener('blur', aoSairDaJanela)
      pararDeOuvirOMapa()
      pararDeOuvirAFerramenta()
    },
  }
}
