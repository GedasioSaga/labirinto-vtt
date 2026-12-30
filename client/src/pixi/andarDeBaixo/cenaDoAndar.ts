import { Container, Graphics, type Renderer, Sprite, Texture } from 'pixi.js'
import { abismosDoMapa } from '../../lib/abismoPintado'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { desenhoFicaSobAsSalas } from '../../lib/desenhoSobAsSalas'
import { desenhadoLigado } from '../../lib/estiloDoMapa'
import { mapFloorClip } from '../../lib/floorContour'
import { visibleDrawings, visibleProps, visibleRegions, visibleStairs, visibleWalls } from '../../lib/layers'
import { chaoPintadoDoPiso } from '../../lib/materialDoBarranco'
import { relevoLigado } from '../../lib/relevo'
import { pecasLisas } from '../../lib/terrenoDoChao'
import type { Caixa } from '../../lib/texturas'
import { vistaNoPiso } from '../../regras/plataforma'
import { paredesComVaoDasPortas } from '../../regras/vaoDaPorta'
import type { Drawing, FloorPiece, MapData } from '../../types/map'
import { criarAguaParada } from '../aguaParada'
import { createAnimadorDePortas } from '../animadorDePortas'
import type { BordasNoEditor } from '../bordas/bordasNoEditor'
import { aguasAVista, cavernaDoMapa } from '../caverna/cavernaDoMapa'
import { cavernaPorPartes } from '../caverna/cavernaNoPalco'
import { criarMargemMolhada } from '../caverna/margemMolhada'
import { trilhosAParte } from '../ferrovia/trilhosNoMapa'
import { criarCaminhosDesenhados } from '../caminhoDesenhado'
import { SECRET_ITEM_ALPHA } from '../constants'
import { createCarimbosComCopas } from '../copas/carimbosComCopas'
import { criarDesenhoDoAbismo } from '../drawAbismo'
import { criarDesenhoDoBarranco } from '../drawBarranco'
import { drawDrawings } from '../drawDrawings'
import { createFloorRenderer } from '../drawFloor'
import { drawMapLines, drawMapMarkers } from '../drawMapLines'
import { createPropsRenderer } from '../drawProps'
import { moduloDosMoveisCarregado } from '../drawPropSilhouettes'
import { createRegionsRenderer } from '../drawRegions'
import type { RelevoRenderer } from '../drawRelevo'
import { drawStairs } from '../drawStairs'
import type { PinturaPorPartes, TexturasRenderer } from '../drawTexturas'
import { entradaDaPinturaDeCima, entradaDasTexturas, entradaDoRelevo } from '../entradasDaPintura'
import { criarPintorDeParedes } from '../paredesDesenhadas'
import { chaoDoGrupo, type ChaoEmPedacos } from '../pedacosDoChao'
import { type ContextoDoPiso, criarCamadaDePiso, formasDoPisoDoChao } from '../pisoDesenhado'
import { desenharPlataformas } from '../plataformasDoMapa'
import { desenharPocas } from '../pocasDoMapa'
import type { PinturaDeCima } from '../pinturaDeCima'
import { relevoPorPartes } from '../relevo/relevoPorPartes'
import type { TerrenoDoChao } from '../terrenoDoChao'

/**
 * A CENA DO ANDAR DE BAIXO, fora do palco (23/12/2026): do mapa de um piso só às mesmas camadas que o editor desenha dele
 * (chão, salas, texturas, terreno, água, relevo, paredes, portas, escadas, carimbos e móveis), na ordem das faixas de
 * `lib/camadas/ordem.ts`. `pinturaDoAndar.ts` a guarda em textura e a solta.
 *
 * Os desenhistas são próprios: os do palco estão com o andar em edição. Só as pinturas caras (texturas, terreno, relevo e
 * bordas) vêm deles, pela pintura à parte que o "Exportar imagem" já usa, com os mesmos caches.
 *
 * De fora, de propósito: o telhado (o mestre quer ver a planta), a luz, o gás e as nuvens (são da hora, não do lugar), os
 * nomes e os pinos (seriam lidos como os do andar em edição) e as fichas, que andam e têm a camada delas
 * (`pisoDeBaixoNoEditor.ts`).
 */

/** O que a cena pede emprestado ao palco. */
export interface PintoresDoAndar {
  readonly renderer: Renderer
  readonly relevo: Pick<RelevoRenderer, 'gerarAParte'>
  readonly texturas: Pick<TexturasRenderer, 'pintarPorPartes' | 'cacheDoChao'>
  readonly terreno: Pick<TerrenoDoChao, 'pintarPorPartes'>
  readonly pinturaDeCima: Pick<PinturaDeCima, 'pintarPorPartes'>
  readonly bordas: Pick<BordasNoEditor, 'pintarAParte'>
}

export interface OpcoesDaCena {
  /** O andar que o mapa recortado mostra. */
  piso: number
  /** Nítido: as texturas com os pedaços do Meio-Termo e o piso do Desenhado. Borrado: só o ladrilho repetido. */
  nitido: boolean
  /** px da pintura por px do mundo: a espessura dos fios, que é em px de tela. */
  escala: number
  /** A folga entre duas camadas; `false` = ninguém mais quer esta cena. */
  ceder: () => Promise<boolean>
}

export interface CenaDoAndar {
  readonly no: Container
  /** Há arte que ainda não chegou (móvel na fila, imagem do disco, água no worker)? */
  esperando: () => boolean
  /** Prende o que é pesado a `parte` do mundo; resolve quando ela está pronta para desenhar. */
  preparar: (parte: Caixa) => Promise<void>
  soltar: () => void
}

/** Móveis por fatia: cada um traça a silhueta e pede a imagem. */
const MOVEIS_POR_FATIA = 40
/** O carimbo cuja arte não existe nunca sai: depois disto sem nada novo, não se espera mais por ele. */
const CARIMBOS_QUIETOS_MS = 800
const NADA_A_VISTA: Caixa = { minX: 0, minY: 0, maxX: 0, maxY: 0 }
const SEM_CHAO: FloorPiece[] = []

/** Os chãos em pedaços pendurados em `no` (os do piso Desenhado: chão, salas e caminhos). */
function chaosEmPedacos(no: Container): ChaoEmPedacos[] {
  const aqui = chaoDoGrupo(no)
  return aqui === undefined ? no.children.flatMap(chaosEmPedacos) : [aqui]
}

function semImagem(no: Container): boolean {
  return no.children.some((filho) => filho instanceof Sprite && filho.texture === Texture.EMPTY)
}

/** Monta a cena do `mapa`, o de um `piso` só (`mapaDoPiso`). `null` = `ceder` disse que não interessa mais. */
export async function montarCenaDoAndar(p: PintoresDoAndar, mapa: MapData, { piso, nitido, escala, ceder }: OpcoesDaCena): Promise<CenaDoAndar | null> {
  const no = new Container()
  no.label = 'cena-do-andar-de-baixo'
  // Raiz de grupo: é desenhada sozinha, com a transformação de cada pedaço.
  no.enableRenderGroup()
  const camada = (label: string): Container => {
    const nova = new Container()
    nova.label = label
    no.addChild(nova)
    return nova
  }
  const { grid } = mapa
  const mundo: Caixa = { minX: 0, minY: 0, maxX: mapa.width * grid, maxY: mapa.height * grid }
  const camadas = contextoDeCamadas(mapa)
  const contexto: ContextoDoPiso | null = nitido && desenhadoLigado() ? { cena: mapa.id, grid, cache: p.texturas.cacheDoChao() } : null
  const aoSoltar: (() => void)[] = []
  const esperas: (() => boolean)[] = []
  const porPartes: Pick<PinturaPorPartes, 'preparar' | 'soltar'>[] = []

  const areiaDoFundo = camada('areia-do-fundo')
  const baseDoRelevo = camada('base-do-relevo')
  const chao = camada('chao')
  const linhas = camada('linhas')
  const salas = camada('salas')
  const desenhos = camada('desenhos')
  const texturas = camada('texturas')
  const chaoDoRelevo = camada('chao-do-relevo')
  const chaoDaCaverna = camada('chao-da-caverna')
  const pinturaNaCaverna = camada('pintura-na-caverna')
  const agua = camada('agua')
  const pocas = camada('pocas')
  const relevo = camada('relevo')
  const trilhos = camada('trilhos')
  const rochaDaCaverna = camada('rocha-da-caverna')
  const pedraDoRelevo = camada('pedra-do-relevo')
  const quedaDoRelevo = camada('queda-do-relevo')
  const pontesDoRelevo = camada('pontes-do-relevo')
  const bordaDasSalas = camada('borda-das-salas')
  const caminhos = camada('caminhos')
  const bordas = camada('bordas')
  const carimbos = camada('carimbos')
  const paredes = camada('paredes')
  const portas = camada('portas')
  const escadas = camada('escadas')
  const objetos = camada('objetos')
  const deCima = camada('de-cima')

  const chaoVisivel = camadas.mestreVe('chao') ? mapa.floor : SEM_CHAO
  // Texturas, relevo, bordas e carimbos são a camada Terreno: o olho dela fechado os tira do palco e daqui.
  const comTerreno = camadas.mestreVe('terreno')
  const pintarChao = (): void => {
    const g = new Graphics()
    const desenhista = createFloorRenderer()
    desenhista.draw(g, pecasLisas(chaoVisivel), mapa.floorStyle, mapFloorClip(mapa))
    chao.addChild(g)
    if (contexto === null) return
    const doPacote = criarCamadaDePiso()
    doPacote.ajustarAVista(NADA_A_VISTA)
    doPacote.atualizar(formasDoPisoDoChao(desenhista.polygons(), desenhista.camadas(), mapa.floorStyle.fillColor), contexto)
    chao.addChild(doPacote.camada)
    aoSoltar.push(() => doPacote.destruir())
  }
  const pintarLinhas = (): void => {
    const g = new Graphics()
    drawMapLines(g, mapa.lines.filter((l) => camadas.mestreVe(camadas.camadaDe('linha', l))))
    drawMapMarkers(g, mapa.markers.filter((m) => camadas.mestreVe(camadas.camadaDe('marcador', m))))
    linhas.addChild(g)
  }
  const pintarSalas = (): void => {
    const desenhista = createRegionsRenderer({ piso: () => contexto })
    const alvos = { fills: salas, strokes: bordaDasSalas }
    desenhista.ajustarAVista(NADA_A_VISTA)
    desenhista.draw(alvos, visibleRegions(mapa.regions, mapa.hiddenLayers), null, escala)
    aoSoltar.push(() => desenhista.draw(alvos, []))
  }
  const osDesenhos = visibleDrawings(mapa.drawings, mapa)
  /** O secreto sai esmaecido, como no palco. */
  const porSegredo = (lista: readonly Drawing[], por: (itens: Drawing[], alfa: number) => void): void => {
    por(lista.filter((d) => d.secret !== true), 1)
    por(lista.filter((d) => d.secret === true), SECRET_ITEM_ALPHA)
  }
  const pintarDesenhos = (): void => {
    porSegredo(osDesenhos.filter(desenhoFicaSobAsSalas), (itens, alfa) => {
      const g = new Graphics()
      g.alpha = alfa
      drawDrawings(g, itens, null, escala)
      desenhos.addChild(g)
    })
  }
  const guardarPartes = (pintura: PinturaPorPartes | null, onde = texturas): void => {
    if (pintura === null) return
    porPartes.push(pintura)
    onde.addChild(pintura.camada)
  }
  const pintarTexturas = async (): Promise<void> => {
    guardarPartes(mapa.texturas === undefined || !comTerreno ? null : await p.texturas.pintarPorPartes(entradaDasTexturas(mapa, piso), { leve: !nitido, mundo }))
  }
  const pintarTerreno = async (): Promise<void> => {
    const entrada = { cena: `${mapa.id}|andar-de-baixo`, mapa, floor: chaoVisivel, importadas: mapa.texturasImportadas }
    guardarPartes(await p.terreno.pintarPorPartes(entrada, 'cima', { leve: !nitido, mundo }))
    const deBaixo = await p.terreno.pintarPorPartes(entrada, 'fundo', { leve: !nitido, mundo })
    guardarPartes(deBaixo)
    // Embaixo de tudo: antes do Chão Liso.
    if (deBaixo !== null) chao.addChildAt(deBaixo.camada, 0)
  }
  const pintarACimaDoChao = async (): Promise<void> => {
    if (!comTerreno) return
    const { sobreOChao, naCaverna } = await p.pinturaDeCima.pintarPorPartes(entradaDaPinturaDeCima(mapa, piso), { leve: !nitido, mundo })
    guardarPartes(sobreOChao)
    // A que foi dada por cima do piso da caverna: na faixa das texturas, ele a cobriria.
    guardarPartes(naCaverna, pinturaNaCaverna)
  }
  const pintarAgua = (): void => {
    const parada = criarAguaParada(p.renderer, mapa, `${mapa.id}|andar-de-baixo`)
    if (parada === null) return
    areiaDoFundo.addChild(parada.fundo)
    agua.addChild(parada.agua)
    quedaDoRelevo.addChild(parada.quedas)
    deCima.addChildAt(parada.sobreAsPontes, 0)
    esperas.push(parada.falta)
    aoSoltar.push(parada.destruir)
  }
  const pintarPocas = (): void => {
    if (!camadas.mestreVe('chao')) return
    const g = new Graphics()
    desenharPocas(g, mapa.pocas, { grid })
    const agora = Date.now()
    const plataformas = new Graphics()
    desenharPlataformas(plataformas, (mapa.plataformas ?? []).flatMap((plataforma) => vistaNoPiso(plataforma, piso, agora, plataforma.id) ?? []), { grid, agora, animar: false })
    pocas.addChild(g, plataformas)
  }
  const pintarRelevo = async (): Promise<void> => {
    if (!comTerreno) return
    const gerado = relevoLigado(mapa) ? await p.relevo.gerarAParte(entradaDoRelevo(mapa)) : null
    if (gerado !== null) {
      relevo.addChild(gerado)
      const { texture } = gerado
      aoSoltar.push(() => texture.destroy(true))
    }
    const abismo = criarDesenhoDoAbismo()
    abismo.atualizar({ abismos: abismosDoMapa(mapa), paredes: mapa.walls, piso, grid })
    const barranco = criarDesenhoDoBarranco()
    barranco.atualizar({ barranco: mapa.barranco, piso, grid, chao: mapa.barranco === undefined ? null : chaoPintadoDoPiso(mapa, piso) })
    relevo.addChild(abismo.camada, barranco.camada)
    aoSoltar.push(() => abismo.destroy(), () => barranco.destroy())
  }
  /** O relevo com altura: as montanhas, os penhascos e as pontes. A cachoeira dele vem com a água. */
  const pintarAsAlturas = (): void => {
    const pintado = comTerreno ? relevoPorPartes(mapa, piso, escala) : null
    if (pintado === null) return
    porPartes.push(pintado)
    baseDoRelevo.addChild(pintado.base)
    chaoDoRelevo.addChild(pintado.chao)
    pedraDoRelevo.addChild(pintado.pedra)
    pontesDoRelevo.addChild(pintado.pontes)
  }
  const pintarCaminhos = (): void => {
    const desenhista = criarCaminhosDesenhados()
    desenhista.ajustarAVista(NADA_A_VISTA)
    porSegredo(osDesenhos.filter((d) => !desenhoFicaSobAsSalas(d)), (itens, alfa) => {
      const base = desenhista.base(new Graphics())
      base.alpha = alfa
      desenhista.pintar(base, itens, (traco) => drawDrawings(traco, itens, null, escala), contexto)
      caminhos.addChild(base)
    })
    aoSoltar.push(() => desenhista.destruir())
  }
  const pintarTrilhos = (): void => {
    const pintados = comTerreno ? trilhosAParte(mapa) : null
    if (pintados !== null) trilhos.addChild(pintados)
  }
  /** Sem o escuro, que é da luz: de cima ela se vê como a pedra é. */
  const pintarCaverna = (): void => {
    const caverna = comTerreno ? cavernaDoMapa(mapa, piso) : null
    if (caverna === null) return
    const pintada = cavernaPorPartes(caverna, escala)
    const margem = criarMargemMolhada()
    margem.atualizar(aguasAVista(mapa, piso), grid)
    porPartes.push(pintada)
    chaoDaCaverna.addChild(pintada.chao, margem.no)
    rochaDaCaverna.addChild(pintada.rocha)
  }
  const pintarBordas = async (): Promise<void> => {
    const pintadas = comTerreno ? await p.bordas.pintarAParte(mapa) : null
    if (pintadas !== null) bordas.addChild(pintadas)
  }
  const pintarCarimbos = (): void => {
    const { carimbos: lista } = mapa
    if (lista === undefined || lista.length === 0 || !comTerreno) return
    let desenhados = 0
    let quando = performance.now()
    const desenhista = createCarimbosComCopas({
      aoDesenhar: ({ objetos: quantos }) => {
        desenhados = quantos
        quando = performance.now()
      },
    })
    desenhista.atualizar({ cena: mapa.id, mapa, carimbos: lista, importados: mapa.carimbosImportados, copa: mapa.coberturas?.copa })
    carimbos.addChild(desenhista.camada)
    deCima.addChild(desenhista.copas)
    esperas.push(() => desenhados < lista.length && performance.now() - quando < CARIMBOS_QUIETOS_MS)
    aoSoltar.push(() => desenhista.destruir())
  }
  const asParedes = visibleWalls(paredesComVaoDasPortas(mapa.walls), mapa)
  const pintarParedes = (): void => {
    const pintor = criarPintorDeParedes()
    pintor.desenhar(paredes, { walls: asParedes, selectedWallId: null, cameraScale: escala, rendererResolution: 1, highlightedRegionId: null, marcarPassagem: true, grid })
    aoSoltar.push(() => pintor.destroy())
  }
  const pintarPortas = (): void => {
    const g = new Graphics()
    portas.addChild(g)
    // Sem relógio, a porta sai parada, aberta ou fechada como está.
    const animador = createAnimadorDePortas(undefined, { comParedeDesenhada: true })
    animador.desenhar(g, asParedes, null, escala, 1)
    aoSoltar.push(() => animador.cancelar())
  }
  const pintarEscadas = (): void => {
    const lista = visibleStairs(mapa.stairs, mapa)
    for (const [itens, alfa] of [[lista.filter((s) => s.secret !== true), 1], [lista.filter((s) => s.secret === true), SECRET_ITEM_ALPHA]] as const) {
      const g = new Graphics()
      g.alpha = alfa
      drawStairs(g, itens, null, escala, 1)
      escadas.addChild(g)
    }
  }
  const osObjetos = visibleProps(mapa.props, mapa)
  // Mudo: a imagem que não abre já foi avisada quando o mestre esteve no andar dela.
  const desenhistaDosObjetos = createPropsRenderer({}, undefined, undefined, () => undefined)
  aoSoltar.push(() => {
    // Sem a lista vazia, os sprites de imagem e a mesa posta ficariam para trás.
    desenhistaDosObjetos.draw(objetos, [], null, { cameraScale: escala, rendererResolution: 1 })
    desenhistaDosObjetos.destruir()
  })
  /** A lista cresce de fatia em fatia: o móvel já desenhado não é traçado de novo. */
  const pintarObjetosAte = (quantos: number) => (): void => {
    desenhistaDosObjetos.draw(objetos, osObjetos.slice(0, quantos), null, { cameraScale: escala, rendererResolution: 1, vistaDosMoveis: mapa.vistaDosMoveis, gradeDoMapa: grid })
  }
  if (osObjetos.length > 0) {
    esperas.push(() => semImagem(objetos))
    if (osObjetos.some((o) => o.mobilia !== undefined)) esperas.push(() => (moduloDosMoveisCarregado()?.rasterDosMoveis().naFila ?? 1) > 0)
  }

  let solta = false
  const soltar = (): void => {
    if (solta) return
    solta = true
    for (const pintura of porPartes) pintura.soltar()
    for (const largar of aoSoltar.reverse()) largar()
    no.destroy({ children: true })
  }

  const fatias: (() => void | Promise<void>)[] = [
    pintarChao, pintarLinhas, pintarSalas, pintarDesenhos, pintarTexturas, pintarTerreno, pintarACimaDoChao, pintarAgua, pintarPocas, pintarRelevo, pintarTrilhos, pintarCaverna, pintarAsAlturas,
    pintarCaminhos, pintarBordas, pintarCarimbos, pintarParedes, pintarPortas, pintarEscadas,
  ]
  for (let n = MOVEIS_POR_FATIA; n < osObjetos.length + MOVEIS_POR_FATIA; n += MOVEIS_POR_FATIA) fatias.push(pintarObjetosAte(n))
  try {
    for (const fatia of fatias) {
      await fatia()
      if (await ceder()) continue
      soltar()
      return null
    }
  } catch (erro: unknown) {
    soltar()
    throw erro
  }

  const emPedacos = [chao, salas, caminhos].flatMap(chaosEmPedacos)
  return {
    no,
    esperando: () => esperas.some((espera) => espera()),
    preparar: async (parte) => {
      for (const pedacos of emPedacos) pedacos.ajustar(mundo, parte)
      await Promise.all([...porPartes.map((pintura) => pintura.preparar(parte)), ...emPedacos.map((pedacos) => pedacos.pronto())])
    },
    soltar,
  }
}
