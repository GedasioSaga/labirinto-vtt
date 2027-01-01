/** Fatia da store do mapa: paredes, luzes, peças de chão, moldura, detalhes, regiões e salas (pontos, cor, padrão, contorno, água, trava). */
import { corDaCamada } from '../../lib/camadasDoChao'
import * as mapFactory from '../../lib/mapFactory'
import { comPiso, mapaDoPiso } from '../../lib/pisos'
import { apagarNaCamada, encherNaCamada, pintarNaCamada } from '../../lib/camadasDoPincel'
import { linkDrawnWallToRoom } from '../../lib/roomLink'
import { chaveDeArrastoDeCor } from '../../lib/historicoDeCor'
import { comFormaOuNada } from '../../lib/luzViva'
import { comAcesaEm } from '../../lib/periodo'
import { caminhosComMaterial } from '../../lib/terrenoDoChao'
import { camadasTravadasDosItens } from '../../lib/camadas/trava'
import { eraseFromDrawing } from '../../lib/eraseGeometry'
import { procurarFrestas } from '../../lib/frestasDoMapa'
import { type MapStoreState } from './estado'
import { type ContextoDaStore } from './contexto'
import { avisarDoSegredo } from './apagar'
import { oQueAMesaViu } from './oQueAMesaViu'
import { comFeitioDaFerramenta, comMaterialDaFerramenta } from './escolhasDasFerramentas'
import { barradoPeloGesto } from './gesto'
import { movedRoomIds } from './selecao'
import { reparentRooms, semCampoAgua } from './ajudantes'

export function criarFatiaDasParedesESalas(ctx: ContextoDaStore) {
  const { set, get, withHistory, barradoPelaCamada, aplicarNaCamada } = ctx
  return {
    erasePartOfDrawing: (drawingId, center, radius) => {
      const { map } = get()
      const drawing = map.drawings.find((d) => d.id === drawingId)
      if (!drawing) return
      const replacements = eraseFromDrawing(drawing, center, radius)
      // Círculo não tocou o traço — eraseFromDrawing devolve a MESMA
      // referência nesse caso (ver eraseGeometry.ts) — não gera entrada de
      // histórico à toa.
      if (replacements.length === 1 && replacements[0] === drawing) return
      withHistory((m) => mapFactory.replaceDrawingWithMany(m, drawingId, replacements))
    },
    // Trecho desenhado sobre o lado de uma Sala do piso em edição vira parede
    // dela (parede parcial); a Sala de outro piso, ali embaixo, não conta. A
    // parede já vai com o piso dela, que é por onde o vínculo escolhe a Sala.
    // A parede nasce com o Desenho escolhido na ferramenta (`comFeitioDaFerramenta`).
    addWall: (wall, vizinhas = []) =>
      withHistory((map) => mapFactory.addWall(mapFactory.comPontasMovidas(map, vizinhas), linkDrawnWallToRoom(mapaDoPiso(map, get().pisoAtivo).regions, comPiso(comMaterialDaFerramenta(get(), comFeitioDaFerramenta(map, get().wallFeitio, wall)), get().pisoAtivo)))),
    addWalls: (walls, vizinhas = []) => {
      // Traçado vazio não gasta entrada de undo que não desfaz nada.
      if (walls.length === 0) return
      withHistory((map) => {
        // Mesma regra do `addWall`, trecho a trecho: o que cair sobre o lado
        // de uma Sala do piso em edição vira parede dela.
        const regions = mapaDoPiso(map, get().pisoAtivo).regions
        const feitio = get().wallFeitio
        return walls.reduce((next, wall) => mapFactory.addWall(next, linkDrawnWallToRoom(regions, comPiso(comFeitioDaFerramenta(map, feitio, wall), get().pisoAtivo))), mapFactory.comPontasMovidas(map, vizinhas))
      })
    },
    fecharFrestas: (fora) => {
      if (barradoPeloGesto()) return 0
      const { frestas } = procurarFrestas(get().map, fora)
      if (frestas.length === 0) return 0
      withHistory((map) => mapFactory.comPontasMovidas(map, frestas.flatMap((f) => f.pontas)))
      return frestas.length
    },
    removeWall: (id) => withHistory((map) => mapFactory.removeWall(map, id)),
    addLight: (light) => withHistory((map) => mapFactory.addLight(map, light)),
    removeLight: (id) => withHistory((map) => mapFactory.removeLight(map, id)),
    updateLight: (id, patch) => withHistory((map) => ({
      ...map,
      lights: map.lights.map((l) => (l.id === id ? { ...l, ...patch } : l)),
    })),
    setLightAttachment: (id, tokenId) => withHistory((map) => mapFactory.setLightAttachment(map, id, tokenId)),
    setLightAcesaEm: (id, periodos) =>
      withHistory((map) => {
        let mudou = false
        const lights = map.lights.map((l) => {
          if (l.id !== id) return l
          const nova = comAcesaEm(l, periodos)
          mudou = nova !== l
          return nova
        })
        return mudou ? { ...map, lights } : map
      }),
    updateLightRadiusLive: (id, radius) => set((state) => ({
      map: {
        ...state.map,
        lights: state.map.lights.map((l) => (l.id === id ? { ...l, radius } : l)),
      },
    })),
    updateLightRitmoLive: (id, ritmo) => set((state) => ({
      map: { ...state.map, lights: state.map.lights.map((l) => (l.id === id ? { ...l, ritmo } : l)) },
    })),
    updateLightFormaLive: (id, forma) => set((state) => ({
      map: {
        ...state.map,
        lights: state.map.lights.map((l) => {
          if (l.id !== id) return l
          const { forma: _antes, ...semForma } = l
          return { ...semForma, ...comFormaOuNada(forma) }
        }),
      },
    })),
    addFloorPiece: (piece) => withHistory((map) => mapFactory.addFloorPiece(map, piece)),
    darMaterialAosCaminhos: (ids) => {
      const troca = caminhosComMaterial(get().map, ids)
      if (troca === null) return 0
      const primeiro = get().map.drawings.find((d) => ids.includes(d.id))
      // A peça nasce no piso do caminho, não no da tela.
      withHistory(() => troca.map, undefined, primeiro?.piso ?? 0)
      return troca.quantos
    },
    addFloorPieces: (pieces) => {
      // Lista vazia não gasta entrada de undo que não desfaz nada.
      if (pieces.length === 0) return
      withHistory((map) => mapFactory.addFloorPieces(map, pieces))
    },
    // A cor da peça emenda os quadros do seletor num passo só (`chaveDeArrastoDeCor`).
    updateFloorPiece: (id, patch) =>
      withHistory((map) => mapFactory.updateFloorPiece(map, id, patch), chaveDeArrastoDeCor(`floor-piece:${id}`, patch, ['fillColor'])),
    updateFloorPieceLive: (id, patch) => set((state) => ({ map: mapFactory.updateFloorPiece(state.map, id, patch) })),
    removeFloorPiece: (id) => withHistory((map) => mapFactory.removeFloorPiece(map, id)),
    reorderFloorPiece: (id, delta) => withHistory((map) => mapFactory.reorderFloorPiece(map, id, delta)),
    moveFloorPiece: (id, dx, dy) => withHistory((map) => mapFactory.moveFloorPiece(map, id, dx, dy)),
    moveFloorPieceLive: (id, dx, dy) => set((state) => ({ map: mapFactory.moveFloorPiece(state.map, id, dx, dy) })),
    // PISOS NA MESMA CENA: pincel, borracha e balde agem só no piso em edição.
    eraseFloorBlocks: (blocos, cell) => {
      const { map, pisoAtivo, camadaDoPincelId } = get()
      aplicarNaCamada(apagarNaCamada(map, pisoAtivo, camadaDoPincelId, blocos, cell, () => crypto.randomUUID()))
    },
    paintFloorBlocks: (blocos, cell) => {
      const { map, pisoAtivo, camadaDoPincelId, floorCamada } = get()
      aplicarNaCamada(pintarNaCamada(map, pisoAtivo, camadaDoPincelId, blocos, cell, { novoId: () => crypto.randomUUID(), cor: corDaCamada(floorCamada) }))
    },
    fillFloorArea: (point) => {
      const { map, pisoAtivo, camadaDoPincelId, floorCamada } = get()
      const resultado = encherNaCamada(map, pisoAtivo, camadaDoPincelId, point, { novoId: () => crypto.randomUUID(), cor: corDaCamada(floorCamada) })
      aplicarNaCamada(resultado)
      if (resultado.recusa) return 'recusado'
      return resultado.vazio ? 'vazio' : 'ok'
    },
    setFloorStyle: (patch) =>
      withHistory((map) => mapFactory.setFloorStyle(map, patch), chaveDeArrastoDeCor('floor-style', patch, ['fillColor', 'strokeColor'])),
    addMapDetails: (lines, markers) => {
      if (lines.length === 0 && markers.length === 0) return
      const { map } = get()
      // Linhas em Paredes, marcadores em Portas: a camada travada recusa o passo inteiro (é um gesto só).
      if (barradoPelaCamada([...camadasTravadasDosItens(map, 'linha', lines), ...camadasTravadasDosItens(map, 'marcador', markers)])) return
      withHistory((current) => mapFactory.addMapDetails(current, lines, markers))
    },
    setMapFrame: (frame) => withHistory((map) => mapFactory.setMapFrame(map, frame)),
    applyMinimapTrace: (pieces, lines, markers, style) => {
      const { map } = get()
      const travadas = [
        ...camadasTravadasDosItens(map, 'peca', pieces),
        ...camadasTravadasDosItens(map, 'linha', lines),
        ...camadasTravadasDosItens(map, 'marcador', markers),
      ]
      if (barradoPelaCamada([...new Set(travadas)])) return
      withHistory((current) => mapFactory.applyMinimapTrace(current, pieces, lines, markers, style))
    },
    addRegion: (region) => withHistory((map) => mapFactory.addRegion(map, region)),
    removeRegion: (id) => {
      const antes = get().map
      const viu = oQueAMesaViu(antes)
      withHistory((map) => mapFactory.removeRegion(map, id, viu))
      avisarDoSegredo(antes, get().map, viu)
    },
    addRoom: (region, walls, vizinhas = []) =>
      withHistory((map) => mapFactory.addRoom(mapFactory.comPontasMovidas(map, vizinhas), region, walls.map((wall) => comFeitioDaFerramenta(map, get().wallFeitio, wall)))),
    updateWallPoint: (wallId, endpoint, x, y) => {
      const before = get().map
      const after = mapFactory.updateWallPoint(before, wallId, endpoint, x, y)
      if (after === before) return
      withHistory(() => after)
    },
    updateWallPointLive: (wallId, endpoint, x, y) => set((state) => {
      const parede = state.map.walls.find((w) => w.id === wallId)
      if (parede === undefined) return {}
      const ponta = endpoint === 0 ? { x: parede.x1, y: parede.y1 } : { x: parede.x2, y: parede.y2 }
      // Mesmo ponto (a mão parada, presa no grude): nada muda e nenhum redesenho acorda.
      if (ponta.x === x && ponta.y === y) return {}
      const map = mapFactory.updateWallPoint(state.map, wallId, endpoint, x, y)
      return map === state.map ? {} : { map }
    }),
    updateRegionPointLive: (regionId, index, x, y) => set((state) => {
      const regiao = state.map.regions.find((r) => r.id === regionId)
      if (regiao === undefined || index < 0 || index >= regiao.points.length) return {}
      const atual = regiao.points[index]
      if (atual.x === x && atual.y === y) return {}
      return { map: mapFactory.updateRegionPoint(state.map, regionId, index, x, y) }
    }),
    moveWall: (wallId, dx, dy) => withHistory((map) => mapFactory.moveWall(map, wallId, dx, dy)),
    updateRegionPoint: (regionId, index, x, y) => withHistory((map) => mapFactory.updateRegionPoint(map, regionId, index, x, y)),
    insertRegionPoint: (regionId, afterEdgeIndex, x, y, newWallId) => withHistory((map) => mapFactory.insertRegionPoint(map, regionId, afterEdgeIndex, x, y, newWallId)),
    removeRegionPoint: (regionId, index) => {
      const before = get().map
      const after = mapFactory.removeRegionPoint(before, regionId, index)
      if (after === before) return
      withHistory(() => after)
    },
    moveRegion: (regionId, dx, dy) => withHistory((map) => reparentRooms(mapFactory.moveRegion(map, regionId, dx, dy), [regionId], map)),
    reparentAfterMoveLive: (before, regionIds, sources) => set((state) => {
      const ids = regionIds ?? movedRoomIds(state.map, state.selection)
      const map = reparentRooms(state.map, ids, before, sources)
      return map === state.map ? {} : { map }
    }),
    linkRegionWalls: (regionId) => {
      const before = get().map
      const ligadas = mapFactory.linkRegionWalls(before, regionId)
      if (ligadas === before) return
      // Só as paredes que nasceram agora levam o Desenho escolhido na ferramenta.
      const antigas = new Set(before.walls.map((w) => w.id))
      const feitio = get().wallFeitio
      const after = { ...ligadas, walls: ligadas.walls.map((w) => (antigas.has(w.id) ? w : comFeitioDaFerramenta(before, feitio, w))) }
      withHistory(() => after)
    },
    smoothRegion: (regionId) => {
      const before = get().map
      const after = mapFactory.smoothRegion(before, regionId)
      if (after === before) return
      withHistory(() => after)
    },
    mudarFormaDaRegiao: (regionId, pedacos) => {
      const proximo = mapFactory.comFormaDaRegiao(get().map, regionId, pedacos, () => crypto.randomUUID())
      if (proximo !== get().map) withHistory(() => proximo)
    },
    setRegionFillColor: (color) => set({ regionFillColor: color }),
    setRoomFillColor: (color) => set({ roomFillColor: color }),
    setRegionColor: (id, color) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, fillColor: color } : r)),
    })),
    setRegionFillPattern: (pattern) => set({ regionFillPattern: pattern }),
    setRegionPattern: (id, pattern) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, fillPattern: pattern } : r)),
    })),
    setRegionStrokeWidth: (strokeWidth) => set({ regionStrokeWidth: strokeWidth }),
    setRegionStrokeWidthForRegion: (id, strokeWidth) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, strokeWidth } : r)),
    })),
    setRegionStrokeJoin: (strokeJoin) => set({ regionStrokeJoin: strokeJoin }),
    setRegionStrokeJoinForRegion: (id, strokeJoin) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, strokeJoin } : r)),
    })),
    setRegionFillEnabled: (enabled) => set({ regionFillEnabled: enabled }),
    setRegionFilled: (id, filled) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, filled } : r)),
    })),
    setRegionAgua: (id, agua) => {
      const atual = get().map.regions.find((r) => r.id === id)
      // Sem mudança (ou região que sumiu), sem passo vazio no desfazer.
      if (atual === undefined || (atual.agua === true) === agua) return
      withHistory((map) => ({
        ...map,
        // Desligada, o campo sai: a região volta a ser como todo mapa salvo antes da chave.
        regions: map.regions.map((r) => (r.id !== id ? r : agua ? { ...r, agua: true } : semCampoAgua(r))),
      }))
    },
    setRegionSplit: (id, split) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => {
        if (r.id !== id) return r
        if (split !== null) return { ...r, split }
        const { split: _split, ...umaCor } = r
        return umaCor
      }),
    })),
    setRegionLocked: (id, locked) => withHistory((map) => ({
      ...map,
      regions: map.regions.map((r) => (r.id === id ? { ...r, locked } : r)),
    })),
    setDrawingLocked: (id, locked) => withHistory((map) => ({
      ...map,
      drawings: map.drawings.map((d) => (d.id === id ? { ...d, locked } : d)),
    })),
  } satisfies Partial<MapStoreState>
}
