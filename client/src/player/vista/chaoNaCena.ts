/** O chão na cena do jogador: obstáculos das luzes, máscara da grade, piso, nomes dos lugares e quem está preso na parede (saíram do `PlayerView.tsx`, Fase 3). */
import { Graphics, Texture } from 'pixi.js'
import type { CamadaId, Drawing, MapData, Region, RegionPoint, Wall } from '../../types/map'
import { desenhadoLigado } from '../../lib/estiloDoMapa'
import { formasDoPisoDoChao, type ContextoDoPiso } from '../../pixi/pisoDesenhado'
import { contextoDoJogador } from '../../lib/camadas/doJogador'
import { distribuir } from '../../pixi/pilhaDeCamadas'
import { paredesQueSeguram, presoNaParede } from '../../lib/faixasDaParede'
import { visionSegments, type Segment } from '../../lib/visibility'
import { chaoQueLimita } from '../../lib/offFloor'
import { mapFloorClip } from '../../lib/floorContour'
import { drawMapLines, drawMapMarkers } from '../../pixi/drawMapLines'
import { pecasLisas } from '../../lib/terrenoDoChao'
import type { ConhecidoDoRelevo } from '../../lib/relevo'
import { assinaturaDosLugares, lugaresComNome, lugaresConhecidos } from '../../lib/nomesDosLugares'
import { bordaDoMapa } from '../../regras/bordaDoMapa'
import { paredesVisiveis, planoVisivel } from '../../regras/camadas'
import { pecasDaRocha } from '../../regras/caverna/paredes'
import { lavaAcesa } from '../../regras/luz/lavaQueClareia'
import { pecasDoRelevo } from '../../regras/relevo/dePe'
import { isRasterMode, floorKey, emptyContentKey, sameRefs, contentChanged, rasterizeMap, visibleWalls } from './chaoDoMapa'
import { temImagemDoMestre } from './fundoNaCena'
import type { Scene } from './cena'

/** Os quatro lados do mapa: o clarão da luz da beira para neles, como tudo na tela dela (`regras/bordaDoMapa.ts`). */
function ladosDoMapa(map: MapData): Segment[] {
  const { largura, altura } = bordaDoMapa(map)
  return [
    { x1: 0, y1: 0, x2: largura, y2: 0 },
    { x1: largura, y1: 0, x2: largura, y2: altura },
    { x1: largura, y1: altura, x2: 0, y2: altura },
    { x1: 0, y1: altura, x2: 0, y2: 0 },
  ]
}

/**
 * O que barra a luz (paredes que o jogador enxerga + borda do chão + borda do mapa, onde o mapa acaba), o mesmo
 * para o halo e para o mapa de luz (Luz L4b). Memorizado pela revisão de
 * paredes, chão e camadas: contornar o chão da cena inteira é a parte cara, e
 * a troca de período (que refaz o mapa de luz) não muda nada disso.
 */
export function obstaculosDasLuzes(scene: Pick<Scene, 'revisaoDosObstaculos' | 'obstaculosDasLuzes'>, map: MapData): Segment[] {
  // O chão que LIMITA (`chaoQueLimita`): o mestre trocar o "Fora do Chão" da cena refaz os obstáculos.
  // CONSTRUÇÕES (12/11/2026): a construção que tapa a visão (a que ele recebe) segura a luz; os objetos entram na revisão.
  const revisao = scene.revisaoDosObstaculos.de([map.walls, chaoQueLimita(map), map.hiddenLayers, map.props, map.casasVistas, map.cavernaVista, map.regions, map.width, map.height, map.grid, ...pecasDoRelevo(map)])
  if (scene.obstaculosDasLuzes !== null && scene.obstaculosDasLuzes.revisao === revisao) return scene.obstaculosDasLuzes.segmentos
  const segmentos = [...visionSegments({ ...map, walls: visibleWalls(map) }), ...ladosDoMapa(map)]
  scene.obstaculosDasLuzes = { revisao, segmentos }
  return segmentos
}

/**
 * O que, mudando, refaz o halo e o mapa de luz. O tamanho e a casa entram: a borda do mapa segura a luz (`ladosDoMapa`), e o mapa
 * maior ou menor muda até onde o brilho vai sem tocar em luz nem em parede. A caverna também, com as Salas, que ganham da rocha, o
 * relevo com altura e a lava que clareia.
 */
export function pecasDaLuz(map: MapData): readonly unknown[] {
  return [map.lights, map.walls, chaoQueLimita(map), map.hiddenLayers, map.width, map.height, map.grid, ...pecasDaRocha(map), ...pecasDoRelevo(map), lavaAcesa(map.aguas)]
}

/**
 * A grade vale no mapa inteiro, e não só dentro do piso? No render fiel, e com a imagem do mestre na tela dela (22/12/2026,
 * item 27): o mapa pronto não tem Chão nem sala, e a imagem é o piso. O que ela não conhece segue debaixo da névoa.
 */
export function gradeNoMapaInteiro(scene: Pick<Scene, 'faixaDoFundo'>, map: MapData): boolean {
  return isRasterMode(map) || temImagemDoMestre(scene.faixaDoFundo)
}

/**
 * A máscara da grade (a silhueta do piso) precisa ser refeita? Render fiel:
 * só o tamanho do mapa. Vetorial: paredes, salas e o chão recortado
 * (`lastFloorKey`). Cada parte com o próprio portão (`contentChanged`): o
 * passo que só muda o chão recortado (a visão andou) não serializa paredes
 * nem salas.
 */
export function gridMaskChanged(scene: Scene, map: MapData, walls: readonly Wall[], regions: readonly Region[], raster: boolean): boolean {
  const hidden = map.hiddenLayers
  // As duas antes do `||`: cada portão guarda o que viu, senão a próxima olhada compararia com o velho.
  const wallsChanged = contentChanged(scene.gridMaskWalls, [map.walls, hidden, map.grid], () => JSON.stringify([walls, map.grid]))
  const regionsChanged = contentChanged(scene.gridMaskRegions, [map.regions, hidden], () => JSON.stringify(regions.map((r) => [r.id, r.points])))
  // Só texto e número: comparar item a item já é comparar o conteúdo.
  const frame = raster ? ['raster', map.width * map.grid, map.height * map.grid] : ['piso', scene.lastFloorKey]
  const frameChanged = !sameRefs(scene.gridMaskFrame, frame)
  scene.gridMaskFrame = frame
  return frameChanged || (!raster && (wallsChanged || regionsChanged))
}

/**
 * ESTILO DO MAPA trocado (`lib/estiloDoMapa.ts`): as camadas cujo desenho
 * depende do estilo pintam de novo no próximo `redraw`. As chaves delas não
 * levam o estilo (os renderers o leem na hora), então esquecê-las é o jeito de
 * abrir o portão uma vez. Relevo, texturas e barranco comparam o estilo sozinhos.
 */
/** O piso Desenhado deste mapa, no mesmo cache de pedaços das texturas; `null` = a cena não está no Desenhado. */
export function contextoDoPiso(scene: Scene, map: MapData): ContextoDoPiso | null {
  return desenhadoLigado() ? { cena: map.id, grid: map.grid, cache: scene.texturas.cacheDoChao() } : null
}

export function esquecerChavesDoEstilo(scene: Scene): void {
  scene.lastGridKey = null
  scene.lastFloorKey = null
  scene.lastStairsKey = null
  scene.lastPropsKey = null
  scene.lastWallsKey = null
  scene.lastRoofsKey = null
  scene.lastPortasNoTelhadoKey = null
  scene.lastSelosDasPortasKey = null
}

export function redrawFloor(scene: Scene, map: MapData, comTerreno: boolean): void {
  // CAMADAS (fatia 4b): a linha e o marcador de camada escolhida vão ao nó dela; o nó novo repinta pela assinatura da faixa.
  const nosDasLinhas = scene.pilha.nosDaFaixa('mapLines')
  const key = `${floorKey(map)}|${scene.pilha.assinaturaDa('mapLines')}|${comTerreno ? 't' : 'l'}`
  if (key === scene.lastFloorKey) return
  scene.lastFloorKey = key
  const planta = planoVisivel(map.hiddenLayers)
  const old = scene.raster.texture
  for (const { no } of nosDasLinhas) if (no instanceof Graphics) no.clear()
  if (isRasterMode(map)) {
    scene.floor.clear()
    scene.raster.texture = rasterizeMap(map) ?? Texture.EMPTY
    scene.pisoDoChao.atualizar([], null)
  } else {
    scene.raster.texture = Texture.EMPTY
    // Mesma regra do editor (PixiCanvas redrawShapes): chão na camada 'salas'.
    // Com o terreno ligado, a peça com material sai daqui (vai para o terreno, acima das texturas).
    const chao = planta.salas ? map.floor : []
    scene.floorRenderer.draw(scene.floor, comTerreno ? pecasLisas(chao) : chao, map.floorStyle, mapFloorClip(map))
    // Desenhado: o mesmo contorno e as mesmas camadas de cor, com o piso tingido (igual ao editor).
    const contexto = contextoDoPiso(scene, map)
    scene.pisoDoChao.atualizar(contexto === null ? [] : formasDoPisoDoChao(scene.floorRenderer.polygons(), scene.floorRenderer.camadas(), map.floorStyle.fillColor), contexto)
    const camadas = contextoDoJogador(map)
    const linhas = distribuir(map.lines, nosDasLinhas, (l: MapData['lines'][number]) => camadas.camadaDe('linha', l))
    const marcadores = distribuir(map.markers, nosDasLinhas, (m: MapData['markers'][number]) => camadas.camadaDe('marcador', m))
    nosDasLinhas.forEach(({ no }, i) => {
      if (!(no instanceof Graphics)) return
      if (planta.paredes) drawMapLines(no, linhas[i].itens)
      if (planta.portas) drawMapMarkers(no, marcadores[i].itens)
    })
  }
  if (old !== Texture.EMPTY && old !== scene.raster.texture) old.destroy(true)
}

/**
 * Névoa em 2 camadas. Máscara inversa em vez de `cut()`: `cut` falha com
 * buracos sobrepostos ou saindo do retângulo (Graphics.d.ts), e visões de
 * vários tokens se sobrepõem entre si e com o explorado.
 */
/**
 * NOMES DOS LUGARES do jogador: a lista sai das regiões e dos desenhos DESTE
 * recorte (a mesma assinatura reusa a de antes: cada pacote traz tudo de
 * novo) e passa pelo conhecido, a cada redesenho — o lugar descoberto agora
 * entra com a aparição. `regioes` `null` = chave desligada.
 */
export function redrawNomesDosLugares(
  scene: Scene,
  map: MapData,
  regioes: Region[] | null,
  desenhos: Drawing[],
  hidden: readonly CamadaId[],
  opcoes: { conhecido: ConhecidoDoRelevo; ocultos: readonly (readonly RegionPoint[])[]; animar: boolean },
): void {
  if (regioes === null) {
    scene.lugaresKey = emptyContentKey()
    scene.lugares = []
    scene.nomesDosLugares.atualizar(null)
    return
  }
  if (contentChanged(scene.lugaresKey, [map.regions, map.drawings, hidden], () => assinaturaDosLugares(regioes, desenhos))) {
    scene.lugares = lugaresComNome(regioes, desenhos)
  }
  scene.nomesDosLugares.setCameraScale(scene.camera.scale)
  scene.nomesDosLugares.atualizar({ cena: map.id, lugares: lugaresConhecidos(scene.lugares, opcoes.conhecido, opcoes.ocultos), animar: opcoes.animar })
}

/**
 * OBJETO PRESO NA PAREDE (decisão 20, achado N4): os ids dos móveis do pacote
 * com o centro a até meia espessura + 3 px de uma parede do pacote (nas camadas
 * visíveis), pela régua de `lib/faixasDaParede.ts`. Memorizado pelas duas
 * listas, pelas camadas e pela grade: o passo da ficha e o zoom não refazem.
 */
export function presosNaParede(scene: Scene, map: MapData): ReadonlySet<string> {
  const memo = scene.naParede.presos
  if (memo !== null && memo.props === map.props && memo.walls === map.walls && memo.hidden === map.hiddenLayers && memo.grid === map.grid) return memo.ids
  const paredes = paredesQueSeguram(paredesVisiveis(map.walls, map.hiddenLayers), map.grid)
  const ids = new Set<string>()
  if (paredes.length > 0) {
    for (const prop of map.props) if (presoNaParede(prop, paredes)) ids.add(prop.id)
  }
  scene.naParede.presos = { props: map.props, walls: map.walls, hidden: map.hiddenLayers, grid: map.grid, ids }
  return ids
}
