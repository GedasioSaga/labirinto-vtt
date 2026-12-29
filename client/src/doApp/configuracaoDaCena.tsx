import type { Dispatch, SetStateAction } from 'react'
import { SceneSettingsDialog } from '../components/SceneSettingsDialog'
import * as mapFactory from '../lib/mapFactory'
import { isContinente } from '../lib/marcadorDeContinente'
import { nomesDosLugaresLigados } from '../lib/nomesDosLugares'
import { nuvensLigadas } from '../lib/nuvens'
import { cenaTemChao, foraDoChaoLivre } from '../lib/offFloor'
import { relevoLigado } from '../lib/relevo'
import { comTemaDoAndar, comTemaDoAndarEmTodos, temAndares, temaDoPiso } from '../lib/temasDoAmbiente'
import { sceneMaps, useAdventureStore } from '../stores/adventureStore'
import { irAoConjunto, trazerEMostrar, trazerNaCenaFechada } from '../stores/oQueFicouFora'
import type { AdventureState, SceneListItem } from '../stores/aventura/estado'
import type { MapStoreState } from '../stores/mapa/estado'
import type { MapData } from '../types/map'

/** O que a caixa "Configurar cena" lê do App: a cena aberta, as cenas de fundo e as ações da store do mapa. */
export interface ContextoDaConfiguracaoDaCena
  extends Pick<
    MapStoreState,
    | 'pisoAtivo'
    | 'setSceneVisionCells'
    | 'setSceneDark'
    | 'setSceneOffFloor'
    | 'setMapSize'
    | 'setTipoDeMapa'
    | 'setWorldMap'
    | 'setRelevo'
    | 'setNomesDosLugares'
    | 'setNuvens'
    | 'definirTemaDoAndar'
    | 'usarTemaDoAndarEmTodos'
  > {
  map: MapData
  adventure: AdventureState['adventure']
  activeSceneId: AdventureState['activeSceneId']
  sceneCache: AdventureState['cache']
  scenesPanel: readonly SceneListItem[]
  andarDaCena: (sceneId: string | null, sceneMap: MapData) => number
  configuringSecao: string | undefined
  setConfiguringSceneId: Dispatch<SetStateAction<string | null>>
  setConfiguringSecao: Dispatch<SetStateAction<string | undefined>>
}

/**
 * CONFIGURAR CENA: a cena aberta muda pelo mapa vivo (entra no Ctrl+Z); a de
 * fundo, pelo cache (`updateBackgroundScene`). Cena ainda sem mapa não abre.
 */
export function renderSceneSettings(ctx: ContextoDaConfiguracaoDaCena, sceneId: string) {
  const { map, adventure, activeSceneId, sceneCache, pisoAtivo, scenesPanel, andarDaCena, configuringSecao, setConfiguringSceneId, setConfiguringSecao } = ctx
  const { setSceneVisionCells, setSceneDark, setSceneOffFloor, setMapSize, setTipoDeMapa, setWorldMap, setRelevo, setNomesDosLugares, setNuvens } = ctx
  const { definirTemaDoAndar, usarTemaDoAndarEmTodos } = ctx
  const aberta = sceneId === (activeSceneId ?? '')
  const sceneMap = aberta ? map : sceneMaps({ adventure, activeSceneId, cache: sceneCache }, map).get(sceneId)
  if (sceneMap === undefined) return null
  const mudarFundo = (updater: (m: MapData) => MapData) => useAdventureStore.getState().updateBackgroundScene(sceneId, updater)
  const andarDoTema = aberta ? pisoAtivo : 0
  const fechar = () => {
    setConfiguringSceneId(null)
    setConfiguringSecao(undefined)
  }
  return (
    <SceneSettingsDialog
      sceneName={scenesPanel.find((scene) => scene.id === sceneId)?.name ?? sceneMap.name}
      cellPx={sceneMap.grid}
      vision={{
        visionCells: sceneMap.visionCells,
        onVisionCellsChange: aberta ? setSceneVisionCells : (cells) => mudarFundo((m) => mapFactory.setSceneVisionCells(m, cells)),
        dark: sceneMap.dark === true,
        onDarkChange: aberta ? setSceneDark : (dark) => mudarFundo((m) => mapFactory.setSceneDark(m, dark)),
        // "Fora do Chão": cena sem o campo é bloqueada; sem peça de Chão o controle aparece desligado.
        offFloor: foraDoChaoLivre(sceneMap) ? 'free' : 'blocked',
        temChao: cenaTemChao(sceneMap),
        onOffFloorChange: aberta ? setSceneOffFloor : (offFloor) => mudarFundo((m) => mapFactory.setSceneOffFloor(m, offFloor)),
      }}
      // O mesmo tamanho das Configurações do mapa: 1 Ctrl+Z na cena aberta (a ação da store) e na de fundo (o histórico dela no cache).
      mapSize={{
        width: sceneMap.width,
        height: sceneMap.height,
        onApply: aberta
          ? setMapSize
          : (width, height) => useAdventureStore.getState().passoNaCenaDeFundo(sceneId, (m) => mapFactory.setMapSize(m, width, height)),
        fora: {
          mapa: sceneMap,
          piso: aberta ? pisoAtivo : 0,
          onIr: (conjunto) => {
            // A janela cobre o mapa: ir até lá com ela aberta não mostraria nada.
            fechar()
            irAoConjunto(conjunto, aberta ? null : sceneId)
          },
          onTrazer: aberta ? trazerEMostrar : (itens) => trazerNaCenaFechada(sceneId, itens),
        },
      }}
      mapType={{
        tipo: isContinente(sceneMap) ? 'continente' : 'normal',
        onTipoChange: aberta ? setTipoDeMapa : (tipo) => mudarFundo((m) => mapFactory.setTipoDeMapa(m, tipo)),
        caravana: sceneMap.worldMap === true,
        onCaravanaChange: aberta ? setWorldMap : (caravana) => mudarFundo((m) => mapFactory.setWorldMap(m, caravana)),
        relevo: relevoLigado(sceneMap),
        onRelevoChange: aberta ? setRelevo : (ligado) => mudarFundo((m) => mapFactory.setRelevo(m, ligado)),
        nomesDosLugares: nomesDosLugaresLigados(sceneMap),
        onNomesDosLugaresChange: aberta
          ? setNomesDosLugares
          : (ligado) => mudarFundo((m) => mapFactory.setNomesDosLugares(m, ligado)),
        nuvens: nuvensLigadas(sceneMap),
        onNuvensChange: aberta ? setNuvens : (ligado) => mudarFundo((m) => mapFactory.setNuvens(m, ligado)),
      }}
      // "Tamanho da ficha ao entrar": a seção lê e grava a cena pelas stores (aberta ou de fundo).
      sceneId={sceneId}
      // TEMA DO AMBIENTE do andar da tela, o mesmo da barra dos andares (07/12/2026): a cena aberta pela store
      // (Ctrl+Z, o arrasto da força num passo só) no piso em edição; a de fundo pelo cache, no térreo, onde ela abre.
      ambiente={{
        tema: temaDoPiso(sceneMap, andarDoTema),
        onTemaChange: aberta
          ? (tema, juntar) => definirTemaDoAndar(andarDoTema, tema, juntar)
          : (tema) => mudarFundo((m) => comTemaDoAndar(m, andarDoTema, tema)),
        andar: temAndares(sceneMap, andarDoTema)
          ? {
              piso: andarDoTema,
              andarDaCena: andarDaCena(sceneId, sceneMap),
              emTodos: comTemaDoAndarEmTodos(sceneMap, andarDoTema) === sceneMap,
              onUsarEmTodos: aberta ? () => usarTemaDoAndarEmTodos(andarDoTema) : () => mudarFundo((m) => comTemaDoAndarEmTodos(m, andarDoTema)),
            }
          : undefined,
      }}
      secaoInicial={configuringSecao}
      onClose={fechar}
    />
  )
}
