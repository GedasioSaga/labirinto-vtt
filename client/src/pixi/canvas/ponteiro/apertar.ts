import { ehObjetoTracado } from '../../../lib/mobilia/fio'
import { isFreeMoveModifier } from '../../../lib/alignmentGuides'
import { baldeDeTintaNoPonto } from '../../../lib/baldeDeTinta'
import { buildTextDrawing } from '../../../lib/drawingFactory'
import { pincelDeBlocosApaga } from '../../../lib/floorTool'
import { findPropCornerHandleAt } from '../../../lib/handleHitArea'
import { trazerPecaDoArquivo } from '../../../lib/videoDaPeca'
import { canInteract } from '../../../lib/itemTransform'
import { visibleTokens, visibleWalls } from '../../../lib/layers'
import { buildPin } from '../../../lib/mapFactory'
import { ROOM_CIRCLE_SIDES } from '../../../lib/roomCircle'
import { findDoorAt, findSelectableAt, findWallAt } from '../../../lib/selectionHitTest'
import { selectionOfItem, selectionSingle } from '../../../lib/selectionModel'
import { PONTOS_DO_POLIGONO } from '../../../regras/formaDoTraco/formaDoTraco'
import { juntarFalaDaColocacao, pinoDaColocacao, terminarColocacao, useColocacaoDoPreludio } from '../../../stores/colocacaoDoPreludio'
import { escolheNoClique, pintaMancha, useManchaEscolhida } from '../../../stores/manchaEscolhida'
import { useMapStore } from '../../../stores/mapStore'
import { porMovelNoPonto } from '../../../stores/mobiliaNoPonto'
import { cravarPinoPeloGesto } from '../../../stores/pinoPeloGesto'
import { cravarDaMao } from '../../../stores/gestosDosPinos'
import { useMaoDosPinos } from '../../../stores/maoDosPinosStore'
import { useEscolhaNoMapaStore } from '../../../stores/escolhaNoMapaStore'
import { useToastStore } from '../../../stores/toastStore'
import { drawPolygonDraft } from '../../drawDraft'
import { findTokenAt, snapPointForTarget } from '../../tokenInteraction'
import { botaoDireitoEhDaParede } from '../../wallGesture'
import type { FederatedPointerEvent } from 'pixi.js'
import { apertarNaSelecao } from './apertarNaSelecao'
import type { ContextoDoPonteiro } from './contexto'
import { FECHAMENTO_DOIS_TOQUES_JANELA_MS } from './folgas'
import { comecarPincelDaZona } from './pincelDaZona'
import { comecarPincelDoConjunto } from './pincelDoConjunto'

/**
 * O POINTERDOWN DO EDITOR (`PixiCanvas.tsx`, Fase 3 da arrumação): pan, mira e
 * clique direito primeiro, depois o aperto de cada ferramenta de desenho
 * (parede, porta, pino, pincéis, formas, chão, texto, borracha, régua). O que
 * nenhuma delas pegou segue para `apertarNaSelecao.ts`. Saiu do `useEffect`
 * gigante sem mudar o comportamento: o corpo é o de antes, e o que ele usava do
 * closure chega pelo `ContextoDoPonteiro` (`ctx.nome`). Teste: os
 * `PixiCanvas.*.test.tsx` (todo arrasto começa aqui).
 */
export function apertarOPonteiro(ctx: ContextoDoPonteiro, event: FederatedPointerEvent): void {
  // Conta-gotas armado + botão esquerdo: o clique só lê a cor do mapa e
  // a entrega ao campo que pediu. Antes de TUDO, inclusive de encerrar a
  // edição de rótulo e de parar a câmera: nada no mapa muda, nem a
  // seleção (o painel com o campo continua aberto).
  if (!ctx.gesto.spaceHeld && ctx.contaGotasGesture.pointerDown(event.button, event.global.x, event.global.y)) return

  // Clicar em qualquer lugar do mapa encerra a edição do rótulo
  // anterior. O bloco da ferramenta Texto, mais abaixo, religa a edição
  // no rótulo que ESTE mesmo clique cria.
  ctx.endTextEditing()

  // Onda 2, item 15 (Frente B) — o anel de hover só existe em
  // `mode === 'idle'`; qualquer gesto que comece agora entra num modo
  // que não roda mais `resolveHoverAtIdle`, então sem isto o anel
  // ficaria "grudado" na tela até o próximo pointermove ocioso.
  ctx.hoverGraphics.clear()
  ctx.gesto.hoverTarget = null
  ctx.gesto.hoverGroupPoint = null
  // Clicar no mapa com o "Ir até lá" ainda correndo: a câmera para onde
  // está, e o gesto mira no que a pessoa vê agora, não num mapa andando.
  ctx.glideDaCamera.parar()
  // Todo gesto novo começa sem travessia pendente: só o ramo do pino de
  // viagem, mais abaixo, arma uma — e só para ESTE aperto.
  ctx.gesto.travelPress = null
  // Nem cópia de Alt armada: só o arrasto de peça, mais abaixo, arma uma.
  ctx.gesto.pendingAltClone = null

  // Ruído armado + botão esquerdo: o clique é do ruído (um só) e a ferramenta ativa não roda.
  if (!ctx.gesto.spaceHeld && ctx.noiseGesture.pointerDown(event.button, ctx.toWorldPoint(event.global.x, event.global.y))) return
  // B2 — laser armado + botão esquerdo: o traço é do laser e a ferramenta ativa não roda.
  if (!ctx.gesto.spaceHeld && ctx.laserGesture.pointerDown(event.button, ctx.toWorldPoint(event.global.x, event.global.y))) return
  // BATALHA F3: o Judge agarrado (botão esquerdo no corpo dele) não seleciona, não move ficha nem faz pan.
  if (!ctx.gesto.spaceHeld && ctx.judgeGesture.pointerDown(event.button, ctx.toWorldPoint(event.global.x, event.global.y))) return

  // Botao do meio (scroll wheel) sempre faz pan, independente da ferramenta
  // ativa ou do que estiver sob o cursor. Precisa vir antes de qualquer
  // outro if de ferramenta e sair com "return" pra nao rodar selecao/desenho.
  if (event.button === 1) {
    ctx.gesto.mode = 'panning'
    ctx.gesto.panPathLearned = true
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    return
  }

  // Item #8 do plano — Espaço+arrastar pana em QUALQUER ferramenta.
  // Segunda maior prioridade, logo depois do botão do meio: mesma
  // regra ("vem antes de qualquer if de ferramenta, sai com return")
  // pra não disparar desenho/seleção por baixo do gesto de pan.
  if (ctx.gesto.spaceHeld) {
    ctx.gesto.mode = 'panning'
    ctx.gesto.panPathLearned = true
    ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
    ctx.updateCursor()
    return
  }

  // BATALHA F2 (S4): a MIRA armada fica com o botão esquerdo, com qualquer ferramenta:
  // na ficha, escolhe o alvo; fora dela, nada (nem seleção, nem desenho por baixo).
  // INVOCAÇÃO F3: o Colocar armado fica com o botão esquerdo: a casa clicada é onde o invocado nasce.
  // R1.2 da rotina de NPC: o "Falo com aquele ali" armado no painel da gente fica com o clique (lido na hora), no
  // ponto exato, sem encaixe na casa: quem anda não está no meio da casa.
  const escolhaDoPainel = ctx.aoEscolherCasaRef.current === undefined ? useEscolhaNoMapaStore.getState().escolha : null
  if (escolhaDoPainel !== null && event.button === 0) {
    ctx.gesto.mode = 'idle'
    escolhaDoPainel.aoEscolher(ctx.toWorldPoint(event.global.x, event.global.y))
    return
  }
  const colocar = ctx.aoEscolherCasaRef.current
  if (colocar !== undefined && event.button === 0) {
    ctx.gesto.mode = 'idle'
    const { map } = ctx.sceneState()
    const ponto = ctx.toWorldPoint(event.global.x, event.global.y)
    const meia = map.grid / 2
    const x = Math.min(Math.max(ponto.x, meia), Math.max(meia, map.width * map.grid - meia))
    const y = Math.min(Math.max(ponto.y, meia), Math.max(meia, map.height * map.grid - meia))
    colocar(snapPointForTarget('token', map.gridShape, x, y, map.grid))
    return
  }

  const mira = ctx.aoEscolherFichaRef.current
  if (mira !== undefined && event.button === 0) {
    ctx.gesto.mode = 'idle'
    const mapaDaMira = ctx.doPisoEmEdicao(useMapStore.getState().map)
    const alvo = findTokenAt(visibleTokens(mapaDaMira.tokens, mapaDaMira.hiddenLayers), ctx.toWorldPoint(event.global.x, event.global.y), mapaDaMira.grid, ctx.pinosNoToque(mapaDaMira))
    if (alvo !== null) mira(alvo.id)
    return
  }

  // Botão direito no token que tem menu (o de jogador): quem age é o
  // menu dele, aberto pelo `contextmenu` logo depois. A ferramenta não
  // roda — nem seleção, nem arrasto, nem traço de parede por baixo.
  if (event.button === 2 && !ctx.direitoApagaBlocos() && ctx.tokenComMenuEm(ctx.toWorldPoint(event.global.x, event.global.y)) !== null) {
    ctx.gesto.mode = 'idle'
    return
  }

  // Botão direito em cima de parede é o gesto do menu da parede
  // (`onContextMenu`): não pode começar, por baixo, um traço de parede,
  // uma seleção ou um arrasto. O pincel de blocos fica de fora — nele o
  // botão direito apaga.
  if (botaoDireitoEhDaParede(useMapStore.getState(), event.button, ctx.toWorldPoint(event.global.x, event.global.y), ctx.camera.scale)) return

  const worldPoint = ctx.toWorldPoint(event.global.x, event.global.y)
  const { map, activeTool, selection, setSelection } = useMapStore.getState()
  // Onda 4, item 24 — os blocos de alça/edição abaixo (resize de
  // drawing/token/prop, vértice de curve/line/wall, canto de sala) só
  // fazem sentido pra seleção de EXATAMENTE 1 item — `single` é essa
  // borda, mesma forma que `selection` tinha antes da migração.
  const single = selectionSingle(selection)

  // Botão direito numa porta: quem age é o menu da porta, aberto pelo
  // `contextmenu` que vem logo depois. A ferramenta não roda — sem isto
  // a ferramenta Porta punha outra porta ali e o Selecionar pegava a
  // parede para arrastar.
  if (event.button === 2 && !ctx.direitoApagaBlocos() && findDoorAt(ctx.doPisoEmEdicao(map), worldPoint) !== null) {
    ctx.gesto.mode = 'idle'
    return
  }

  // Caça 12/11 (E1): o botão direito só abre menu. Nenhuma ferramenta
  // desenha, põe peça, marca ponto ou arrasta com ele (antes 21 de 32
  // faziam o mesmo que o esquerdo, e o Selecionar movia a peça). A
  // seleção pelo direito é do `onContextMenu`. Só o pincel de blocos
  // do Chão segue apagando com o direito (decisão de 15/09/2026).
  if (event.button === 2 && !ctx.direitoApagaBlocos()) {
    ctx.gesto.mode = 'idle'
    return
  }

  // DESAFIOS: "Marcar no mapa" da página Jogos. Com qualquer ferramenta,
  // o clique marca o lugar do desafio e o gesto para aqui.
  if (ctx.marcarDesafioNoClique(map, worldPoint)) {
    ctx.gesto.mode = 'idle'
    return
  }
  // DOCUMENTOS: o "Marcar no mapa" da página Documentos, do mesmo jeito.
  if (ctx.marcarPapelNoClique(map, worldPoint)) {
    ctx.gesto.mode = 'idle'
    return
  }

  // DUPLO CLIQUE QUE FECHA A FORMA, no ritmo de quem mira. A dica da
  // tela promete "Duplo clique fecha" (labels.ts) e até 21/09/2026 quem
  // cumpria a promessa era só o evento `dblclick` do navegador, de
  // janela FIXA (~500 ms): dois toques a 700 ms — duplo clique legítimo
  // na régua do Windows — não fechavam nada e nada era dito.
  //
  // O gesto mora AQUI, antes de qualquer if de ferramenta, porque ele
  // precisa decidir ANTES de o toque virar mais um vértice: o segundo
  // toque de um duplo clique não é um canto novo, é o fim do traçado.
  // Só vale com botão esquerdo, e só quando o toque anterior caiu no
  // MESMO ponto (`eSegundoToqueNoMesmoPonto`) — dois cliques em lugares
  // diferentes continuam sendo dois vértices, por mais rápidos que
  // sejam.
  ctx.gesto.tinhaTracadoAoApertar = ctx.hasPointDraft()
  if (event.button === 0 && ctx.eSegundoToqueNoMesmoPonto(event.global.x, event.global.y)) {
    // O primeiro dos dois pode já ter fechado a forma, no canto de partida: o segundo é o eco dele, e não o começo de outra.
    if (ctx.fecharTracadoPontoAPonto(activeTool) || performance.now() - ctx.gesto.fechadoPorDoisToquesEmMs <= FECHAMENTO_DOIS_TOQUES_JANELA_MS) {
      ctx.gesto.ultimoToqueDoTracado = null
      ctx.gesto.fechadoPorDoisToquesEmMs = performance.now()
      ctx.updateCursor()
      return
    }
  }

  // O ponto da boca do abismo ou da linha do barranco escolhido (`manchas/pontosDoTerreno.ts`), com a ferramenta dele ou com a seta.
  if (event.button === 0 && !event.shiftKey && ctx.gestoDasManchas.pegarPonto(worldPoint, event.altKey)) {
    ctx.gesto.mode = 'painting-mancha'
    return
  }
  // MANCHA PINTADA (`manchas/gestoDasManchas.ts`): com o "Escolher" do painel, o clique escolhe a mancha, e a escolhida vai com a mão. Pintar a larga.
  if (event.button === 0 && pintaMancha(activeTool)) {
    if (useManchaEscolhida.getState().escolhendo) {
      ctx.gestoDasManchas.apertar(worldPoint)
      ctx.gesto.mode = 'painting-mancha'
      return
    }
    if (escolheNoClique(activeTool) && ctx.gestoDasManchas.pegar(worldPoint)) {
      ctx.gesto.mode = 'painting-mancha'
      return
    }
    ctx.gestoDasManchas.largar()
  }

  // FORMA NOVA NA MÃO, em qualquer ferramenta (`porForma.ts`): sem ela, cada uma segue no gesto de sempre, aqui embaixo.
  if (event.button === 0 && ctx.porForma.comecar(activeTool, worldPoint, event)) {
    ctx.gesto.mode = 'painting-forma'
    return
  }

  if (activeTool === 'wall') {
    // A parede que está na mão, à espera da barriga: este clique a grava.
    if (ctx.tracoCurvo.confirmar(worldPoint, event)) return
    ctx.gesto.mode = 'drawing-wall'
    if (ctx.tracoCurvo.jeito() === 'mao') {
      ctx.gesto.wallDraftStart = ctx.tracoCurvo.comecarAMao(worldPoint, event)
      return
    }
    // Ímã primeiro: se a ponta inicial cai perto de um vértice já
    // existente, usa ele direto (sem grid-snap por cima — o vértice
    // pode não estar exatamente numa célula da grade). Só cai no
    // applySnap normal, e na guia (fatia 4), quando não há vértice perto.
    ctx.gesto.wallDraftStart = ctx.startStrokeDraft(worldPoint, event)
    return
  }

  if (activeTool === 'stair') {
    ctx.gesto.mode = 'drawing-stair'
    // Mesmo ímã e mesma guia dos blocos de Parede/Linha — ver `startStrokeDraft`.
    ctx.gesto.stairDraftStart = ctx.startStrokeDraft(worldPoint, event)
    return
  }

  if (activeTool === 'door') {
    // Tolerância maior que o padrão de seleção (8px, ver WALL_HIT_TOLERANCE
    // em selectionHitTest.ts): clicar exatamente em cima de uma linha fina é
    // difícil, e aqui não há preview de arrasto pra corrigir a mira.
    // Filtrado por camada visível (mesmo filtro do render/hit-test de
    // seleção) — não cria porta em cima de parede que o LayersPanel escondeu.
    // Caça 12/11 (E6): clique EM CIMA de uma porta seleciona a parede dela (a ficha da porta
    // abre), em vez de espremer uma segunda porta colada no trecho vizinho.
    const portaNoClique = findDoorAt(ctx.doPisoEmEdicao(map), worldPoint)
    if (portaNoClique !== null) {
      setSelection(selectionOfItem({ kind: 'wall', id: portaNoClique.id }))
      return
    }
    const paredesDoPiso = visibleWalls(ctx.doPisoEmEdicao(map).walls, map.hiddenLayers)
    // Parede presa a um desenho ("Paredes ao redor") é refeita a partir
    // dele: a porta partiria a parede e sumiria na edição seguinte do
    // desenho. Ela fica de fora, e o clique nela explica o caminho.
    const wall = findWallAt(paredesDoPiso.filter((parede) => parede.desenhoId === undefined), worldPoint, 16)
    const presa = wall === null ? findWallAt(paredesDoPiso, worldPoint, 16) : null
    if (presa !== null) {
      useToastStore.getState().push('info', 'Esta parede é de um desenho: selecione o desenho e use "Soltar paredes" para pôr porta ou vão nela.')
      return
    }
    // Sem parede sob o clique: não cria porta flutuando no vazio. `kind`
    // vem da preferência de ferramenta (doorKind/setDoorKind no store,
    // ver DoorKindControls) — antes desta fase era um comprimento fixo
    // (DOOR_LENGTH); agora addDoorOnWall calcula o comprimento pelo tipo.
    if (wall) {
      const store = useMapStore.getState()
      // `doorMode` decide o que o clique abre: a porta de sempre ou o
      // VÃO ABERTO, que tira o trecho da parede e deixa passagem livre
      // (DoorModeControls, no painel da Porta).
      if (store.doorMode === 'vao') store.addOpeningOnWall(wall.id, worldPoint)
      else store.addDoorOnWall(wall.id, worldPoint, store.doorKind)
    } else {
      // Passeio cego de 16/09/2026: o clique que erra a parede não criava
      // porta e o app não dizia NADA — sem cursor diferente, sem realce,
      // sem mensagem. A pessoa clicava de novo, no mesmo lugar, achando
      // que o clique não tinha "pegado". Agora a tela responde ao gesto.
      useToastStore
        .getState()
        .push(
          'info',
          useMapStore.getState().doorMode === 'vao'
            ? 'Nenhuma parede aqui: clique em cima da linha da parede para abrir o vão.'
            : 'Nenhuma parede aqui: clique em cima da linha da parede para pôr a porta.',
        )
    }
    return
  }

  if (activeTool === 'room') {
    ctx.gesto.mode = 'drawing-room'
    ctx.gesto.roomDraftStart = ctx.startShapeDraft(worldPoint, event, false)
    return
  }

  if (activeTool === 'pin') {
    // Sem snap: o pino é anotação, e o usuário pediu que ele apareça
    // ONDE ele clicou — não no centro da célula mais próxima.
    // BANDEJA DE PINOS: quem entrou pela bandeja crava o que está na mão; a espera do Prelúdio segue com o pino de antes.
    const { mao, ultimo } = useMaoDosPinos.getState()
    const pelaBandeja = ultimo !== null && useColocacaoDoPreludio.getState().pendente === null
    if (pelaBandeja && mao === null && ctx.tocarNosPinos(worldPoint)) {
      ctx.gesto.mode = 'idle'
      return
    }
    const existing = ctx.pinAt(map, worldPoint)
    // "Pôr no mapa" de uma fala do Prelúdio (P5): no "?" que já existe, ela junta-se a ele.
    if (existing && juntarFalaDaColocacao(existing)) {
      ctx.gesto.mode = 'idle'
      return
    }
    if (existing) {
      // Clicar num pino que já existe abre ele no painel em vez de
      // empilhar um segundo em cima (o de baixo ficaria inalcançável) —
      // e arrastar ali mesmo o move. A ferramenta Pino continua na mão
      // logo depois de cravar, e é ali que a pessoa tenta corrigir a
      // posição antes de pensar em trocar de ferramenta.
      ctx.abrirETalvezArrastarPino(map, existing, worldPoint)
      ctx.gesto.lastPoint = { x: event.global.x, y: event.global.y }
      ctx.updateCursor()
      return
    }
    if (pelaBandeja) {
      ctx.gesto.mode = 'idle'
      // Nada na mão: o clique no chão só fecha o cartão aberto.
      if (mao === null) useMapStore.getState().setSelectedPin(null)
      else cravarDaMao(worldPoint, event.shiftKey)
      return
    }
    // `?? undefined`: `pinIcon` é `null` quando o mestre não escolheu
    // ícone, e `buildPin` trata a AUSÊNCIA como "pino de hoje".
    const pin = buildPin(
      crypto.randomUUID(),
      worldPoint,
      useMapStore.getState().pinKind,
      useMapStore.getState().pinIcon ?? undefined,
    )
    // Camada travada: o pino não nasce e nada fica selecionado (o aviso diz qual camada segurou).
    // "Pôr no mapa" do Prelúdio (P3): com uma seção esperando, o pino nasce ligado a ela.
    const doPreludio = pinoDaColocacao(pin)
    if (cravarPinoPeloGesto(doPreludio) && doPreludio !== pin) terminarColocacao('posto')
    return
  }

  if (activeTool === 'concealZone') {
    ctx.gesto.mode = 'drawing-conceal-zone'
    ctx.gesto.concealDraftStart = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    ctx.gesto.concealDraftRawStart = worldPoint
    return
  }

  if (activeTool === 'revealBrush') {
    // Sem snap: o pincel segue a mão, como o Pincel de desenho. Alt
    // INVERTE o modo do painel só neste traço (revelar ⇄ esconder) e é
    // lido aqui, no começo: soltar o Alt no meio não troca o traço.
    ctx.gesto.mode = 'painting-reveal-brush'
    ctx.gestoDoPincelDeRevelar.comecar(worldPoint, event.altKey, map)
    return
  }

  if (activeTool === 'barranco') {
    // BARRANCO (`barrancoNoEditor.ts`): risco, área alta ou rampa, pelo modo do painel; Alt desce a área.
    if (ctx.gestoDoBarranco.comecar(worldPoint, event.altKey)) ctx.gesto.mode = 'painting-barranco'
    return
  }

  if (activeTool === 'abismo') {
    // ABISMO (`abismoNoEditor.ts`): arrastar contorna a boca e o clique escolhe o abismo no ponto; no Pincel, o traço cava e o Alt tapa.
    if (ctx.gestoDoAbismo.comecar(worldPoint, event.altKey)) ctx.gesto.mode = 'painting-abismo'
    return
  }

  if (activeTool === 'agua') {
    // ÁGUA (`aguaNoEditor.ts`): a forma do painel traça a água (à mão, retângulo, ponto a ponto); clicar escolhe a água no ponto.
    ctx.gestoDaAgua.comecar(worldPoint, event.altKey)
    ctx.gesto.mode = 'painting-agua'
    return
  }

  if (activeTool === 'trilhos') {
    // TRILHOS (`trilhosNoEditor.ts`): o painel diz se o arrasto traça, ajusta ou marca um pedaço; clicar escolhe a linha.
    ctx.gestoDosTrilhos.comecar(worldPoint, event.altKey)
    ctx.gesto.mode = 'painting-trilhos'
    return
  }

  if (activeTool === 'bairro') {
    // BAIRRO (`bairroNoEditor.ts`): o modo do cartão diz se o arrasto traça ou anda no mapa.
    ctx.gestoDoBairro.comecar(worldPoint)
    ctx.gesto.mode = 'painting-bairro'
    return
  }

  // A planta ou pedra já escolhida vai com a mão; a que ainda não está, o clique da ferramenta a escolhe (`soltas/gestoDasSoltas.ts`).
  if ((activeTool === 'relevo' || activeTool === 'caverna') && !event.altKey && !event.shiftKey && ctx.gestoDasSoltas.pegar(worldPoint, false)) {
    ctx.gesto.mode = 'painting-solta'
    return
  }

  if (activeTool === 'relevo') {
    // RELEVO (`relevoNoEditor.ts`): o clique escolhe a forma, e o modo do cartão diz o que o arrasto faz; Alt inverte o Subir e descer, e Shift soma.
    ctx.gestoDoRelevo.comecar(worldPoint, event.altKey, event.shiftKey)
    ctx.gesto.mode = 'painting-relevo'
    return
  }

  if (activeTool === 'caverna') {
    // CAVERNA (`cavernaNoEditor.ts`): o modo do cartão diz se o arrasto cava, enche, traça ou anda no mapa.
    ctx.gestoDaCaverna.comecar(worldPoint, event.altKey)
    ctx.gesto.mode = 'painting-caverna'
    return
  }

  if (activeTool === 'penhasco') {
    // Sem snap, como o Pincel de revelar; Alt INVERTE o modo do painel só
    // neste risco, lido no começo. O raio segue o tamanho do mapa, como a
    // própria parede (`raioDoPincelDePenhasco`). A altura também é a do
    // começo do risco: o risco inteiro desce a mesma parede.
    ctx.gesto.mode = 'painting-penhasco'
    ctx.gestoDoPenhasco.comecar(worldPoint, event.altKey, map)
    return
  }

  if (activeTool === 'texturas') {
    // Balde: um clique enche a área fechada por paredes (ou a forma) debaixo dele; não há arrasto.
    // Alt + clique tira a textura dela, como o Alt troca pincel e borracha no arrasto.
    if (useMapStore.getState().texturaModo === 'balde') {
      ctx.gestoDaTextura.encher(worldPoint, event.altKey)
      return
    }
    // Sem snap, como o penhasco; Alt troca pincel e borracha só nesta pincelada.
    ctx.gesto.mode = 'painting-textura'
    ctx.gestoDaTextura.comecar(worldPoint, event.altKey, map)
    return
  }

  // POÇA (`pocaNoEditor.ts`): sem snap; o clique põe ou escolhe, o arrasto abre o raio ou move, Alt+clique apaga.
  if (activeTool === 'poca') {
    ctx.pocasNoEditor.comecar(worldPoint, event.altKey)
    ctx.gesto.mode = 'painting-poca'
    return
  }

  // GÁS (`gasNoEditor.ts`): sem snap; o pincel pinta casas, Alt (ou o modo Apagar do painel) apaga.
  if (activeTool === 'gas') {
    ctx.gasNoEditor.comecar(worldPoint, event.altKey)
    ctx.gesto.mode = 'painting-gas'
    return
  }

  // ZONA (Cidade viva, B4 e B5, `pincelDaZona.ts`): sem snap; as salas tocadas ou as casas da rua entram na pincelada, aplicada ao soltar. Alt apaga.
  if (activeTool === 'zona') {
    comecarPincelDaZona(ctx, worldPoint, event.altKey)
    return
  }

  // CONJUNTO (22/12/2026, item 18, `pincelDoConjunto.ts`): o módulo encaixa na grade; Alt solta fora dela.
  if (activeTool === 'conjunto') {
    comecarPincelDoConjunto(ctx, worldPoint, event.altKey)
    return
  }

  // NEBLINA: sem snap, como as Texturas; Alt troca pincel e borracha só nesta pincelada.
  if (activeTool === 'neblina') {
    ctx.gestoDaNeblina.comecar(worldPoint, event.altKey)
    ctx.gesto.mode = 'painting-neblina'
    return
  }

  // Carimbos: sem snap (o objeto cai onde o mestre apontou); Alt troca
  // carimbo e borracha só neste gesto.
  if (activeTool === 'carimbos') {
    ctx.gesto.mode = 'painting-carimbo'
    ctx.gestoDoCarimbo.comecar(worldPoint, { x: event.global.x, y: event.global.y }, event.altKey)
    return
  }

  if (activeTool === 'roomCircle') {
    ctx.gesto.mode = 'drawing-polygon-room'
    ctx.gesto.polygonDraftCenter = ctx.startShapeDraft(worldPoint, event, true)
    ctx.gesto.polygonDraftSides = ROOM_CIRCLE_SIDES
    return
  }

  if (activeTool === 'roomPolygon') {
    ctx.gesto.mode = 'drawing-polygon-room'
    ctx.gesto.polygonDraftCenter = ctx.startShapeDraft(worldPoint, event, true)
    ctx.gesto.polygonDraftSides = useMapStore.getState().polygonSides
    return
  }

  if (activeTool === 'light') {
    // Caça 12/11 (E17, decisão 19): clicar numa luz que já existe a seleciona, como o
    // Objeto; Ctrl (Cmd) + clique põe outra por cima.
    const luzNoClique = isFreeMoveModifier(event) ? null : findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map))
    if (luzNoClique !== null && luzNoClique.kind === 'light') {
      setSelection(selectionOfItem({ kind: 'light', id: luzNoClique.id }))
      ctx.gesto.mode = 'idle'
      return
    }
    ctx.gesto.mode = 'drawing-light'
    ctx.gesto.lightDraftCenter = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    ctx.gesto.lightDraftRawStart = worldPoint
    return
  }

  // Ferramenta Token (K): clique no vazio pede o nome e cria o token ali
  // (pointerup abre o campo; o App cria pelo caminho do "Adicionar
  // token"). Clique sobre um token existente segue o fluxo de sempre.
  if (activeTool === 'token' && findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map))?.kind !== 'token') {
    ctx.gesto.tokenPlacementPoint = ctx.applySnap(worldPoint, map.grid, 'token', event.altKey)
    return
  }

  // MURO DE FOGO ponto a ponto com o traçado ABERTO (15/11/2026): o clique é mais um canto, mesmo em cima de
  // uma alça ou de outro objeto — o mestre está no meio do traço, e largar o traço para selecionar o que
  // está embaixo perderia os cantos já postos.
  if (event.button === 0 && activeTool === 'mobilia' && ctx.gestoDoMuroDeFogo.pontosDoTracado() > 0) {
    ctx.comecarMuroDeFogo(worldPoint, event.altKey)
    return
  }

  // Alças do objeto selecionado: com o Selecionar e, desde a caça de 12/11 (E9), com a
  // ferramenta Objeto, que já está com a peça na mão. ANTES do ramo que põe objeto: a
  // bolinha de girar fica fora do corpo, e o clique nela poria outro objeto ali.
  if ((activeTool === 'select' || activeTool === 'mobilia' || activeTool === 'construcao') && single?.kind === 'prop') {
    const prop = map.props.find((p) => p.id === single.id)
    if (prop && canInteract(prop)) {
      const corner = findPropCornerHandleAt(prop, worldPoint, ctx.camera.scale)
      if (corner !== null) {
        ctx.gesto.mode = 'resizing-prop-corner'
        ctx.gesto.resizingPropId = prop.id
        ctx.gesto.resizingPropCorner = corner
        ctx.gesto.resizingPropSnapshot = map
        return
      }
      // Cerca: a bolinha do meio do fio curva (pixi/cercaCurvaGesture.ts) — antes do
      // arrasto do corpo, que pegaria a cerca inteira e a moveria.
      if (event.button === 0 && ctx.cercaCurvaGesture.begin(prop.id, worldPoint, ctx.camera.scale)) {
        ctx.gesto.mode = 'curving-fence'
        ctx.updateCursor()
        return
      }
      // Alça de girar do objeto (bolinha acima dele, a mesma da sala): depois do canto e
      // da curva da cerca, que seguem como eram; antes do clique no que está embaixo dela.
      if (event.button === 0 && ctx.roomRotateGesture.beginProp(prop.id, worldPoint, ctx.camera.scale)) {
        ctx.gesto.mode = 'rotating-room'
        ctx.redrawEditHandles()
        ctx.updateCursor()
        return
      }
    }
  }

  // Objetos: clique esquerdo num objeto JÁ POSTO é ele que o mestre quer
  // (pedido de 12/11/2026): segue o fluxo de sempre, mais abaixo — o
  // objeto fica selecionado (a ficha dele abre) e o mesmo gesto o
  // arrasta, como o clique da ferramenta Token num token. Nada nasce
  // por cima dele. Duas exceções põem por cima mesmo assim: o objeto de
  // CHÃO (tapete, píer, palco…) existe para receber coisas em cima e não
  // prende o clique de um objeto comum (o de outro objeto de chão ele
  // prende: píer em píer abre a ficha); e Ctrl (Cmd no Mac) + clique põe
  // por cima de qualquer objeto. Não é o Alt: neste gesto ele já inverte
  // o encaixe.
  if ((activeTool === 'mobilia' || activeTool === 'construcao') && !(event.button === 0 && !isFreeMoveModifier(event) && ctx.objetoPrendeOCliqueDePor(map, worldPoint))) {
    // Objetos: o móvel da setinha nasce no clique, com o MESMO encaixe da
    // Peça (os dois são objeto do mapa; Alt inverte). Giro da sala,
    // seleção, camada e o passo do desfazer moram em `porMovelNoPonto`.
    // Só o botão esquerdo põe, como no Balde: um clique só, sem arrasto,
    // e o direito não pode largar um móvel por baixo do menu do navegador.
    // A Construção (12/11/2026) põe do mesmo jeito, com a escolha dela.
    const tipo = ctx.tipoQueOCliquePoe()
    // O Muro de fogo (15/11/2026) não nasce de um clique: é traçado, à mão ou ponto a ponto.
    if (event.button === 0 && ehObjetoTracado(tipo ?? undefined)) ctx.comecarMuroDeFogo(worldPoint, event.altKey)
    else if (event.button === 0 && tipo !== null) {
      porMovelNoPonto(tipo, ctx.applySnap(worldPoint, map.grid, 'prop', event.altKey))
    }
    return
  }

  // Caça 12/11 (E10): na aba Imagem, como na aba Móvel, o clique num objeto já posto é dele
  // (fluxo de sempre, mais abaixo: a ficha abre); o seletor de arquivo só no vazio.
  if (activeTool === 'prop' && !(!isFreeMoveModifier(event) && ctx.objetoPrendeOCliqueDePor(map, worldPoint))) {
    const point = ctx.applySnap(worldPoint, map.grid, 'prop', event.altKey)
    void (async () => {
      // Passeio cego de 17/09/2026: este bloco era um `void (async ...)()`
      // SEM try/catch. Qualquer rejeição (o caso comum: o seletor de
      // imagem não existe fora do aplicativo) virava unhandled rejection
      // calada — a tela ficava muda, a Peça seguia marcada como ativa e a
      // pessoa clicava de novo achando que tinha errado o alvo.
      try {
        const propId = crypto.randomUUID()
        // Imagem, ou vídeo (22/12/2026, item 29, `lib/videoDaPeca.ts`).
        const peca = await trazerPecaDoArquivo(map.id, propId)
        // `null` é cancelamento: a pessoa fechou o diálogo de propósito.
        // Não é falha, então nada de aviso e a Peça continua ativa.
        if (peca === null) return
        useMapStore.getState().addProp({ id: propId, x: point.x, y: point.y, linkedMapPath: null, ...peca })
      } catch (err) {
        // A tela DIZ o que houve, com a razão junto — mesmo formato de
        // `reportFileError` em App.tsx:57, que é o texto de erro de
        // arquivo que o resto do app já usa.
        const message = err instanceof Error ? err.message : String(err)
        useToastStore.getState().push('error', `Não foi possível pôr o objeto: ${message}`)
        // E a pessoa não fica presa numa ferramenta que não funciona: a
        // marcação de ativo volta para Selecionar, que é o estado de onde
        // dá para fazer qualquer outra coisa. Mesmo caminho de
        // `setActiveTool` já usado neste arquivo (linha ~4045).
        useMapStore.getState().setActiveTool('select')
      }
    })()
    return
  }

  if (activeTool === 'brush' && useMapStore.getState().brushMode === 'balde') {
    // Balde do Pincel: um clique enche a área fechada de uma vez. Só o
    // que está no piso em edição cerca a tinta.
    const { drawColor, pintarComBalde } = useMapStore.getState()
    const pintura = baldeDeTintaNoPonto(ctx.doPisoEmEdicao(map), worldPoint, drawColor, crypto.randomUUID())
    if (pintura) pintarComBalde(pintura)
    else useToastStore.getState().push('info', 'Nada para encher aqui: clique dentro do mapa, fora dos traços.')
    return
  }

  if (activeTool === 'brush') {
    ctx.gesto.mode = 'drawing-freehand'
    ctx.gesto.freehandDraftPoints = [worldPoint]
    return
  }

  if (activeTool === 'line') {
    ctx.gesto.mode = 'drawing-line'
    // Mesmo ímã e mesma guia do bloco de Parede acima — ver `startStrokeDraft`.
    ctx.gesto.lineDraftStart = ctx.startStrokeDraft(worldPoint, event)
    return
  }

  if (activeTool === 'circle') {
    ctx.gesto.mode = 'drawing-circle'
    ctx.gesto.circleDraftCenter = ctx.startShapeDraft(worldPoint, event, true)
    return
  }

  if (activeTool === 'rect') {
    ctx.gesto.mode = 'drawing-rect'
    ctx.gesto.rectDraftStart = ctx.startShapeDraft(worldPoint, event, false)
    return
  }

  if (activeTool === 'ellipse') {
    ctx.gesto.mode = 'drawing-ellipse'
    ctx.gesto.ellipseDraftCenter = ctx.startShapeDraft(worldPoint, event, false)
    return
  }

  if (activeTool === 'polygon') {
    ctx.gesto.mode = 'drawing-polygon'
    const point = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    ctx.gesto.polygonDraftPoints = [...ctx.gesto.polygonDraftPoints, point]
    const { drawColor, drawWidth, drawFilled, drawFillAlpha } = useMapStore.getState()
    drawPolygonDraft(ctx.draftGraphics, ctx.gesto.polygonDraftPoints, null, drawColor, drawWidth, drawFilled, drawFillAlpha)
    return
  }

  if (activeTool === 'path') {
    // SEM applySnap, de propósito: o caminho atravessa a sala, não a
    // grade — prendê-lo aos vértices da célula faria a trilha andar em
    // degraus e sair de baixo do ponto onde a pessoa clicou. É a mesma
    // escolha do pincel de blocos, que também ignora o snap. A guia, sim
    // (conferência guias-4e5): ela move o ponto poucos px de TELA, e só
    // para onde a prévia já mostrava (`addPathPoint`).
    ctx.addPathPoint(worldPoint, event)
    ctx.drawPathPreview(null)
    return
  }

  if (activeTool === 'curve') {
    ctx.gesto.mode = 'drawing-curve'
    ctx.gesto.curveDraftPoints = [worldPoint]
    return
  }

  if (ctx.usaTracadoPontoAPonto(activeTool)) {
    // Só guarda o início; ponto-a-ponto vs. retângulo se decide no
    // pointerup (ver `regionDraftStart`).
    ctx.gesto.regionDraftStart = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    ctx.gesto.regionDraftRawStart = worldPoint
    return
  }

  if (activeTool === 'floor') {
    const { floorShapeKind, floorOp } = useMapStore.getState()
    // Pincel de blocos: sem applySnap: a célula sai do ponto bruto, e é a
    // CÉLULA inteira que pinta — é isso que separa "preso à grade" de
    // "fita centrada no ponteiro".
    if (floorShapeKind === 'blocos') {
      ctx.gesto.mode = 'painting-floor-blocks'
      // Botão direito OU operação Subtrair apagam: ver `pincelDeBlocosApaga`.
      ctx.gestoDosBlocos.comecar(worldPoint, pincelDeBlocosApaga(floorOp, event.button), map.grid)
      return
    }
    // Balde é um clique só: não há arrasto para acompanhar.
    if (floorShapeKind === 'balde') {
      if (event.button === 0) ctx.encherAreaFechada(worldPoint)
      return
    }
    // CAMINHO: o ponto da mão, sem ímã (a curva segue o gesto). Apertar começa um
    // arrasto; soltar sem ter andado deixa o ponto, como o clique do corredor.
    if (floorShapeKind === 'caminho') {
      if (event.button !== 0) return
      ctx.gesto.corridorDraftPoints = [...ctx.gesto.corridorDraftPoints, worldPoint]
      ctx.gesto.caminhoArrastando = true
      ctx.gesto.caminhoPontosNoArrasto = 0
      ctx.drawCorridorDraft(null)
      return
    }
    const point = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    if (floorShapeKind === 'corridor' || floorShapeKind === 'livre') {
      const primeiro = ctx.gesto.corridorDraftPoints[0]
      // A Forma livre fecha no clique do primeiro canto, como o Polígono de toda ferramenta. O corredor é aberto.
      if (floorShapeKind === 'livre' && ctx.gesto.corridorDraftPoints.length >= PONTOS_DO_POLIGONO && Math.hypot(worldPoint.x - primeiro.x, worldPoint.y - primeiro.y) <= ctx.vertexMagnetTolerance()) {
        ctx.fecharTracadoPontoAPonto(activeTool)
        ctx.gesto.fechadoPorDoisToquesEmMs = performance.now()
        return
      }
      ctx.gesto.corridorDraftPoints = [...ctx.gesto.corridorDraftPoints, point]
      ctx.drawCorridorDraft(null)
      return
    }
    ctx.gesto.mode = 'drawing-floor'
    ctx.gesto.floorDraftStart = point
    return
  }

  if (activeTool === 'text') {
    // Caça 12/11 (E17, decisão 19): clicar num texto que já existe entra em edição NELE
    // (o teclado continua o texto); Ctrl (Cmd) + clique põe outro por cima.
    const textoNoClique = isFreeMoveModifier(event) ? null : findSelectableAt(ctx.clickSelectMap(map), worldPoint, ctx.pinosNoToque(map))
    if (textoNoClique !== null && textoNoClique.kind === 'drawing' && map.drawings.some((d) => d.id === textoNoClique.id && d.kind === 'text')) {
      setSelection(selectionOfItem({ kind: 'drawing', id: textoNoClique.id }))
      ctx.gesto.textEditingId = textoNoClique.id
      ctx.gesto.textEditingReplacesAll = false
      return
    }
    const point = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    const id = crypto.randomUUID()
    const { addDrawing, drawColor, drawFontSize, drawFontFamily, setSelection: select } = useMapStore.getState()
    addDrawing(buildTextDrawing(id, point, drawColor, drawFontSize, drawFontFamily))
    select(selectionOfItem({ kind: 'drawing', id }))
    // O rótulo nasce PRONTO para receber o teclado, com o conteúdo
    // inicial ainda inteiro "selecionado" — a primeira letra o
    // substitui. É o gesto de todo editor de desenho: clicar com a
    // ferramenta Texto e sair digitando.
    ctx.gesto.textEditingId = id
    ctx.gesto.textEditingReplacesAll = true
    return
  }

  if (activeTool === 'eraser') {
    ctx.gesto.mode = 'erasing'
    ctx.passadaDaBorracha.abrir()
    ctx.passadaDaBorracha.cortar(worldPoint)
    return
  }

  if (activeTool === 'measure') {
    // Régua efêmera — não muda `mode` de propósito (mesmo padrão de
    // regionDraftPoints/polygonDraftPoints): pointermove/pointerup
    // checam `activeTool === 'measure' && measureDraftStart` direto,
    // sem depender da state machine de `mode`.
    ctx.gesto.measureDraftStart = ctx.applySnap(worldPoint, map.grid, 'wall', event.altKey)
    return
  }
  apertarNaSelecao(ctx, event, { worldPoint, map, activeTool, selection, setSelection, single })
}
