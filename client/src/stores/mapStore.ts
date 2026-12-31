import { create } from 'zustand'
import { subscribeWithSelector } from 'zustand/middleware'
import type { MapData } from '../types/map'
import { sincronizarParedesDosDesenhos } from '../lib/paredesPresas'
import { comCurvasInteiras } from '../regras/paredeCurva/noMapa'
import { comLagosPresosAsSalas } from '../lib/agua/enchente'
import { comEstacoesNosTrilhos } from '../lib/estacoesNosTrilhos'
import { comTrensNosTrilhos } from '../lib/trensNosTrilhos'
import * as mapFactory from '../lib/mapFactory'
import { MATERIAL_PADRAO } from '../texturas/paredes/catalogo'
import { type CorteNaParede } from '../lib/abrirVao'
import { nascemNoPiso } from '../lib/pisos'
import { pinoNoPiso, selecaoNoPiso } from '../lib/pisoEmEdicao'
import { avisoDaRecusa, type ResultadoNaCamada } from '../lib/camadasDoPincel'

import { DEFAULT_PATH_WIDTH_CELLS, DEFAULT_TEXT_FONT_FAMILY } from '../lib/drawingFactory'
import { type ItemGroups } from '../lib/itemGroups'
import { comGrupos } from '../lib/gruposSalvos'
import { PAREDE_TRAVADA_SEGURA_O_VAO_TEXT, SALA_SECRETA_SEGURA_O_VAO_TEXT } from '../components/labels'
import { useToastStore } from './toastStore'
import { avisoDoFormato } from '../lib/versaoDoFormato'
import { avisarCamadaOculta, avisarCamadaTravada } from '../lib/avisoCamadaTravada'
import { camadaTravada } from '../lib/camadas/trava'
import type { CamadaId } from '../types/map'
import { FORCA_PADRAO, salasPorCimaDasTexturas, TAMANHO_DO_PINCEL_PADRAO } from '../lib/texturas'
import { CAMADA_DA_AGUA } from '../lib/terrenoNaSelecao'
import { DENSIDADE_PADRAO, LARGURA_DO_SPRAY_PADRAO, TAMANHO_DO_CARIMBO_PADRAO } from '../lib/carimbos'
import type { MapStoreState } from './mapa/estado'
import type { ContextoDaStore } from './mapa/contexto'
import { pushPast } from './mapa/historico'
import { barradoPeloGesto } from './mapa/gesto'
import { TEXTURA_ESCOLHIDA_PADRAO, texturaNaCena, CARIMBO_ESCOLHIDO_PADRAO, espacoDoTracoDe, escolhaDoCarimbo, carimboNaCena } from './mapa/escolhasDasFerramentas'
import { selecaoDepoisDoHistorico, SEM_ESCOLHA } from './mapa/selecao'
import { comGruposEspelhados, comEncaixeDe } from './mapa/ajudantes'
import { COPIA_NO_TETO_DE_CARIMBOS_TEXT, ESCADA_COLADA_SEM_LIGACAO_TEXT, type FicouDeFora } from './mapa/copias'
import { criarFatiaDaSelecao } from './mapa/fatiaDaSelecao'
import { criarFatiaDasFerramentas } from './mapa/fatiaDasFerramentas'
import { criarFatiaDasParedesESalas } from './mapa/fatiaDasParedesESalas'
import { criarFatiaDasFichas } from './mapa/fatiaDasFichas'
import { criarFatiaDosObjetos } from './mapa/fatiaDosObjetos'
import { criarFatiaDasPortasEEscadas } from './mapa/fatiaDasPortasEEscadas'
import { criarFatiaDasSalasEPinos } from './mapa/fatiaDasSalasEPinos'
import { criarFatiaDaCena } from './mapa/fatiaDaCena'
import { criarFatiaDoTerreno } from './mapa/fatiaDoTerreno'
import { criarFatiaDosTrens } from './mapa/fatiaDosTrens'
import { criarFatiaDasPocas } from './mapa/fatiaDasPocas'
import { criarFatiaDaCidade } from './mapa/fatiaDaCidade'
import { criarFatiaDaCaverna } from './mapa/fatiaDaCaverna'
import { criarFatiaDoCeu } from './mapa/fatiaDoCeu'
import { criarFatiaDaTransmissao } from './mapa/fatiaDaTransmissao'
import { criarFatiaDoDieselpunk } from './mapa/fatiaDoDieselpunk'
import { criarFatiaDoFrostpunk } from './mapa/fatiaDoFrostpunk'
import { criarFatiaDaMarinha } from './mapa/fatiaDaMarinha'
import { criarFatiaDasMegas } from './mapa/fatiaDasMegas'
import { comALeva, emLevas, type LevaDoPasso } from './mapa/passoEmLevas'
import { criarFatiaDosLugares } from './mapa/fatiaDosLugares'
import { criarFatiaDoRelevo } from './mapa/fatiaDoRelevo'
import { criarFatiaDasPlataformas } from './mapa/fatiaDasPlataformas'
import { criarFatiaDaVista } from './mapa/fatiaDaVista'
import { criarFatiaDosRastros } from './mapa/fatiaDosRastros'
import { criarFatiaDoGas } from './mapa/fatiaDoGas'
import { criarFatiaDaEnchente } from './mapa/fatiaDaEnchente'
import { criarFatiaDaVida } from './mapa/fatiaDaVida'
import { criarFatiaDaGente } from './mapa/fatiaDaGente'
import { comOQueSegue, comOsAcertosDoPasso } from './mapa/acertosDoPasso'
import { avisarDoArrasto } from './mapa/avisoDeFora'
import { criarFatiaDoForaDoMapa } from './mapa/fatiaDoForaDoMapa'
import { avisarCasasAbertas } from './mapa/moradiaNoPasso'
import { avisarPontesQueSairam } from './mapa/pontesNoPasso'
import { criarFatiaDoCanhao } from './mapa/fatiaDoCanhao'
import { criarFatiaDoAbreEFecha } from './mapa/fatiaDoAbreEFecha'
import { criarFatiaDaPlaca } from './mapa/fatiaDaPlaca'
import { criarFatiaDaParedeCurva } from './mapa/fatiaDaParedeCurva'
import { criarFatiaDoExtintor } from './mapa/fatiaDoExtintor'
import { criarFatiaDoRalo } from './mapa/fatiaDoRalo'
import { criarFatiaDoInterior } from './mapa/fatiaDoInterior'
import { criarFatiaDaAutomacao } from './mapa/fatiaDaAutomacao'
import { criarFatiaDoAvisoDeUso } from './mapa/fatiaDoAvisoDeUso'
import { criarFatiaDoEco } from './mapa/fatiaDoEco'
import { criarFatiaDaEdicaoEmMassa } from './mapa/fatiaDaEdicaoEmMassa'
import { criarFatiaDaMasmorra } from './mapa/fatiaDaMasmorra'
import { criarFatiaDasAreasPresas } from './mapa/fatiaDasAreasPresas'
import { criarFatiaDasBordas } from './mapa/fatiaDasBordas'
import { criarFatiaDasCoberturas } from './mapa/fatiaDasCoberturas'
import { criarFatiaDosPredios } from './mapa/fatiaDosPredios'
import { criarFatiaDaEpoca } from './mapa/fatiaDaEpoca'
import { criarFatiaDaAtmosfera } from './mapa/fatiaDaAtmosfera'
import { criarFatiaDoMundo } from './mapa/fatiaDoMundo'
import { criarFatiaDasSombras } from './mapa/fatiaDasSombras'
import { criarFatiaDoMovimento } from './mapa/fatiaDoMovimento'
import { criarFatiaDosConjuntos } from './mapa/fatiaDosConjuntos'
import { criarFatiaDaLoja } from './mapa/fatiaDaLoja'
import { criarFatiaDoVideo } from './mapa/fatiaDoVideo'
import { criarFatiaDoVisualDasFichas } from './mapa/fatiaDoVisualDasFichas'
import { criarFatiaDoVisualNovo } from './mapa/fatiaDoVisualNovo'
import { criarFatiaDosDesenhos } from './mapa/fatiaDosDesenhos'
import { criarFatiaDosArrastos } from './mapa/fatiaDosArrastos'
export { selectAlignableUnitCount, selectEndireitarMudaria, selectCorredoresParaAbrir, selectBloqueioParaAbrir, selectMotivoSemCorredor, selectNomeNaPilula, mapChangeCause } from './mapa/seletores'
export { COPIA_NO_TETO_DE_CARIMBOS_TEXT, ESCADA_COLADA_SEM_LIGACAO_TEXT } from './mapa/copias'
export { SEM_ESCOLHA } from './mapa/selecao'
export { GROUP_CREATED_TEXT, GROUP_NEEDS_TWO_TEXT, GROUP_UNDONE_TEXT, PORTA_TIRADA_TEXT, UNGROUP_NOTHING_TEXT, DOOR_LENGTH_BY_KIND } from './mapa/textos'
export { ligarSinalDeGesto, GESTO_EM_CURSO_TEXT, barradoPeloGesto } from './mapa/gesto'
export { pushPast } from './mapa/historico'
export { automacaoDe, type AcionavelDoMapa, type OpcoesDaAutomacao } from './mapa/fatiaDaAutomacao'
export type { AndadoNoArrasto } from './mapa/acoesDaCena'
export type { MapClipboard } from './mapa/estadoDoEditor'






























const initialMap = mapFactory.createEmptyMap('map_local', 'Mapa sem título', 30, 20, 64)




































type MapTransform = (map: MapData) => MapData

/**
 * Mudanças do jogador em ordem de chegada (`applyPlayerChange`), numeradas —
 * `commitDragHistory` reaplica em `before` as que chegaram depois do começo do
 * gesto. O cap só limita memória: um gesto do mestre não dura 200 movimentos.
 */
const PLAYER_LOG_CAP = 200
let playerSeq = 0
let playerLog: { seq: number; transform: MapTransform }[] = []
/** Quantas mudanças do jogador já estavam no mapa da última vez que ele virou o `map` atual. */
const playerSeqOfMap = new WeakMap<MapData, number>()
/**
 * Mapa que nasceu só de mudanças do jogador → o último mapa do MESTRE de onde
 * ele veio. Guarda a base, não o pai imediato: uma cadeia pai→pai prenderia na
 * memória todo movimento de jogador de uma sessão em que o mestre fica parado.
 */
const masterBaseOfMap = new WeakMap<MapData, MapData>()

/** `before` com as mudanças do jogador que chegaram depois dele. */
function withLaterPlayerChanges(before: MapData): MapData {
  const since = playerSeqOfMap.get(before) ?? playerSeq
  return playerLog.reduce((map, entry) => (entry.seq > since ? entry.transform(map) : map), before)
}

/** `map` saiu de `before` só por mudanças do jogador (ou é o próprio `before`)? */
export function changedOnlyByPlayer(map: MapData, before: MapData): boolean {
  if (map === before) return true
  const base = masterBaseOfMap.get(map)
  return base !== undefined && base === (masterBaseOfMap.get(before) ?? before)
}

/**
 * Edição contínua no mesmo campo de texto (rótulo, nome de sala, nome de
 * ficha) vira UM passo de desfazer: a chave diz qual campo, e `map` é o mapa
 * que a última letra produziu. Qualquer outra mudança do mestre no meio troca
 * o `map` atual e encerra a edição; trocar a seleção, desfazer e refazer também.
 */
interface TypingEdit {
  key: string
  map: MapData
}


export const useMapStore = create<MapStoreState>()(subscribeWithSelector((setDaStore, get, api) => {
  /**
   * PAREDES AO REDOR — o ponto central: TODO `set` que troca o mapa passa por
   * aqui, e as paredes presas aos desenhos são acertadas a partir deles
   * (`sincronizarParedesDosDesenhos`, comparando o mapa de agora com o novo)
   * ANTES de o mapa virar estado. Assim nenhum assinante (render, envio ao
   * jogador, histórico) vê um desenho movido com as paredes no lugar antigo, e
   * nenhum caminho que muda desenho precisa lembrar das paredes: mover ao vivo,
   * alças, cantos, borracha, apagar, colar, desfazer e trocar de cena saem
   * certos pelo mesmo lugar. Também vira o `setState` público
   * (`api.setState`), que a aventura usa para trocar de cena.
   *
   * Sem o `replace` do zustand: a store só mescla, e o estado tem forma fixa.
   */
  const set = (parcial: Partial<MapStoreState> | ((state: MapStoreState) => Partial<MapStoreState>)): void => {
    setDaStore((state) => {
      const pedido = typeof parcial === 'function' ? parcial(state) : parcial
      if (pedido.map === undefined || pedido.map === state.map) return pedido
      // A SALA QUE INUNDA: o lago preso à sala anda com ela, pelo mesmo lugar (`comLagosPresosAsSalas`).
      // OS TRENS e AS ESTAÇÕES seguem a linha: a apagada leva os dela (`comTrensNosTrilhos`, `comEstacoesNosTrilhos`).
      const sincronizado = comEstacoesNosTrilhos(state.map, comTrensNosTrilhos(state.map, comLagosPresosAsSalas(state.map, sincronizarParedesDosDesenhos(state.map, comCurvasInteiras(state.map, pedido.map)))))
      // GRUPOS SALVOS: o espelho `itemGroups` acompanha `MapData.grupos` (`comGruposEspelhados`).
      const comParedes = comGruposEspelhados(state, sincronizado === pedido.map ? pedido : { ...pedido, map: sincronizado }, sincronizado)
      // GRADE LEMBRA A ESCOLHA: OUTRO mapa virou o atual (abrir, trocar de cena)
      // e ele guarda a escolha do mestre — os interruptores voltam a ela. Mapa
      // sem o campo (todo mapa antigo) deixa os interruptores como estão.
      const encaixe = sincronizado.encaixeNaGrade
      if (encaixe === undefined || pedido.snapTargets !== undefined || sincronizado.id === state.map.id) return comParedes
      return { ...comParedes, snapTargets: { ...encaixe } }
    })
  }
  api.setState = set

  /**
   * Toda action que muda conteúdo do mapa (não estado de UI/ferramenta como
   * activeTool/camera/selection/snapTargets) passa por aqui: empurra o `map`
   * atual pro topo de `past` antes de aplicar `updater`, e zera `future` —
   * qualquer redo pendente é descartado assim que uma ação nova acontece.
   * Os mapas nunca são mutados in-place (sempre spread novo), então guardar a
   * referência antiga em `past` já basta como snapshot, sem precisar de
   * `structuredClone`. `pushPast` (acima) poda a entrada mais antiga quando
   * `past` estoura `HISTORY_CAP`.
   *
   * `typingKey` (só campos de texto): letra seguinte no mesmo campo, sem outra
   * mudança do mestre no meio, atualiza o mapa sem empurrar passo novo — ver
   * `TypingEdit`.
   *
   * `pisoDoQueNasce`: o piso de quem nasce no passo, quando não é o da tela —
   * o passo que só parte uma coisa que já existe, num piso que pode não ser o
   * em edição (ver `abrirSalaParaCorredores`). Ausente = o piso em edição.
   * `'cadaUmNoSeu'`: o que nasce já traz o piso dele (o prédio pronto e a torre da base, com vários andares).
   *
   * `emPedacos`: só a primeira leva entra agora; quem chamou põe as outras (`proximaLeva`), no mesmo passo do desfazer.
   */
  let typingEdit: TypingEdit | null = null
  let levas: readonly LevaDoPasso[] = []
  const proximaLeva = (): boolean => {
    const [leva, ...outras] = levas
    levas = outras
    if (leva !== undefined) set((state) => ({ map: comALeva(state.map, leva) }))
    return outras.length > 0
  }
  /** O passo seguinte, o desfazer e o refazer nunca pegam um mapa pela metade. */
  const acabarAsLevas = (): void => {
    const faltam = levas
    levas = []
    if (faltam.length > 0) set((state) => ({ map: faltam.reduce(comALeva, state.map) }))
  }
  const withHistory = (updater: (map: MapData) => MapData, typingKey?: string, pisoDoQueNasce?: number | 'cadaUmNoSeu', emPedacos = false) => {
    acabarAsLevas()
    const prevMap = get().map
    const feito = updater(prevMap)
    // PISOS NA MESMA CENA: o que o passo criou nasce no piso em edição (ou no `pisoDoQueNasce`).
    // As paredes presas já saem certas AQUI (o `set` refaria igual): o mapa
    // guardado na edição contínua é o mesmo que vira estado.
    // SALA POR CIMA DA TEXTURA (`salasPorCimaDasTexturas`): a sala nova num piso com textura ganha o passo dela, no mesmo desfazer.
    // O FIO ESTICADO segue o poste e A CASA SEGUE AS PAREDES (`comOsAcertosDoPasso`), no mesmo desfazer.
    const pedido = salasPorCimaDasTexturas(prevMap, pisoDoQueNasce === 'cadaUmNoSeu' ? feito : nascemNoPiso(prevMap, feito, pisoDoQueNasce ?? get().pisoAtivo))
    const nextMap = comOsAcertosDoPasso(prevMap, pedido)
    avisarCasasAbertas(prevMap, nextMap)
    avisarPontesQueSairam(pedido, nextMap)
    avisarDoArrasto(prevMap, nextMap, (itens) => get().trazerParaDentro(itens))
    const continuesTyping = typingKey !== undefined && typingEdit !== null && typingEdit.key === typingKey && typingEdit.map === prevMap
    typingEdit = typingKey === undefined ? null : { key: typingKey, map: nextMap }
    if (continuesTyping) {
      set({ map: nextMap, future: [] })
      return
    }
    const partido = emPedacos ? emLevas(prevMap, nextMap) : null
    levas = partido?.outras ?? []
    set((state) => ({
      map: partido?.primeira ?? nextMap,
      past: pushPast(state.past, prevMap),
      future: [],
    }))
  }

  /** O passo só entra no desfazer quando o mapa mudou de verdade (Ambiente da cena, Luz L4c). */
  const passoSeMudou = (updater: (map: MapData) => MapData, typingKey?: string) => {
    if (updater(get().map) === get().map) return
    withHistory(updater, typingKey)
  }

  /** Resultado de "Abrir vão aqui"/"Desabar parede" (`lib/abrirVao`). Parede
   *  travada no trecho recusa o gesto: nada muda, nada entra no histórico (um
   *  Ctrl+Z vazio desfaria "nada"), e o mestre ouve o porquê. */
  const aplicarCorteNaParede = (corte: CorteNaParede) => {
    if (corte.travadaNoCaminho) {
      useToastStore.getState().push('info', PAREDE_TRAVADA_SEGURA_O_VAO_TEXT)
      return
    }
    withHistory(() => corte.map)
    if (corte.salaSecretaPoupada) useToastStore.getState().push('info', SALA_SECRETA_SEGURA_O_VAO_TEXT)
  }

  /**
   * CADEADO DA CAMADA (fase 3, fatia 5): o gesto que cria, mexe ou apaga item
   * de camada travada para aqui — nada muda, nada entra no Ctrl+Z — e o
   * mestre ouve qual camada segurou, com "Destravar" (um aviso por camada).
   * A pergunta vai ao ponto único (`lib/camadas/trava.ts`).
   */
  const barradoPelaCamada = (travadas: readonly CamadaId[]): boolean => {
    for (const camada of travadas) avisarCamadaTravada(camada)
    return travadas.length > 0
  }
  /** O que o Ctrl+D ou o Ctrl+V deixaram de fora (`FicouDeFora`): um aviso por motivo, com o botão que resolve quando há. */
  const avisarOQueFicouDeFora = (lote: FicouDeFora): void => {
    for (const camada of lote.travadas) avisarCamadaTravada(camada)
    for (const camada of lote.ocultas) avisarCamadaOculta(camada)
    if (lote.tetoDeCarimbos) useToastStore.getState().push('info', COPIA_NO_TETO_DE_CARIMBOS_TEXT)
    if (lote.escadasSemLigacao > 0) useToastStore.getState().push('info', ESCADA_COLADA_SEM_LIGACAO_TEXT)
  }
  /**
   * GRUPOS SALVOS: o grupo mora no mapa (`MapData.grupos`), então agrupar e
   * desagrupar são um passo do desfazer e vão para o arquivo. O espelho
   * `itemGroups` é acertado aqui também, para o caso em que o mapa não muda
   * (desagrupar um grupo que só existia no espelho).
   */
  const gravarGrupos = (mapId: string, grupos: ItemGroups): void => {
    if (comGrupos(get().map, grupos) !== get().map) withHistory((map) => comGrupos(map, grupos))
    set((state) => ({ itemGroups: { ...state.itemGroups, [mapId]: grupos } }))
  }
  /** Pinceladas de textura, penhascos e relevo moram presos em Terreno, sem camada por item. */
  const terrenoBarrado = (): boolean => {
    const travada = camadaTravada(get().map, 'terreno')
    return barradoPelaCamada(travada === null ? [] : [travada])
  }
  /** Fase 4: a água (e a lava) mora em Chão, sem camada por item: o cadeado de Chão a segura. */
  const aguaBarrada = (): boolean => {
    const travada = camadaTravada(get().map, CAMADA_DA_AGUA)
    return barradoPelaCamada(travada === null ? [] : [travada])
  }

  /** Gesto do pincel/balde numa camada: recusa vira aviso; o que não mudou o
   *  mapa não gasta Ctrl+Z (arrastar a borracha por onde não havia chão). */
  const aplicarNaCamada = (resultado: ResultadoNaCamada) => {
    if (resultado.recusa) {
      const camada = resultado.camadaQueRecusa
      // Recusa da camada do MAPA (Chão travada ou escondida): o aviso das Camadas, com o botão que resolve.
      if (camada !== undefined) {
        if (resultado.recusa === 'travada') avisarCamadaTravada(camada)
        else avisarCamadaOculta(camada)
        return
      }
      useToastStore.getState().push('info', avisoDaRecusa(resultado.recusa, resultado.nome ?? 'A camada'))
      return
    }
    const atual = get().map
    if (resultado.map !== atual) withHistory(() => resultado.map)
    if (resultado.ativaId !== get().camadaDoPincelId) set({ camadaDoPincelId: resultado.ativaId })
  }
  const encerrarDigitacao = (): void => {
    typingEdit = null
  }

  /** O que as fatias de ações (`mapa/fatia*.ts`) recebem: as mesmas funções de cima. */
  const ctx: ContextoDaStore = {
    set, get, withHistory, passoSeMudou, aplicarCorteNaParede, barradoPelaCamada, avisarOQueFicouDeFora,
    gravarGrupos, terrenoBarrado, aguaBarrada, aplicarNaCamada, encerrarDigitacao, proximaLeva, acabarAsLevas,
  }

  return {
    map: initialMap,
    past: [],
    future: [],
    camera: { x: 0, y: 0, scale: 1 },
    ...SEM_ESCOLHA,
    pinKind: 'exclamacao',
    pinIcon: null,
    activeTool: 'select',
    snapTargets: { token: false, wall: false, prop: false },
    drawColor: '#ffffff',
    drawWidth: 4,
    drawFilled: false,
    drawFillAlpha: 0.5,
    drawFontSize: 16,
    drawFontFamily: DEFAULT_TEXT_FONT_FAMILY,
    // Terra batida: o primeiro caminho já nasce parecendo trilha, e não um
    // risco branco por cima da planta (que é o default do Desenho).
    pathColor: '#8a6a45',
    pathWidthCells: DEFAULT_PATH_WIDTH_CELLS,
    polygonSides: 6,
    wallKind: undefined,
    wallThickness: undefined,
    wallLineStyle: undefined,
    wallFeitio: 'pedra',
    wallAcabamento: 'linhas',
    wallMaterial: MATERIAL_PADRAO,
    doorKind: 'normal',
    doorMode: 'porta',
    roomFreeKind: 'sala',
    roomFreeRounded: false,
    revealBrushMode: 'revelar',
    // Um quadrado de largura: o corredor recém-andado, que é o pedido.
    revealBrushWidth: 1,
    penhascoModo: 'riscar',
    penhascoLargura: 'media',
    penhascoAltura: 'medio',
    barrancoModo: 'risco',
    barrancoAltura: 'medio',
    barrancoArea: 'subir',
    barrancoPincel: 'medio',
    barrancoEscolhido: null,
    texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO,
    texturaModo: 'pincel',
    texturaTamanho: TAMANHO_DO_PINCEL_PADRAO,
    texturaForca: FORCA_PADRAO,
    carimboEscolhido: CARIMBO_ESCOLHIDO_PADRAO,
    carimboModo: 'carimbo',
    carimboTamanho: TAMANHO_DO_CARIMBO_PADRAO,
    carimboLargura: LARGURA_DO_SPRAY_PADRAO,
    carimboDensidade: DENSIDADE_PADRAO,
    carimboEspaco: espacoDoTracoDe(CARIMBO_ESCOLHIDO_PADRAO),
    carimboBarra: false,
    drawCap: 'round',
    drawDash: 'solid',
    drawTexture: 'pen',
    brushMode: 'traco',
    lastDrawingTool: 'brush',
    stairSizePreset: 'medium',
    eraseMode: 'objeto',
    floorShapeKind: 'rect',
    floorOp: 'add',
    floorPolygonSides: 6,
    floorBrushSize: 1,
    floorCamada: 'chao',
    camadaDoPincelId: null,
    mobiliaTipo: 'mesa',
    construcaoTipo: 'torreDePedra',
    regionFillColor: '#3a7ad0',
    // Marrom, igual ao chão do mapa novo (minimapa do RE4): Sala nova não nasce azul.
    roomFillColor: '#a8776a',
    pendingParentRoomId: null,
    setPendingParentRoom: (regionId) => set({ pendingParentRoomId: regionId }),
    regionFillPattern: 'solid',
    regionFillEnabled: true,
    regionStrokeWidth: 2,
    regionStrokeJoin: 'miter',
    ...criarFatiaDaSelecao(ctx),
    ...criarFatiaDasFerramentas(ctx),
    ...criarFatiaDasParedesESalas(ctx),
    ...criarFatiaDasFichas(ctx),
    ...criarFatiaDosObjetos(ctx),
    ...criarFatiaDasPortasEEscadas(ctx),
    ...criarFatiaDasSalasEPinos(ctx),
    ...criarFatiaDosArrastos(ctx),
    ...criarFatiaDaCena(ctx),
    ...criarFatiaDoTerreno(ctx),
    ...criarFatiaDasPocas(ctx),
    ...criarFatiaDosTrens(ctx),
    ...criarFatiaDaCidade(ctx),
    ...criarFatiaDaCaverna(ctx),
    ...criarFatiaDoRelevo(ctx),
    ...criarFatiaDoCeu(ctx),
    ...criarFatiaDaTransmissao(ctx),
    ...criarFatiaDoDieselpunk(ctx),
    ...criarFatiaDoFrostpunk(ctx),
    ...criarFatiaDosLugares(ctx),
    ...criarFatiaDaMarinha(ctx),
    ...criarFatiaDasMegas(ctx),
    ...criarFatiaDasPlataformas(ctx),
    ...criarFatiaDaVista(ctx),
    ...criarFatiaDosRastros(ctx),
    ...criarFatiaDoGas(ctx),
    ...criarFatiaDaEnchente(ctx),
    ...criarFatiaDaVida(ctx),
    ...criarFatiaDaGente(ctx),
    ...criarFatiaDoCanhao(ctx),
    ...criarFatiaDoRalo(ctx),
    ...criarFatiaDoAbreEFecha(ctx),
    ...criarFatiaDaPlaca(ctx),
    ...criarFatiaDaParedeCurva(ctx),
    ...criarFatiaDoExtintor(ctx),
    ...criarFatiaDoInterior(ctx),
    ...criarFatiaDaAutomacao(ctx),
    ...criarFatiaDoAvisoDeUso(ctx),
    ...criarFatiaDoEco(ctx),
    ...criarFatiaDoForaDoMapa(ctx),
    ...criarFatiaDoVisualNovo(ctx),
    ...criarFatiaDasSombras(ctx),
    ...criarFatiaDaAtmosfera(ctx),
    ...criarFatiaDoMundo(ctx),
    ...criarFatiaDasBordas(ctx),
    ...criarFatiaDosConjuntos(ctx),
    ...criarFatiaDaLoja(ctx),
    ...criarFatiaDaMasmorra(ctx),
    ...criarFatiaDasCoberturas(ctx),
    ...criarFatiaDosPredios(ctx),
    ...criarFatiaDaEpoca(ctx),
    ...criarFatiaDaEdicaoEmMassa(ctx),
    ...criarFatiaDoVideo(ctx),
    ...criarFatiaDoMovimento(ctx),
    ...criarFatiaDoVisualDasFichas(ctx),
    ...criarFatiaDasAreasPresas(ctx),
    commitDragHistory: (before) => {
      const { past: passos, map: arrastado } = get()
      set((state) =>
        changedOnlyByPlayer(state.map, before) ? {} : { map: comOQueSegue(before, state.map), past: pushPast(state.past, withLaterPlayerChanges(before)), future: [] },
      )
      avisarCasasAbertas(before, get().map)
      avisarPontesQueSairam(arrastado, get().map)
      // Sem passo novo, quem andou foi o jogador: o aviso é do arrasto do mestre.
      if (get().past !== passos) avisarDoArrasto(before, get().map, (itens) => get().trazerParaDentro(itens))
    },
    applyPlayerChange: (transform) => {
      const prevMap = get().map
      const nextMap = transform(prevMap)
      if (nextMap === prevMap) return
      playerSeq += 1
      playerLog.push({ seq: playerSeq, transform })
      if (playerLog.length > PLAYER_LOG_CAP) playerLog = playerLog.slice(playerLog.length - PLAYER_LOG_CAP)
      playerSeqOfMap.set(nextMap, playerSeq)
      masterBaseOfMap.set(nextMap, masterBaseOfMap.get(prevMap) ?? prevMap)
      // A letra seguinte do mestre continua o mesmo passo, agora sobre o mapa com a mudança do jogador.
      if (typingEdit !== null && typingEdit.map === prevMap) typingEdit = { key: typingEdit.key, map: nextMap }
      // PISOS NA MESMA CENA: o jogador levou a ficha a outro piso pela escada.
      // O editor fica onde o mestre está; a ficha, agora invisível aqui, sai
      // da seleção — senão o Delete dele apagaria o que ele não vê. O pino
      // preso a ela (`presoA`) sobe junto, e o selecionado mora fora de `selection`.
      const { selection, selectedPinId, pisoAtivo } = get()
      const naTela = selecaoNoPiso(nextMap, pisoAtivo, selection)
      const pinoNaTela = pinoNoPiso(nextMap, pisoAtivo, selectedPinId)
      set((state) => ({
        map: nextMap,
        past: state.past.map(transform),
        future: state.future.map(transform),
        ...(naTela === selection ? {} : { selection: naTela }),
        ...(pinoNaTela === selectedPinId ? {} : { selectedPinId: pinoNaTela }),
      }))
    },
    ...criarFatiaDosDesenhos(ctx),
    loadMap: (map) => {
      typingEdit = null
      levas = []
      // Outro mapa começa no térreo: o piso em edição do anterior pode nem existir nele.
      // GRADE LEMBRA A ESCOLHA: o mapa que guarda os interruptores de grade os traz de volta (reabrir o mesmo mapa inclusive).
      const encaixe = map.encaixeNaGrade === undefined ? {} : { snapTargets: { ...map.encaixeNaGrade } }
      set({ map, ...SEM_ESCOLHA, past: [], future: [], pisoAtivo: 0, camadaDoPincelId: null, ...encaixe })
      // GUARDA DO FORMATO (08/12/2026): mapa gravado por versão mais nova abre, com o aviso (`lib/versaoDoFormato.ts`).
      const aviso = avisoDoFormato(map)
      // Aviso comum, sem prazo: quem decide que leu é a pessoa (não é erro: o mapa abriu).
      if (aviso !== null) useToastStore.getState().push('info', aviso, null)
    },
    undo: () => {
      acabarAsLevas()
      const { past, map } = get()
      if (past.length === 0 || barradoPeloGesto()) return
      typingEdit = null
      const previous = comEncaixeDe(past[past.length - 1], map)
      set((state) => ({
        map: previous,
        past: state.past.slice(0, -1),
        future: [...state.future, map],
        ...selecaoDepoisDoHistorico(previous, state),
      }))
    },
    redo: () => {
      acabarAsLevas()
      const { future, map } = get()
      if (future.length === 0 || barradoPeloGesto()) return
      typingEdit = null
      const next = comEncaixeDe(future[future.length - 1], map)
      set((state) => ({
        map: next,
        future: state.future.slice(0, -1),
        past: [...state.past, map],
        ...selecaoDepoisDoHistorico(next, state),
      }))
    },
  }
}))

// Todo mapa que vira o atual guarda quantas mudanças do jogador ele já tem — é
// o ponto de partida de `withLaterPlayerChanges` quando ele for o `before` de
// um gesto. Sempre sobrescreve: um snapshot que volta pelo Ctrl+Z, ou uma cena
// que volta ao editor, já traz tudo o que o jogador fez até agora (as mudanças
// dele passaram por `past`/`future`), e o número antigo faria o gesto seguinte
// reaplicar mudanças velhas — até de outra cena.
playerSeqOfMap.set(useMapStore.getState().map, playerSeq)
useMapStore.subscribe((state) => state.map, (map) => {
  playerSeqOfMap.set(map, playerSeq)
})

// TEXTURAS: a importada escolhida mora no mapa. Quando ela some — Ctrl+Z da
// importação, outra cena aberta, refazer, o mestre a remove —, a escolhida
// volta para a padrão; senão o próximo gesto gravaria um passo órfão (no
// arquivo e no desfazer, mas invisível) e nenhuma miniatura ficaria marcada.
useMapStore.subscribe((state) => state.map.texturasImportadas, () => {
  const { map, texturaEscolhida } = useMapStore.getState()
  if (!texturaNaCena(map, texturaEscolhida)) useMapStore.setState({ texturaEscolhida: TEXTURA_ESCOLHIDA_PADRAO })
})

// CARIMBOS: o mesmo cuidado com o importado escolhido — quando ele some do
// mapa (Ctrl+Z, outra cena, remover), a escolha volta para o pinheiro.
useMapStore.subscribe((state) => state.map.carimbosImportados, () => {
  const { map, carimboEscolhido } = useMapStore.getState()
  if (!carimboNaCena(map, carimboEscolhido)) useMapStore.setState(escolhaDoCarimbo(useMapStore.getState(), CARIMBO_ESCOLHIDO_PADRAO))
})













