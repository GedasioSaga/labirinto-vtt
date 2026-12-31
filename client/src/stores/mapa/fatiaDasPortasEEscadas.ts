/** Fatia da store do mapa: portas e vãos, escadas e os pisos da mesma cena. */
import * as mapFactory from '../../lib/mapFactory'
import { mudarMaterialDaEscada } from '../../lib/materialDaEscada'
import { abrirVaoDosDoisLados, desabarParede as desabarParedeNoMapa } from '../../lib/abrirVao'
import { abrirSalaParaCorredores as abrirSalaParaCorredoresNoMapa, bloqueioDaSala } from '../../lib/abrirCorredor'
import { comAlturaDoPiso, comEscadaNosPisos, comFichaNoPiso, comSelecaoNoPiso, ehPiso, escadaLevariaAoProprioPiso, mapaDoPiso, pisoDe } from '../../lib/pisos'
import { SALA_SECRETA_SEGURA_O_VAO_TEXT, avisoDaSalaQueNaoAbriu, avisoDoCorredorAberto } from '../../components/labels'
import { ehPortaoDaMuralha } from '../../regras/cidade/portoes'
import { useToastStore } from '../toastStore'
import { comTemaDoAndar, comTemaDoAndarEmTodos } from '../../lib/temasDoAmbiente'
import { selectionOfItem, selectionSingle } from '../../lib/selectionModel'
import { comprimentos, pontoNaLinha } from '../../regras/paredeCurva/conta'
import { idDaParedeInteira, linhaDaParede, pedacosDaParede } from '../../regras/paredeCurva/noMapa'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { DOOR_LENGTH_BY_KIND, ESCADA_NO_PROPRIO_PISO_TEXT, ESCADA_SEM_DESTINO_TEXT } from './textos'
import { SEM_ESCOLHA } from './selecao'

export function criarFatiaDasPortasEEscadas(ctx: ContextoDaStore) {
  const { set, get, withHistory, passoSeMudou, aplicarCorteNaParede } = ctx
  return {
    setWallDoor: (id, door, typingKey) => withHistory((map) => mapFactory.setWallDoor(map, id, door), typingKey),
    setWallKindForWall: (id, kind) => withHistory((map) => mapFactory.setWallKindForWall(map, id, kind)),
    setWallThicknessForWall: (id, thickness) => withHistory((map) => mapFactory.setWallThicknessForWall(map, id, thickness)),
    setWallLineStyleForWall: (id, lineStyle) => withHistory((map) => mapFactory.setWallLineStyleForWall(map, id, lineStyle)),
    setWallJanela: (id, janela) => withHistory((map) => mapFactory.setWallJanela(map, id, janela)),
    setJanelaDePerto: (id, casas, typingKey) => passoSeMudou((map) => mapFactory.definirJanelaDePerto(map, id, casas), typingKey),
    setWallPassagem: (id, patch) => withHistory((map) => mapFactory.setWallPassagem(map, id, patch)),
    setWallColor: (id, color, noMuroInteiro) => withHistory((map) => mapFactory.setWallColor(map, id, color, noMuroInteiro)),
    addDoorOnWall: (wallId, point, kind) => withHistory((map) =>
      mapFactory.addDoorOnWall(map, wallId, point, DOOR_LENGTH_BY_KIND[kind], kind),
    ),
    // O vão não tem folha que diga "sou porta", como a porta (`regras/vaoDaPorta.ts`): corta as duas paredes da divisa.
    addOpeningOnWall: (wallId, point) => {
      const map = get().map
      aplicarCorteNaParede(abrirVaoDosDoisLados(map, wallId, point, map.grid))
    },
    abrirVaoAqui: (wallId, point) => {
      const map = get().map
      aplicarCorteNaParede(abrirVaoDosDoisLados(map, wallId, point, map.grid))
    },
    desabarParede: (wallId) => aplicarCorteNaParede(desabarParedeNoMapa(get().map, wallId)),
    abrirSalaParaCorredores: (salaId) => {
      const map = get().map
      const sala = map.regions.find((r) => r.id === salaId)
      if (sala === undefined) return
      const abertura = abrirSalaParaCorredoresNoMapa(map, salaId)
      const avisos = useToastStore.getState()
      if (abertura.motivo !== 'ok') {
        const aviso = avisoDaSalaQueNaoAbriu(abertura.motivo, bloqueioDaSala(map, sala) === 'travada')
        if (aviso !== null) avisos.push('info', aviso)
        return
      }
      // Os pedaços da parede cortada são da Sala e ficam no piso DELA. A Sala
      // selecionada pode não estar no piso da tela: o Ctrl+Z depois de "Levar
      // ao piso" devolve a Sala e deixa a tela no piso para onde ela tinha ido.
      withHistory(() => abertura.map, undefined, pisoDe(sala))
      avisos.push('info', avisoDoCorredorAberto(sala.room?.name ?? '', abertura.corredores))
      if (abertura.salaSecretaPoupada) avisos.push('info', SALA_SECRETA_SEGURA_O_VAO_TEXT)
    },
    setWallDoorKind: (wallId, kind) => withHistory((map) => {
      const wall = map.walls.find((w) => w.id === wallId)
      // O portão da muralha tem o vão da rua: outro tipo de porta fecha o mesmo vão, sem deixar fresta na pedra.
      const vao = wall !== undefined && ehPortaoDaMuralha(map, wallId) ? Math.hypot(wall.x2 - wall.x1, wall.y2 - wall.y1) : DOOR_LENGTH_BY_KIND[kind]
      return mapFactory.setWallDoorKind(map, wallId, kind, vao)
    }),
    setDoorLocked: (wallId, locked) => withHistory((map) => mapFactory.setDoorLocked(map, wallId, locked)),
    setDoorSecret: (wallId, secret) => withHistory((map) => mapFactory.setDoorSecret(map, wallId, secret)),
    setDoorOpensFrom: (wallId, side) => withHistory((map) => mapFactory.setDoorOpensFrom(map, wallId, side)),
    setDoorSemEspiar: (wallId, semEspiar) => withHistory((map) => mapFactory.setDoorSemEspiar(map, wallId, semEspiar)),
    revealSecretPassage: (wallId) => withHistory((map) => mapFactory.revealSecretPassage(map, wallId)),
    tirarPorta: (wallId) => {
      withHistory((map) => mapFactory.tirarPorta(map, wallId))
      // Na parede curva a porta volta a ser um pedaço dela: a escolha passa para a parede inteira.
      const inteira = idDaParedeInteira(get().map.walls, wallId)
      const escolhida = selectionSingle(get().selection)
      if (inteira !== wallId && escolhida?.kind === 'wall' && escolhida.id === wallId) set({ selection: selectionOfItem({ kind: 'wall', id: inteira }) })
    },
    turnWallIntoDoor: (wallId) => {
      const { map, doorKind } = get()
      const wall = map.walls.find((w) => w.id === wallId)
      if (!wall || wall.door !== null) return
      const before = new Set(map.walls.map((w) => w.id))
      const linha = linhaDaParede(pedacosDaParede(map.walls, wallId))
      const passos = comprimentos(linha)
      const middle = pontoNaLinha(linha, passos, passos[passos.length - 1] / 2)
      withHistory((m) => mapFactory.addDoorOnWall(m, wallId, middle, DOOR_LENGTH_BY_KIND[doorKind], doorKind))
      // A parede virou de 1 a 3 pedaços novos: seleciona o pedaço que é a porta.
      const door = get().map.walls.find((w) => w.door !== null && !before.has(w.id))
      if (door !== undefined) set({ selection: selectionOfItem({ kind: 'wall', id: door.id }) })
    },
    addStair: (stair) => withHistory((map) => mapFactory.addStair(map, stair)),
    removeStair: (id) => withHistory((map) => mapFactory.removeStair(map, id)),
    moveStair: (id, dx, dy) => withHistory((map) => mapFactory.moveStair(map, id, dx, dy)),
    updateStairPoint: (stairId, segmentIndex, endpoint, x, y) => withHistory((map) =>
      mapFactory.updateStairPoint(map, stairId, segmentIndex, endpoint, x, y),
    ),
    setStairDirection: (id, direction) => withHistory((map) => mapFactory.setStairDirection(map, id, direction)),
    setStairShape: (id, shape) => withHistory((map) => mapFactory.setStairShape(map, id, shape)),
    setStairMaterial: (id, mudanca) => withHistory((map) => mudarMaterialDaEscada(map, id, mudanca)),
    setStairFeitio: (id, feitio) => {
      if (mapFactory.mudarFeitioDaEscada(get().map, id, feitio) === get().map) return
      withHistory((map) => mapFactory.mudarFeitioDaEscada(map, id, feitio))
    },
    // O editor vai junto com a ficha ou a escada que saiu do piso em edição:
    // sem isso ela sumia da tela e continuava selecionada, no painel.
    setTokenPiso: (id, piso) => {
      if (comFichaNoPiso(get().map, id, piso) === get().map) return
      withHistory((map) => comFichaNoPiso(map, id, piso))
      set({ pisoAtivo: piso })
    },
    setStairPisos: (id, mudanca) => {
      if (escadaLevariaAoProprioPiso(get().map, id, mudanca)) {
        useToastStore.getState().push('info', ESCADA_NO_PROPRIO_PISO_TEXT)
        return
      }
      if (comEscadaNosPisos(get().map, id, mudanca) === get().map) return
      withHistory((map) => comEscadaNosPisos(map, id, mudanca))
      const { map, pisoAtivo } = get()
      if (!mapaDoPiso(map, pisoAtivo).stairs.some((s) => s.id === id)) {
        const stair = map.stairs.find((s) => s.id === id)
        if (stair !== undefined) set({ pisoAtivo: pisoDe(stair) })
      }
    },
    setStairTransicao: (id, transicao) => {
      if (mapFactory.updateStairTransicao(get().map, id, transicao) === get().map) return
      withHistory((map) => mapFactory.updateStairTransicao(map, id, transicao))
    },
    pisoAtivo: 0,
    setPisoAtivo: (piso) => {
      if (!ehPiso(piso) || piso === get().pisoAtivo) return
      set({ pisoAtivo: piso, ...SEM_ESCOLHA, pendingParentRoomId: null })
    },
    moverSelecaoAoPiso: (piso) => {
      const { map, selection } = get()
      if (!ehPiso(piso) || comSelecaoNoPiso(map, selection, piso) === map) return
      // A parede que o cômodo levado ganha no lugar da parede da casa nasce no piso para onde ele foi.
      withHistory((current) => comSelecaoNoPiso(current, selection, piso), undefined, piso)
      set({ pisoAtivo: piso, pendingParentRoomId: null })
      const ligadas = new Set(map.stairs.filter((s) => s.levaAoPiso !== undefined).map((s) => s.id))
      if (get().map.stairs.some((s) => s.levaAoPiso === undefined && ligadas.has(s.id))) useToastStore.getState().push('info', ESCADA_SEM_DESTINO_TEXT)
    },
    definirAlturaDoPiso: (piso, altura) => {
      if (!ehPiso(piso)) return
      passoSeMudou((map) => comAlturaDoPiso(map, piso, altura))
    },
    definirTemaDoAndar: (piso, tema, juntar) => {
      if (!ehPiso(piso)) return
      passoSeMudou((map) => comTemaDoAndar(map, piso, tema), juntar)
    },
    usarTemaDoAndarEmTodos: (piso) => {
      if (!ehPiso(piso)) return
      passoSeMudou((map) => comTemaDoAndarEmTodos(map, piso))
    },
  } satisfies Partial<MapStoreState>
}
