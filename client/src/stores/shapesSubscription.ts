import { shallow } from 'zustand/shallow'
import { lugaresDosSelos } from '../lib/lugarDosSelos'
import { luzesDosItensLembradas } from '../lib/luzDoItem'
import { useMapStore } from './mapStore'

/**
 * Assina mudanças em [walls, stairs, lights, regions, drawings, hiddenLayers,
 * selection] — os únicos campos que exigem redesenhar as formas vetoriais do
 * Pixi. `selection` entra aqui porque o destaque de seleção (Task 3 de
 * selecionar-apagar) é desenhado dentro de drawWalls/drawLights/drawRegions
 * — sem isso no seletor, clicar pra selecionar uma parede/luz/região não
 * dispara redraw, e o destaque só aparece "por acidente" na próxima mutação
 * de walls/lights/regions. Onda 4, item 24: `selection` virou o CONJUNTO
 * canônico (lib/selectionModel.ts) — cobre também o contorno do grupo
 * (drawAreaSelectionOutline, N3) que antes dependia do campo separado
 * `areaSelection`, hoje derivado do mesmo `selection` em PixiCanvas.tsx.
 * `hiddenLayers` entra pela mesma razão (Fase 1, camadas): redrawShapes
 * filtra por camada visível (lib/layers.ts), então ocultar/mostrar uma
 * camada pelo LayersPanel precisa disparar redraw mesmo sem nenhuma entidade
 * ter mudado. `stairs` entra na Fase 2 (drawStairs, em redrawShapes) pela
 * mesma razão de walls/lights/regions: addStair/removeStair/moveStair/
 * updateStairPoint/setStairDirection precisam disparar redraw. Usa `shallow`
 * para comparar o tuplo, evitando disparar em toda mudança de estado (ex.:
 * setCamera/addToken/setShowGrid) que não afeta esta camada.
 */
export function subscribeToShapesRedraw(onChange: () => void): () => void {
  return useMapStore.subscribe(
    (state) => [
      state.map.walls,
      state.map.stairs,
      state.map.lights,
      state.map.regions,
      state.map.drawings,
      state.map.floor,
      state.map.floorStyle,
      state.map.lines,
      state.map.markers,
      state.map.frame,
      state.map.hiddenLayers,
      state.selection,
      // A MOLDURA DO GRUPO (22/12/2026, item 26): com vários escolhidos, o objeto e a ficha que mudam de tamanho ou de lugar
      // mudam a caixa em volta. Sem grupo, os dois seguem fora: a camada deles é outra.
      state.selection.length > 1 ? state.map.props : null,
      state.selection.length > 1 ? state.map.tokens : null,
      // O TRILHO (28/12/2026): escolhido sozinho, também só tem a moldura. Sem ele aqui, ela ficava no lugar de antes do arrasto.
      state.selection.length > 0 ? state.map.trilhos : null,
      // O ABISMO E O RISCO DO BARRANCO (01/01/2027): idem. Puxado por um ponto, a moldura ficava na boca de antes.
      state.selection.length > 0 ? state.map.abismos : null,
      state.selection.length > 0 ? state.map.barranco : null,
      // A POÇA, A PLATAFORMA E A GENTE DA RUA (01/01/2027): idem.
      state.selection.length > 0 ? state.map.pocas : null,
      state.selection.length > 0 ? state.map.plataformas : null,
      state.selection.length > 0 ? state.map.gente : null,
      // A5 — overlay das zonas ocultas e o destaque da zona aberta no painel.
      state.map.concealZones,
      state.selectedConcealZoneId,
      // Pinos de ponto de interesse e o destaque do pino aberto no painel.
      state.map.pins,
      state.selectedPinId,
      // DESAFIOS (`lib/desafios.ts`): o selo é desenhado na camada dos pinos, mas
      // mora em `map.desafios`. Sem ele aqui, marcar o lugar não mostrava o selo e
      // apagar o desafio deixava o selo fantasma no mapa até outro redesenho.
      state.map.desafios,
      // VISTA DOS MÓVEIS (Meio-Termo): a 3/4 sobe a peça, e o selo dela junto (`regras/topoDoObjeto.ts`), sem mexer em `map.props`.
      state.map.vistaDosMoveis,
      // O SELO E O PAPEL PRESOS A UM OBJETO andam com ele, e ele não está nesta lista (28/12/2026: o selo ficava para trás no
      // arrasto, ao pôr só o objeto em 3/4 e no estilo Simples). O texto só muda quando um deles muda de lugar.
      lugaresDosSelos(state.map),
      // MARCAS e PAPÉIS DOS DOCUMENTOS: o portão da camada dos pinos também conta
      // com eles (`pixi/shapesRedraw.ts`); fora daqui, tirar um deixava fantasma.
      state.map.marcas,
      state.map.documentos,
      // RELEVO (`lib/relevo.ts`): a chave "Relevo" e o "Tipo de mapa" (Continente
      // liga por padrão) não mexem em forma nenhuma; sem eles aqui, ligar ou
      // desligar só aparecia no próximo zoom ou edição.
      state.map.relevo,
      state.map.continente,
      state.map.worldMap,
      // NOMES DOS LUGARES (`lib/nomesDosLugares.ts`): a chave também não mexe em forma nenhuma.
      state.map.nomesDosLugares,
      // NUVENS (`lib/nuvens.ts`): a chave também não mexe em forma nenhuma.
      state.map.nuvens,
      // PENHASCO (`lib/penhasco.ts`): o risco novo muda o relevo, sem mexer em forma nenhuma.
      state.map.penhascos,
      // TEXTURAS (`lib/texturas.ts`): a pincelada nova muda a pintura, sem mexer em forma nenhuma.
      state.map.texturas,
      state.map.texturasImportadas,
      // MANCHAS DO CHÃO (Meio-Termo): a chave repinta as texturas sem mexer em forma nenhuma.
      state.map.manchasDoChao,
      // BORDAS VIVAS (22/12/2026, itens 6 e 7): a emenda dos chãos e a borda das peças, sem mexer em forma nenhuma.
      state.map.bordas,
      // CARIMBOS (`lib/carimbos.ts`): o objeto novo muda a camada deles, sem mexer em forma nenhuma.
      state.map.carimbos,
      state.map.carimbosImportados,
      // COBERTURAS (item 20): a copa da árvore muda de camada, sem mexer no carimbo.
      state.map.coberturas,
      state.map.predios,
      // A ÉPOCA DA CENA: troca a fachada dos prédios sem mexer em sala nenhuma.
      state.map.epoca,
      // ZONA DE PERIGO, GATILHO DE ÁREA e ESTEIRA: pintam a sala sem mexer nela. Fora daqui,
      // o perigo posto (ou a cor dele) só aparecia no mestre no próximo zoom ou edição.
      state.map.hazards,
      state.map.gatilhos,
      state.map.conveyors,
      // ITEM QUE ILUMINA (`lib/luzDoItem.ts`): acender o item da mochila muda só a
      // ficha, que não está nesta lista; a lista lembrada só muda quando o claro muda.
      luzesDosItensLembradas(state.map),
    ] as const,
    onChange,
    { equalityFn: shallow },
  )
}
