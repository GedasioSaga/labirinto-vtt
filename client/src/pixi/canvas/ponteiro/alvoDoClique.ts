import type { EstadoDoGesto } from '../estadoDoGesto'
import { useDocumentosDoMestreStore } from '../../../components/documentos/documentosDoMestreStore'
import { documentosDoMapa, novoIdDoPapel, novoPapelNoMapa, papeisDoMestre, papelNoLugar, papelNoPonto } from '../../../documentos/noMapa'
import { papeisDaBiblioteca } from '../../../documentos/recorte'
import type { LugarDoDocumento } from '../../../documentos/tipos'
import { selectEntitiesInArea } from '../../../lib/areaSelection'
import { avisarCamadaTravada } from '../../../lib/avisoCamadaTravada'
import { contextoDeCamadas } from '../../../lib/camadas/consulta'
import { gestoNoPino } from '../../../lib/camadas/trava'
import { desafiosDo, patchDoOutroLugar } from '../../../lib/desafios'
import { presasNaSalaTravada } from '../../../lib/fabricaDoMapa/salas'
import { expandToGroup, groupOfItem, NO_GROUPS } from '../../../lib/itemGroups'
import { isHidden } from '../../../lib/itemTransform'
import { visiblePins } from '../../../lib/layers'
import type { PinosNoToque } from '../../../lib/marcadorDeContinente'
import { findPinAt, pinSizeFloor, pinSizeScale, pinTapTolerance } from '../../../lib/pins'
import { findConcealZoneForSelect } from '../../../lib/selectionHitTest'
import { selectionFromAreaSelection, selectionHas, type SelectionItem, selectionOfItem, type SelectionSet } from '../../../lib/selectionModel'
import { terrenoNoPonto } from '../../../lib/terrenoNaSelecao'
import { genteNoPonto, noChaoNoPonto } from '../../../lib/noChaoDaSelecao'
import { minigameDoLugar } from '../../../puzzles/maquinas/sugestao'
import { pecasDesenhadasNoAcervo } from '../../../puzzles/maquinas/pecasNoAcervo'
import { useDesafiosStore } from '../../../stores/desafiosStore'
import { useDocumentosStore } from '../../../stores/documentosStore'
import { useMapStore } from '../../../stores/mapStore'
import { useMaoDosPinos } from '../../../stores/maoDosPinosStore'
import { ultimoPassoNasOutrasCenas } from '../../../stores/trilhasDasCenas'
import { ligarNaTrilha } from '../../../regras/pinos/trilha'
import type { LugarDoDesafio, MapData, Pin } from '../../../types/map'
import { raioDoToqueNoPapel } from '../../drawDocumentos'
import { findPropAt } from '../../propInteraction'
import type { CamadaDePinos } from '../../pinos/camadaDePinos'
import { MAX_SCALE, zoomToScale, type Camera, type Point } from '../../world'
import type { CameraOrigin } from '../../../stores/followStore'
import { SELECT_ALL_RECT } from '../teclado'
import { PIN_TAP_TOLERANCE_PX } from './folgas'

/**
 * O ALVO DO CLIQUE no editor (`PixiCanvas.tsx`, Fase 3 da arrumação): o mapa
 * do que dá para pegar (sem o travado nem o escondido), o selo, o papel e o
 * pino sob o ponteiro, o desafio e o papel marcados pelo clique, o terreno no
 * ponto e a seleção que o clique faz (com o grupo inteiro). Saiu do `useEffect`
 * gigante sem mudar o comportamento: as funções são as de antes, criadas uma
 * vez por `criarAlvoDoClique`. Teste: os `PixiCanvas.*.test.tsx` que clicam
 * para escolher (camada travada, carimbos, objetos, movimento).
 */

/** O que o grupo usa do `useEffect` do canvas. Campo sem `readonly` = o grupo escreve nele. */
export interface ContextoDoAlvoDoClique {
  readonly camera: Camera
  readonly doPisoEmEdicao: (map: MapData) => MapData
  /** O estado vivo do gesto (`canvas/estadoDoGesto.ts`): o canvas e os módulos leem e trocam o mesmo objeto. */
  readonly gesto: EstadoDoGesto
  readonly pinosNoToque: (map: MapData) => PinosNoToque | undefined
  readonly selosDoPiso: (map: MapData) => Pin[]
  readonly pinosNovos: Pick<CamadaDePinos, 'pinoEm' | 'tocar'>
  readonly applyCamera: (next: Camera, origin: CameraOrigin) => void
}

/** Quanto o mapa se aproxima ao tocar num monte grande demais para um leque. */
const APROXIMA_O_MONTE = 1.9

export function criarAlvoDoClique(ctx: ContextoDoAlvoDoClique) {
  /**
   * `findSelectableAt` (lib/selectionHitTest.ts) já filtra por CAMADA
   * OCULTA (`map.hiddenLayers`, o toggle do LayersPanel) — mas não pelo
   * campo `hidden` POR ITEM (Token/Prop, F3, agente C4, outro eixo:
   * "oculto no editor" sem estar numa camada escondida) nem por CAMADA
   * TRAVADA (`map.lockedLayers`, Onda 4, Frente D — CONTRATO: "item numa
   * camada travada continua VISÍVEL mas não pode ser selecionado nem
   * movido"). `lib/selectionHitTest.ts` é de outro agente (fora da minha
   * lista de escrita) — filtrar ANTES de entrar nele, em vez de editá-lo,
   * mantém a mudança inteira dentro deste arquivo. Os 7 `kind` passam
   * pelo mesmo `podeMexer` (`lib/camadas/consulta.ts`) que
   * `lib/areaSelection.ts` usa pro marquee — mesma regra, dois caminhos.
   */
  // UM PONTO SÓ (fase 3, fatia 5): a camada de cada item e o cadeado vêm de
  // `contextoDeCamadas` — a camada escolhida do item conta, e no mapa v2
  // Desenhos e Chão deixam de seguir Anotações e Salas. `podeMexer` = item
  // não travado E camada dele destravada (desenho não tem `locked`).
  const interagiveis = (map: MapData): MapData => {
    const camadas = contextoDeCamadas(map)
    return {
      ...map,
      walls: map.walls.filter((wall) => camadas.podeMexer('parede', wall)),
      lights: map.lights.filter((light) => camadas.podeMexer('luz', light)),
      regions: map.regions.filter((region) => camadas.podeMexer('regiao', region)),
      stairs: map.stairs.filter((stair) => camadas.podeMexer('escada', stair)),
      drawings: map.drawings.filter((drawing) => camadas.podeMexer('desenho', drawing)),
      tokens: map.tokens.filter((token) => !isHidden(token) && camadas.podeMexer('ficha', token)),
      props: map.props.filter((prop) => !isHidden(prop) && camadas.podeMexer('objeto', prop)),
    }
  }
  /** O mesmo filtro, só no piso em edição: o que está em outro piso não se vê e não se pega. */
  const hitTestMap = (map: MapData): MapData => interagiveis(ctx.doPisoEmEdicao(map))

  /**
   * Clique de seleção: igual a `hitTestMap`, mas token TRAVADO e token
   * OCULTO NO EDITOR continuam clicáveis — é o único jeito de chegar aos
   * toggles do painel para destravar ou mostrar. Travado não se move (o
   * arrasto abaixo já checa `canInteract`); oculto aparece como fantasma
   * (`tokensRenderer.ts`). Só a camada travada tira o token do clique.
   * Objeto oculto no editor também fica clicável (fantasma em drawProps.ts),
   * e objeto TRAVADO também (bug de 15/11/2026: a geladeira travada saía
   * do clique, o clique pegava a sala de baixo e não sobrava caminho para
   * o cadeado). Travado abre a ficha mas não se move: arrasto, alças e
   * giro já checam `canInteract`. Só a camada travada tira o objeto.
   */
  /**
   * Pino sob o ponto do mundo, respeitando camada oculta e o "oculto no
   * editor" do próprio pino. Camada TRAVADA não tira o pino daqui: o
   * pino travado é barreira (`gestoNoPino` em `abrirETalvezArrastarPino`),
   * senão o clique atravessava e pegava a sala de baixo. A folga é em px
   * de TELA dividida pelo zoom: longe o pino fica pequeno, mas o alvo do
   * dedo não encolhe junto. Mesma ideia do `DOOR_TAP_TOLERANCE_PX` do
   * lado do jogador.
   */
  /** O selo de desafio sob o clique, com o mesmo alvo do pino (`findPinAt`). */
  const seloAt = (map: MapData, point: Point): Pin | null => {
    const selos = visiblePins(ctx.selosDoPiso(map), map).filter((pin) => !pin.hidden)
    return findPinAt(selos, point, pinTapTolerance(PIN_TAP_TOLERANCE_PX, ctx.camera.scale), pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale))
  }

  /** DOCUMENTOS: o papel no chão sob o clique, entre os que o canvas desenha agora (o piso em edição, o pego também). */
  const papelAt = (map: MapData, point: Point) => {
    const desenhados = papeisDoMestre(map, papeisDaBiblioteca(useDocumentosStore.getState().documentos), useMapStore.getState().pisoAtivo, null)
    const tocado = papelNoPonto(desenhados, point, raioDoToqueNoPapel(map.grid))
    return tocado === null ? undefined : documentosDoMapa(map).find((papel) => papel.id === tocado.id)
  }

  /**
   * DESAFIOS: o clique do "Marcar no mapa" (um ponto) ou do "Escolher no
   * mapa" (um objeto) da página Jogos. Sem marcação em curso, `false`: o
   * gesto segue o de sempre. No modo objeto, clicar fora de um objeto não
   * marca nada e o modo continua (o Esc da página cancela).
   */
  const marcarDesafioNoClique = (map: MapData, ponto: Point): boolean => {
    const marcando = useDesafiosStore.getState().marcando
    if (marcando === null) return false
    const { pisoAtivo, updateDesafio } = useMapStore.getState()
    // O ponto 2 ou 3 da cooperação: o lugar vai para `outrosLugares`, e o do desafio fica.
    const outro = marcando.ponto
    const desafio = outro === undefined ? undefined : desafiosDo(map).find((d) => d.id === marcando.id)
    const marcarLugar = (lugar: LugarDoDesafio, piso: number | undefined) => {
      if (outro === undefined) {
        // O puzzle novo já nasce com a cara do que está ali (`puzzles/maquinas/sugestao.ts`); o que já tinha lugar fica como está.
        const marcado = desafiosDo(map).find((d) => d.id === marcando.id)
        const minigame = marcado === undefined ? null : minigameDoLugar(marcado, map, lugar, piso, pecasDesenhadasNoAcervo())
        updateDesafio(marcando.id, minigame === null ? { lugar, piso } : { lugar, piso, minigame })
      }
      else if (desafio !== undefined) updateDesafio(marcando.id, patchDoOutroLugar(desafio, outro, piso === undefined ? { lugar } : { lugar, piso }))
    }
    if (marcando.modo === 'ponto') {
      marcarLugar({ tipo: 'ponto', x: Math.round(ponto.x), y: Math.round(ponto.y) }, pisoAtivo === 0 ? undefined : pisoAtivo)
    } else {
      const prop = findPropAt(ctx.doPisoEmEdicao(map).props, ponto, map)
      // Fora de um objeto: o modo continua, e a ficha diz por que nada marcou (B25 das NOTAS do editor).
      if (prop === null) {
        useDesafiosStore.getState().avisarCliqueForaDoObjeto()
        return true
      }
      // O piso do ponto de antes sai: o selo segue o objeto (e o piso dele, `pontoDoDesafio`). B30.
      marcarLugar({ tipo: 'objeto', propId: prop.id }, undefined)
    }
    useDesafiosStore.getState().pararDeMarcar()
    return true
  }

  /**
   * DOCUMENTOS: o "Marcar no mapa" da página Documentos (o papel novo, ou o
   * "Mudar de lugar" de um que já está no chão). Mesmas regras do desafio:
   * sem marcação, `false`; no modo objeto, clicar fora de um objeto não marca
   * e o modo continua (o Esc da página cancela).
   */
  const marcarPapelNoClique = (map: MapData, ponto: Point): boolean => {
    const marcando = useDocumentosDoMestreStore.getState().marcando
    if (marcando === null) return false
    const { pisoAtivo, addPapelNoMapa, mudarPapelNoMapa } = useMapStore.getState()
    let lugar: LugarDoDocumento
    if (marcando.modo === 'ponto') {
      lugar = { tipo: 'ponto', x: Math.round(ponto.x), y: Math.round(ponto.y) }
    } else {
      const prop = findPropAt(ctx.doPisoEmEdicao(map).props, ponto, map)
      if (prop === null) return true
      lugar = { tipo: 'objeto', propId: prop.id }
    }
    const { papelId } = marcando
    if (papelId === null) addPapelNoMapa(novoPapelNoMapa(novoIdDoPapel(), marcando.docId, lugar, pisoAtivo))
    else mudarPapelNoMapa(papelId, (papel) => papelNoLugar(papel, lugar, pisoAtivo))
    useDocumentosDoMestreStore.getState().pararDeMarcar()
    return true
  }

  const pinAt = (map: MapData, point: Point) => {
    // Com o mapa (não só `hiddenLayers`): o olho do mestre na camada do PINO, a escolhida ou Anotações.
    const clickable = visiblePins(ctx.doPisoEmEdicao(map).pins, map).filter((pin) => !pin.hidden)
    // O pino novo responde pelo desenho dele (`pixi/pinos/camadaDePinos.ts`); o que está dentro de um monte não responde sozinho.
    const novo = ctx.pinosNovos.pinoEm(point)
    const achado = novo === null ? undefined : clickable.find(({ id }) => id === novo)
    if (achado !== undefined) return achado
    // O alvo é o pino como aparece: crescido no zoom afastado, com a folga limitada ao tamanho dele.
    return findPinAt(clickable.filter(({ estilo }) => estilo === undefined), point, pinTapTolerance(PIN_TAP_TOLERANCE_PX, ctx.camera.scale), pinSizeScale(ctx.camera.scale), pinSizeFloor(ctx.camera.scale))
  }

  /** O monte abre em leque; o que não cabe num leque aproxima o mapa. Com o leque aberto, o clique fora dele só o fecha. */
  const tocarNosPinos = (point: Point): boolean => {
    // "Ligar clicando no mapa": o clique num pino o põe no fio, ou tira. O clique no vazio não faz nada: soltar o pino aberto levaria embora o
    // painel do caminho, com o Pronto, e o gesto ficaria ligado sem ter onde acabar.
    const { ligando } = useMaoDosPinos.getState()
    const { map, mudarPinosNoMapa } = useMapStore.getState()
    if (ligando !== null) {
      const tocado = pinAt(map, point)
      if (tocado !== null) mudarPinosNoMapa((agora) => ligarNaTrilha(agora, ligando, tocado.id, ultimoPassoNasOutrasCenas(ligando)))
      return true
    }
    return ctx.pinosNovos.tocar(point, (centro) => {
      const { x, y, scale } = ctx.camera
      if (scale >= MAX_SCALE * 0.98) return false
      ctx.applyCamera(zoomToScale(ctx.camera, { x: centro.x * scale + x, y: centro.y * scale + y }, Math.min(MAX_SCALE, scale * APROXIMA_O_MONTE)), 'gesto')
      return true
    })
  }

  /**
   * Abre o pino no painel e, se ele não estiver travado, começa o arrasto
   * que o leva para outro lugar (pedido do usuário em 18/09/2026: "poder
   * mover ele depois de colocado").
   *
   * Seleciona SEMPRE, mesmo travado — é como a pessoa alcança o
   * interruptor "Travado" do painel para destravar; só o MODO de arrasto é
   * condicionado a `canInteract`, exatamente como o Token faz mais abaixo.
   * Pino travado fica com `mode` parado em 'idle' e nenhum branch de
   * pointermove reage: ele não se move, mas continua clicável.
   *
   * Camada travada é outra coisa: nada abre, nada se move, o gesto para
   * aqui com o aviso de qual camada segurou. Devolve `false` nesse caso.
   */
  const abrirETalvezArrastarPino = (map: MapData, pin: Pin, worldPoint: Point): boolean => {
    const gesto = gestoNoPino(map, pin)
    if (gesto.tipo === 'barrado') {
      ctx.gesto.mode = 'idle'
      avisarCamadaTravada(gesto.camada)
      return false
    }
    useMapStore.getState().setSelectedPin(pin.id)
    if (gesto.tipo === 'abrir') {
      ctx.gesto.mode = 'idle'
      return true
    }
    ctx.gesto.mode = 'dragging-pin'
    // Snapshot de ANTES do gesto: fecha o arrasto inteiro (dezenas de
    // pointermove via `movePinLive`, que não empurra histórico) num
    // Ctrl+Z só no pointerup/pointerupoutside.
    ctx.gesto.pinDragSnapshot = map
    ctx.gesto.draggingPinId = pin.id
    ctx.gesto.pinDragOffset = { x: pin.x - worldPoint.x, y: pin.y - worldPoint.y }
    return true
  }

  /**
   * FASE 4: o item do Terreno que o clique no "vazio" do Selecionar pega —
   * a zona oculta (só com Shift: sem ele, a zona já abriu no painel), o
   * risco do Barranco ou a água. Camada travada não entrega nada (o laço
   * segue, como no vazio).
   */
  const itemDoTerrenoNoClique = (map: MapData, worldPoint: Point, comShift: boolean): SelectionItem | null => {
    const doPiso = ctx.doPisoEmEdicao(map)
    if (comShift) {
      const zona = findConcealZoneForSelect(doPiso, worldPoint, ctx.pinosNoToque(map))
      if (zona !== null) return { kind: 'zone', id: zona.id }
    }
    const { pisoAtivo } = useMapStore.getState()
    const achado = terrenoNoPonto(doPiso, pisoAtivo, worldPoint, true)
    // A plataforma e a poça ficam por cima da água. A gente da rua, sem o Shift, tem a vez dela na ordem do clique.
    const [noChao] = noChaoNoPonto(doPiso, pisoAtivo, worldPoint)
    if (noChao !== undefined && (achado === null || achado.acerto.kind === 'agua')) return noChao
    const gente = comShift && achado === null ? genteNoPonto(doPiso, pisoAtivo, worldPoint) : null
    if (gente !== null) return { kind: 'gente', id: gente.id }
    if (achado === null || achado.travada !== null || achado.acerto.kind === 'carimbo') return null
    const { acerto } = achado
    // A água do rio e do lago do relevo é deles: o clique escolhe a forma, com os pontos e a ficha dela (`ordemDoClique.ts`).
    if (acerto.kind === 'agua' && map.alturas?.some(({ formas }) => formas.some((f) => (f.tipo === 'rio' || f.tipo === 'lago') && f.agua === acerto.id)) === true) return null
    return acerto
  }

  const clickSelectMap = (inteiro: MapData): MapData => clickSelectDoPiso(ctx.doPisoEmEdicao(inteiro))
  const clickSelectDoPiso = (map: MapData): MapData => {
    const camadas = contextoDeCamadas(map)
    return {
      ...interagiveis(map),
      tokens: map.tokens.filter((token) => !camadas.travada(camadas.camadaDe('ficha', token))),
      props: map.props.filter((prop) => !camadas.travada(camadas.camadaDe('objeto', prop))),
      // Região/Sala TRAVADA continua clicável, pelo mesmo motivo do token
      // travado acima — e por um que só aparece aqui: Região é o kind mais
      // EMBAIXO da cadeia de prioridade (selectionHitTest.ts), então tirá-la
      // do array não deixa o clique sem alvo, deixa o clique pegar o que
      // está por baixo. Pedido de 18/09/2026: o mestre tinha uma Sala-ilha
      // sobre o chão-mar; clicar na ilha travada selecionava o mar e o
      // arrasto levava o MAR junto, sem caminho de volta pra destravar.
      // Continua não se movendo — quem cobra isso é `canInteract` em cada
      // branch de arrasto/edição de vértice abaixo.
      regions: map.regions.filter((region) => !camadas.travada(camadas.camadaDe('regiao', region))),
      // Desenho TRAVADO (caça 12/11, E2) também: o gramado travado segue clicável para chegar
      // ao interruptor, e o clique nele não pega o que está por baixo. Quem segura o arrasto é
      // `canInteract` no ramo do desenho; a borracha usa `hitTestMap`, que o tira.
      drawings: map.drawings.filter((drawing) => !camadas.travada(camadas.camadaDe('desenho', drawing))),
      // Luz, parede e escada TRAVADAS também (22/12/2026, item 26): "Mudar vários" trava as três, e sem o clique nelas o
      // cadeado não se soltava mais. O "Travar no lugar" está na ficha (`components/edicaoEmMassa/CadeadoDoItem.tsx`).
      lights: map.lights.filter((light) => !camadas.travada(camadas.camadaDe('luz', light))),
      walls: map.walls.filter((wall) => !camadas.travada(camadas.camadaDe('parede', wall))),
      stairs: map.stairs.filter((stair) => !camadas.travada(camadas.camadaDe('escada', stair))),
    }
  }

  /**
   * Agrupar objetos (Ctrl+G): o que um clique em `item` seleciona — o grupo
   * inteiro ou só ele. Membro alcançável é o que o Ctrl+A pegaria (camada
   * visível e destravada, item não travado, token não oculto): membro
   * apagado ou travado fica onde está, como fica no laço. Sem grupo no
   * mapa, nem varre o mapa.
   */
  const selectionOnClick = (map: MapData, item: SelectionItem): SelectionSet => {
    const groups = useMapStore.getState().itemGroups[map.id] ?? NO_GROUPS
    const grupo = groupOfItem(groups, item)
    if (grupo === null) return selectionOfItem(item)
    const reachable = selectionFromAreaSelection(selectEntitiesInArea(hitTestMap(map), SELECT_ALL_RECT, undefined, useMapStore.getState().pisoAtivo))
    // Casa com o cadeado no grupo: o miolo dela fica com ela, como no laço em volta (`presasNaSalaTravada`).
    const presas = presasNaSalaTravada(ctx.doPisoEmEdicao(map), (sala) => selectionHas(grupo.members, { kind: 'region', id: sala.id }))
    const presa = ({ kind, id }: SelectionItem): boolean => (kind === 'wall' && presas.paredes.has(id)) || (kind === 'prop' && presas.moveis.has(id))
    return expandToGroup(groups, item, (member) => !presa(member) && selectionHas(reachable, member))
  }

  return { tocarNosPinos, hitTestMap, seloAt, papelAt, marcarDesafioNoClique, marcarPapelNoClique, pinAt, abrirETalvezArrastarPino, itemDoTerrenoNoClique, clickSelectMap, selectionOnClick }
}
