/** O redesenho inteiro da cena a cada mudança de props (`redraw`, saiu do `PlayerView.tsx`, Fase 3). */
import { Graphics } from 'pixi.js'
import type { FederatedPointerEvent, Texture } from 'pixi.js'
import type { Drawing, Token } from '../../types/map'
import { definirEstiloDaCena, desenhadoLigado, estiloDoMapa } from '../../lib/estiloDoMapa'
import { definirSombrasDaCena } from '../../lib/sombra'
import { textoComAltura } from '../../regras/movimento/rotulo'
import { contextoDoJogador } from '../../lib/camadas/doJogador'
import { distribuir, noDoItem } from '../../pixi/pilhaDeCamadas'
import { pisoDe } from '../../lib/pisos'
import { roomHasRoof } from '../../lib/roomOps'
import { visibleDrawings, visibleRegions } from '../../lib/layers'
import { visiblePins } from '../../lib/layers'
import { drawMarcas } from '../../pixi/drawMarcas'
import { drawDocumentos } from '../../pixi/drawDocumentos'
import { arrivalCamera, firstOwnToken } from '../playerCamera'
import { conhecidoDaJogadora } from '../playerTokenDrag'
import { arrivalCamera as arrivalCameraForFloor } from '../arrivalCamera'
import { pisoDoRecorte } from '../../lib/barranco'
import { chaoPintadoDoPiso } from '../../lib/materialDoBarranco'
import { entornoDaAgua } from '../../lib/agua/entorno'
import { secosDasAguas } from '../../lib/agua/comporta'
import { pecasLisas } from '../../lib/terrenoDoChao'
import { passosDeBaixo } from '../../lib/pinturaDeCima'
import { chaoDoMapaComCalor } from '../../regras/calor/derrete'
import { semAsRuasPintadas } from '../../regras/cidade/ruas'
import { regioesDaTerra, relevoLigado } from '../../lib/relevo'
import { nomesDosLugaresLigados, regioesSemPilula } from '../../lib/nomesDosLugares'
import { nuvensLigadas } from '../../lib/nuvens'
import { abrigoDoRecorte } from '../../pixi/ambienteDoJogador'
import { corDoMapaInteiro, densidadeDoMapaInteiro, intensidadeDoMapaInteiro, temNeblina } from '../../lib/neblina'
import { atualizarParticulasDoJogador } from '../../pixi/particulasDoMapa'
import { particulasDoJogador } from '../../lib/particulasDaCena'
import { desenhoFicaSobAsSalas } from '../../lib/desenhoSobAsSalas'
import { drawPerigos } from '../../pixi/drawPerigos'
import { drawDrawings } from '../../pixi/drawDrawings'
import { buildFloorMask } from '../../pixi/floorMask'
import { textoDosSelosNaFicha, textureFromDataUrl } from '../../pixi/tokenPhotoSprite'
import { topoDaMoldura } from '../../pixi/fichas/moldura/vistaDaMoldura'
import { lerAura } from '../../lib/auras'
import { playerTokenAlpha } from '../../lib/tokenHiding'
import { regioesComContagem } from '../../lib/portasPorAtravessar'
import { isDegenerateRegion } from '../../pixi/shapes'
import { efeitosDoMapaLigados } from '../PlayerPanel'
import { MEASURE_OFF, withMeasureArmed } from '../playerMeasure'
import { syncGlide } from '../tokenGlide'
import { tokenOrder } from '../tokenTouch'
import { observeRevisit } from '../revisitChanges'
import { rememberSnapshot } from '../lastSeen'
import { planoVisivel } from '../../regras/camadas'
import { FIT_MARGIN, prefersReducedMotion } from './constantes'
import { SEM_CHAO_DA_AGUA, isRasterMode, SEM_PAPEIS, contentChanged, visibleWalls } from './chaoDoMapa'
import {
  tokenRadius,
  roomLabelObstacles,
  paintTokenView,
  syncOwnerRing,
  Z_DO_CORPO,
  Z_NO_AR,
  placeCompanionLabel,
  separarNomesDasFichas,
  livrarAsMarcasDaTela,
  syncFacing,
  syncTokenPhoto,
  syncSelosDaVista,
  chaveDaVista,
  createTokenView,
  sizeTokenView,
  syncTokenLift,
} from './fichas'
import { pararCorpo, sincronizarCorpo } from '../../pixi/fichas/corpoDoVeiculo'
import { fichasNoAr, ordemNoAr } from '../../regras/veiculo/noAr'
import { porCaidasNasTelas } from '../../pixi/impactoNasFichas'
import { naCamada } from './naCamada'
import type { Scene } from './cena'
import { sincronizarChaoDaBatalha, syncAnelDaVez, syncJudge } from './batalhaNaCena'
import { startOwnerPulse, setCameraFromApp } from './cameraDaCena'
import { gradeNoMapaInteiro, gridMaskChanged, contextoDoPiso, esquecerChavesDoEstilo, redrawFloor, redrawNomesDosLugares } from './chaoNaCena'
import { redrawEscuroDeDentro } from './escuroDeDentroNaCena'
import { brilhoDoLembrado, corposDaNevoa, redrawFog, atualizarPenumbra, redrawHazards, redrawTriggers, redrawConcealed } from './nevoaNaCena'
import { redrawNomesNoGas } from './gasNaCena'
import { recortarPorCima } from './porCimaDoTunel'
import { redrawRoofs, fotografarTelhadosQueFecham } from './telhadosNaCena'
import { corDaTinta, salasSoLembradas } from './veuDosTelhados'
import { abrirAsCopas } from './copasNaCena'
import type { ContextoDaVista } from './contexto'
import { esperaDaAguaQueVolta } from './aguaNaCena'
import { quedasDela } from './alturasNaCena'
import type { criarMedidaERotulos } from './medidaERotulos'
import type { criarCamadasDoMapa } from './camadasDoMapa'
import type { criarGestos } from './gestos'

/** O `redraw` da cena; lê as props de agora por `latestRef` e chama as camadas de `camadasDoMapa.ts`. */
export function criarRedesenho(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'containerRef' | 'revisitMemoryRef' | 'modoLeve'>,
  deps: Pick<ReturnType<typeof criarMedidaERotulos>, 'readObstacles' | 'syncMeasure' | 'startRevisitPulse' | 'playArrivalVeil' | 'stopRevisitPulse'> &
    Pick<ReturnType<typeof criarCamadasDoMapa>, 'redrawGridLayer' | 'redrawStairsLayer' | 'redrawPropsLayer' | 'redrawBarras' | 'atualizarPilha' | 'redrawWallsLayer' | 'redrawPortasNoTelhado' | 'redrawLights' | 'redrawFarLights' | 'redrawDoorHints' | 'paintPins' | 'pinsForaDoZoom' | 'redrawSelosDosObjetos' | 'syncLastSeen'> &
    Pick<ReturnType<typeof criarGestos>, 'startTokenDrag'>,
) {
  const { latestRef, containerRef, revisitMemoryRef, modoLeve } = ctx
  const {
    readObstacles, syncMeasure, startRevisitPulse, playArrivalVeil, stopRevisitPulse, redrawGridLayer, redrawStairsLayer,
    redrawPropsLayer, redrawBarras, atualizarPilha, redrawWallsLayer, redrawPortasNoTelhado, redrawLights, redrawFarLights, redrawDoorHints,
    paintPins, pinsForaDoZoom, redrawSelosDosObjetos, syncLastSeen, startTokenDrag,
  } = deps

  function redraw(scene: Scene): void {
    const {
      map: currentMap,
      vision: currentVision,
      explored: currentExplored,
      concealed: currentConcealed,
      hazards: currentHazards,
      gatilhos: currentTriggers,
      glimpses: currentGlimpses,
      peek: currentPeek,
      ownTokens: own,
      waitingTokens: waiting,
      settings: currentSettings,
    } = latestRef.current
    const hidden = currentMap.hiddenLayers
    const planta = planoVisivel(hidden)
    // QUADRO PELA METADE (0.6.32): a camada que lançou no desenho volta a tentar a cada mudança.
    scene.quadro.liberar()
    // ESTILO DO MAPA: o da cena que o recorte trouxe (ele copia `...map`), antes de qualquer pintura.
    if (definirEstiloDaCena(estiloDoMapa(currentMap))) esquecerChavesDoEstilo(scene)
    // SOMBRAS E VÍDEOS (22/12/2026): seguem "Efeitos do mapa" dela e o modo leve. A parede e o móvel pintados com a
    // sombra velha se refazem quando a nova liga ou desliga.
    const comEfeitos = efeitosDoMapaLigados(currentSettings) && !modoLeve
    if (definirSombrasDaCena(comEfeitos ? currentMap.sombras : undefined)) esquecerChavesDoEstilo(scene)
    scene.videos.definirLigado(comEfeitos)
    // A pilha antes de qualquer pintura: os nós da lista de camadas do jogador.
    atualizarPilha(scene)
    // Antes de qualquer camada mudar: a foto da sala cujo teto vai fechar.
    naCamada('telhados (foto)', () => fotografarTelhadosQueFecham(scene, currentMap))
    const worldWidth = currentMap.width * currentMap.grid
    const worldHeight = currentMap.height * currentMap.grid

    naCamada('grade', () => redrawGridLayer(scene))
    // MODO BATALHA (B5): barato sem mudança (`definir` compara batalha e grade do mapa).
    naCamada('gradeDaBatalha', () => scene.gradeDaBatalha.definir(latestRef.current.batalha, currentMap))
    // Chão só da vizinhança conhecida: o contorno (caro) sai de dezenas de
    // peças, não das milhares da cena. Ordem preservada (peça que apaga).
    // Render fiel fica com o chão INTEIRO: ele rasteriza o mapa todo de uma
    // vez, e recortar faria a chave do chão mudar a cada pedaço explorado —
    // o mapa inteiro rasterizado de novo a cada passo.
    const drawnFloor = isRasterMode(currentMap)
      ? currentMap.floor
      : scene.culler.cull(currentMap, currentVision, currentExplored).floor
    scene.floorDrawn = drawnFloor.length
    // TERRENO DO CHÃO: com os efeitos do mapa, a peça com material vai para o terreno (acima das
    // texturas, só no conhecido); no modo leve e no render fiel ela volta à cor lisa, no chão de baixo.
    const comTerreno = efeitosDoMapaLigados(currentSettings) && !modoLeve && !isRasterMode(currentMap)
    naCamada('floor', () => redrawFloor(scene, { ...currentMap, floor: drawnFloor }, comTerreno))
    naCamada('terreno', () =>
      scene.terreno.atualizar(
        comTerreno && planta.salas
          ? { cena: `${currentMap.id}|${pisoDe(drawnFloor[0] ?? {})}`, mapa: currentMap, floor: chaoDoMapaComCalor(currentMap, semAsRuasPintadas(drawnFloor)), importadas: currentMap.texturasImportadas }
          : null,
      ),
    )
    // ÁGUA: só a do recorte (a camada Chão escondida dos jogadores já não manda nenhuma). Sem os
    // efeitos do mapa ela fica parada, como a fumaça; o campo só se refaz quando a lista muda.
    // O entorno sai SÓ do que o jogador recebe (as salas, o Chão Liso desenhado e as construções do recorte):
    // a sala secreta que não chega a ele não abre buraco na água nem tira a margem da beira.
    const entornoDaAguaDoJogador = entornoDaAgua({
      largura: currentMap.width * currentMap.grid,
      altura: currentMap.height * currentMap.grid,
      regioes: currentMap.regions,
      ocultas: hidden,
      // As peças lisas que ele recebe e o Chão desenha (`redrawFloor`): a conta da metade só com elas.
      chao: isRasterMode(currentMap) || !planta.salas ? SEM_CHAO_DA_AGUA : comTerreno ? pecasLisas(drawnFloor) : drawnFloor,
      passo: currentMap.floorStyle.sampleStep,
      props: currentMap.props,
    })
    naCamada('agua', () => {
      scene.agua.atualizar({ cena: currentMap.id, aguas: currentMap.aguas ?? [], grid: currentMap.grid, entorno: entornoDaAguaDoJogador })
      // As pontes do recorte que a água cobre na Alta (sem a camada Objetos, nenhuma).
      scene.agua.setPontes(hidden.includes('objetos') ? undefined : currentMap.props)
      // O RIO SECO pela comporta vem no recorte da água (`RecorteDaAgua.seco`): nada da comporta é lido aqui.
      scene.agua.setSecos(secosDasAguas(currentMap.aguas, undefined, currentMap.grid))
      scene.agua.setMargem(currentMap.bordas?.margem)
      scene.cachoeira.acordar()
      scene.agua.setAnimar(efeitosDoMapaLigados(currentSettings) && !modoLeve)
      scene.areiaDoFundo.mostrar(currentMap, { aVista: true })
      scene.areiaDoFundo.agua.setAnimar(efeitosDoMapaLigados(currentSettings) && !modoLeve)
      scene.cachoeira.setAnimar(efeitosDoMapaLigados(currentSettings) && !modoLeve)
    })

    const regions = visibleRegions(currentMap.regions, hidden)
    scene.pisoDaCena.contexto = contextoDoPiso(scene, currentMap)
    naCamada('regions', () => scene.regionsRenderer.draw(scene.regionLayers, regions))
    const drawings = visibleDrawings(currentMap.drawings, hidden)
    // RELEVO: só das regiões e dos desenhos que chegaram no recorte. Modo leve
    // (o jogador desligou "Efeitos do mapa", ou o WebGL deste aparelho já caiu
    // uma vez): nada.
    const comRelevo = relevoLigado(currentMap) && efeitosDoMapaLigados(currentSettings) && !modoLeve
    // A origem de cada efeito sai só do conhecido (visão e explorado): a região
    // e o desenho chegam inteiros no recorte, e a sombra de uma costa (ou de
    // uma divisa) ainda na névoa cairia no que ele já viu (`ConhecidoDoRelevo`).
    naCamada('relevo', () => scene.relevo.atualizar(
      comRelevo
        ? {
            cena: currentMap.id,
            mapa: currentMap,
            // ÁGUA: fora do continente, região de água não é terra (`regioesDaTerra`).
            regioes: regioesDaTerra(currentMap, regions),
            desenhos: drawings,
            // PENHASCO: só os riscos que o recorte trouxe (junto do conhecido).
            penhascos: currentMap.penhascos,
            conhecido: { visao: currentVision, explorado: currentExplored },
            // TEXTURAS do recorte: o chão do alto da borda do penhasco Desenhado.
            texturas: currentMap.texturas,
          }
        : null,
    ))
    // BARRANCO: só o que o recorte trouxe (o que ele já viu). Vale até no modo leve:
    // o barranco segura a ficha, e a tela tem de mostrar por quê.
    const barrancoDoRecorte = currentMap.barranco
    // ABISMO: o mesmo molde; todos os do recorte são do piso do grupo.
    const abismosDoRecorte = currentMap.abismos
    scene.barrancoContainer.visible = barrancoDoRecorte !== undefined || abismosDoRecorte !== undefined
    // O material de cada barranco já vem escrito pelo mestre (`barrancoComMaterial`); o chão pintado
    // do recorte só escolhe a linha da borda no estilo Desenhado.
    naCamada('barranco', () => scene.barranco.atualizar(
      barrancoDoRecorte === undefined
        ? null
        : { barranco: barrancoDoRecorte, piso: pisoDoRecorte(barrancoDoRecorte), grid: currentMap.grid, chao: chaoPintadoDoPiso(currentMap, pisoDoRecorte(barrancoDoRecorte)) },
    ))
    naCamada('abismo', () => scene.abismo.atualizar(abismosDoRecorte === undefined ? null : { abismos: abismosDoRecorte, piso: abismosDoRecorte[0]?.piso ?? 0, grid: currentMap.grid, paredes: currentMap.walls }))
    // A CACHOEIRA: a água do recorte nos abismos e no relevo do recorte (os três só com o que ele conhece).
    naCamada('cachoeira', () => scene.cachoeira.atualizar(currentMap.aguas === undefined ? null : { cena: currentMap.id, aguas: currentMap.aguas, abismos: abismosDoRecorte, quedas: quedasDela(currentMap), piso: abismosDoRecorte?.[0]?.piso ?? 0, grid: currentMap.grid }))
    // TEXTURAS: só os passos que o recorte trouxe; o balde enche as formas do
    // recorte. Modo leve ("Efeitos do mapa" desligado, ou o WebGL já caiu): nada.
    const comTexturas = efeitosDoMapaLigados(currentSettings) && !modoLeve
    naCamada('texturas', () => scene.texturas.atualizar(
      currentMap.texturas !== undefined && comTexturas
        ? {
            // PISOS: o recorte só traz os passos do piso da ficha (todos com o mesmo
            // `piso`). A ficha que troca de piso cai em "cena nova": a pintura do piso
            // anterior sai NA HORA, em vez de ficar ~250 ms por cima da planta nova.
            cena: `${currentMap.id}|${pisoDe(currentMap.texturas[0] ?? {})}`,
            mapa: currentMap,
            passos: passosDeBaixo(currentMap.texturas),
            importadas: currentMap.texturasImportadas,
            regioes: regions,
            desenhos: drawings,
          }
        : null,
    ))
    // A PINTURA DE CIMA (`pixi/pinturaDeCima.ts`): as pinceladas por cima do Chão com material e do piso da caverna, só as do recorte.
    naCamada('pinturaDeCima', () => scene.pinturaDeCima.atualizar(
      comTexturas
        ? {
            cena: `${currentMap.id}|${pisoDe(currentMap.texturas?.[0] ?? drawnFloor[0] ?? {})}`,
            mapa: currentMap,
            passos: currentMap.texturas,
            importadas: currentMap.texturasImportadas,
            regioes: regions,
            desenhos: drawings,
            floor: comTerreno && planta.salas ? drawnFloor : SEM_CHAO_DA_AGUA,
          }
        : null,
    ))
    // CARIMBOS: só os objetos que o recorte trouxe. Ficam também no modo leve
    // (são o que o mestre pôs no mapa: a mata, o oásis, as pedras), só sem a
    // camada de sombras — a parte que pesa na memória do celular fraco.
    // POÇAS: só o desenho do recorte; repinta só quando ele muda (`pocasNaCena.ts`).
    naCamada('pocas', () => scene.pocas.atualizar(currentMap.pocas, currentMap.grid))
    // BORDAS VIVAS: as peças prontas do recorte. Paradas: valem também sem os efeitos do mapa.
    naCamada('bordas', () => scene.bordas.atualizar(currentMap.bordasVistas, currentMap.grid, currentMap.trilhosVistos))
    // TRILHOS: os blocos do recorte e as plataformas que ela conhece; o que não mudou fica como está.
    naCamada('trilhos', () => scene.trilhos.atualizar(currentMap.trilhosVistos, currentMap.estacoesVistas, currentMap.grid))
    // CIDADE (P30): as casas do recorte; só os azulejos que mudaram são pintados de novo.
    // O brilho é o da névoa: o telhado lembrado do piso de baixo também escurece uma vez só.
    const brilhoLembrado = brilhoDoLembrado(scene, currentSettings.exploredBrightness, latestRef.current.vistaDeBaixo !== undefined)
    naCamada('cidade', () => {
      scene.cidade.atualizar(currentMap, comTerreno && planta.salas, { visao: currentVision, porAtravessar: latestRef.current.porAtravessar }, latestRef.current.luz?.periodo)
      scene.cidade.escurecer(currentMap, currentVision, brilhoLembrado)
    })
    // CAVERNA: idem, as células que ela conhece.
    naCamada('caverna', () => scene.caverna.atualizar(currentMap))
    // RELEVO COM ALTURA: idem, com os pedaços de escada e de ponte.
    naCamada('alturas', () => scene.alturas.atualizar(currentMap))
    // PLATAFORMAS: a do piso dela ou o vão; a viagem anda pelo relógio do desenho, nunca com movimento reduzido nem
    // com "Efeitos do mapa" desligado (aí troca de parada direto, como o gás logo abaixo fica parado).
    // A ficha em cima da plataforma que anda vai na pose dela (encolhe e escurece junto; `pixi/fichasNaPlataforma.ts`).
    naCamada('plataformas', () => scene.plataformas.atualizar(
      currentMap.plataformasVistas,
      currentMap.grid,
      !prefersReducedMotion() && efeitosDoMapaLigados(currentSettings),
      currentMap.tokens,
    ))
    // GÁS PINTADO: só as casas do recorte; repinta só quando o desenho ou os olhos mudam (`gasPintadoNaCena.ts`).
    // Os objetos e a cena: as casas que deixam de vir perto de um ralo que ela vê andam para ele (o puxão, R5).
    naCamada('gas pintado', () => scene.gasPintado.atualizar(currentMap.gas, currentMap.grid, { animar: efeitosDoMapaLigados(currentSettings), leve: modoLeve, olhos: latestRef.current.olhares, props: currentMap.props, cena: currentMap.id }))
    naCamada('areas presas', () => scene.areasPresas.atualizar(currentMap.areasVistas, currentMap, scene.camera.scale))
    naCamada('carimbos', () => scene.carimbos.atualizar(
      currentMap.carimbos !== undefined
        ? {
            cena: currentMap.id,
            mapa: currentMap,
            carimbos: currentMap.carimbos,
            importados: currentMap.carimbosImportados,
            copa: currentMap.coberturas?.copa,
            sombras: efeitosDoMapaLigados(currentSettings) && !modoLeve,
          }
        : null,
    ))
    // NUVENS: as mesmas do mestre (só o tamanho do mapa e o relógio). Modo leve
    // (sem "Efeitos do mapa", ou o WebGL já caiu uma vez): nenhuma, e nada roda por quadro.
    naCamada('nuvens', () => {
      scene.nuvens.setTela(scene.camera.scale, scene.app.screen.width)
      scene.nuvens.semSombraEm(scene.cidade.abertos())
      scene.nuvens.atualizar(
        nuvensLigadas(currentMap) && efeitosDoMapaLigados(currentSettings) && !modoLeve ? { cena: currentMap.id, mapa: currentMap } : null,
      )
    })
    // NEBLINA: é o mestre quem a põe, então fica à vista mesmo sem "Efeitos do
    // mapa" (aí parada); só o modo leve (o WebGL já caiu uma vez) a tira.
    naCamada('neblina', () => scene.neblina.atualizar(
      modoLeve || !temNeblina(currentMap)
        ? null
        : {
            largura: currentMap.width * currentMap.grid,
            altura: currentMap.height * currentMap.grid,
            grid: currentMap.grid,
            inteira: intensidadeDoMapaInteiro(currentMap),
            densidade: densidadeDoMapaInteiro(currentMap),
            cor: corDoMapaInteiro(currentMap),
            pintada: currentMap.neblinaPintada,
            animar: efeitosDoMapaLigados(currentSettings),
          },
    ))
    // AMBIENTE: as partículas são movimento (saem no modo leve e sem "Efeitos do mapa"); o
    // abrigo vale também para a neblina. O seco vem SÓ das salas que o host pôs no recorte.
    // As poças do terreno saem só das peças já cortadas ao conhecido, e só quando o terreno se
    // desenha (a mesma lista e a mesma condição do `scene.terreno` acima: camada escondida, nada).
    naCamada('ambiente', () => scene.clima.atualizar(currentMap, {
      modoLeve,
      efeitos: efeitosDoMapaLigados(currentSettings),
      floor: comTerreno && planta.salas ? drawnFloor : undefined,
      minhas: own,
    }))
    // A ERUPÇÃO (30/12/2026) é movimento, como as partículas: sai no modo leve e sem "Efeitos do mapa".
    naCamada('erupcao', () => scene.erupcao.atualizar(comEfeitos ? currentMap : null, () => abrigoDoRecorte(scene.ambiente, currentMap)))
    // PARTÍCULAS DA CENA: são só movimento, então saem sem "Efeitos do mapa" e no modo leve.
    // Só aparecem onde o jogador enxerga (a camada fica acima da névoa), e quem
    // diz se a cena não tem fogo é o host (`particulasDoJogador`). Ligar e
    // recortar são um passo só (`atualizarParticulasDoJogador`).
    naCamada('particulas', () => atualizarParticulasDoJogador(
      scene.particulas,
      currentMap.id,
      modoLeve || !efeitosDoMapaLigados(currentSettings) ? null : particulasDoJogador(currentMap),
      { ver: currentVision, esconder: currentConcealed },
    ))
    // Portão por referência (`contentChanged`): o passo da ficha não serializa as salas.
    // Sem perigo à vista a chave é vazia: não serializa as salas à toa.
    const perigosChanged = contentChanged(scene.perigosKey, [currentMap.perigos, currentMap.regions, hidden], () =>
      currentMap.perigos === undefined ? '' : JSON.stringify([currentMap.perigos, regions.map((r) => [r.id, r.points])]),
    )
    if (perigosChanged) naCamada('perigos', () => drawPerigos(scene.perigos, regions, currentMap.perigos ?? []))

    const nosDosDesenhos = scene.pilha.assinaturaDa('drawings')
    const nosDosCaminhos = scene.pilha.assinaturaDa('paths')
    // O estilo entra: virar Desenhado põe a trilha do pacote nos caminhos sem eles mudarem.
    if (contentChanged(scene.drawingsKey, [currentMap.drawings, hidden, nosDosDesenhos, nosDosCaminhos, desenhadoLigado()], () => JSON.stringify(drawings))) naCamada('drawings', () => {
      // Os do botão Desenho por baixo da borda da sala; o Caminho por cima (o
      // Texto tem renderer próprio e `drawDrawings` o pula). Cada nó da faixa
      // com os da camada dele; mapa de hoje = um nó, a mesma lista.
      const camadasDosDesenhos = contextoDoJogador(currentMap)
      const deDesenho = (d: Drawing) => camadasDosDesenhos.camadaDe('desenho', d)
      for (const { no, itens } of distribuir(drawings.filter(desenhoFicaSobAsSalas), scene.pilha.nosDaFaixa('drawings'), deDesenho)) {
        if (no instanceof Graphics) drawDrawings(no, itens)
      }
      const contextoDosCaminhos = contextoDoPiso(scene, currentMap)
      for (const { no, itens } of distribuir(drawings.filter((d) => !desenhoFicaSobAsSalas(d)), scene.pilha.nosDaFaixa('paths'), deDesenho)) {
        scene.caminhos.pintar(no, itens, (traco) => drawDrawings(traco, itens), contextoDosCaminhos)
      }
    })
    naCamada('props', () => redrawPropsLayer(scene))
    naCamada('stairs', () => redrawStairsLayer(scene))

    naCamada('walls', () => redrawWallsLayer(scene))
    naCamada('doorHints', () => redrawDoorHints(scene))
    const walls = visibleWalls(currentMap)
    scene.wallsCount = walls.length
    const gradeInteira = gradeNoMapaInteiro(scene, currentMap)

    // Grade só dentro do piso (salas com parede + chão por peças): fora dele o
    // jogador não vê grade. Render fiel não tem contorno vetorial: vale o mapa.
    // O mapa pronto também não tem piso: com a imagem do mestre na tela, vale o mapa.
    if (gridMaskChanged(scene, currentMap, walls, regions, gradeInteira)) naCamada('gridMask', () => {
      const floorPolygons = gradeInteira || !planta.salas ? [] : scene.floorRenderer.polygons()
      const hasFloor = gradeInteira
        ? (scene.gridMask.clear().rect(0, 0, worldWidth, worldHeight).fill({ color: 0xffffff }), true)
        : buildFloorMask(scene.gridMask, regions, walls, floorPolygons)
      scene.grid.visible = hasFloor
    })

    // PORTAS POR ATRAVESSAR: o prédio mostra quantos cômodos dele o jogador já viu (contados do próprio recorte).
    // NOMES DOS LUGARES: com a chave ligada, o nome com pílula não sai também na plaquinha.
    const comNomesDosLugares = nomesDosLugaresLigados(currentMap)
    const rotulos = regioesComContagem(regions)
    // Ficha alheia que saiu do pacote vira contorno; a que voltou apaga o dela; cena nova zera. Antes dos nomes das
    // Salas, que desviam dos contornos também.
    const wallNow = Date.now()
    // Na vista do piso de baixo, não: a ficha que ela viu de cima some, sem marca de "visto por último".
    if (latestRef.current.vistaDeBaixo === undefined) scene.lastSeenMemory = rememberSnapshot(scene.lastSeenMemory, currentMap, own, wallNow, latestRef.current.semMarca)
    scene.obstaculosDosNomes = roomLabelObstacles(currentMap, scene.lastSeenMemory.ghosts.values())
    naCamada('roomNames', () => scene.roomNamesRenderer.draw(
      scene.roomNames,
      regioesSemPilula(rotulos, comNomesDosLugares),
      currentMap.grid,
      scene.camera.scale,
      scene.obstaculosDosNomes,
    ))
    naCamada('nomesDosLugares', () => redrawNomesDosLugares(scene, currentMap, comNomesDosLugares ? rotulos : null, drawings, hidden, {
      conhecido: { visao: currentVision, explorado: currentExplored },
      // A camada das pílulas fica ACIMA do preto da zona oculta: lugar com o ponto da haste lá dentro não ganha pílula.
      ocultos: currentConcealed,
      // Modo leve (sem "Efeitos do mapa", ou o WebGL já caiu): o nome aparece já assentado.
      animar: efeitosDoMapaLigados(currentSettings) && !modoLeve,
    }))
    scene.nomesDosLugares.camada.visible = currentSettings.showNames
    naCamada('textLabels', () => scene.textLabelsRenderer.draw(scene.textLabels, drawings))
    scene.roomNames.visible = currentSettings.showNames
    naCamada('nomesNoGas', () => redrawNomesNoGas(scene, currentMap, regioesSemPilula(rotulos, comNomesDosLugares), currentHazards, scene.obstaculosDosNomes))
    scene.nomesNoGas.container.visible = currentSettings.showNames
    scene.textLabels.visible = currentSettings.showNames
    // O rótulo de um nó criado (camada com opacidade própria) segue o mesmo "Mostrar nomes".
    for (const { no } of scene.pilha.nosDaFaixa('propLabels')) no.visible = currentSettings.showNames
    scene.naParede.rotulos.visible = currentSettings.showNames
    scene.moveisLembrados.rotulos.visible = currentSettings.showNames
    scene.construcoes.rotulos.visible = currentSettings.showNames
    scene.construcoes.atras.rotulos.visible = currentSettings.showNames

    naCamada('lights', () => redrawLights(scene))
    naCamada('hazards', () => redrawHazards(scene, currentHazards, currentVision, {
      grid: currentMap.grid,
      olhares: latestRef.current.olhares,
      animar: efeitosDoMapaLigados(currentSettings),
      leve: modoLeve,
    }))
    naCamada('triggers', () => redrawTriggers(scene, currentTriggers))
    naCamada('fog', () => redrawFog(scene, currentMap, currentVision, currentExplored, brilhoLembrado, corposDaNevoa(scene, currentMap, currentVision, currentExplored), latestRef.current.fundoNoEscuro, latestRef.current.exploradoDeBaixo, latestRef.current.rochaDeBaixo))
    naCamada('escuroDeDentro', () => redrawEscuroDeDentro(scene, currentMap, currentVision, currentExplored, { regions, drawings }, latestRef.current.fundoNoEscuro))
    naCamada('penumbra', () => atualizarPenumbra(scene, currentMap, currentVision, currentExplored, latestRef.current.olhares, currentHazards))
    naCamada('concealed', () => redrawConcealed(scene, currentConcealed))
    naCamada('farLights', () => redrawFarLights(scene))
    naCamada('roofs', () => {
      redrawRoofs(scene, regions, currentPeek, currentMap, { vision: currentVision, telhado: currentMap.coberturas?.telhado })
      scene.telhados.escurecer(salasSoLembradas(currentMap, currentVision), corDaTinta(brilhoLembrado))
    })
    // FOGO (V4, P33): o brilho, as línguas, as fagulhas e a fumaça só onde ele
    // enxerga, ou em cima de um telhado que ele recebeu (o telhado fica acima da
    // névoa: a casa queimando vista de fora); nunca no preto da zona oculta.
    naCamada('fogos', () => scene.fogos.recortar({
      ver: [...currentVision, ...regions.filter((r) => roomHasRoof(r.room) && r.points.length >= 3).map((r) => r.points)],
      esconder: currentConcealed,
    }))
    // Depois da névoa: dentro do túnel do trem o recorte também é a visão de agora.
    naCamada('roofCut', () => recortarPorCima(scene, currentGlimpses, currentMap, regions))
    // Entre os telhados e as portas: o prédio cheio cobre a porta da casa de trás, e o translúcido não.
    naCamada('prédios', () => scene.predios.ajustar(currentMap))
    // Depois dos telhados: o que acabou de sair do pacote ainda está sumindo e segura a porta dele por cima.
    naCamada('portasNoTelhado', () => redrawPortasNoTelhado(scene))

    // O recorte do mestre já tirou daqui todo pino que este jogador não pode
    // ver (lib/fogFilter.ts): o que chegou é o que ele pode tocar.
    const marcas = currentMap.marcas ?? []
    if (contentChanged(scene.marksKey, [currentMap.marcas], () => JSON.stringify(marcas))) naCamada('marks', () => drawMarcas(scene.marks, marcas))
    const papeisNoChao = currentMap.papeisNoChao ?? SEM_PAPEIS
    if (contentChanged(scene.papeisKey, [currentMap.papeisNoChao, currentMap.grid], () => JSON.stringify([currentMap.grid, papeisNoChao]))) {
      naCamada('papeis', () => drawDocumentos(scene.papeis, papeisNoChao, currentMap.grid))
    }

    const pins = visiblePins(currentMap.pins ?? [], hidden)
    // Antes do `||`: o portão dos pinos guarda o que viu mesmo quando o zoom já pede a repintura.
    const pinsChanged = contentChanged(scene.pinsKey, [currentMap.pins, hidden, scene.pilha.assinaturaDa('pins')], () => JSON.stringify(pins))
    if (pinsChanged || pinsForaDoZoom(scene, pins)) naCamada('pins', () => paintPins(scene, pins))
    naCamada('selosDosObjetos', () => redrawSelosDosObjetos(scene))

    // Reaproveita a view por id e NUNCA destrói `Text` durante a sessão: Text
    // destruído antes de ser renderizado (3 redraws por movimento: otimista,
    // accepted, snapshot; ou token saindo da visão) derruba o Pixi 8.20 em
    // TexturePool.returnTexture — exceção no efeito desmonta o React. Token que
    // sai da visão só fica invisível; se voltar, a mesma view é reusada. A
    // memória fica limitada ao número de tokens já vistos; tudo morre no app.destroy.
    const ownSet = new Set(own)
    const waitingSet = new Set(waiting)
    // TERRENO ALTO: as fichas do piso de cima que ele vê daqui entram só no desenho (o arrasto e a prévia leem `map`).
    const { fichasDeCima: deCimaAgora } = latestRef.current
    const fichasNaTela = deCimaAgora.length === 0 ? currentMap.tokens : [...currentMap.tokens, ...deCimaAgora]
    const currentIds = new Set(fichasNaTela.map((t) => t.id))
    for (const [id, view] of scene.tokenViews) {
      if (currentIds.has(id)) continue
      view.wrapper.visible = false
      scene.tokenGlides.delete(id)
      scene.tokenTurns.delete(id)
      scene.marcadores.delete(id)
      // AURA DA FICHA: a ficha que saiu da visão leva a aura junto; voltando, ela acende de novo.
      scene.auras.esquecer(id)
      // O giroflex do veículo também: a vista fica guardada, e a luz dela seguraria o relógio (e a tela redesenhando).
      pararCorpo(view.corpo)
    }
    // Deslize só dentro da MESMA cena: a ficha que chega a outra cena (ou a
    // primeira desenhada) aparece no lugar, sem atravessar a tela.
    const sameScene = scene.fittedMapId === currentMap.id
    const reducedMotion = prefersReducedMotion()
    const draggedId = scene.drag?.kind === 'token' ? scene.drag.tokenId : null
    const now = performance.now()
    let facingCount = 0
    let companionsCount = 0
    // CAMADAS (fatia 4b): a ficha de camada escolhida desenha no nó dela; as vistas seguem por id e só mudam de nó.
    const camadasDasFichas = contextoDoJogador(currentMap)
    const noDaFicha = noDoItem(scene.pilha.nosDaFaixa('tokens'), (t: Token) => camadasDasFichas.camadaDe('ficha', t))
    // BATALHA F3 (fatia T): a imagem da forma e os selos que o recorte da batalha mandou (só de fichas que ele vê).
    const { fotoDaForma, selosNasFichas } = latestRef.current
    const noAr = fichasNoAr(currentMap)
    const { imagemDaMesa } = latestRef.current
    const imagemDoEmblema = (midia: string): Promise<Texture> => {
      const url = imagemDaMesa?.(midia) ?? null
      return url === null ? Promise.reject(new Error('sem mídia')) : textureFromDataUrl(url)
    }
    // Uma ficha que lança não leva as outras: cada uma se refaz à parte.
    for (const token of fichasNaTela) naCamada('tokens', () => {
      const isOwn = ownSet.has(token.id)
      const isWaiting = waitingSet.has(token.id)
      // O pino do continente não leva a forma (nem o selo, abaixo), como não leva a vida.
      const forma = typeof token.pino === 'string' ? null : (fotoDaForma?.get(token.id) ?? null)
      const key = chaveDaVista(token, currentMap.grid, isOwn, isWaiting, forma)
      let view = scene.tokenViews.get(token.id)
      // Onde a ficha está desenhada agora; `null` = não estava na tela (nova, ou
      // voltando para a visão): aparece no lugar, sem vir de onde estava escondida.
      const shown = view?.wrapper.visible === true ? { x: view.wrapper.x, y: view.wrapper.y } : null
      // Idem para a frente: a ficha que volta à visão já chega virada, sem girar na frente do jogador.
      const shownFacing = view?.wrapper.visible === true && view.facing !== null ? view.facingNib.rotation : null
      if (!view) {
        const tokenId = token.id
        view = createTokenView(token, currentMap.grid, isOwn, isWaiting, forma)
        view.wrapper.on('pointerdown', (event: FederatedPointerEvent) => startTokenDrag(scene, tokenId, event))
        scene.tokens.addChild(view.wrapper)
        scene.tokenViews.set(tokenId, view)
      } else if (view.key !== key) {
        view.key = key
        paintTokenView(view, token, currentMap.grid, isOwn, isWaiting, forma)
      }
      const noDela = noDaFicha === undefined ? scene.tokens : noDaFicha(token)
      if (view.wrapper.parent !== noDela) noDela.addChild(view.wrapper)
      // Fora do `if` de propósito: trocar uma foto por outra não muda a chave.
      syncTokenPhoto(view, token, forma)
      // VEÍCULO COM CORPO: a arte do objeto, virada para onde ele anda.
      view.corpo = sincronizarCorpo(view.corpo, token, currentMap.grid, view.ring, { escala: scene.camera.scale, resolucao: scene.app.renderer.resolution, vistaDosMoveis: currentMap.vistaDosMoveis, imagem: imagemDoEmblema, movimento: { ticker: scene.desenho.relogio, reducedMotion: prefersReducedMotion } }, { giros: scene.tokenTurns, now, animar: sameScene && !reducedMotion && shown !== null })
      syncSelosDaVista(view, view.pino === null ? textoComAltura(textoDosSelosNaFicha(selosNasFichas?.get(token.id)), token, currentMap) : '', scene.camera.scale)
      // A posse muda sem a view nascer de novo (o mestre atribui ou tira a ficha).
      // A ficha sob o dedo continua agarrada: a posse sozinha devolveria a mão aberta no meio do arrasto.
      syncTokenLift(view.wrapper, isOwn, token.id === draggedId)
      view.wrapper.zIndex = noAr.has(token.id) ? Z_NO_AR + ordemNoAr(currentMap, token) : view.corpo !== null ? Z_DO_CORPO : tokenOrder(isOwn)
      sizeTokenView(view, scene.camera.scale, currentSettings.showNames)
      syncOwnerRing(view, scene.camera.scale)
      syncFacing(view, token, scene.tokenTurns, { shown: shownFacing, now, animate: sameScene && !reducedMotion, cameraScale: scene.camera.scale })
      placeCompanionLabel(view)
      if (view.pino !== null) scene.marcadores.add(token.id)
      else scene.marcadores.delete(token.id)
      if (view.facing !== null) facingCount += 1
      if (view.companionColor !== null || view.companionLabel.text !== '') companionsCount += 1
      // Esconder-se: a própria ficha escondida sai esmaecida (`lib/tokenHiding.ts`).
      view.wrapper.alpha = playerTokenAlpha(token, isOwn)
      view.wrapper.visible = true
      // AURA DA FICHA: a mesma do mestre, atrás do disco e, o raio e a faísca, logo acima da moldura
      // e do aro de dono, ou da cabeça que sai do anel (por baixo da barra e do nome). O pino do continente não leva aura.
      scene.auras.sincronizar(token.id, view.wrapper, view.pino === null ? lerAura(token.aura) : null, view.radius, topoDaMoldura(view.moldura, view.ring), 1)
      // A ficha sob o dedo é do arrasto (abaixo): não desliza atrás dele.
      const animate = sameScene && !reducedMotion && token.id !== draggedId
      // QUEM EMPURRA ACOMPANHA: a ficha que empurra ou puxa uma estátua anda na curva e no relógio da pedra.
      const curva = animate ? scene.estatuasDeslizando.curvaDaFicha(shown, { x: token.x, y: token.y }, currentMap.grid) : undefined
      // A ÁGUA QUE VOLTA EMPURRA (comporta): a ficha do leito seco só desliza para a margem quando a frente chega a ela.
      const moveu = shown !== null && (shown.x !== token.x || shown.y !== token.y)
      const espera = animate && moveu ? esperaDaAguaQueVolta(scene.agua, currentMap.aguas, currentMap.grid, shown) : 0
      const at = syncGlide(scene.tokenGlides, token.id, { shown, target: { x: token.x, y: token.y }, now, animate, ...(curva === undefined ? {} : { curva }), ...(espera > 0 ? { espera } : {}) })
      view.wrapper.position.set(at.x, at.y)
    })
    // A ficha dela no chão com um dirigível por cima: o contorno passa por cima do casco.
    naCamada('embaixo do casco', () => scene.embaixoDoCasco.sincronizar(scene.tokens, currentMap, own))
    // A página recarregada no meio da luta: a ficha que acabou de nascer e já está no chão nasce deitada.
    naCamada('fichas caídas', porCaidasNasTelas)
    // Depois de toda ficha com o nome no lugar e no tamanho do zoom: nenhum nome por cima do outro.
    naCamada('tokens (nomes)', () => separarNomesDasFichas(scene.tokenViews, currentMap.tokens))
    naCamada('tokens (falas)', () => livrarAsMarcasDaTela(scene.tokenViews, fichasNaTela, currentMap.grid, latestRef.current.avisosDaVida?.marcas))
    naCamada('barras da jaula', () => redrawBarras(scene))
    // COPAS: depois de toda ficha no lugar; a clareira é das fichas dela, só no que elas enxergam.
    naCamada('copas', () => abrirAsCopas(scene, currentMap, own, currentVision))
    // Já, e não no próximo quadro: o toque que chega antes dele acharia a ordem velha.
    for (const { no } of scene.pilha.nosDaFaixa('tokens')) no.sortChildren()
    // Snapshot chegou no meio do arrasto: o token arrastado fica sob o dedo.
    const drag = scene.drag
    if (drag?.kind === 'token') scene.tokenViews.get(drag.tokenId)?.wrapper.position.set(drag.x, drag.y)
    // CAMPO DE BATALHA: as marcas do campo antes do anel da vez (que se põe por fora do anel do lado).
    naCamada('campo', () => scene.campo.sincronizar(latestRef.current.campo, scene.tokenViews, currentMap.grid, prefersReducedMotion()))
    naCamada('chaoDaBatalha', () => sincronizarChaoDaBatalha(scene, currentMap, latestRef.current.campo, latestRef.current.alcanceDaVez, latestRef.current.muralhas, conhecidoDaJogadora(latestRef.current)))
    // BATALHA F1: o anel da vez segue a ficha (que pode ter acabado de entrar ou sair da visão).
    naCamada('anelDaVez', () => syncAnelDaVez(scene, currentMap, latestRef.current.vezTokenId, now))
    // BATALHA F3: o Judge acompanha a ficha da vez (que pode ter acabado de andar, entrar ou sair da visão).
    naCamada('judge', () => syncJudge(scene, currentMap, latestRef.current.judge, latestRef.current.vezTokenId))

    // MAPA LEMBRADO: a volta a um trecho que mudou desde a última visita pisca.
    // Só com o que chegou no pacote: nada que a névoa ou o mestre escondem entra na conta.
    if (scene.revisit !== null && scene.revisit.mapId !== currentMap.id) stopRevisitPulse(scene)
    const changed = observeRevisit(revisitMemoryRef.current, {
      map: currentMap,
      vision: currentVision,
      explored: currentExplored,
      concealed: currentConcealed,
    })
    if (changed.length > 0) startRevisitPulse(scene, changed, currentMap.id)

    naCamada('lastSeen', () => syncLastSeen(scene, wallNow))

    // Contagens para o e2e: canvas WebGL não é legível pelo DOM.
    const el = containerRef.current
    if (el) {
      el.dataset.revisitPulses = String(scene.revisit?.areas.length ?? 0)
      el.dataset.wallsCount = String(scene.wallsCount)
      el.dataset.wallsDrawn = String(scene.wallsDrawn)
      el.dataset.floorDrawn = String(scene.floorDrawn)
      el.dataset.tokensCount = String(currentMap.tokens.length)
      el.dataset.facingCount = String(facingCount)
      el.dataset.companionsCount = String(companionsCount)
      el.dataset.regionsCount = String(regions.filter((r) => !isDegenerateRegion(r.points)).length)
      el.dataset.labelsCount = String(drawings.filter((d) => d.kind === 'text').length)
      el.dataset.exploredCells = String(scene.exploredCells)
      el.dataset.concealedCount = String(scene.concealedCount)
      el.dataset.hazardsCount = String(scene.hazardsCount)
      el.dataset.triggersCount = String(scene.triggersCount)
      el.dataset.peekedRoofsCount = String(scene.peekedRoofsCount)
      el.dataset.tetosDeDentroCount = String(scene.tetosDeDentro.quantos)
      el.dataset.pinsCount = String(pins.length)
      el.dataset.propsCount = String(scene.propsCount)
      el.dataset.propLabelsCount = String(scene.propLooksCount.labels)
      el.dataset.propImagesCount = String(scene.propLooksCount.images)
      el.dataset.ownTokens = own.join(',')
      // L7 (MUR): a casa de cada ficha dele, como o host a gravou ("id:col,row"): a jornada vê se a ficha passou da Muralha.
      el.dataset.casasDasProprias = currentMap.tokens.filter((t) => own.includes(t.id)).map((t) => `${t.id}:${Math.floor(t.x / currentMap.grid)},${Math.floor(t.y / currentMap.grid)}`).join(';')
      el.dataset.waitingTokens = currentMap.tokens.filter((t) => waitingSet.has(t.id)).map((t) => t.id).join(',')
    }

    // VÉU DA CHEGADA: chegar é a chave (`arrivalKey`) mudar. Registrada a cada
    // desenho, troque o mapa ou não: a chegada ao andar cuja memória já estava
    // na tela não troca o mapa (o id é o mesmo), e a chave velha guardada faria
    // a próxima troca de aba, pelas setas, tocar o véu de uma chegada antiga.
    const arrivedAt = latestRef.current.arrivalKey ?? currentMap.id
    const arrived = scene.arrivalKey !== null && arrivedAt !== scene.arrivalKey
    scene.arrivalKey = arrivedAt
    if (scene.fittedMapId !== currentMap.id) {
      scene.fittedMapId = currentMap.id
      // Mapa novo (viagem): a medida era em pontos do mapa de antes e mentiria aqui. O modo continua ligado.
      scene.measure = withMeasureArmed(MEASURE_OFF, scene.measure.armed)
      syncMeasure(scene)
      // O próprio rastro também era do mapa de antes.
      scene.ownLaser = { points: [], on: scene.ownLaser.on }
      const viewport = { width: scene.app.screen.width, height: scene.app.screen.height }
      // Enquadra o andar, mas nunca deixa a própria ficha fora da tela (andar enorme travava em 10%)
      // — e, sobre esse enquadramento, nunca deixa a ficha debaixo do painel flutuante.
      const fitted = arrivalCameraForFloor(currentMap, own, viewport, FIT_MARGIN)
      const mine = firstOwnToken(currentMap.tokens, own)
      const disc = mine === null ? null : { x: mine.x, y: mine.y, radius: tokenRadius(mine, currentMap.grid) }
      const arrival = arrivalCamera(fitted, disc, viewport, readObstacles())
      // Pelo caminho do app: o degrau do + do mapa de antes para aqui, e a pinça recomeça da câmera nova.
      setCameraFromApp(scene, arrival)
      // Pulso só quando a câmera foi atrás da ficha: é a resposta a "onde estou?".
      if (mine !== null && arrival !== fitted) startOwnerPulse(scene, mine.id)
      // O véu, depois do enquadramento: o primeiro quadro coberto já é o do lugar
      // novo. A primeira cena (entrar no jogo) não é chegada, e olhar outro andar
      // pelas abas troca o mapa sem mudar a chave.
      if (arrived) playArrivalVeil()
    }
    // Nomes e rótulos novos nascem na resolução do renderer: ajusta ao zoom atual.
    scene.textResolution.flush()
  }

  return {
    redraw,
  }
}
