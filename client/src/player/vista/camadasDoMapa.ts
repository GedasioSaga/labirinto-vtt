/** O redesenho de cada camada do mapa (grade, escadas, objetos, paredes, portas, luzes, pinos, último avistamento, muralhas) e o do zoom (saíram do `PlayerView.tsx`, Fase 3). */
import { assinaturaDasPoses } from '../../lib/canhao/pecaViva'
import { Container, Graphics } from 'pixi.js'
import type { Light, Pin, Prop, Stair, Wall } from '../../types/map'
import { desenhadoLigado } from '../../lib/estiloDoMapa'
import { contextoDoJogador } from '../../lib/camadas/doJogador'
import { distribuir, noDoItem } from '../../pixi/pilhaDeCamadas'
import { FAIXAS_DOS_MOVEIS, entradaDoJogador, nosEmPar } from '../pilhaDoJogador'
import { objetoPassaDaBorda } from '../recorteDosMoveis'
import { portasDeFora, portasNoTelhado, portasSemTelhadoPorCima, salasComTetoDe, type SalaComTeto } from '../../lib/telhado/portasDeFora'
import { drawSelosDasPortas, fechaduraDoSelo } from '../../pixi/drawDoors'
import { visibleLights, visibleProps, visibleRegions, visibleStairs, visibleTokens } from '../../lib/layers'
import { tokenReachesDoor } from '../../lib/doorReach'
import { pinSizeFloorFor, pinSizeScale } from '../../lib/pins'
import { pintarPinosNovos } from '../pinos/pinosNaCena'
import { visiblePins } from '../../lib/layers'
import { cofresAbertosAVista } from '../../pixi/selosDosObjetos'
import { portaAVistaAntesEDepois } from '../quandoTocarSom'
import { tintaDoJogador } from '../../pixi/mapaDeLuz'
import { drawFarLights, farLightPoints } from '../../pixi/drawFarLights'
import { drawStairs } from '../../pixi/drawStairs'
import { drawPropSilhouettes } from '../../pixi/drawPropSilhouettes'
import { comoNoPasso } from '../../pixi/passagens/comoNoPasso'
import { construcoesComFichaAtras } from '../../lib/mobilia/construcaoComFichaAtras'
import { ficaAcimaDaNevoa } from '../../lib/obstaculosDeObjeto'
import { andaresDaLuz, sincronizarPorAndar } from '../../pixi/moveisPorCimaDaLuz'
import { type PropLooksCount } from '../../pixi/drawPropLooks'
import { pixelGrid, presencaDaGrade } from '../../pixi/pixelAlign'
import { armadilhasNoMapa, desenharZonasNaCamada, muralhasNoMapa } from '../../pixi/drawZonas'
import { forgetExpired, lastSeenLabel, liveGhosts } from '../lastSeen'
import { paredesVisiveis } from '../../regras/camadas'
import { portoesDePe, semOsPortoesDePe } from '../../regras/cidade/portoes'
import { alturasDasCoisas } from '../../regras/interior/alturaDoTampo'
import { MAP_BACKGROUND, prefersReducedMotion, DOOR_HINT_COLOR, DOOR_HINT_ALPHA, DOOR_HINT_WIDTH_PX, temSilhueta } from './constantes'
import { selosAVista } from './selosAVista'
import { sameRefs, visibleWalls, drawPlayerGrid } from './chaoDoMapa'
import { syncOwnerRing, placeCompanionLabel, separarNomesDasFichas, syncFacingNib, sizeTokenView, sizeTokenLabel } from './fichas'
import { createGhostView, paintGhostView } from './fantasma'
import type { Scene } from './cena'
import { idDoTetoDeDentro, salaDoTelhado } from './tetosDeDentro'
import { tintasDasPortas } from './veuDosTelhados'
import { obstaculosDasLuzes, pecasDaLuz, presosNaParede } from './chaoNaCena'
import { aImagemPinta } from '../../lib/importarMapa/paredesDaImagem'
import { temImagemDoMestre } from './fundoNaCena'
import type { ContextoDaVista } from './contexto'

/** As funções que redesenham as camadas da cena; leem as props de agora por `latestRef`. */
export function criarCamadasDoMapa(
  ctx: Pick<ContextoDaVista, 'latestRef' | 'containerRef'>,
) {
  const { latestRef, containerRef } = ctx

  function redrawGridLayer(scene: Scene): void {
    const { map: currentMap, settings: currentSettings } = latestRef.current
    const worldWidth = currentMap.width * currentMap.grid
    const worldHeight = currentMap.height * currentMap.grid
    const showGrid = currentMap.showGrid && currentSettings.showGrid
    const pixel = pixelGrid(scene.camera.scale, scene.app.renderer.resolution, currentMap.gridSettings.lineWidth)
    const gridKey = JSON.stringify([worldWidth, worldHeight, currentMap.grid, currentMap.gridOffset, currentMap.gridShape, currentMap.gridSettings, showGrid, pixel])
    if (gridKey === scene.lastGridKey) return
    scene.lastGridKey = gridKey
    // TERRENO ALTO: no alto, o fundo do mapa é a vista do piso de baixo (a outra tela, por trás): nada aqui.
    // O FUNDO DA CENA mora por baixo do mundo: a cor do mapa também não entra.
    if (latestRef.current.fundoTransparente || latestRef.current.fundoDaCena !== undefined) scene.mapBackground.clear()
    else scene.mapBackground.clear().rect(0, 0, worldWidth, worldHeight).fill({ color: MAP_BACKGROUND })
    if (showGrid) drawPlayerGrid(scene.grid, currentMap, pixel)
    else scene.grid.clear()
    // DESEMPENHO (F8): grade desligada fora do desenho; vazia, ainda pagava a máscara de stencil do piso a cada quadro.
    scene.grid.renderable = showGrid
    scene.grid.alpha = presencaDaGrade(currentMap.grid * scene.camera.scale)
  }

  function redrawStairsLayer(scene: Scene): void {
    const currentMap = latestRef.current.map
    const stairs = visibleStairs(currentMap.stairs, currentMap.hiddenLayers)
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    // A assinatura da faixa entra na chave: escada que ganhou ou perdeu nó (camada com opacidade própria) repinta.
    const key = JSON.stringify([stairs, scale, res, scene.pilha.assinaturaDa('stairs')])
    if (key === scene.lastStairsKey) return
    scene.lastStairsKey = key
    const camadas = contextoDoJogador(currentMap)
    // Cada nó da faixa com as escadas da camada dele; mapa de hoje = um nó, a mesma lista.
    for (const { no, itens } of distribuir(stairs, scene.pilha.nosDaFaixa('stairs'), (s: Stair) => camadas.camadaDe('escada', s))) {
      if (no instanceof Graphics) drawStairs(no, itens, null, scale, res)
    }
  }

  /**
   * AS BARRAS DA JAULA por cima da ficha presa (27/12/2026): depois das fichas, no zoom e quando a porta para. A conta é só com os
   * objetos e as fichas que chegaram a ela: barra por cima nunca conta que há alguém onde ela não vê.
   */
  function redrawBarras(scene: Scene): void {
    const { props, tokens, hiddenLayers, vistaDosMoveis, grid } = latestRef.current.map
    scene.barrasPorCima.mostrar(visibleProps(props, hiddenLayers), visibleTokens(tokens, hiddenLayers), {
      escala: scene.camera.scale,
      resolucao: scene.app.renderer.resolution,
      vistaDosMoveis,
      grade: grid,
      anda: scene.passagensAndando.anda,
    })
  }

  /** Cada objeto na visão vira um retângulo chapado com o tamanho e a rotação do mestre. */
  function redrawPropsLayer(scene: Scene): void {
    const currentMap = latestRef.current.map
    const todos = visibleProps(currentMap.props, currentMap.hiddenLayers)
    // ESTÁTUAS NO MAPA: a que andou uma casa desliza num nó próprio e sai do desenho de todos enquanto anda.
    const deslizando = scene.estatuasDeslizando.acompanhar(todos, currentMap.id, currentMap.grid, !prefersReducedMotion())
    const paradas = deslizando.size === 0 ? todos : todos.filter((p) => !deslizando.has(p.id))
    // A GRADE E A PORTA QUE ANDAM: a peça sai sem a folha, que anda num nó por cima.
    const andando = scene.passagensAndando.acompanhar(paradas, currentMap.id, !prefersReducedMotion(), currentMap.vistaDosMoveis)
    const props = andando.size === 0 ? paradas : paradas.map((p) => (andando.has(p.id) ? comoNoPasso(p) : p))
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    const nos = FAIXAS_DOS_MOVEIS.map((faixa) => scene.pilha.assinaturaDa(faixa)).join(';')
    // VISTA DOS MÓVEIS (Meio-Termo): a da cena, como no editor; trocar repinta.
    const vistaDosMoveis = currentMap.vistaDosMoveis
    const presos = presosNaParede(scene, currentMap)
    // FICHA ATRÁS DA CONSTRUÇÃO (3/4): só os ids entram na chave; a ficha andando sem mudar quem está atrás não repinta.
    const comFichaAtras = construcoesComFichaAtras(props, currentMap.tokens, currentMap.grid, vistaDosMoveis)
    const key = JSON.stringify([props, scale, res, currentMap.grid, currentMap.width, currentMap.height, nos, vistaDosMoveis ?? null, [...presos], [...comFichaAtras], [...deslizando], assinaturaDasPoses(), currentMap.moveisLembrados ?? null])
    if (key === scene.lastPropsKey) return
    scene.lastPropsKey = key
    if (andando.size > 0) {
      const camadasDaFolha = contextoDoJogador(currentMap)
      const nosDasImagens = scene.pilha.nosDaFaixa('propImages')
      const noDaCamada = noDoItem(nosDasImagens, (p: Prop) => camadasDaFolha.camadaDe('objeto', p))
      scene.passagensAndando.desenhar(
        paradas.filter((p) => andando.has(p.id)),
        (p) => (ficaAcimaDaNevoa(p) ? scene.construcoes.imagens : (noDaCamada?.(p) ?? nosDasImagens[0]?.no ?? scene.propImages)),
        { escala: scale, resolucao: res, vistaDosMoveis },
      )
    }
    if (deslizando.size > 0) {
      const camadasDoDeslize = contextoDoJogador(currentMap)
      const nosDasImagens = scene.pilha.nosDaFaixa('propImages')
      // Mapa de hoje = um nó só; com camadas, o nó da camada do objeto (a opacidade dela vale no deslize).
      const noDaCamada = noDoItem(nosDasImagens, (o: Prop) => camadasDoDeslize.camadaDe('objeto', o))
      const unico = nosDasImagens[0]?.no
      const paiDaEstatua = (p: Prop): Container => noDaCamada?.(p) ?? unico ?? scene.propImages
      scene.estatuasDeslizando.desenhar(
        todos.filter((p) => deslizando.has(p.id)),
        paiDaEstatua,
        { escala: scale, resolucao: res, vistaDosMoveis, grade: currentMap.grid, imagemDaMesa: latestRef.current.imagemDaMesa },
      )
    }
    // A casa de cada estátua que a tela desenha parada (coluna e linha contadas de 1, como na ficha do mestre): a jornada confere o passo.
    const el = containerRef.current
    if (el) {
      const casas = props.filter((p) => scene.estatuasDeslizando.rastro.posicoes.has(p.id)).map((p) => `${p.id}@${Math.floor(p.x / currentMap.grid) + 1},${Math.floor(p.y / currentMap.grid) + 1}`).join(' ')
      if ((el.dataset.casasDasEstatuas ?? '') !== casas) el.dataset.casasDasEstatuas = casas
    }
    const camadas = contextoDoJogador(currentMap)
    const deObjeto = (p: Prop) => camadas.camadaDe('objeto', p)
    // OBJETO PRESO NA PAREDE (N4): sai do container de cima das paredes; o resto segue pelas camadas.
    // CONSTRUÇÕES (12/11/2026): saem do container de cima da névoa, como o telhado (`scene.construcoes`). O portão de rocha também.
    const construcoes = props.filter(ficaAcimaDaNevoa)
    const semConstrucoes = construcoes.length === 0 ? props : props.filter((p) => !ficaAcimaDaNevoa(p))
    const naParede = presos.size === 0 ? [] : semConstrucoes.filter((p) => presos.has(p.id))
    const doChao = presos.size === 0 ? semConstrucoes : semConstrucoes.filter((p) => !presos.has(p.id))
    // ITEM NO CHÃO com imagem: a imagem do item é o desenho — a silhueta chapada
    // por baixo faria a poção virar um caixote escuro. A ESTRELA DO ITEM também
    // não tem silhueta: ela mesma é o desenho (`drawPropLooks.ts`).
    const silhuetas = doChao.filter(temSilhueta)
    // Cada nó das quatro faixas com os móveis da camada dele (Decoração com
    // opacidade própria separa dos de Objetos); mapa de hoje = um nó por faixa.
    let desenhadas = 0
    const alturas = alturasDasCoisas(props, vistaDosMoveis)
    const pintar = (desenho: Graphics, lista: readonly Prop[]): number => drawPropSilhouettes(desenho, lista, scale, res, vistaDosMoveis, currentMap.grid, undefined, alturas)
    const tela = { cameraScale: scale, rendererResolution: res, vistaDosMoveis }
    // Quem está na frente de uma peça que brilha ou tem letra sai do desenho de baixo e vai para o nó das luzes (`moveisPorCimaDaLuz.ts`).
    const comLuzes = distribuir(silhuetas, scene.pilha.nosDaFaixa('chamasCamada'), deObjeto).map(({ no, itens }) => ({ no, andares: andaresDaLuz(itens, vistaDosMoveis) }))
    const porCima = new Set(comLuzes.flatMap(({ andares }) => andares.slice(1).flat()))
    for (const { no, itens } of distribuir(silhuetas, scene.pilha.nosDaFaixa('props'), deObjeto)) {
      // A sombra do pé entra entre o tapete e o resto, e a imagem do mestre, logo acima da peça dela (`pixi/sombra/moveisComTapete.ts`).
      if (no instanceof Graphics) desenhadas += scene.sombras.moveis(no, porCima.size === 0 ? itens : itens.filter((p) => !porCima.has(p)), pintar, vistaDosMoveis)
    }
    // Fogueira que sai da visão (ou da camada visível) leva a chama junto.
    for (const { no, andares } of comLuzes) desenhadas += sincronizarPorAndar(scene.chamasPorNo.de(no), no, andares, { tela, pintar })
    // O objeto Fogo que sai da visão (e do telhado à vista) some junto: fogo na névoa nem é criado.
    scene.fogos.sincronizar(props, { cameraScale: scale, grade: currentMap.grid })
    const pares = nosEmPar(scene.pilha.nosDaFaixa('propImages'), scene.pilha.nosDaFaixa('propLabels'))
    const contagem: PropLooksCount = { images: 0, labels: 0 }
    distribuir(doChao, pares.map((par) => par.imagem), deObjeto).forEach(({ itens }, i) => {
      const { imagem, rotulo } = pares[i]
      const feito = scene.looksPorNo.de(imagem.no).draw(imagem.no, rotulo.no, itens, currentMap.grid, scale, latestRef.current.imagemDaMesa, scene.sombras.lugarDaImagem, vistaDosMoveis)
      contagem.images += feito.images
      contagem.labels += feito.labels
    })
    // Os presos na parede: a mesma silhueta, chama, imagem e rótulo, no container de cima das paredes.
    // Lista vazia também passa: limpa o que saiu.
    const { naParede: noDaParede } = scene
    const silhuetasNaParede = naParede.filter(temSilhueta)
    const andaresNaParede = andaresDaLuz(silhuetasNaParede, vistaDosMoveis)
    desenhadas += pintar(noDaParede.silhuetas, andaresNaParede[0])
    desenhadas += sincronizarPorAndar(noDaParede.chamas, noDaParede.chamasNo, andaresNaParede, { tela, pintar })
    const feitoNaParede = noDaParede.looks.draw(noDaParede.imagens, noDaParede.rotulos, naParede, currentMap.grid, scale, latestRef.current.imagemDaMesa, undefined, vistaDosMoveis)
    contagem.images += feitoNaParede.images
    contagem.labels += feitoNaParede.labels
    // As construções, inteiras, acima da névoa. Lista vazia também passa: limpa o que saiu.
    // As de ficha atrás saem no container meio transparente, por cima das outras.
    const { construcoes: noDasConstrucoes } = scene
    const naFrente = comFichaAtras.size === 0 ? construcoes : construcoes.filter((p) => !comFichaAtras.has(p.id))
    const atras = comFichaAtras.size === 0 ? [] : construcoes.filter((p) => comFichaAtras.has(p.id))
    for (const [no, lista] of [[noDasConstrucoes, naFrente], [noDasConstrucoes.atras, atras]] as const) {
      desenhadas += drawPropSilhouettes(no.silhuetas, lista.filter(temSilhueta), scale, res, vistaDosMoveis, currentMap.grid)
      const feito = no.looks.draw(no.imagens, no.rotulos, lista, currentMap.grid, scale, latestRef.current.imagemDaMesa, undefined, vistaDosMoveis)
      contagem.images += feito.images
      contagem.labels += feito.labels
    }
    // Sem ficha atrás, o filtro nem roda.
    const containerDasDeTras = noDasConstrucoes.atras.silhuetas.parent
    if (containerDasDeTras !== null) containerDasDeTras.visible = atras.length > 0
    // OBJETO QUE PASSA DA BORDA DO MAPA (09/12/2026): a névoa só cobre o retângulo do mapa, então o pedaço de fora
    // (o cano que entra na sala pela parede da borda) se recorta nele. A construção sai inteira, acima da névoa.
    const largura = currentMap.width * currentMap.grid
    const altura = currentMap.height * currentMap.grid
    // OS MÓVEIS NA LEMBRANÇA (30/12/2026): numa faixa logo embaixo, com o mesmo recorte.
    const lembradoPassa = scene.moveisLembrados.desenhar(currentMap, { escala: scale, resolucao: res, imagemDaMesa: latestRef.current.imagemDaMesa })
    const passaDaBorda = lembradoPassa || todos.some((p) => !ficaAcimaDaNevoa(p) && objetoPassaDaBorda(p, largura, altura))
    const nosDosMoveis = [scene.moveisLembrados.camada, ...FAIXAS_DOS_MOVEIS.flatMap((faixa) => scene.pilha.nosDaFaixa(faixa).map(({ no }) => no))]
    const conteinerDaParede = noDaParede.silhuetas.parent
    scene.recorteDosMoveis.aplicar(conteinerDaParede === null ? nosDosMoveis : [...nosDosMoveis, conteinerDaParede], largura, altura, passaDaBorda)
    scene.propsCount = desenhadas
    scene.propLooksCount = contagem
  }

  /**
   * A PILHA DE CAMADAS segue `camadasDoJogador` (`pilhaDoJogador.ts`). Roda no
   * começo de cada `redraw`: mesmo mapa (zoom, pan), ou mesma lista e mesmos
   * pares (o passo da ficha), não planeja nada. Mover camada só troca
   * containers de lugar dentro da zona; opacidade só mexe no `alpha` do nó.
   * Par que ganhou ou perdeu nó repinta pela assinatura da faixa, nas chaves.
   */
  function atualizarPilha(scene: Scene): void {
    const map = latestRef.current.map
    const anterior = scene.entradaDaPilha
    if (anterior !== null && anterior.map === map) return
    const pares = scene.paresDoMapa(map)
    const chave = pares.map((par) => `${par.faixa}|${par.camada}`).join(',')
    if (anterior !== null && anterior.camadas === map.camadasDoJogador && anterior.pares === chave) {
      scene.entradaDaPilha = { ...anterior, map }
      return
    }
    scene.entradaDaPilha = { map, camadas: map.camadasDoJogador, pares: chave }
    scene.pilha.atualizar(entradaDoJogador(map, pares))
    const el = containerRef.current
    if (el) {
      el.dataset.nosDaPilha = String(scene.world.children.length)
      el.dataset.ordemDosNos = scene.pilha.ordemDosNos()
      // A opacidade de cada nó, em %: o teste prova que o alfa da camada CHEGA ao nó (não só que um quadro mudou).
      el.dataset.alfasDaPilha = scene.world.children.map((no) => String(Math.round(no.alpha * 100))).join(',')
    }
  }

  /** Mesmo desenho do editor (linha clara fina, porta retângulo), em px de tela. */
  function redrawWallsLayer(scene: Scene): void {
    const { map: currentMap, vision: currentVision, explored: currentExplored, porAtravessar: toCross } = latestRef.current
    // Guardada a cada chamada, antes do portão da chave: o recorte vem a cada
    // visão nova (o efeito do `redraw`), então esta é a visão logo antes da troca.
    const visaoAntes = scene.visaoDasPortas
    scene.visaoDasPortas = currentVision
    // Só a planta perto da ficha e a já vista: o resto está debaixo do preto
    // (`playerCulling.ts`). Mesma entrada devolve o mesmo recorte: o zoom não refaz.
    const drawn = scene.culler.cull(currentMap, currentVision, currentExplored).walls
    // MAPA PRONTO (item 27): a parede que a imagem já desenha barra a luz e o passo, e só é pintada sem a imagem na tela.
    const daImagem = temImagemDoMestre(scene.faixaDoFundo)
    // O portão da muralha é desenhado por cima da passarela dela (`cidadeNaCena.ts`).
    const naMuralha = portoesDePe(currentMap)
    const pintada = (w: Wall) => (!daImagem || !aImagemPinta(w)) && !naMuralha.has(w.id)
    const walls = paredesVisiveis(drawn, currentMap.hiddenLayers).filter(pintada)
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    // A chave NÃO leva o progresso da porta animada: o animador repinta as
    // portas sozinho a cada quadro enquanto alguma anda, com os argumentos do
    // último desenho. Aqui só entra o que muda o desenho: a porta que troca
    // `open` muda `walls`, a chave muda, e é isso que dispara a animação.
    // O estilo e o grid: no Desenhado a parede tem a espessura do mundo e a alvenaria do pacote.
    const key = JSON.stringify([walls, scale, res, toCross, scene.pilha.assinaturaDa('walls'), scene.pilha.assinaturaDa('doors'), desenhadoLigado(), currentMap.grid])
    if (key === scene.lastWallsKey) return
    scene.lastWallsKey = key
    scene.wallsDrawn = walls.length
    // Cada nó da faixa com as paredes da camada dele (Paredes movida na lista
    // separa das de Portas); mapa de hoje = um nó, a mesma lista.
    const camadas = contextoDoJogador(currentMap)
    const deParede = (w: Wall) => camadas.camadaDe('parede', w)
    // As cadeias do Desenhado saem de TODAS as paredes do nó (a sequência dos blocos é a mesma do mestre); só as de perto saem na tela.
    const nosDasParedes = scene.pilha.nosDaFaixa('walls')
    const todasPorNo = new Map(distribuir(paredesVisiveis(currentMap.walls, currentMap.hiddenLayers).filter(pintada), nosDasParedes, deParede).map((b) => [b.no, b.itens]))
    for (const { no, itens } of distribuir(walls, nosDasParedes, deParede)) {
      scene.paredesPorNo.de(no).desenhar(no, { walls: itens, todas: todasPorNo.get(no) ?? itens, selectedWallId: null, cameraScale: scale, rendererResolution: res, highlightedRegionId: null, marcarPassagem: false, grid: currentMap.grid })
    }
    // SOM DA PORTA: só a que estava à vista antes e está agora. A que volta à
    // vista troca o estado lembrado pelo de agora sem ninguém ter mexido nela.
    const podeSoar = (antes: Wall, agora: Wall) => portaAVistaAntesEDepois(antes, visaoAntes, agora, currentVision)
    // PORTAS POR ATRAVESSAR: o ponto claro na porta com o outro lado na névoa.
    for (const { no, itens } of distribuir(walls, scene.pilha.nosDaFaixa('doors'), deParede)) {
      if (no instanceof Graphics) scene.portasPorNo.de(no).desenhar(no, itens, null, scale, res, new Set(toCross), podeSoar)
    }
  }

  /**
   * PORTA POR CIMA DO TELHADO (pedido de 20/10/2026): de fora, o telhado cobria
   * a porta e o jogador não achava por onde entrar. As portas de fora dos
   * telhados à vista sobem para `portasNoTelhado`, com o mesmo desenho e a mesma
   * animação da camada `doors` — o retângulo é chapado, sem alfa, então a cópia
   * em cima da porta de verdade não muda o desenho. Só a porta que o jogador vê
   * ou já viu (`lib/telhado/portasDeFora.ts`). Barata: roda a cada quadro
   * enquanto um telhado desbota (`tickPortasNoTelhado`).
   */
  /**
   * FECHADURAS G3b: o selo de cada porta trancada com fechadura, acima da névoa e das fichas. As paredes são as da
   * camada `doors` (já nas camadas visíveis); a debaixo de um telhado à vista fica só com o selo de baixo, e a de fora
   * dele sobe junto com a cópia da porta. O elemento conta quantos saem (`data-selos-das-portas`), para a jornada.
   */
  function redrawSelosDasPortas(scene: Scene, walls: readonly Wall[], tetosAVista: readonly SalaComTeto[], deFora: readonly Wall[], scale: number, res: number): void {
    const comSelo = walls.filter((w) => w.door !== null && fechaduraDoSelo(w.door) !== undefined)
    const selos = comSelo.length === 0 ? comSelo : portasSemTelhadoPorCima(comSelo, tetosAVista, new Set(deFora.map((w) => w.id)))
    const key = JSON.stringify([selos.map((w) => [w.id, w.x1, w.y1, w.x2, w.y2, w.door?.fechadura?.tipo]), scale, res])
    if (key === scene.lastSelosDasPortasKey) return
    scene.lastSelosDasPortasKey = key
    drawSelosDasPortas(scene.selosDasPortas, selos, scale, res)
    const el = containerRef.current
    if (el) el.dataset.selosDasPortas = String(selos.length)
  }

  function redrawPortasNoTelhado(scene: Scene): void {
    const { map: currentMap, vision: currentVision, explored: currentExplored, porAtravessar: toCross } = latestRef.current
    // As mesmas paredes da camada `doors` (o recorte devolve o mesmo resultado para a mesma entrada).
    const walls = semOsPortoesDePe(paredesVisiveis(scene.culler.cull(currentMap, currentVision, currentExplored).walls, currentMap.hiddenLayers), currentMap)
    const desenhados = scene.telhados.idsVisiveis()
    // A cópia de dentro vale como o telhado da Sala dela: a porta da rua não some debaixo do beiral quando a ficha entra.
    const visiveis = new Set([...desenhados].map(salaDoTelhado))
    // O telhado que está sumindo já saiu do pacote (a ficha entrou): o polígono dele vem da olhada anterior.
    const salasDaVista = visibleRegions(currentMap.regions, currentMap.hiddenLayers)
    const deDentro = salasDaVista.filter((s) => desenhados.has(idDoTetoDeDentro(s.id)))
    const tetos = new Map([...salasComTetoDe(salasDaVista), ...deDentro].map((s) => [s.id, s.points]))
    for (const [id, pontos] of scene.tetosDasPortas) if (visiveis.has(id) && !tetos.has(id)) tetos.set(id, pontos)
    scene.tetosDasPortas = tetos
    const salas = [...tetos].map(([id, points]) => ({ id, points }))
    const deFora = portasDeFora(walls, salas, currentMap.grid).filter(({ parede }) => !scene.predios.cobreAPorta(parede))
    const portas = portasNoTelhado(deFora, visiveis, currentVision, currentExplored)
    const { scale } = scene.camera
    const res = scene.app.renderer.resolution
    // Dentro de casa, só a porta que ela não vê agora está debaixo da telha; a que ela vê segue com o selo.
    const aVista = (w: Wall) => portaAVistaAntesEDepois(w, currentVision, w, currentVision)
    const comSelo = deDentro.length === 0 ? walls : portasSemTelhadoPorCima(walls, deDentro, new Set([...portas, ...walls.filter(aVista)].map((w) => w.id)))
    redrawSelosDasPortas(scene, comSelo, salas.filter((sala) => desenhados.has(sala.id)), portas, scale, res)
    // Mesma receita de chave de `redrawWallsLayer`: a porta que troca `open` muda a chave e anima.
    // O TELHADO LEMBRADO: a porta por cima dele escurece e clareia junto.
    const tintas = tintasDasPortas(deFora, visiveis, scene.telhados.tintaDe)
    const key = JSON.stringify([portas, scale, res, toCross, scene.pilha.assinaturaDa('portasNoTelhado'), [...tintas]])
    if (key === scene.lastPortasNoTelhadoKey) return
    scene.lastPortasNoTelhadoKey = key
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(portas, scene.pilha.nosDaFaixa('portasNoTelhado'), (w: Wall) => camadas.camadaDe('parede', w))) {
      if (no instanceof Graphics) scene.portasNoTelhadoPorNo.de(no).desenhar(no, itens, null, scale, res, new Set(toCross), undefined, tintas)
    }
    const el = containerRef.current
    if (el) el.dataset.portasNoTelhado = String(portas.length)
  }

  /**
   * Luz do mestre na tela do jogador: o halo para na parede em vez de
   * atravessar. O recorte é o MESMO raycast da visão (`visionSegments` +
   * `computeVisibility`, dentro de `drawLights`), sobre as paredes que o
   * jogador enxerga — parede de camada oculta não projeta sombra inexplicável.
   * Sem marcador: o ponto da origem é ferramenta de edição do mestre.
   *
   * Nada aqui depende do zoom (o gradiente acompanha o círculo em coordenadas
   * de mundo), então fica fora de `redrawZoomLayers`.
   */
  function redrawLights(scene: Scene): void {
    const currentMap = latestRef.current.map
    const lights = visibleLights(currentMap.lights, currentMap.hiddenLayers)
    // CHAVE DE REVISÃO (Luz L4b): mesmas referências = mesma revisão, e lista
    // nova com o mesmo conteúdo também (comparação por valor, sem serializar
    // luzes, paredes e chão a cada snapshot). A sombra usa o chão INTEIRO, não
    // o recortado da tela (`lastFloorKey` muda a cada pedaço explorado e
    // refaria o contorno da cena toda a cada passo).
    const revisao = scene.revisaoDasLuzes.de([...pecasDaLuz(currentMap), scene.pilha.assinaturaDa('lights')])
    // Tarde e noite com tinta: quem acende é o mapa de luz, e o halo de sempre some.
    const semHalo = tintaDoJogador(latestRef.current.luz) !== null
    if (revisao === scene.lightsRev && semHalo === scene.lightsSemHalo) return
    scene.lightsRev = revisao
    scene.lightsSemHalo = semHalo
    // Sem luz não há sombra a recortar: nada de contornar o chão da cena
    // inteira (numa cidade de milhares de salas, isso travava o celular).
    const opcoes = lights.length === 0 || semHalo ? { occluders: [], showMarkers: false, semHalo } : { occluders: obstaculosDasLuzes(scene, currentMap), showMarkers: false }
    // CAMADAS (fatia 4b): a luz de camada escolhida desenha no nó dela, com renderer (e gradientes) próprio.
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(lights, scene.pilha.nosDaFaixa('lights'), (l: Light) => camadas.camadaDe('luz', l))) {
      scene.luzesPorNo.de(no).draw(no, itens, opcoes)
    }
  }

  /** Pontos acesos das luzes vistas de longe; depende do zoom (tamanho em px de tela). */
  function redrawFarLights(scene: Scene): void {
    const currentMap = latestRef.current.map
    const luzes = visibleLights(currentMap.lights, currentMap.hiddenLayers)
    const points = farLightPoints(luzes)
    const key = JSON.stringify([points, scene.camera.scale, scene.pilha.assinaturaDa('farLights')])
    if (key === scene.lastFarLightsKey) return
    scene.lastFarLightsKey = key
    const nos = scene.pilha.nosDaFaixa('farLights')
    if (nos.length === 1) {
      drawFarLights(scene.farLights, points, scene.camera.scale)
      return
    }
    // CAMADAS (fatia 4b): o ponto aceso de longe da luz de camada escolhida vai ao nó dela.
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(luzes, nos, (l: Light) => camadas.camadaDe('luz', l))) {
      if (no instanceof Graphics) drawFarLights(no, farLightPoints(itens), scene.camera.scale)
    }
  }

  /**
   * Halo nas portas que o token do jogador alcança (mesmo alcance que o mestre
   * valida, `lib/doorReach.ts`). Trancada não ganha halo: ela não abre com
   * toque — o toque nela responde "Trancada".
   */
  function redrawDoorHints(scene: Scene): void {
    const { map: currentMap, ownTokens: own } = latestRef.current
    const ownSet = new Set(own)
    const tokens = currentMap.tokens.filter((t) => ownSet.has(t.id))
    const doors = visibleWalls(currentMap).filter(
      (w) => w.door !== null && !w.door.locked && tokens.some((t) => tokenReachesDoor(t, w, currentMap.grid)),
    )
    const { scale } = scene.camera
    const key = JSON.stringify([doors.map((w) => [w.id, w.x1, w.y1, w.x2, w.y2, w.door?.open]), scale, scene.pilha.assinaturaDa('doorHints')])
    if (key === scene.lastDoorHintsKey) return
    scene.lastDoorHintsKey = key
    // CAMADAS (fatia 4b): o halo da porta de camada escolhida vai ao nó dela.
    const camadas = contextoDoJogador(currentMap)
    for (const { no, itens } of distribuir(doors, scene.pilha.nosDaFaixa('doorHints'), (w: Wall) => camadas.camadaDe('parede', w))) {
      if (!(no instanceof Graphics)) continue
      no.clear()
      for (const door of itens) {
        no.moveTo(door.x1, door.y1)
          .lineTo(door.x2, door.y2)
          .stroke({ width: DOOR_HINT_WIDTH_PX / scale, color: DOOR_HINT_COLOR, alpha: DOOR_HINT_ALPHA, cap: 'round' })
      }
    }
    scene.doorHintsCount = doors.length
    // Para o e2e: canvas WebGL não é legível pelo DOM.
    const el = containerRef.current
    if (el) el.dataset.doorHints = String(doors.length)
  }

  /**
   * Pinta os pinos no tamanho deste zoom. `pins` já vem do recorte do mestre
   * (lib/fogFilter.ts) e das camadas ocultas: o que chega é o que se toca.
   */
  function paintPins(scene: Scene, pins: Pin[]): void {
    const sizeScale = pinSizeScale(scene.camera.scale)
    const sizeFloor = pinSizeFloorFor(pins, scene.camera.scale)
    scene.pinsSizeScale = sizeScale
    scene.pinsSizeFloor = sizeFloor
    // CAMADAS (fatia 4b): o pino de camada escolhida desenha no nó dela, com renderer próprio.
    const camadas = contextoDoJogador(latestRef.current.map)
    // A PORTA DO VEÍCULO vai por cima do casco: debaixo dele, a jogadora não achava por onde entrar.
    const portas = pins.filter((p) => p.doVeiculo !== undefined && p.estilo === undefined)
    const deAntes = pintarPinosNovos(scene, latestRef.current.map, pins)
    const resto = portas.length === 0 ? deAntes : deAntes.filter((p) => p.doVeiculo === undefined)
    for (const { no, itens } of distribuir(resto, scene.pilha.nosDaFaixa('pins'), (p: Pin) => camadas.camadaDe('pino', p))) {
      scene.pinosPorNo.de(no).draw(no, itens, null, undefined, sizeScale, sizeFloor)
    }
    if (portas.length > 0 || scene.portasDosVeiculos.children.length > 0) {
      scene.pinosPorNo.de(scene.portasDosVeiculos).draw(scene.portasDosVeiculos, portas, null, undefined, sizeScale, sizeFloor)
    }
  }

  /**
   * Os pinos pintados já não servem a este zoom: mudou o fator de tamanho
   * mínimo (de perto ele é sempre 1) ou o piso do pino reduzido (sem pino
   * reduzido ele é sempre 0; de perto, sempre `PIN_ESCALA_MIN`).
   */
  function pinsForaDoZoom(scene: Scene, pins: readonly Pin[]): boolean {
    const scale = scene.camera.scale
    return pinSizeScale(scale) !== scene.pinsSizeScale || pinSizeFloorFor(pins, scale) !== scene.pinsSizeFloor
  }

  /** Zoom: os pinos só repintam quando o tamanho deles na tela muda (`pinsForaDoZoom`). */
  function redrawPinsForZoom(scene: Scene): void {
    const map = latestRef.current.map
    const pins = visiblePins(map.pins ?? [], map.hiddenLayers)
    redrawSelosDosObjetos(scene)
    if (!pinsForaDoZoom(scene, pins)) return
    paintPins(scene, pins)
  }

  /**
   * BAÚ, CAIXA E BARRIL (16/11/2026): o selo nos objetos que o recorte deu como `'fechado'` (o minigame
   * ligado pelo mestre), nas camadas visíveis e com o meio na visão de agora. Mesmo fator de tela dos pinos;
   * o renderer só repinta quando a lista ou o tamanho mudam.
   */
  function redrawSelosDosObjetos(scene: Scene): void {
    const { objetos, selos, k } = selosAVista(latestRef.current, scene.camera.scale)
    const cofresAbertos = cofresAbertosAVista(objetos, latestRef.current.vision)
    scene.selosDosObjetosCount = scene.selosDosObjetos.desenhar(selos, k, cofresAbertos)
    const el = containerRef.current
    const abertos = String(cofresAbertos.length)
    if (el && el.dataset.cofresAbertos !== abertos) el.dataset.cofresAbertos = abertos
    const contagem = String(scene.selosDosObjetosCount)
    if (el && el.dataset.selosDosObjetos !== contagem) el.dataset.selosDosObjetos = contagem
  }

  /**
   * Contornos do último avistamento neste instante: cria ou reusa a view de
   * cada um, atualiza o "há N s", esconde os que venceram e publica quantos
   * estão na tela em `data-last-seen-count`.
   */
  function syncLastSeen(scene: Scene, now: number): void {
    const { map: currentMap, settings: currentSettings } = latestRef.current
    scene.lastSeenMemory = forgetExpired(scene.lastSeenMemory, now)
    const live = liveGhosts(scene.lastSeenMemory, now)
    const liveIds = new Set(live.map((ghost) => ghost.tokenId))
    for (const [id, view] of scene.ghostViews) {
      if (!liveIds.has(id)) view.wrapper.visible = false
    }
    for (const ghost of live) {
      let view = scene.ghostViews.get(ghost.tokenId)
      if (view === undefined) {
        view = createGhostView()
        scene.lastSeen.addChild(view.wrapper)
        scene.ghostViews.set(ghost.tokenId, view)
      }
      paintGhostView(view, ghost, currentMap.grid, scene.camera.scale)
      const text = lastSeenLabel(ghost, now, currentSettings.showNames)
      if (view.label.text !== text) view.label.text = text
      // O "há N s" é a razão do contorno: aparece mesmo com os nomes desligados.
      sizeTokenLabel(view.label, scene.camera.scale, true)
      view.wrapper.position.set(ghost.x, ghost.y)
      view.wrapper.visible = true
    }
    scene.lastSeenCount = live.length
    // Contagem para o e2e escrita aqui, por todo caminho que sincroniza (pacote,
    // ticker e zoom): senão um zoom que vence o contorno deixa o DOM atrasado.
    const el = containerRef.current
    const count = String(live.length)
    if (el && el.dataset.lastSeenCount !== count) el.dataset.lastSeenCount = count
  }

  /** Só o zoom (ou a resolução) mudou: nada de chão ou névoa. */
  function redrawZoomLayers(scene: Scene): void {
    redrawGridLayer(scene)
    redrawPropsLayer(scene)
    redrawBarras(scene)
    redrawStairsLayer(scene)
    redrawWallsLayer(scene)
    redrawPortasNoTelhado(scene)
    redrawDoorHints(scene)
    redrawPinsForZoom(scene)
    redrawFarLights(scene)
    scene.roomNamesRenderer.setCameraScale(scene.camera.scale)
    scene.nomesNoGas.renderer.setCameraScale(scene.camera.scale)
    scene.nomesDosLugares.setCameraScale(scene.camera.scale)
    // De perto, o corpo da nuvem esmaece (a sombra não): só opacidade.
    scene.nuvens.setTela(scene.camera.scale, scene.app.screen.width)
    const { showNames } = latestRef.current.settings
    for (const view of scene.tokenViews.values()) {
      sizeTokenView(view, scene.camera.scale, showNames)
      syncOwnerRing(view, scene.camera.scale)
      syncFacingNib(view, scene.camera.scale)
      placeCompanionLabel(view)
    }
    // O nome tem tamanho fixo na tela: o zoom muda a caixa dele no mundo, e quem se cruza.
    separarNomesDasFichas(scene.tokenViews, latestRef.current.map.tokens)
    syncLastSeen(scene, Date.now())
    // A borda da Muralha tem largura em px de tela.
    redrawMuralhas(scene)
  }

  /**
   * L7 (MUR): as Muralhas de pé na batalha (`muralhas`, do estado que o host manda), com a cara de pedra da Muralha do
   * mestre e da Arena (`pixi/drawZonas.ts`): o véu, a borda por fora, a nova entrando em 200 ms; a que acaba some junto
   * com o estado. Sob a névoa, como as paredes do mapa. Só desenha quando as Muralhas, a grade ou o zoom mudam; o
   * elemento conta as casas pintadas (`data-muralhas`), para a jornada. Hexagonal, nenhuma (como no mestre).
   */
  function redrawMuralhas(scene: Scene): void {
    const { muralhas: atuais, armadilhas: armadilhasAgora, map: atual } = latestRef.current
    const chave = [atuais, armadilhasAgora, atual.grid, atual.gridShape, scene.camera.scale]
    if (sameRefs(scene.ultimasMuralhas, chave)) return
    scene.ultimasMuralhas = chave
    const zonas = atual.gridShape === 'hex' ? [] : muralhasNoMapa(atuais, atual.grid)
    // L8 (ARM): as armadilhas que ele vê, na mesma camada (sob a névoa), com o véu de perigo.
    const armadilhas = atual.gridShape === 'hex' ? [] : armadilhasNoMapa(armadilhasAgora, atual.grid)
    desenharZonasNaCamada(scene.muralhasDaBatalha, [...armadilhas, ...zonas], scene.camera.scale, { ticker: scene.app.ticker, reducedMotion: prefersReducedMotion })
    const el = containerRef.current
    if (el) el.dataset.muralhas = String(zonas.reduce((casas, zona) => casas + zona.casas.length, 0))
    if (el) el.dataset.armadilhas = String(armadilhas.reduce((casas, zona) => casas + zona.casas.length, 0))
  }

  return {
    redrawGridLayer, redrawStairsLayer, redrawPropsLayer, redrawBarras, atualizarPilha, redrawWallsLayer, redrawSelosDasPortas,
    redrawPortasNoTelhado, redrawLights, redrawFarLights, redrawDoorHints, paintPins, pinsForaDoZoom, redrawPinsForZoom,
    redrawSelosDosObjetos, syncLastSeen, redrawZoomLayers, redrawMuralhas,
  }
}
