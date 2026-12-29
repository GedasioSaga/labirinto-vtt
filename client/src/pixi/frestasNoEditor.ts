import { Graphics } from 'pixi.js'
import { screenPxToWorld } from '../lib/smartGuides'
import { useMapStore } from '../stores/mapStore'
import { useRevisaoDasFrestas } from '../stores/revisaoDasFrestas'
import type { PontaQueCresce } from '../lib/encostarParede'
import type { RegionPoint } from '../types/map'
import { FRESTA_COLOR, FRESTA_PARADA_COLOR } from './constants'

/** Tudo em px de TELA: a mesma leitura em qualquer zoom, como as paredes tortas. */
const RAIO_DO_ANEL_PX = 10
const TRACO_PX = 2
/** A fresta em que o mestre está. */
const TRACO_DA_VEZ_PX = 4
/** O contorno escuro que separa a marca do chão claro. */
const SOBRA_DO_CONTORNO_PX = 2
const CONTORNO = 0x101214
const CONTORNO_ALPHA = 0.65

/** Uma marca: o anel no encontro e o pedacinho que cada parede cresce. */
interface Marca {
  onde: RegionPoint
  pontas: readonly PontaQueCresce[]
}

function desenharMarcas(graphics: Graphics, marcas: readonly Marca[], cor: number, tracoPx: number, escala: number): void {
  if (marcas.length === 0) return
  const raio = screenPxToWorld(RAIO_DO_ANEL_PX, escala)
  const passar = (): void => {
    for (const { onde, pontas } of marcas) {
      for (const { de, ate } of pontas) graphics.moveTo(de.x, de.y).lineTo(ate.x, ate.y)
      // `moveTo` na borda do círculo: sem ele o traço ligaria um anel ao seguinte.
      graphics.moveTo(onde.x + raio, onde.y).circle(onde.x, onde.y, raio)
    }
  }
  passar()
  graphics.stroke({ width: screenPxToWorld(tracoPx + SOBRA_DO_CONTORNO_PX, escala), color: CONTORNO, alpha: CONTORNO_ALPHA, cap: 'round' })
  passar()
  graphics.stroke({ width: screenPxToWorld(tracoPx, escala), color: cor, cap: 'round' })
}

/**
 * AS FRESTAS NO EDITOR DO MESTRE (28/12/2026): onde o botão "Fechar as frestas deste mapa" achou vão, no piso em edição. Ciano = vai
 * fechar, com a da vez mais grossa; cinza = pulada, ou o vão que fica como está. Assina as stores sozinha e para quando a pilha do
 * editor a destrói. Mora no contêiner dos rótulos de medida: fora da imagem exportada e do jogador.
 */
export function criarFrestasNoEditor(): Graphics {
  const graphics = new Graphics()
  graphics.label = 'frestasDoMapa'
  graphics.eventMode = 'none'

  const redesenhar = (): void => {
    graphics.clear()
    const { achado, atual, puladas } = useRevisaoDasFrestas.getState()
    if (achado === null) return
    const { pisoAtivo, camera } = useMapStore.getState()
    const doPiso = achado.frestas.filter((f) => f.piso === pisoAtivo)
    const daVez = achado.frestas[atual]
    const ficam: Marca[] = achado.ficam.filter((f) => f.piso === pisoAtivo).map((f) => ({ onde: f.onde, pontas: [] }))
    desenharMarcas(graphics, [...ficam, ...doPiso.filter((f) => f !== daVez && puladas.has(f.id))], FRESTA_PARADA_COLOR, TRACO_PX, camera.scale)
    desenharMarcas(graphics, doPiso.filter((f) => f !== daVez && !puladas.has(f.id)), FRESTA_COLOR, TRACO_PX, camera.scale)
    if (daVez === undefined || daVez.piso !== pisoAtivo) return
    desenharMarcas(graphics, [daVez], puladas.has(daVez.id) ? FRESTA_PARADA_COLOR : FRESTA_COLOR, TRACO_DA_VEZ_PX, camera.scale)
  }

  redesenhar()
  const pararDaRevisao = useRevisaoDasFrestas.subscribe(redesenhar)
  const pararDoMapa = useMapStore.subscribe((s, antes) => {
    if (s.pisoAtivo !== antes.pisoAtivo || s.camera.scale !== antes.camera.scale) redesenhar()
  })
  graphics.on('destroyed', () => {
    pararDaRevisao()
    pararDoMapa()
  })
  return graphics
}
