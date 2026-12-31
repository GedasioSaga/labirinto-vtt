import { findNearestVertexHandleAt, findVertexHandleAt } from '../../../lib/handleHitArea'
import { alcaDeCurvarEm, verticeDoContornoEm } from '../../../lib/alcasDaCurva'
import { canInteract } from '../../../lib/itemTransform'
import { canInteractInLayer, visibleRegions, wallLayer } from '../../../lib/layers'
import { nomesDosLugaresLigados, regioesSemPilula } from '../../../lib/nomesDosLugares'
import { alcasDoDesenho, editavelPorPontos } from '../../../lib/pontosChave'
import { findDoorAt, findSelectableAt } from '../../../lib/selectionHitTest'
import { selectionOfItem, selectionSingle } from '../../../lib/selectionModel'
import { fechaduraParaOMestre } from '../../../net/fechaduraDoMestre'
import { useFechaduraDoMestreStore } from '../../../stores/fechaduraDoMestreStore'
import { useMapStore } from '../../../stores/mapStore'
import { findRoomLabelAt } from '../../drawRoomNames'
import { FECHAMENTO_DOIS_TOQUES_JANELA_MS } from './folgas'
import type { ContextoDoPonteiro } from './contexto'

/**
 * O DUPLO CLIQUE NO MAPA do editor (`PixiCanvas.tsx`, Fase 3 da arrumação): na
 * Selecionar, edita o vértice da região ou da curva escolhida ou abre o nome da
 * Sala; nas ferramentas de traçado, é a rede de segurança que fecha a forma
 * ponto a ponto. Saiu do `useEffect` gigante sem mudar o comportamento; o que
 * ele usava do closure chega pelo `ContextoDoPonteiro`. Teste:
 * `PixiCanvas.movimento.test.tsx` (o `dblclick` no contêiner).
 */
export function duploCliqueNoMapa(ctx: ContextoDoPonteiro, event: MouseEvent): void {
  const { activeTool, selection, map } = useMapStore.getState()
  // Onda 4, item 24 — editar vértice de região/curva é sempre sobre UM
  // item; com 2+ selecionados (grupo) não há "o" item pra editar.
  const single = selectionSingle(selection)

  const lugarNaTela = ctx.el.getBoundingClientRect()
  const lugar = ctx.toWorldPoint(event.clientX - lugarNaTela.left, event.clientY - lugarNaTela.top)
  // CIDADE (P31): dois cliques num telhado abrem a casa. Na Selecionar, o que já está escolhido vem antes.
  if ((activeTool === 'bairro' || (activeTool === 'select' && single === null)) && ctx.gestoDoBairro.duploClique(lugar)) return

  if (activeTool === 'select') {
    // Dois cliques na alça de curvar tiram aquele ponto: com uma alça só, a parede volta a ser reta.
    if (single?.kind === 'wall') {
      const parede = map.walls.find((w) => w.id === single.id)
      const alca = parede !== undefined && canInteractInLayer(parede, wallLayer(parede), map.lockedLayers) ? alcaDeCurvarEm(map, parede, lugar, ctx.camera.scale) : null
      if (alca !== null) {
        useMapStore.getState().tirarPontoDeCurva(single.id, alca)
        return
      }
    }

    let editRegionId: string | null = null
    if (single?.kind === 'region') {
      editRegionId = single.id
    } else if (single?.kind === 'wall') {
      const wall = map.walls.find((w) => w.id === single.id)
      if (wall && wall.regionId !== undefined) editRegionId = wall.regionId
    }

    if (editRegionId !== null) {
      const region = map.regions.find((r) => r.id === editRegionId)
      // `canInteract`: remover vértice é editar a geometria — região
      // travada também não perde ponto por duplo clique.
      if (region && canInteract(region)) {
        const rect = ctx.el.getBoundingClientRect()
        const worldPoint = ctx.toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
        const index = verticeDoContornoEm(map, region, worldPoint, ctx.camera.scale)
        if (index !== null) {
          useMapStore.getState().removeRegionPoint(editRegionId, index)
          return
        }
      }
    } else if (single?.kind === 'drawing') {
      const drawing = map.drawings.find((d) => d.id === single.id)
      // Traço do Pincel e polígono: duplo clique na alça cheia tira o
      // ponto-chave (lib/pontosChave.ts). Recusado (mínimo de pontos,
      // âncora) não faz nada, como a curva com 2 pontos.
      if (drawing && editavelPorPontos(drawing)) {
        const rect = ctx.el.getBoundingClientRect()
        const worldPoint = ctx.toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
        const alcas = alcasDoDesenho(drawing, ctx.camera.scale)
        const vertice = findNearestVertexHandleAt(alcas.vertices, worldPoint, ctx.camera.scale)
        if (vertice !== null) {
          useMapStore.getState().removeDrawingKeyPoint(single.id, alcas.vertices[vertice].chave)
          return
        }
      }
      if (drawing && drawing.kind === 'curve') {
        const rect = ctx.el.getBoundingClientRect()
        const worldPoint = ctx.toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
        const index = findVertexHandleAt(drawing.points, worldPoint, ctx.camera.scale)
        if (index !== null) {
          useMapStore.getState().removeCurvePoint(single.id, index)
          return
        }
      }
    }

    // A3 — duplo clique no nome ou dentro da Sala (inclusive numa parede
    // dela) abre o campo de nome sobre o canvas. Vem depois da remoção de
    // ponto acima: duplo clique em vértice continua removendo o vértice.
    const rect = ctx.el.getBoundingClientRect()
    const worldPoint = ctx.toWorldPoint(event.clientX - rect.left, event.clientY - rect.top)
    // FECHADURA (decisão do dono, 01/12/2026): dois cliques na porta TRANCADA com fechadura tentam abrir pela
    // ficha encostada (`components/fechaduras/FechaduraDoMestre.tsx`), antes do nome da Sala da parede dela.
    const portaNoDuplo = findDoorAt(ctx.doPisoEmEdicao(map), worldPoint)
    if (portaNoDuplo !== null && fechaduraParaOMestre(ctx.doPisoEmEdicao(map), portaNoDuplo.id) !== null) {
      useFechaduraDoMestreStore.getState().pedir(portaNoDuplo.id)
      return
    }
    let roomRegion = findRoomLabelAt(
      regioesSemPilula(visibleRegions(ctx.doPisoEmEdicao(map).regions, map.hiddenLayers), nomesDosLugaresLigados(map)),
      worldPoint,
      map.grid,
      ctx.camera.scale,
    )
    // Duplo clique na pílula do lugar abre o mesmo campo de nome da sala.
    if (!roomRegion) {
      const naPilula = ctx.nomesDosLugares.lugarEm(event.clientX - rect.left, event.clientY - rect.top)
      roomRegion = naPilula === null ? null : (map.regions.find((r) => r.id === naPilula && r.room !== undefined) ?? null)
    }
    if (!roomRegion) {
      const hit = findSelectableAt(ctx.hitTestMap(map), worldPoint, ctx.pinosNoToque(map))
      const regionId =
        hit?.kind === 'region' ? hit.id : hit?.kind === 'wall' ? map.walls.find((w) => w.id === hit.id)?.regionId : undefined
      roomRegion = map.regions.find((r) => r.id === regionId && r.room !== undefined) ?? null
    }
    if (roomRegion?.room) {
      useMapStore.getState().setSelection(selectionOfItem({ kind: 'region', id: roomRegion.id }))
      ctx.openNameEditor({ kind: 'room', regionId: roomRegion.id, value: roomRegion.room.name })
    }
    return
  }

  // Daqui para baixo é o fechamento do traçado ponto a ponto — e ele já
  // foi resolvido pelo gesto de dois toques do `pointerdown`, que roda
  // na janela do WINDOWS. A janela deste evento (~500 ms, fixa no
  // Chromium) cabe inteira dentro dela, então todo `dblclick` que chega
  // aqui logo depois de um fechamento é o eco do mesmo gesto: repetir
  // descartaria o rascunho que a pessoa já começou a seguir.
  if (performance.now() - ctx.gesto.fechadoPorDoisToquesEmMs <= FECHAMENTO_DOIS_TOQUES_JANELA_MS) return

  // Rede de segurança, de propósito NÃO removida: se por qualquer razão
  // o gesto de dois toques não tiver reconhecido o duplo clique (outro
  // dispositivo de entrada, um toque solto fora do canvas no meio), o
  // evento nativo continua fechando a forma como sempre fechou.
  ctx.fecharTracadoPontoAPonto(activeTool)
}
