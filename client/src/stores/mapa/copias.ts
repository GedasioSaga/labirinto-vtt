/** AS CÓPIAS: clonar a seleção (Ctrl+D, Ctrl+V, Alt+arrastar) com nome, cor, grupo, tocha e camada certos, e o que ficou de fora. */
import type { Agua, EstadoDoInterior, GatilhoDoMundo, MapData, Wall, Light, Prop, Region } from '../../types/map'
import type { Selection } from '../../types/tools'
import * as mapFactory from '../../lib/mapFactory'
import { cloneEntity, cloneLightComAFicha, cloneLinkedWalls, cloneProp, cloneRoomDescendants, cloneWall, type CloneableEntity, type Offset } from '../../lib/entityClone'
import { pecasDaPlantaDaCasa } from '../../lib/fabricaDoMapa/salas'
import { comIdsNovos, type IdsTrocados } from '../../lib/idsDaCopia'
import { comOQueMoraNasSalas } from '../../lib/moraNaSala'
import { descendantsDoPiso, subtreeDoPiso } from '../../lib/roomNesting'
import { chaveDoItem, comGrupos, gruposDasCopias, gruposDoMapa } from '../../lib/gruposSalvos'
import { existeNoMapa } from '../../lib/tiposDoEditor'
import { linkBack, travelDestinationOf } from '../../lib/pinTravel'
import { contextoDeCamadas, type ContextoDeCamadas } from '../../lib/camadas/consulta'
import type { CamadaId } from '../../types/map'
import { CAMADA_DO_ABISMO, comAbismos } from '../../lib/abismo'
import { CAMADA_DOS_TRILHOS, comTrilhos } from '../../lib/trilhosNaSelecao'
import { CAMADA_DO_QUE_ESTA_NO_CHAO, comGenteNova, comNoChaoNoPiso, comPlataformaNova, comPocaNova } from '../../lib/noChaoDaSelecao'
import { cabemNoMapa } from '../../regras/ferrovia/ligarTraco'
import { ehGenteDoBairro } from '../../regras/populacao/rua/doBairro'
import { ehRua } from '../../regras/populacao/rua/mancha'
import { barrancoOuVazio, comBarranco } from '../../lib/barranco'
import { objetoDeCopia } from '../../lib/conteudoDoObjeto'
import { pecaDeUsoDeCopia } from '../../regras/pecaDeUsoDeCopia'
import { comAguas } from '../../lib/agua/dados'
import { CAMADA_DA_AGUA, CAMADA_DO_BARRANCO } from '../../lib/terrenoNaSelecao'
import { isStairPin, stairMouth, stairPinOf } from '../../lib/stairTravel'
import { comCurvaNova, pedacosDaParede } from '../../regras/paredeCurva/noMapa'
import { comCarimbos, comCarimbosImportados, ehTipoImportado, TETO_DE_CARIMBOS } from '../../lib/carimbos'
import { type SelectionSet, type SelectionItem } from '../../lib/selectionModel'
import { semAvisoUsado } from '../../regras/avisoDeUso'
import { semMarcas } from './fatiaDaAutomacao'
import { pinoDeCopia } from '../../regras/pinos/mesa'
import { movedRoomIds } from './selecao'
import { nascemNoPiso } from '../../lib/pisos'
import { reparentRooms } from './ajudantes'

/**
 * Onda 3, item 13 — localiza a entidade hoje selecionada e devolve o CLONE
 * pronto (id novo, deslocado por `offset`), tipado de forma que `kind` e
 * `entity` sempre casam entre si. `Selection.id` que não existe mais no mapa
 * (janela de corrida) devolve `null`, sem clonar nada.
 *
 * Switch explícito sobre `selection.kind` (em vez de um `Record` genérico
 * indexado por `selection.kind`) de propósito: um `Record<SelectionKind,
 * () => Entity>` faz o TypeScript perder a correlação entre o `kind` e o tipo
 * do `entity` devolvido — a única saída sem `as`/`!` seria estreitar caso a
 * caso, que é exatamente o que este switch já faz.
 */
export function cloneSelectedEntity(map: MapData, selection: Selection, offset: Offset): CloneableEntity | null {
  switch (selection.kind) {
    case 'wall': {
      const entity = map.walls.find((w) => w.id === selection.id)
      return entity ? cloneEntity({ kind: 'wall', entity }, offset) : null
    }
    case 'light': {
      const entity = map.lights.find((l) => l.id === selection.id)
      return entity ? cloneEntity({ kind: 'light', entity }, offset) : null
    }
    case 'region': {
      const entity = map.regions.find((r) => r.id === selection.id)
      return entity ? cloneEntity({ kind: 'region', entity }, offset) : null
    }
    case 'token': {
      const entity = map.tokens.find((t) => t.id === selection.id)
      return entity ? cloneEntity({ kind: 'token', entity }, offset) : null
    }
    case 'prop': {
      const entity = map.props.find((p) => p.id === selection.id)
      return entity ? cloneEntity({ kind: 'prop', entity }, offset) : null
    }
    case 'stair': {
      const entity = map.stairs.find((s) => s.id === selection.id)
      return entity ? cloneEntity({ kind: 'stair', entity }, offset) : null
    }
    case 'drawing': {
      const entity = map.drawings.find((d) => d.id === selection.id)
      return entity ? cloneEntity({ kind: 'drawing', entity }, offset) : null
    }
    case 'floor': {
      const entity = map.floor.find((p) => p.id === selection.id)
      return entity ? cloneEntity({ kind: 'floor', entity }, offset) : null
    }
    case 'carimbo': {
      const entity = map.carimbos?.find((c) => c.id === selection.id)
      return entity ? cloneEntity({ kind: 'carimbo', entity }, offset) : null
    }
    case 'pin': {
      // O pino da escada anda com a escada: não se copia sozinho.
      const entity = map.pins.find((p) => p.id === selection.id)
      return entity && !isStairPin(entity) ? cloneEntity({ kind: 'pin', entity }, offset) : null
    }
    case 'zone': {
      const entity = map.concealZones.find((z) => z.id === selection.id)
      return entity ? cloneEntity({ kind: 'zone', entity }, offset) : null
    }
    case 'agua': {
      const entity = map.aguas?.find((a) => a.id === selection.id)
      return entity ? cloneEntity({ kind: 'agua', entity }, offset) : null
    }
    case 'barranco': {
      const entity = map.barranco?.riscos.find((r) => r.id === selection.id)
      return entity ? cloneEntity({ kind: 'barranco', entity }, offset) : null
    }
    case 'abismo': {
      const entity = map.abismos?.find((a) => a.id === selection.id)
      return entity ? cloneEntity({ kind: 'abismo', entity }, offset) : null
    }
    case 'trilho': {
      const entity = map.trilhos?.find((t) => t.id === selection.id)
      return entity ? cloneEntity({ kind: 'trilho', entity }, offset) : null
    }
    case 'poca': {
      const entity = map.pocas?.find((p) => p.id === selection.id)
      return entity ? cloneEntity({ kind: 'poca', entity }, offset) : null
    }
    case 'plataforma': {
      const entity = map.plataformas?.find((p) => p.id === selection.id)
      return entity ? cloneEntity({ kind: 'plataforma', entity }, offset) : null
    }
    case 'gente': {
      const entity = map.gente?.find((a) => a.id === selection.id)
      return entity && ehRua(entity) && !ehGenteDoBairro(entity) ? cloneEntity({ kind: 'gente', entity }, offset) : null
    }
  }
}

/**
 * Insere uma entidade já clonada (`cloneSelectedEntity`/`cloneEntity`) no
 * array certo do `map` — despacho puro por `cloned.kind`, reusando os
 * `mapFactory.addXxx` que já existem (mesmos usados por `addWall`/`addToken`/
 * etc. abaixo), então a entidade clonada passa pela MESMA função de inserção
 * que uma entidade nova desenhada na mão passaria.
 */
export function addClonedEntity(map: MapData, cloned: CloneableEntity): MapData {
  switch (cloned.kind) {
    case 'wall': return mapFactory.addWall(map, cloned.entity)
    case 'light': return mapFactory.addLight(map, cloned.entity)
    case 'region': return mapFactory.addRegion(map, cloned.entity)
    case 'token': return mapFactory.addToken(map, cloned.entity)
    case 'prop': return mapFactory.addProp(map, cloned.entity)
    case 'stair': return mapFactory.addStair(map, cloned.entity)
    case 'drawing': return mapFactory.addDrawing(map, cloned.entity)
    case 'floor': return mapFactory.addFloorPiece(map, cloned.entity)
    // Carimbo: a cena cheia (`TETO_DE_CARIMBOS`) não ganha a cópia.
    case 'carimbo': return (map.carimbos?.length ?? 0) >= TETO_DE_CARIMBOS ? map : comCarimbos(map, [...(map.carimbos ?? []), cloned.entity])
    case 'pin': return mapFactory.addPin(map, cloned.entity)
    case 'zone': return mapFactory.addConcealZone(map, cloned.entity)
    case 'agua': return comAguas(map, [...(map.aguas ?? []), cloned.entity])
    case 'barranco': {
      const barranco = barrancoOuVazio(map)
      return comBarranco(map, { ...barranco, riscos: [...barranco.riscos, cloned.entity] })
    }
    case 'abismo': return comAbismos(map, [...(map.abismos ?? []), cloned.entity])
    case 'trilho': {
      const trilhos = [...(map.trilhos ?? []), cloned.entity]
      return cabemNoMapa(trilhos) ? comTrilhos(map, trilhos) : map
    }
    case 'poca': return comPocaNova(map, cloned.entity)
    case 'plataforma': return comPlataformaNova(map, cloned.entity)
    case 'gente': return comGenteNova(map, cloned.entity)
  }
}

export const COPIA_NO_TETO_DE_CARIMBOS_TEXT = 'A cena chegou ao limite de objetos: parte da cópia ficou de fora'

export const ESCADA_COLADA_SEM_LIGACAO_TEXT = 'A escada colada não leva mais ao outro andar. Ligue de novo em "Leva a…"'

/**
 * A camada em que a cópia cairia no mapa de destino. `null`: o tipo não mora
 * em camada (a zona oculta). A água, o risco do Barranco e o abismo moram
 * presos na camada deles, sem camada por item.
 */
export function camadaDoClone(camadas: ContextoDeCamadas, cloned: CloneableEntity): CamadaId | null {
  switch (cloned.kind) {
    case 'wall': return camadas.camadaDe('parede', cloned.entity)
    case 'light': return camadas.camadaDe('luz', cloned.entity)
    case 'region': return camadas.camadaDe('regiao', cloned.entity)
    case 'token': return camadas.camadaDe('ficha', cloned.entity)
    case 'prop': return camadas.camadaDe('objeto', cloned.entity)
    case 'stair': return camadas.camadaDe('escada', cloned.entity)
    case 'drawing': return camadas.camadaDe('desenho', cloned.entity)
    case 'floor': return camadas.camadaDe('peca', cloned.entity)
    case 'carimbo': return camadas.camadaDe('carimbo', cloned.entity)
    case 'pin': return camadas.camadaDe('pino', cloned.entity)
    case 'zone': return null
    case 'agua': return CAMADA_DA_AGUA
    case 'barranco': return CAMADA_DO_BARRANCO
    case 'abismo': return CAMADA_DO_ABISMO
    case 'trilho': return CAMADA_DOS_TRILHOS
    case 'poca':
    case 'plataforma':
    case 'gente': return CAMADA_DO_QUE_ESTA_NO_CHAO
  }
}

/**
 * CARIMBO IMPORTADO colado em OUTRA cena leva a imagem dele: sem a entrada em
 * `carimbosImportados` do destino, o objeto nascia invisível e ainda barrava a
 * passagem (análise de 18/11/2026). A imagem é um `data:` inteiro, então copiar
 * a entrada basta. Tipo da biblioteca, ou entrada que o destino já tem: o mesmo mapa.
 */
export function comImagemDoCarimbo(target: MapData, source: MapData, tipo: string): MapData {
  if (!ehTipoImportado(tipo)) return target
  const doDestino = target.carimbosImportados ?? []
  if (doDestino.some((importado) => importado.id === tipo)) return target
  const importado = source.carimbosImportados?.find((candidato) => candidato.id === tipo)
  return importado === undefined ? target : comCarimbosImportados(target, [...doDestino, importado])
}

/**
 * Liga cada parede e cada sub-sala da Sala copiada à cópia dela, para o grupo
 * acompanhar a cópia (`comGruposDoLote`). Pela ORDEM: `cloneLinkedWalls` e
 * `cloneRoomDescendants` (lib/entityClone.ts) devolvem as cópias na ordem das
 * listas de origem. Contagem que não bate (a regra de lá mudou): não anota
 * nada, e o grupo daquela Sala só não acompanha.
 */
export function anotarCopiasDaSala(
  copiaDe: Map<string, SelectionItem>,
  source: MapData,
  salaId: string,
  paredes: readonly Wall[],
  dentro: { regions: Region[]; walls: Wall[] },
): void {
  const paredesDe = (regionId: string): Wall[] => source.walls.filter((w) => w.regionId === regionId)
  anotarPelaOrdem(copiaDe, 'wall', paredesDe(salaId), paredes)
  const subSalas = descendantsDoPiso(source.regions, salaId)
  anotarPelaOrdem(copiaDe, 'region', subSalas, dentro.regions)
  anotarPelaOrdem(copiaDe, 'wall', subSalas.flatMap((sub) => paredesDe(sub.id)), dentro.walls)
}

function anotarPelaOrdem(copiaDe: Map<string, SelectionItem>, kind: 'wall' | 'region' | 'agua', originais: readonly { id: string }[], copias: readonly { id: string }[]): void {
  if (originais.length !== copias.length) return
  originais.forEach((original, i) => copiaDe.set(chaveDoItem({ kind, id: original.id }), { kind, id: copias[i].id }))
}

/**
 * O DENTRO DA SALA COPIADA entra no mapa: as paredes dela, as sub-salas com as paredes delas, a PLANTA DA CASA
 * ("Dividir em cômodos") e o que mora nela sem estar nela (o chão do balde, a gente, a esteira, a água que sobe:
 * `lib/moraNaSala.ts`). `copiaDe` (original → cópia) ganha a Sala e tudo o que veio com ela. `recorte`: a Sala é a
 * mesma, voltando do Ctrl+X.
 */
export function comODentroDaSala(
  map: MapData,
  source: MapData,
  salaId: string,
  copiaId: string,
  offset: Offset,
  recorte = false,
  copiaDe: Map<string, SelectionItem> = new Map(),
): MapData {
  copiaDe.set(chaveDoItem({ kind: 'region', id: salaId }), { kind: 'region', id: copiaId })
  const dentro = cloneRoomDescendants(source.regions, source.walls, salaId, copiaId, offset)
  const paredes = cloneLinkedWalls(source.walls, salaId, copiaId, offset)
  anotarCopiasDaSala(copiaDe, source, salaId, paredes, dentro)
  const comSalas: MapData = { ...map, regions: [...map.regions, ...dentro.regions], walls: [...map.walls, ...paredes, ...dentro.walls] }
  const novaDe = new Map<string, string>()
  for (const id of subtreeDoPiso(source.regions, salaId)) {
    const nova = copiaDe.get(chaveDoItem({ kind: 'region', id }))
    if (nova !== undefined) novaDe.set(id, nova.id)
  }
  const pronto = comOQueMoraNasSalas(comAPlantaDaCasa(comSalas, source, salaId, offset, novaDe, recorte, copiaDe), source, novaDe, recorte)
  // O lago da "Água sobe" se escolhe no mapa, e pode ser de um grupo: o grupo acha a cópia dele aqui.
  for (const [velha, nova] of novaDe) anotarPelaOrdem(copiaDe, 'agua', aguasDaSala(source, velha), aguasDaSala(pronto, nova))
  return pronto
}

/** Os lagos da "Água sobe" da sala. */
const aguasDaSala = (map: MapData, salaId: string): Agua[] => (map.aguas ?? []).filter((agua) => agua.enchente?.sala === salaId)

/**
 * A PLANTA DA CASA vai inteira com a Sala copiada: a planta, as paredes de dentro, as portas e os móveis dela
 * (`pecasDaPlantaDaCasa`, os mesmos que o apagar tira), com a casa trocada pela da cópia. `cloneWall`, `cloneProp` e
 * `cloneRegion` soltam a marca porque a peça copiada SOZINHA é do dono; a que veio com a casa continua dela: sem a
 * marca, o Ctrl+X e o Ctrl+V devolviam a casa vazia, e arrastar a cópia deixaria o interior para trás. A marca aponta
 * só para a cópia: "Tirar a planta" de uma casa nunca mexe na outra.
 */
function comAPlantaDaCasa(
  map: MapData,
  source: MapData,
  salaId: string,
  offset: Offset,
  novaDe: ReadonlyMap<string, string>,
  recorte: boolean,
  copiaDe: Map<string, SelectionItem>,
): MapData {
  const plantas = new Map<string, NonNullable<Region['planta']>>()
  for (const { id, planta } of source.regions) {
    const copia = novaDe.get(id)
    if (planta !== undefined && copia !== undefined) plantas.set(copia, planta)
  }
  const pecas = pecasDaPlantaDaCasa(source, salaId)
  const walls: Wall[] = []
  for (const wall of source.walls) {
    const chave = chaveDoItem({ kind: 'wall', id: wall.id })
    const casa = wall.planta === undefined ? undefined : novaDe.get(wall.planta.casa)
    if (wall.planta === undefined || casa === undefined || !pecas.paredes.has(wall.id) || copiaDe.has(chave)) continue
    const copia: Wall = { ...cloneWall(wall, offset), planta: { ...wall.planta, casa } }
    copiaDe.set(chave, { kind: 'wall', id: copia.id })
    walls.push(copia)
  }
  const props: Prop[] = []
  for (const prop of source.props) {
    const chave = chaveDoItem({ kind: 'prop', id: prop.id })
    const casa = prop.planta === undefined ? undefined : novaDe.get(prop.planta.casa)
    if (casa === undefined || !pecas.moveis.has(prop.id) || copiaDe.has(chave)) continue
    const mesma: Prop = { ...cloneProp(prop, offset), planta: { ...prop.planta, casa } }
    const copia = recorte ? mesma : pecaDeUsoDeCopia(objetoDeCopia(semTerSidoPuxada(mesma)))
    copiaDe.set(chave, { kind: 'prop', id: copia.id })
    props.push(copia)
  }
  if (plantas.size === 0 && walls.length === 0 && props.length === 0) return map
  return {
    ...map,
    regions: map.regions.map((r) => {
      const planta = plantas.get(r.id)
      return planta === undefined ? r : { ...r, planta }
    }),
    walls: [...map.walls, ...walls],
    props: [...map.props, ...props],
  }
}

/**
 * TOCHA DO LOTE (análise de 18/11/2026). A luz copiada junto com a ficha dela
 * fica presa à CÓPIA da ficha, e a ficha copiada traz a tocha que não estava
 * na seleção — antes a cópia da ficha saía sem luz. `fichaDaLuz`: id da luz
 * copiada → id da ficha ORIGINAL a que a luz de origem estava presa.
 * `luzesNoLote`: ids das luzes de origem que a seleção já copiou.
 */
export function comTochasDoLote(
  map: MapData,
  source: MapData,
  offset: Offset,
  copiaDaFicha: ReadonlyMap<string, string>,
  fichaDaLuz: ReadonlyMap<string, string>,
  luzesNoLote: ReadonlySet<string>,
): MapData {
  if (copiaDaFicha.size === 0) return map
  const novaFicha = (luz: Light): string | undefined => {
    const original = fichaDaLuz.get(luz.id)
    return original === undefined ? undefined : copiaDaFicha.get(original)
  }
  const trazidas = source.lights
    .filter((luz) => luz.attachedTokenId !== undefined && copiaDaFicha.has(luz.attachedTokenId) && !luzesNoLote.has(luz.id))
    .map((luz) => cloneLightComAFicha(luz, offset, copiaDaFicha))
  if (trazidas.length === 0 && !map.lights.some((luz) => novaFicha(luz) !== undefined)) return map
  const presas = map.lights.map((luz) => {
    const ficha = novaFicha(luz)
    return ficha === undefined ? luz : { ...luz, attachedTokenId: ficha }
  })
  return { ...map, lights: [...presas, ...trazidas] }
}

/**
 * O RECORTE COLADO É A MESMA COISA EM OUTRO LUGAR, com id novo: a alavanca que abria a porta dela, o guarda que morava
 * nela e o fogo que a tomava passam a apontar para a colada (`comIdsNovos`). O original que já voltou (Ctrl+Z entre
 * recortar e colar) continua dono do que aponta para ele.
 */
function idsDoRecorte(target: MapData, copiaDe: ReadonlyMap<string, SelectionItem>): IdsTrocados {
  const ids: Partial<Record<SelectionItem['kind'], Map<string, string>>> = {}
  for (const [chave, { kind, id }] of copiaDe) {
    const original = chave.slice(chaveDoItem({ kind, id: '' }).length)
    if (!existeNoMapa(target, kind, original)) (ids[kind] ??= new Map()).set(original, id)
  }
  return ids
}

/**
 * O ESTADO DA SALA RECORTADA (22/12/2026, item 19) volta com ela: sem isto, o "Voltar ao arrumado" sumia e as peças que
 * o estado tirou do mapa se perdiam. O que ele lembra anda junto com a Sala; a peça que ficou no lugar (a Sala foi
 * recortada sem ela) é lembrada onde está, e a que não existe no destino sai da memória. Os ids trocam em `comIdsNovos`.
 */
function comOEstadoDasSalas(map: MapData, target: MapData, source: MapData, offset: Offset, ids: IdsTrocados): MapData {
  const estados = new Map<string, EstadoDoInterior>()
  for (const { id, estadoDoInterior: estado } of source.regions) {
    const colada = ids.region?.get(id)
    if (estado === undefined || colada === undefined) continue
    const veio = (kind: 'prop' | 'carimbo', peca: string): boolean => ids[kind]?.has(peca) === true
    const conhecida = (kind: 'prop' | 'carimbo', peca: string): boolean => veio(kind, peca) || existeNoMapa(target, kind, peca)
    const andou = (peca: Prop): Prop => ({ ...peca, x: peca.x + offset.dx, y: peca.y + offset.dy })
    estados.set(colada, {
      ...estado,
      mexidas: estado.mexidas.filter((peca) => conhecida('prop', peca.id)).map((peca) => (veio('prop', peca.id) ? andou(peca) : peca)),
      tiradas: estado.tiradas.map(andou),
      postas: estado.postas.filter((posta) => conhecida(posta.kind, posta.id)),
    })
  }
  if (estados.size === 0) return map
  return {
    ...map,
    regions: map.regions.map((r) => {
      const estadoDoInterior = estados.get(r.id)
      return estadoDoInterior === undefined ? r : { ...r, estadoDoInterior }
    }),
  }
}

/** Os grupos das cópias do lote entram no mapa de destino, no mesmo passo do desfazer (`gruposDasCopias`). */
export function comGruposDoLote(map: MapData, source: MapData, copiaDe: ReadonlyMap<string, SelectionItem>): MapData {
  const daOrigem = gruposDoMapa(source)
  if (daOrigem.length === 0 || copiaDe.size < 2) return map
  const novos = gruposDasCopias(daOrigem, copiaDe, (membro) => existeNoMapa(source, membro.kind, membro.id), () => `grupo_${crypto.randomUUID()}`)
  return novos.length === 0 ? map : comGrupos(map, [...gruposDoMapa(map), ...novos])
}

/** O que o lote de cópias deixou de fora, para quem chamou avisar o mestre. */
export interface FicouDeFora {
  /** Camadas travadas que seguraram algum item (o aviso traz o "Destravar"). */
  readonly travadas: readonly CamadaId[]
  /** Camadas ocultas do mestre que seguraram algum item (o aviso traz o "Mostrar"). */
  readonly ocultas: readonly CamadaId[]
  /** A cena cheia (`TETO_DE_CARIMBOS`) recusou algum carimbo. */
  readonly tetoDeCarimbos: boolean
  /** Escadas recortadas que tinham ligação com outro andar e voltaram sem ela (coladas em outra cena). */
  readonly escadasSemLigacao: number
}

export interface LoteDeCopias extends FicouDeFora {
  map: MapData
  items: SelectionItem[]
}

/** Deslocamento em múltiplos da grade: a cópia colada fica alinhada como o original. */
export function snapOffsetToGrid(delta: number, grid: number): number {
  return grid > 0 ? Math.round(delta / grid) * grid : delta
}

/**
 * Clona os itens `selection` de `source` para dentro de `target`, deslocados
 * por `offset`. Mesma regra do Ctrl+D: Sala leva paredes, sub-salas e a planta da casa; parede
 * de Sala também selecionada e sub-sala de Sala selecionada não se copiam de
 * novo; cópia que caiu dentro de outra Sala vira filha dela. `source` e
 * `target` são o MESMO mapa no Ctrl+D e podem ser mapas diferentes no Ctrl+V
 * (outra cena, outro mapa). `recorte`: o lote é a volta do que foi recortado
 * (Ctrl+X e a primeira colagem), não uma cópia — a Sala mantém o nome do
 * original e a escada ligada a outro andar volta ligada. `piso`: o piso em
 * edição, onde as cópias nascem.
 *
 * O LOTE É UM SÓ (análise de 18/11/2026): os ids trocam DENTRO dele. A tocha
 * copiada com a ficha fica presa à cópia da ficha (`comTochasDoLote`), o grupo
 * copiado inteiro vira grupo das cópias (`comGruposDoLote`), o carimbo
 * importado leva a imagem (`comImagemDoCarimbo`). E a cópia respeita o
 * destino: camada travada ou oculta do mestre não recebe item (ele nasceria
 * num lugar que o clique não alcança, já selecionado), e a cena cheia de
 * carimbos não ganha id fantasma na seleção. O que ficou de fora volta em
 * `FicouDeFora`, para quem chamou avisar.
 */
export function cloneSelectionInto(
  target: MapData,
  source: MapData,
  selection: SelectionSet,
  offset: Offset,
  recorte: boolean,
  piso: number,
): LoteDeCopias {
  const items: SelectionItem[] = []
  // Cópia de Sala → Sala original, para a cópia herdar as arestas que estavam sobre a mãe.
  const sources: Record<string, string> = {}
  const selectedRegionIds = new Set(selection.filter((item) => item.kind === 'region').map((item) => item.id))
  // Sala selecionada leva as sub-salas: elas e as paredes delas não se copiam de novo.
  const coveredRegionIds = new Set<string>()
  for (const id of selectedRegionIds) {
    for (const d of descendantsDoPiso(source.regions, id)) coveredRegionIds.add(d.id)
  }
  // As peças da planta da casa escolhida e o lago da "Água sobe" vêm com a sala (`comODentroDaSala`): o que o laço também
  // pegou não se copia de novo.
  const vemComASala = new Set<string>()
  for (const id of selectedRegionIds) {
    const pecas = pecasDaPlantaDaCasa(source, id)
    for (const parede of pecas.paredes) vemComASala.add(chaveDoItem({ kind: 'wall', id: parede }))
    for (const movel of pecas.moveis) vemComASala.add(chaveDoItem({ kind: 'prop', id: movel }))
  }
  for (const id of [...selectedRegionIds, ...coveredRegionIds]) {
    for (const agua of aguasDaSala(source, id)) vemComASala.add(chaveDoItem({ kind: 'agua', id: agua.id }))
  }
  // A Sala copiada leva a zona, e a feira e a festa põem nela as peças delas: as da original, copiadas juntas, sobrariam quando o evento desligasse.
  const dosEventos = [...(source.bancasDaFeira ?? []), ...(source.festaNoMapa ?? []).map(({ sala, pecas }) => ({ sala, ids: pecas.map((peca) => peca.id) }))]
  for (const { sala, ids } of recorte ? [] : dosEventos) {
    if (!selectedRegionIds.has(sala) && !coveredRegionIds.has(sala)) continue
    for (const banca of ids) vemComASala.add(chaveDoItem({ kind: 'prop', id: banca }))
  }
  const camadas = contextoDeCamadas(target)
  const travadas = new Set<CamadaId>()
  const ocultas = new Set<CamadaId>()
  let tetoDeCarimbos = false
  let escadasSemLigacao = 0
  // Original → cópia de tudo o que o lote copiou, as paredes e as sub-salas que vêm com a Sala inclusive.
  const copiaDe = new Map<string, SelectionItem>()
  const copiaDaFicha = new Map<string, string>()
  const fichaDaLuz = new Map<string, string>()
  const luzesNoLote = new Set<string>()
  let next = target
  for (const item of selection) {
    if (item.kind === 'region' && coveredRegionIds.has(item.id)) continue
    // Parede de uma Sala que também está selecionada já vem junto com a Sala.
    const wallRegionId = item.kind === 'wall' ? source.walls.find((w) => w.id === item.id)?.regionId ?? '' : ''
    if (item.kind === 'wall' && (selectedRegionIds.has(wallRegionId) || coveredRegionIds.has(wallRegionId))) continue
    if (vemComASala.has(chaveDoItem(item))) continue
    const cloned = cloneSelectedEntity(source, item, offset)
    if (!cloned) continue
    // CADEADO E OLHO DA CAMADA DE DESTINO: o que cairia em camada travada ou oculta fica de fora.
    const camada = camadaDoClone(camadas, cloned)
    if (camada !== null && camadas.travada(camada)) {
      travadas.add(camadas.camadaQueManda(camada))
      continue
    }
    if (camada !== null && !camadas.mestreVe(camada)) {
      ocultas.add(camadas.camadaQueManda(camada))
      continue
    }
    if (cloned.kind === 'carimbo') {
      // A cena cheia não ganha a cópia — e o id que não entrou não vai para a seleção.
      if ((next.carimbos?.length ?? 0) >= TETO_DE_CARIMBOS) {
        tetoDeCarimbos = true
        continue
      }
      next = comImagemDoCarimbo(next, source, cloned.entity.tipo)
    }
    const named = recorte ? withSourceRoomName(cloned, source, item.id) : comoNuncaPuxado(comNomeNumerado(cloned, next))
    next = addClonedEntity(next, withoutMissingParent(withSourceFloorColor(named, source, next), next))
    copiaDe.set(chaveDoItem(item), { kind: cloned.kind, id: cloned.entity.id })
    if (cloned.kind === 'wall') next = comACurvaInteira(next, source, item.id, cloned.entity.id, offset)
    if (cloned.kind === 'region') {
      sources[cloned.entity.id] = item.id
      next = comODentroDaSala(next, source, item.id, cloned.entity.id, offset, recorte, copiaDe)
    }
    if (cloned.kind === 'token') copiaDaFicha.set(item.id, cloned.entity.id)
    if (cloned.kind === 'light') {
      luzesNoLote.add(item.id)
      const fichaOriginal = source.lights.find((l) => l.id === item.id)?.attachedTokenId
      if (fichaOriginal !== undefined) fichaDaLuz.set(cloned.entity.id, fichaOriginal)
    }
    if (cloned.kind === 'stair' && recorte) {
      // ESCADA QUE LEVA A OUTRO ANDAR: recortar apaga o pino invisível dela e o
      // guardião da mão dupla desliga o par (`removeStair`). A escada que volta
      // à MESMA cena volta com o pino (id novo, na boca dela, o mesmo destino),
      // e o guardião religa o par do outro andar. Em outra cena, ou com a
      // original já de volta pelo Ctrl+Z, ela chega sem ligação — e o mestre ouve.
      const pino = stairPinOf(source, item.id)
      const destino = pino === undefined ? null : travelDestinationOf(pino)
      if (pino !== undefined && destino !== null) {
        const boca = stairMouth(cloned.entity)
        if (boca !== null && source.id === target.id && !target.stairs.some((s) => s.id === item.id)) {
          const novoPino = crypto.randomUUID()
          next = mapFactory.addPin(next, { ...pino, id: novoPino, escadaId: cloned.entity.id, x: boca.x, y: boca.y })
          // Par NESTA MESMA cena: o guardião só religa par de outra cena
          // (`syncTravelLinks`), e o recorte já desligou este. A volta é gravada
          // aqui, no mesmo passo do desfazer. Par de outra cena: `linkBack` não acha o id e não muda nada.
          // Par que já foi religado a outro pino (`displaced`) fica com a ligação nova.
          const religado = linkBack(next, destino.pinId, { sceneId: destino.sceneId, pinId: novoPino })
          if (religado.displaced === null) next = religado.map
        } else {
          escadasSemLigacao += 1
        }
      }
    }
    items.push({ kind: cloned.kind, id: cloned.entity.id })
  }
  next = comTochasDoLote(next, source, offset, copiaDaFicha, fichaDaLuz, luzesNoLote)
  next = comGruposDoLote(next, source, copiaDe)
  if (recorte) {
    const ids = idsDoRecorte(target, copiaDe)
    next = comIdsNovos(comOEstadoDasSalas(next, target, source, offset, ids), ids)
  }
  // O piso vem ANTES da sala de fora: a cópia do térreo colada no 1º piso é filha de quem está lá, não da casa de baixo.
  next = comNoChaoNoPiso(target, nascemNoPiso(target, next, piso), piso)
  // Cópia de sub-sala que caiu fora da mãe vira sala de topo (ou filha de onde caiu).
  return {
    map: reparentRooms(next, movedRoomIds(next, items), source, sources),
    items,
    travadas: [...travadas],
    ocultas: [...ocultas],
    tetoDeCarimbos,
    escadasSemLigacao,
  }
}

/** A cópia de um pedaço de PAREDE CURVA traz a curva inteira, com as portas dela, como outra curva. Parede reta, e porta sozinha: o mesmo mapa. */
export function comACurvaInteira(next: MapData, source: MapData, originalId: string, copiaId: string, offset: Offset): MapData {
  const original = source.walls.find((w) => w.id === originalId)
  const copia = next.walls.find((w) => w.id === copiaId)
  if (original?.curva === undefined || copia === undefined) return next
  if (original.door !== null) {
    const { curva: _curva, ...reta } = copia
    return { ...next, walls: next.walls.map((w) => (w.id === copiaId ? reta : w)) }
  }
  const pedacos = comCurvaNova(pedacosDaParede(source.walls, originalId).map((w) => (w.id === originalId ? copia : cloneWall(w, offset))))
  return { ...next, walls: next.walls.flatMap((w) => (w.id === copiaId ? pedacos : [w])) }
}

/**
 * A CÓPIA DO ACIONÁVEL (a alavanca, a válvula, o pino Alavanca) nasce sem ter sido puxada (`semMarcas`, a mesma regra do
 * "Colar ligação"): com as marcas do original, o "uma vez só" já nascia gasto e o toque do jogador não fazia nada, e o
 * aviso de que dá para usar já nascia sumido. O cofre e o baú nascem fechados, sem os erros da senha (`objetoDeCopia`).
 * O quadro de investigação nasce todo escondido, e o extintor, cheio (`pecaDeUsoDeCopia`).
 * A peça recortada não passa por aqui: é a mesma, e continua como estava.
 */
export function comoNuncaPuxado(cloned: CloneableEntity): CloneableEntity {
  if (cloned.kind === 'prop') return { kind: 'prop', entity: pecaDeUsoDeCopia(objetoDeCopia(semTerSidoPuxada(cloned.entity))) }
  if (cloned.kind === 'pin') return { kind: 'pin', entity: pinoDeCopia(semTerSidoPuxada(cloned.entity)) }
  return cloned
}

/**
 * A peça sem as marcas da puxada: as da lista, as da ligação antiga ("Muda o mundo") e a do aviso já usado (que a alavanca
 * de porta ou de água tem mesmo sem lista nenhuma).
 */
function semTerSidoPuxada<T extends Pick<Prop, 'automacao' | 'mudaOMundo' | 'avisoUsado'>>(comMarca: T): T {
  const peca = semAvisoUsado(comMarca)
  const { automacao, mudaOMundo } = peca
  if (automacao === undefined && mudaOMundo === undefined) return peca
  return { ...peca, ...(automacao === undefined ? {} : { automacao: semMarcas(automacao) }), ...(mudaOMundo === undefined ? {} : { mudaOMundo: semUso(mudaOMundo) }) }
}

function semUso({ antes: _antes, usado: _usado, ...ligacao }: GatilhoDoMundo): GatilhoDoMundo {
  return ligacao
}

/** O número no fim do nome do token ("Marinheiro 3"), que a cópia troca pelo próximo livre. */
export const NUMERO_NO_FIM_DO_NOME = /\s+\d+$/

/**
 * A cópia do token ganha número: "Marinheiro" vira "Marinheiro 2", depois
 * "Marinheiro 3" (o primeiro que nenhum token de `next` usa). Antes todas as
 * cópias saíam com o mesmo nome, e na lista não dava para saber qual era qual.
 */
export function comNomeNumerado(cloned: CloneableEntity, next: MapData): CloneableEntity {
  if (cloned.kind !== 'token') return cloned
  const base = cloned.entity.name.replace(NUMERO_NO_FIM_DO_NOME, '').trim()
  if (base === '') return cloned
  const usados = new Set(next.tokens.map((token) => token.name.trim()))
  let numero = 2
  while (usados.has(`${base} ${numero}`)) numero += 1
  return { kind: 'token', entity: { ...cloned.entity, name: `${base} ${numero}` } }
}

/** A Sala clonada volta ao nome do original (sem o "(cópia)" de `cloneRegion`). */
export function withSourceRoomName(cloned: CloneableEntity, source: MapData, sourceId: string): CloneableEntity {
  if (cloned.kind !== 'region' || cloned.entity.room === undefined) return cloned
  const original = source.regions.find((r) => r.id === sourceId)?.room
  if (original === undefined) return cloned
  return { kind: 'region', entity: { ...cloned.entity, room: { ...cloned.entity.room, name: original.name } } }
}

/**
 * Pedaço de chão sem cor própria pinta com a cor do chão do MAPA
 * (`floorStyle.fillColor`, ver drawFloor). Colado numa cena de chão de outra
 * cor, ele trocaria de cor sozinho — então leva a cor de onde veio. Buraco
 * (`subtract`) não pinta nada e fica como está. No MESMO mapa não fixa nada:
 * `source` é o mapa da hora do Ctrl+C, e a cor do chão trocada depois vale
 * para o pedaço colado como vale para o resto do chão.
 */
export function withSourceFloorColor(cloned: CloneableEntity, source: MapData, target: MapData): CloneableEntity {
  if (source.id === target.id) return cloned
  if (cloned.kind !== 'floor' || cloned.entity.op !== 'add' || cloned.entity.fillColor !== undefined) return cloned
  const color = source.floorStyle.fillColor
  if (color === target.floorStyle.fillColor) return cloned
  return { kind: 'floor', entity: { ...cloned.entity, fillColor: color } }
}

/**
 * Sub-sala colada em outro mapa: a mãe ficou no mapa de origem, e o
 * `parentId` apontaria para um id que não existe aqui (`reparentRoom` só
 * troca a mãe quando acha outra; sem mãe nova, o id órfão ficava).
 */
export function withoutMissingParent(cloned: CloneableEntity, target: MapData): CloneableEntity {
  if (cloned.kind !== 'region' || cloned.entity.parentId === undefined) return cloned
  const parentId = cloned.entity.parentId
  if (target.regions.some((r) => r.id === parentId)) return cloned
  const { parentId: _orphan, ...entity } = cloned.entity
  return { kind: 'region', entity }
}


