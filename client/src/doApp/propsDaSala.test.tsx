import { describe, expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { PILHA_DO_EDITOR } from '../net/avisosDaPonte'
import { criarParDeCanais } from '../net/visaoDeTeste/canal'
import { criarControladorDaVisao } from '../net/visaoDeTeste/visaoDeTeste'
import { hostWorldOf } from '../stores/adventureStore'
import type { Token } from '../types/map'
import { propsDaSala, type ContextoDaSala } from './propsDaSala'

/**
 * CARACTERIZAÇÃO do livro da mesa quando saiu do App (Fase 3 da arrumação): só
 * roda no Tauri, então o snapshot do App não o vê. Sem sala e sem aventura,
 * o que some e o que fica, e o que o mestre vê de cada jogador.
 */

const ANA: Token = { id: 'tok-ana', characterId: null, name: 'Ana', x: 125, y: 125, size: 1, image: null }

function contexto(): ContextoDaSala {
  const map = { ...createEmptyMap('m-sala', 'Taverna', 10, 10, 50), tokens: [ANA] }
  const cena = { adventure: null, activeSceneId: null, cache: {} }
  const visaoDeTeste = criarControladorDaVisao({
    getMap: () => map,
    getWorld: () => hostWorldOf(cena, map),
    avisos: PILHA_DO_EDITOR,
    abrirCanal: () => criarParDeCanais()[0],
    criarJanela: () => ({ abrir: async () => {}, fechar: async () => {}, mostrar: async () => true, desligar: () => {} }),
  })
  return {
    map,
    room: null,
    roomPlayers: [],
    roomPanelWorld: () => hostWorldOf(cena, map),
    adventure: null,
    activeSceneId: null,
    hostBridgeRef: { current: null },
    notificarPontes: () => {},
    followingId: null,
    visaoDeTeste,
    estadoDaVisao: visaoDeTeste.estado(),
    fichasDaVisao: [],
    fichaSelecionadaId: null,
    travelLog: [],
    undoTravel: () => false,
    periodoAtual: 'dia',
    pinClues: {},
    pinAudiences: {},
    secretChecks: [],
    scenesPanel: [],
    handleSelectScene: () => {},
    pausedScenes: new Set(),
    handleToggleScenePause: () => {},
    tunnel: { kind: 'idle' },
    savedTableNames: () => null,
    abrirSalaPeloLivro: () => {},
    handleStopRoom: async () => {},
    laserToggled: false,
    tableKey: null,
    tableScene: null,
    tableScreens: 0,
    setTableScene: () => {},
    noiseArmed: false,
    noiseRangeCells: 6,
    garantirAventuraDoMapa: async () => true,
    canvasHostRef: { current: null },
    vistaDoCanvas: () => null,
  }
}

describe('livro da mesa (propsDaSala)', () => {
  it('sem sala e sem aventura: sem recado, troca, trazer, pausa de cena e diário; um grupo com o nome do mapa', () => {
    const sala = propsDaSala(contexto())
    expect([sala.party?.onNote, sala.party?.onTrade, sala.party?.onBring, sala.onPausarCena, sala.travelLog]).toEqual([undefined, undefined, undefined, undefined, undefined])
    expect([sala.cenaAberta, sala.ordemDasCenas, sala.mapName, sala.table?.url, sala.savedTableNames]).toEqual([null, [], 'Taverna', null, null])
    expect(sala.table?.scenes).toMatchInlineSnapshot(`
      [
        {
          "key": "m-sala",
          "name": "Taverna",
        },
      ]
    `)
    expect(sala.periodo).toMatchInlineSnapshot(`
      {
        "externa": false,
        "onExternaChange": [Function],
        "onPeriodoChange": [Function],
        "periodo": "dia",
        "vida": {
          "onTrocar": [Function],
          "quantosMudam": [Function],
        },
      }
    `)
  })
})
