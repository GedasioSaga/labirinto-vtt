/** Fatia da store do mapa: objetos, desenhos, grade, tamanho e fundo do mapa, camadas e as formas dos móveis. */
import * as mapFactory from '../../lib/mapFactory'
import { inserirPinturaDeBalde } from '../../lib/baldeDeTinta'
import { trocarFormaDoItem as trocarForma } from '../../lib/itemNoMapa'
import { useToastStore } from '../toastStore'
import { avisarCamadaOculta, avisarCamadaTravada } from '../../lib/avisoCamadaTravada'
import { contextoDeCamadas } from '../../lib/camadas/consulta'
import { alternarOlhoDosJogadores, definirOpacidade } from '../../lib/camadas/estado'
import * as modeloDeCamadas from '../../lib/camadas/modelo'
import { avisoDoMover, moverParaCamada as moverItensParaCamada, MOTIVO_CAMADA_PADRAO, nomeDaCamada, type RefDeItem } from '../../lib/camadas/mover'
import { avisarViradaParaV2 } from '../../lib/camadas/avisoDaVirada'
import { selectionOfItem } from '../../lib/selectionModel'
import { comOsDeCima, giradoComOsDeCima, trocadoComOsDeCima } from '../../regras/interior/oQueEstaEmCima'
import { comGiros } from '../../lib/mobilia/fio'
import { separarOsTravados } from '../../lib/edicaoEmMassa/mudarVarios'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { avisarDoSegredo, avisarDosTravados, semOsItens } from './apagar'
import { adicionarDesafio, novaPecaDoCassino } from '../../lib/desafios'
import { nomeNoObjeto, pecaDoObjeto } from '../../minigames/cassino/tipos'
import { mapaComAjustesDoCassino } from '../../regras/cassino/fichas'
import type { MapData, Prop } from '../../types/map'
import { avisarDoTamanho } from './avisoDeFora'
import { oQueAMesaViu } from './oQueAMesaViu'
import { selecaoQueSobra, escolhaNoPainel, selecaoNoPainel } from './selecao'

/** CASSINO: a máquina e o balcão tirados do catálogo já nascem prontos para jogar, no mesmo passo do desfazer. Quem não quer, desliga na ficha do objeto. */
function comAsPecasDoCassino(map: MapData, novos: readonly Prop[]): MapData {
  return novos.reduce((atual, { id, mobilia }) => {
    const peca = pecaDoObjeto(mobilia)
    return peca === null ? atual : adicionarDesafio(atual, novaPecaDoCassino(crypto.randomUUID(), id, peca, nomeNoObjeto(mobilia, peca)))
  }, map)
}

export function criarFatiaDosObjetos(ctx: ContextoDaStore) {
  const { set, get, withHistory } = ctx
  return {
    addProp: (prop) => withHistory((map) => comAsPecasDoCassino(mapFactory.addProp(map, prop), [prop])),
    addProps: (props) => {
      if (props.length > 0) withHistory((map) => comAsPecasDoCassino(props.reduce(mapFactory.addProp, map), props))
    },
    addFio: (fio, giros) => withHistory((map) => mapFactory.addProp({ ...map, props: comGiros(map.props, giros) }, fio)),
    // A borracha: um só, com a regra do Delete para o que está em cima dele.
    removeProp: (id) => {
      const antes = get().map
      const viu = oQueAMesaViu(antes)
      const sai = separarOsTravados(antes, [{ kind: 'prop', id }])
      withHistory((map) => semOsItens(map, sai.comOsDeCima, viu))
      avisarDoSegredo(antes, get().map, viu)
      avisarDosTravados(sai.ficam)
    },
    reordenarObjetos: (ids, lado) => {
      if (mapFactory.reordenarObjetos(get().map, ids, lado) === get().map) return
      withHistory((map) => mapFactory.reordenarObjetos(map, ids, lado))
    },
    moveProp: (id, x, y) => withHistory((map) => mapFactory.setPropPosition(map, id, x, y)),
    // `chave`: a mesma em passos seguidos é um Ctrl+Z só (a senha que o mestre digita na ficha).
    updateProp: (id, patch, chave) => withHistory((map) => {
      // O campo Rotação da ficha gira junto o que está em cima do móvel, como a alça.
      const girado = 'rotation' in patch ? { ...map, props: giradoComOsDeCima(map.props, id, patch.rotation) } : map
      const depois = { ...girado, props: girado.props.map((p) => (p.id === id ? { ...p, ...patch } : p)) }
      // "Fechar e repor" muda o tipo e o tamanho: o que está em cima entra na pegada nova, também como na alça.
      return 'width' in patch || 'height' in patch || 'mobilia' in patch ? trocadoComOsDeCima(girado, depois, id, oQueAMesaViu(map).descobertas) : depois
    }, chave),
    trocarFormaDoItem: (id, forma) => {
      const antes = get().map
      const { descobertas } = oQueAMesaViu(antes)
      const depois = trocarForma(antes, id, forma, descobertas)
      if (depois === antes) return
      withHistory((map) => trocarForma(map, id, forma, descobertas))
      const virouPino = get().map.pins.some((p) => p.id === id)
      set(
        virouPino
          ? escolhaNoPainel({ kind: 'pino', id })
          : // A zona aberta fica como estava (este caminho nunca a tocou).
            { selectedPinId: null, selection: selectionOfItem({ kind: 'prop', id }) },
      )
    },
    addDrawing: (drawing) => withHistory((map) => mapFactory.addDrawing(map, drawing)),
    pintarComBalde: (pintura) => withHistory((map) => ({ ...map, drawings: inserirPinturaDeBalde(map.drawings, pintura) })),
    removeDrawing: (id) => withHistory((map) => mapFactory.removeDrawing(map, id)),
    setShowGrid: (show) => withHistory((map) => mapFactory.setShowGrid(map, show)),
    setGridShape: (shape) => withHistory((map) => mapFactory.setGridShape(map, shape)),
    setGridSettings: (patch) => withHistory((map) => mapFactory.setGridSettings(map, patch)),
    setGridOffset: (offset) => withHistory((map) => mapFactory.setGridOffset(map, offset)),
    setGridCellSize: (cellSize) => withHistory((map) => mapFactory.setGridCellSize(map, cellSize)),
    setMapSize: (width, height) => {
      const antes = get().map
      const next = mapFactory.setMapSize(antes, width, height)
      if (next === antes) return
      withHistory(() => next)
      // Diminuir não apaga nada, mas o que ficou além da borda é dito.
      if (width < antes.width || height < antes.height) avisarDoTamanho(get().map)
    },
    setBackground: (background) => withHistory((map) => mapFactory.setBackground(map, background)),
    toggleLayerVisibility: (id) => {
      const eraDeAntes = get().map.versaoDasCamadas !== 2
      withHistory((m) => mapFactory.toggleLayerVisibility(m, id))
      if (eraDeAntes && get().map.versaoDasCamadas === 2) avisarViradaParaV2(get().map.id)
      // Onda 4, item 24 — `selection` é um CONJUNTO: só sai o que ficou
      // invisível para o mestre; o resto da seleção fica.
      const { map, selection } = get()
      const camadas = contextoDeCamadas(map)
      const remaining = selecaoQueSobra(map, selection, (camada) => !camadas.mestreVe(camada))
      if (remaining.length !== selection.length) set(selecaoNoPainel(remaining))
    },
    toggleLayerLock: (id) => {
      const eraDeAntes = get().map.versaoDasCamadas !== 2
      withHistory((m) => mapFactory.toggleLayerLock(m, id))
      if (eraDeAntes && get().map.versaoDasCamadas === 2) avisarViradaParaV2(get().map.id)
      const { map, selection } = get()
      const camadas = contextoDeCamadas(map)
      const remaining = selecaoQueSobra(map, selection, (camada) => camadas.travada(camada))
      if (remaining.length !== selection.length) set(selecaoNoPainel(remaining))
    },
    alternarOlhoDosJogadores: (id) => withHistory((map) => alternarOlhoDosJogadores(map, id)),
    definirOpacidadeDaCamada: (id, opacidade, gesto) => {
      if (definirOpacidade(get().map, id, opacidade) === get().map) return
      // O mesmo gesto (um arrasto do slider) emenda num passo só de Ctrl+Z; gesto novo, passo novo.
      withHistory((map) => definirOpacidade(map, id, opacidade), gesto === undefined ? undefined : `camada-opacidade:${id}:${gesto}`)
    },
    criarCamadaLivre: (acimaDe) => {
      const criada = modeloDeCamadas.criarCamadaLivre(get().map, { acimaDe })
      if (criada === null) {
        useToastStore.getState().push('info', modeloDeCamadas.AVISO_DO_TETO, undefined, { chave: 'camadas-teto' })
        return null
      }
      withHistory(() => criada.map)
      return criada.id
    },
    renomearCamada: (id, nome) => {
      const depois = modeloDeCamadas.renomearCamada(get().map, id, nome)
      if (depois !== get().map) withHistory(() => depois)
    },
    moverCamada: (id, destino) => {
      const depois = modeloDeCamadas.moverCamada(get().map, id, destino)
      if (depois !== get().map) withHistory(() => depois)
    },
    apagarCamadaLivre: (id) => {
      const nome = get().map.modeloCamadas?.ordem.find((c) => c.id === id)?.nome
      const apagada = modeloDeCamadas.apagarCamadaLivre(get().map, id)
      if (apagada.map === get().map) return
      withHistory(() => apagada.map)
      const depois = get().map
      // 8 s: o aviso é longo (nome, quantos, se estavam escondidos) e tem um botão.
      useToastStore.getState().push('info', modeloDeCamadas.avisoDaCamadaApagada(nome, apagada), modeloDeCamadas.DURACAO_DO_AVISO_DE_APAGAR, {
        // Desfaz só enquanto nada mudou depois (senão o Ctrl+Z levaria outro passo); mudou, e o botão diz o que fazer em vez de calar.
        actions: [{ label: 'Desfazer', run: () => (get().map === depois ? get().undo() : useToastStore.getState().push('info', modeloDeCamadas.AVISO_DESFAZER_DEPOIS_DE_OUTRA)) }],
      })
    },
    moverParaCamada: (refs, destino) => {
      const antes = get().map
      // A mesa leva para a camada nova o que está em cima dela: numa camada que os jogadores não veem, o vaso ficaria no ar.
      // A travada (ela ou a camada dela) não vai, e o que está nela também não.
      const pedidos = new Set(refs.flatMap((ref) => (ref.tipo === 'objeto' ? [ref.id] : [])))
      const vao = antes.props.filter((p) => pedidos.has(p.id) && contextoDeCamadas(antes).podeMexer('objeto', p)).map((p) => p.id)
      const juntos = comOsDeCima(antes, vao).slice(vao.length).map((id): RefDeItem => ({ tipo: 'objeto', id }))
      const movido = moverItensParaCamada(antes, [...refs, ...juntos], destino)
      if (movido.map === antes) {
        if (movido.camadaQueRecusa !== undefined) avisarCamadaTravada(movido.camadaQueRecusa)
        else if (movido.recusa === 'origem-travada') useToastStore.getState().push('info', 'O item está travado: destrave na ficha para mudar de camada.')
        else if (movido.recusa === 'tipo-na-padrao') useToastStore.getState().push('info', MOTIVO_CAMADA_PADRAO)
        return movido
      }
      withHistory(() => movido.map)
      const depois = get().map
      useToastStore.getState().push('info', avisoDoMover(movido, nomeDaCamada(depois, destino)), undefined, {
        // Como o "apagar camada": desfaz só enquanto nada mudou depois; mudou, e o botão diz o que fazer.
        actions: [{ label: 'Desfazer', run: () => (get().map === depois ? get().undo() : useToastStore.getState().push('info', modeloDeCamadas.AVISO_DESFAZER_DEPOIS_DE_OUTRA)) }],
      })
      // Foi para uma camada que o mestre não vê: o item some da tela, e o aviso diz onde está, com "Mostrar".
      if (!contextoDeCamadas(depois).mestreVe(destino)) avisarCamadaOculta(destino)
      return movido
    },
    setPropLayer: (id, layer) => withHistory((map) => mapFactory.setPropLayer(map, id, layer)),
    trocarTipoDoMovel: (id, tipo) => {
      if (mapFactory.trocarTipoDoMovel(get().map, id, tipo) === get().map) return
      withHistory((map) => mapFactory.trocarTipoDoMovel(map, id, tipo))
    },
    setAparenciaDoMovel: (id, patch) => {
      if (mapFactory.setAparenciaDoMovel(get().map, id, patch) === get().map) return
      // Só o seletor de UMA cor emenda (o arrasto manda uma cor por quadro, como o
      // da cor do título da Sala); "Preencher" e "Padrão" (null) são um passo cada.
      const chaves = Object.keys(patch)
      const arrastoDeCor =
        chaves.length === 1 &&
        (typeof patch.cor === 'string' ||
          typeof patch.corDaLinha === 'string' ||
          typeof patch.corDoTravesseiro === 'string' ||
          typeof patch.corDoCobertor === 'string')
      // O mesmo para a força das luzes e o texto do letreiro: o arrasto e as letras seguidas são um passo só.
      const { luminoso, detector, efeitos, luz } = patch
      const seguidoDasLuzes = chaves.length === 1 && luminoso !== undefined && luminoso.desligado === undefined
      // E as três barras do pórtico detector: o arrasto de uma é um passo.
      const barraDoDetector = chaves.length === 1 && detector !== undefined ? `prop-detector:${id}:${Object.keys(detector).join('+')}` : undefined
      // E a barra de cada efeito da máquina; a chave e o sentido são um passo cada.
      const doEfeito = Object.entries(efeitos ?? {}).filter(([, mudou]) => mudou?.valor !== undefined).map(([nome]) => nome)
      const barraDoEfeito = chaves.length === 1 && doEfeito.length > 0 ? `prop-efeito:${id}:${doEfeito.join('+')}` : undefined
      // E a cor e as duas barras da luz da peça; "Cor da peça" (null) é um passo.
      const barraDaLuz = chaves.length === 1 && luz !== undefined && !Object.values(luz).includes(null) ? `prop-luz:${id}:${Object.keys(luz).join('+')}` : undefined
      const typingKey = arrastoDeCor ? `prop-mobilia:${id}:${chaves[0]}` : seguidoDasLuzes ? `prop-luzes:${id}:${Object.keys(luminoso).join('+')}` : (barraDoDetector ?? barraDoEfeito ?? barraDaLuz)
      withHistory((map) => mapFactory.setAparenciaDoMovel(map, id, patch), typingKey)
    },
    trocarVistaDoMovel: (id, vista) => {
      if (mapFactory.trocarVistaDoMovel(get().map, id, vista) === get().map) return
      withHistory((map) => mapFactory.trocarVistaDoMovel(map, id, vista))
    },
    trocarFormaDoTapete: (id, forma) => {
      if (mapFactory.trocarFormaDoTapete(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDoTapete(map, id, forma))
    },
    trocarFormaDosPratos: (id, forma) => {
      if (mapFactory.trocarFormaDosPratos(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDosPratos(map, id, forma))
    },
    trocarFogoDoMovel: (id, fogo) => {
      if (mapFactory.trocarFogoDoMovel(get().map, id, fogo) === get().map) return
      withHistory((map) => mapFactory.trocarFogoDoMovel(map, id, fogo))
    },
    trocarFormaDaPilha: (id, forma) => {
      if (mapFactory.trocarFormaDaPilha(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDaPilha(map, id, forma))
    },
    trocarFormaDoChafariz: (id, forma) => {
      if (mapFactory.trocarFormaDoChafariz(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDoChafariz(map, id, forma))
    },
    trocarAguaDoChafariz: (id, agua) => {
      if (mapFactory.trocarAguaDoChafariz(get().map, id, agua) === get().map) return
      withHistory((map) => mapFactory.trocarAguaDoChafariz(map, id, agua))
    },
    trocarVentoDoMovel: (id, vento) => {
      if (mapFactory.trocarVentoDoMovel(get().map, id, vento) === get().map) return
      withHistory((map) => mapFactory.trocarVentoDoMovel(map, id, vento))
    },
    trocarFormaDaPonte: (id, forma) => {
      if (mapFactory.trocarFormaDaPonte(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDaPonte(map, id, forma))
    },
    trocarFormaDaCova: (id, forma) => {
      if (mapFactory.trocarFormaDaCova(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDaCova(map, id, forma))
    },
    trocarVersaoDoMovel: (id, versao) => {
      if (mapFactory.trocarVersaoDoMovel(get().map, id, versao) === get().map) return
      withHistory((map) => mapFactory.trocarVersaoDoMovel(map, id, versao))
    },
    trocarPintura: (id, mudanca) => {
      if (mapFactory.trocarPintura(get().map, id, mudanca) === get().map) return
      withHistory((map) => mapFactory.trocarPintura(map, id, mudanca))
    },
    trocarNeveDaMontanha: (id, neve) => {
      if (mapFactory.trocarNeveDaMontanha(get().map, id, neve) === get().map) return
      withHistory((map) => mapFactory.trocarNeveDaMontanha(map, id, neve))
    },
    trocarFormaDoMoinho: (id, forma) => {
      if (mapFactory.trocarFormaDoMoinho(get().map, id, forma) === get().map) return
      withHistory((map) => mapFactory.trocarFormaDoMoinho(map, id, forma))
    },
    ajustarCassino: (ajustes) => {
      if (mapaComAjustesDoCassino(get().map, ajustes) === get().map) return
      withHistory((map) => mapaComAjustesDoCassino(map, ajustes))
    },
    trocarTamanhoDoFogo: (id, tamanho) => {
      if (mapFactory.trocarTamanhoDoFogo(get().map, id, tamanho) === get().map) return
      withHistory((map) => mapFactory.trocarTamanhoDoFogo(map, id, tamanho))
    },
  } satisfies Partial<MapStoreState>
}
