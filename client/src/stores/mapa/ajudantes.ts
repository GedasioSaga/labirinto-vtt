/** Ajudantes puros das ações da store do mapa: o espelho dos grupos, o arrasto do conjunto, as salas aninhadas, o giro, o encaixe na grade, o endireitar e a região sem a chave de água. */
import type { LayerId, MapData, Region, Token } from '../../types/map'
import { avisarCamadaOculta, avisarCamadaTravada } from '../../lib/avisoCamadaTravada'
import { isLayerLocked, isLayerVisible } from '../../lib/layers'
import * as mapFactory from '../../lib/mapFactory'
import { ancestorsDoPiso, subtreeDoPiso } from '../../lib/roomNesting'
import { canInteract } from '../../lib/itemTransform'
import { moveAreaSelection } from '../../lib/areaSelection'
import { gruposDoMapa } from '../../lib/gruposSalvos'
import { planoDeEndireitarSala, regioesDaSelecao } from '../../lib/alinhamento'
import { selectionToAreaSelection, type SelectionSet } from '../../lib/selectionModel'
import { comRamaisDosMovidos } from '../../lib/trilhosNaSelecao'
import { comAGenteNoArrasto } from '../../lib/noChaoDaSelecao'
import { type AndadoNoArrasto } from './acoesDaCena'
import { type MapStoreState } from './estado'

/** Dois valores de dado puro, iguais por conteúdo (na mesma ordem de chaves). */
export function mesmoConteudo(a: unknown, b: unknown): boolean {
  return JSON.stringify(a) === JSON.stringify(b)
}

/** Os grupos de ajuste da cena (os do formato 8, de 22/12/2026, e a atmosfera): um objeto pequeno cada, todos opcionais. */
type AjusteDaCena = 'atmosfera' | 'areasDeRaios' | 'sombras' | 'bordas' | 'coberturas' | 'efeitosNasFichas' | 'visualDasFichas' | 'golpes' | 'avisosDeUso'

/** O mapa com o ajuste trocado (`undefined` = sem a chave). Conteúdo igual devolve o MESMO mapa: o `passoSeMudou` não gasta passo. */
export function comCampoDoMapa<C extends AjusteDaCena>(map: MapData, campo: C, valor: MapData[C]): MapData {
  if (mesmoConteudo(map[campo], valor)) return map
  const novo = { ...map }
  delete novo[campo]
  return valor === undefined ? novo : { ...novo, [campo]: valor }
}

/** O mapa com a ficha trocada. Ficha que não existe ou que `trocar` devolve igual (a mesma referência) = o MESMO mapa. */
export function comFichaTrocada(map: MapData, tokenId: string, trocar: (ficha: Token) => Token): MapData {
  const antes = map.tokens.find((t) => t.id === tokenId)
  if (antes === undefined) return map
  const depois = trocar(antes)
  return depois === antes ? map : { ...map, tokens: map.tokens.map((t) => (t.id === tokenId ? depois : t)) }
}

/**
 * Travada, o que nasce ficaria fora do alcance do Selecionar (e o que sai passaria por cima do cadeado); oculta,
 * invisível. Um aviso por camada que recusa, todos de uma vez, cada um com o botão que libera.
 */
export function camadaRecusa(map: MapData, camadas: readonly LayerId[]): boolean {
  const travadas = camadas.filter((c) => isLayerLocked(map.lockedLayers, c))
  const ocultas = camadas.filter((c) => !isLayerVisible(map.hiddenLayers, c))
  for (const c of travadas) avisarCamadaTravada(c)
  for (const c of ocultas) avisarCamadaOculta(c)
  return travadas.length > 0 || ocultas.length > 0
}

/**
 * GRUPOS SALVOS: `itemGroups[map.id]` é o espelho de `MapData.grupos`, que é
 * quem vai ao arquivo e ao desfazer (`lib/gruposSalvos.ts`). Todo mapa novo
 * passa pelo `set` da store, e é lá que o espelho se acerta: no MESMO mapa,
 * quando a lista mudou (agrupar, colar, Ctrl+Z); em OUTRO mapa, sempre. Todo
 * grupo nasce no próprio mapa (`gravarGrupos`), então o mapa que chega sem o
 * campo não tem grupo — o espelho velho daquele id (a aventura descartada e
 * reaberta na mesma sessão) não ressuscita grupo que não foi salvo.
 */
export function comGruposEspelhados(state: MapStoreState, pedido: Partial<MapStoreState>, map: MapData): Partial<MapStoreState> {
  if (pedido.itemGroups !== undefined) return pedido
  const nadaMudou = map.id === state.map.id
    ? map.grupos === state.map.grupos
    : map.grupos === undefined && state.itemGroups[map.id] === undefined
  if (nadaMudou) return pedido
  return { ...pedido, itemGroups: { ...state.itemGroups, [map.id]: gruposDoMapa(map) } }
}

/**
 * O passo de um ARRASTO do conjunto (`moveSelectionLive`). A peça de chão de
 * BLOCOS anda em célula inteira (`moveBlocos`), e o passo de um quadro do
 * arrasto quase nunca chega a meia célula: somado quadro a quadro, ela nunca
 * sairia do lugar. Com `andado`, ela anda pela diferença do TOTAL do arrasto
 * arredondado à célula dela — acompanha o conjunto e continua na grade.
 * Sem `andado`, ou sem peça de blocos na seleção: o `moveAreaSelection` de sempre.
 * `juntos`: os objetos que andam com a seleção sem estar nela (`emCimaDosEscolhidos`).
 * O ramal ligado ao trilho movido vai com ele (`comRamaisDosMovidos`).
 */
export function moverSelecaoNoArrasto(
  map: MapData,
  selection: SelectionSet,
  dx: number,
  dy: number,
  andado: AndadoNoArrasto | undefined,
  juntos: readonly string[] = [],
): MapData {
  const movido = comASelecaoMovida(map, selection, dx, dy, andado, juntos)
  return comRamaisDosMovidos(andado?.doComeco ?? map, movido, selectionToAreaSelection(selection).trilhos)
}

function comASelecaoMovida(
  map: MapData,
  selection: SelectionSet,
  dx: number,
  dy: number,
  andado: AndadoNoArrasto | undefined,
  juntos: readonly string[],
): MapData {
  const { gente, ...resto } = selectionToAreaSelection(selection)
  // A gente da rua também anda de casa em casa.
  if (andado !== undefined && gente !== undefined) return comAGenteNoArrasto(comASelecaoMovida(map, selection.filter((i) => i.kind !== 'gente'), dx, dy, andado, juntos), gente, andado.antes, andado.depois)
  const escolhidos = gente === undefined ? resto : { ...resto, gente }
  const area = juntos.length === 0 ? escolhidos : { ...escolhidos, props: [...escolhidos.props, ...juntos] }
  const pecas = area.pecasDeChao
  if (andado === undefined || pecas === undefined) return moveAreaSelection(map, area, dx, dy)
  const ehDeBlocos = (id: string): boolean => map.floor.find((p) => p.id === id)?.shape.kind === 'blocos'
  const deBlocos = pecas.filter(ehDeBlocos)
  if (deBlocos.length === 0) return moveAreaSelection(map, area, dx, dy)
  let next = moveAreaSelection(map, { ...area, pecasDeChao: pecas.filter((id) => !ehDeBlocos(id)) }, dx, dy)
  for (const id of deBlocos) {
    const peca = next.floor.find((p) => p.id === id)
    if (peca === undefined || peca.shape.kind !== 'blocos') continue
    const celula = peca.shape.cell
    const passo = (antes: number, depois: number): number => (Math.round(depois / celula) - Math.round(antes / celula)) * celula
    next = mapFactory.moveFloorPiece(next, id, passo(andado.antes.x, andado.depois.x), passo(andado.antes.y, andado.depois.y))
  }
  return next
}

/**
 * Recalcula a mãe (e as arestas que saíram de cima da parede da mãe) de cada
 * Sala movida, redimensionada ou duplicada. `before` é o mapa de antes do
 * gesto; `sources` liga cópia → sala original (Ctrl+D, Alt+arrastar). Sub-sala
 * que andou junto com a mãe da mesma lista fica como está; filhas diretas
 * também passam, porque a mãe redimensionada pode ter se afastado delas.
 */
export function reparentRooms(map: MapData, regionIds: readonly string[], before?: MapData, sources: Readonly<Record<string, string>> = {}): MapData {
  const ids = new Set(regionIds)
  let next = map
  for (const id of ids) {
    if (ancestorsDoPiso(next.regions, id).some((a) => ids.has(a.id))) continue
    next = mapFactory.reparentRoom(next, id, before, sources[id] ?? id)
  }
  const filhaNoPiso = (r: Region): boolean => {
    const mae = ancestorsDoPiso(next.regions, r.id)[0]
    return mae !== undefined && ids.has(mae.id) && !ids.has(r.id)
  }
  for (const child of next.regions.filter(filhaNoPiso)) {
    next = mapFactory.reparentRoom(next, child.id, before)
  }
  return next
}

/**
 * Fecha um giro de Sala. Primeiro a sala de fora — a girada pode ter saído da
 * mãe, ou tirado uma aresta de cima da parede dela, e essa aresta ganha
 * parede. Depois a ordem dos cantos das salas retangulares que ficaram retas:
 * nesta ordem, porque `reparentRoom` compara as arestas de antes e de depois
 * pelo índice, e a reordenação muda o índice. `before` é o mapa de antes do gesto.
 */
export function settleRoomRotation(map: MapData, id: string, before: MapData): MapData {
  const reparented = reparentRooms(map, [id], before)
  return mapFactory.normalizeRectRoomOrder(reparented, subtreeDoPiso(before.regions, id))
}

/**
 * GRADE LEMBRA A ESCOLHA: o mapa que volta pelo Ctrl+Z (ou pelo refazer) fica
 * com os interruptores de grade do mapa de AGORA. A escolha não entra no
 * histórico (`setSnapTarget`), então sem isto desfazer uma parede de antes de
 * ligar a grade a desligaria no arquivo, sem o mestre ter pedido. Mesma escolha
 * (a referência de sempre, ou nenhuma): o MESMO mapa.
 */
export function comEncaixeDe(alvo: MapData, agora: MapData): MapData {
  if (alvo.encaixeNaGrade === agora.encaixeNaGrade) return alvo
  if (agora.encaixeNaGrade !== undefined) return { ...alvo, encaixeNaGrade: agora.encaixeNaGrade }
  const { encaixeNaGrade: _deAntes, ...semEncaixe } = alvo
  return semEncaixe
}

/**
 * ENDIREITAR SALA (17/11/2026, `lib/alinhamento.ts` → `planoDeEndireitarSala`):
 * as salas que a seleção alcança, cada uma pelo plano dela. A retangular gira
 * de volta à reta pelo caminho do campo "Rotação" (`rotateRegion` +
 * `settleRoomRotation`: sub-salas, grade, sala de fora e ordem dos cantos). O
 * polígono troca os cantos um a um por `updateRegionPoint`, que leva junto as
 * paredes presas a cada lado, a porta inclusive. Sala travada fica e é contada.
 * Nada a mudar devolve o MESMO `map`.
 */
export function endireitarSalas(map: MapData, selection: SelectionSet): { map: MapData; alteradas: number; travadas: number } {
  let atual = map
  let alteradas = 0
  let travadas = 0
  for (const { id } of regioesDaSelecao(map, selection)) {
    const regiao = atual.regions.find((r) => r.id === id)
    if (regiao === undefined) continue
    const plano = planoDeEndireitarSala(regiao, atual.grid)
    if (plano === null) continue
    if (!canInteract(regiao)) {
      travadas += 1
      continue
    }
    const antes = atual
    if (plano.tipo === 'giro') {
      const girado = mapFactory.rotateRegion(antes, id, plano.graus)
      atual = girado === antes ? antes : settleRoomRotation(girado, id, antes)
    } else {
      plano.pontos.forEach((ponto, i) => {
        const de = regiao.points[i]
        if (de.x !== ponto.x || de.y !== ponto.y) atual = mapFactory.updateRegionPoint(atual, id, i, ponto.x, ponto.y)
      })
    }
    if (atual !== antes) alteradas += 1
  }
  return { map: atual, alteradas, travadas }
}

/** A região sem a chave "É água": o mesmo formato de antes da chave existir. */
export function semCampoAgua(regiao: Region): Region {
  const { agua: _agua, ...resto } = regiao
  return resto
}


