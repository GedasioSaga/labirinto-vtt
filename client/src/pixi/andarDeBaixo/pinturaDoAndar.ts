import { Container, Matrix, RenderTexture, Sprite } from 'pixi.js'
import type { MapData } from '../../types/map'
import { type CenaDoAndar, montarCenaDoAndar, type PintoresDoAndar } from './cenaDoAndar'
import { LADO_DO_PEDACO_PX, planoDaPintura } from './plano'

/**
 * A PINTURA DO ANDAR DE BAIXO (23/12/2026): a cena dele (`cenaDoAndar.ts`) guardada em texturas paradas. O quadro do
 * editor só desenha os sprites delas; a cena, com os desenhistas e a memória deles, é solta assim que acaba.
 *
 * Fora do palco e em fatias: uma camada ou um pedaço por tarefa, com folga entre uma e outra para o quadro do mestre.
 */
export interface PinturaDoAndar {
  /** Os pedaços lado a lado, em px do mundo. */
  readonly no: Container
  /** Alguma arte não chegou a tempo (máquina ocupada, imagem lenta): vale pintar de novo daqui a pouco. */
  readonly incompleta: boolean
  soltar: () => void
}

export interface PedidoDePintura {
  /** O mapa recortado no `piso` (`mapaDoPiso`). */
  readonly mapa: MapData
  readonly piso: number
  readonly nitido: boolean
  /** Ainda interessa? Perguntado entre as fatias. */
  readonly vale: () => boolean
}

/** `null` = deixou de interessar no meio, ou não há o que pintar. */
export type PintarAndar = (pedido: PedidoDePintura) => Promise<PinturaDoAndar | null>

/** A folga entre as fatias: um quadro do editor cabe nela. */
const FOLGA_ENTRE_FATIAS_MS = 8
/** Móveis, imagens e água chegam sozinhos (worker, disco): quanto se espera por eles e de quanto em quanto se olha. */
const ESPERA_DA_ARTE_MS = 6000
const PASSO_DA_ESPERA_MS = 60
/** Duas olhadas seguidas sem nada na fila: a arte que chega pode pedir outra. */
const OLHADAS_QUIETAS = 2

const esperar = (ms: number): Promise<void> => new Promise((resolver) => setTimeout(resolver, ms))

async function esperarAArte(cena: CenaDoAndar, vale: () => boolean): Promise<boolean> {
  const limite = performance.now() + ESPERA_DA_ARTE_MS
  let quietas = 0
  while (quietas < OLHADAS_QUIETAS && vale()) {
    if (performance.now() > limite) return false
    await esperar(PASSO_DA_ESPERA_MS)
    quietas = cena.esperando() ? 0 : quietas + 1
  }
  return true
}

export function criarPintorDoAndar(pintores: PintoresDoAndar): PintarAndar {
  const transformacao = new Matrix()
  return async ({ mapa, piso, nitido, vale }) => {
    const { escala, pedacos } = planoDaPintura(mapa, nitido)
    if (pedacos.length === 0) return null
    const ceder = async (): Promise<boolean> => {
      await esperar(FOLGA_ENTRE_FATIAS_MS)
      return vale()
    }
    const cena = await montarCenaDoAndar(pintores, mapa, { piso, nitido, escala, ceder })
    if (cena === null) return null
    const { renderer } = pintores
    const no = new Container()
    no.label = 'pintura-do-andar-de-baixo'
    // Um alvo só para desenhar, e cada pedaço copiado dele: a suavização das bordas custa mais 5 vezes a textura, e não
    // pode ficar guardada em cada pedaço.
    const mesa = RenderTexture.create({ width: LADO_DO_PEDACO_PX, height: LADO_DO_PEDACO_PX, resolution: 1, antialias: renderer.view.antialias })
    const texturas: RenderTexture[] = []
    const soltar = (): void => {
      no.destroy({ children: true })
      for (const textura of texturas) textura.destroy(true)
    }
    try {
      const completa = await esperarAArte(cena, vale)
      for (const { x, y, largura, altura } of pedacos) {
        await cena.preparar({ minX: x / escala, minY: y / escala, maxX: (x + largura) / escala, maxY: (y + altura) / escala })
        if (!(await ceder())) {
          soltar()
          return null
        }
        renderer.render({ container: cena.no, target: mesa, clear: true, clearColor: [0, 0, 0, 0], transform: transformacao.set(escala, 0, 0, escala, -x, -y) })
        // As reduções servem ao zoom afastado: sem elas o nítido cintila.
        const textura = RenderTexture.create({ width: largura, height: altura, resolution: 1, autoGenerateMipmaps: nitido })
        texturas.push(textura)
        renderer.renderTarget.copyToTexture(mesa, textura, { x: 0, y: 0 }, { width: largura, height: altura }, { x: 0, y: 0 })
        if (nitido) textura.source.updateMipmaps()
        const sprite = new Sprite(textura)
        sprite.position.set(x / escala, y / escala)
        sprite.scale.set(1 / escala)
        no.addChild(sprite)
      }
      return { no, incompleta: !completa, soltar }
    } catch (erro: unknown) {
      soltar()
      throw erro
    } finally {
      mesa.destroy(true)
      cena.soltar()
    }
  }
}
