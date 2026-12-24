import { ColorMatrixFilter, Container, Matrix, type Renderer, RenderTexture, Sprite } from 'pixi.js'
import type { MapData } from '../../types/map'
import { TRANSPARENTE } from '../luz/porCima'
import { criarBorrao, penumbraCompila } from '../mapaDePenumbra'
import { type CenaDoAndar, montarCenaDoAndar, type PintoresDoAndar } from './cenaDoAndar'
import { borraoNaPintura, LADO_DO_PEDACO_PX, type PedacoDaPintura, type PlanoDaPintura } from './plano'
import { devolverSobrasDoPool } from './sobrasDoPool'

/**
 * A PINTURA DO ANDAR DE BAIXO (23/12/2026): a cena dele (`cenaDoAndar.ts`) guardada em texturas paradas. O quadro do
 * editor só desenha os sprites delas; a cena, com os desenhistas e a memória deles, é solta assim que acaba.
 *
 * Fora do palco e em fatias: uma camada ou um pedaço por tarefa, com folga entre uma e outra para o quadro do mestre.
 *
 * A cor apagada e o borrão já saem na pintura, uma vez só. Nenhum dos dois passa por um filtro do tamanho do mapa: o Pixi
 * guardaria para sempre as texturas dele (4 de 4096 px num mapa de 200x200, 256 MB).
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
  /** Que parte do mapa, e com que definição: o andar inteiro (`planoDaPintura`) ou o que está à vista (`planoDoDetalhe`). */
  readonly plano: PlanoDaPintura
  /** O borrão, em casas; 0 = Nítido. */
  readonly borrao: number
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

/** "Sem cor viva": o que separa o andar de baixo do que está em edição, junto com o escuro (`pisoDeBaixoNoEditor.ts`). */
const COR_QUE_FICA = 0.55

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

/** Passa cada pedaço da `mesa` para a pintura com a cor apagada. A `mesa` tem lado fixo, e a textura do filtro também. */
function criarPassoDaCor(renderer: Renderer, mesa: RenderTexture) {
  const palco = new Container()
  const folha = new Sprite(mesa)
  const cor = new ColorMatrixFilter({ clipToViewport: false })
  cor.saturate(COR_QUE_FICA - 1)
  folha.filters = [cor]
  palco.addChild(folha)
  return {
    passar: (destino: RenderTexture, x: number, y: number, limpar: boolean): void => {
      folha.position.set(x, y)
      renderer.render({ container: palco, target: destino, clear: limpar, clearColor: TRANSPARENTE })
    },
    destruir: (): void => {
      palco.destroy({ children: true })
      cor.destroy()
    },
  }
}

/** Borra a pintura no lugar, com uma textura de passagem devolvida na hora. Sem o programa do borrão, fica como está. */
function borrar(renderer: Renderer, pintura: RenderTexture, sigma: number): void {
  if (!penumbraCompila(renderer)) return
  const passagem = RenderTexture.create({ width: pintura.width, height: pintura.height, resolution: 1 })
  const borrao = criarBorrao({ render: (pedido) => renderer.render({ ...pedido, clearColor: TRANSPARENTE }) })
  borrao.borrar(pintura, passagem, pintura, sigma)
  borrao.destruir()
  passagem.destroy(true)
}

export function criarPintorDoAndar(pintores: PintoresDoAndar): PintarAndar {
  const transformacao = new Matrix()
  return async ({ mapa, piso, plano, borrao, vale }) => {
    const { escala, origem, pedacos } = plano
    if (pedacos.length === 0) return null
    const nitido = borrao === 0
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
    const passoDaCor = criarPassoDaCor(renderer, mesa)
    const texturas: RenderTexture[] = []
    const soltar = (): void => {
      no.destroy({ children: true })
      for (const textura of texturas) textura.destroy(true)
    }
    const novaTextura = (largura: number, altura: number, x: number, y: number): RenderTexture => {
      // As reduções servem ao zoom afastado: sem elas o nítido cintila.
      const textura = RenderTexture.create({ width: largura, height: altura, resolution: 1, autoGenerateMipmaps: nitido })
      texturas.push(textura)
      const sprite = new Sprite(textura)
      sprite.position.set(origem.x + x / escala, origem.y + y / escala)
      sprite.scale.set(1 / escala)
      no.addChild(sprite)
      return textura
    }
    const guardarPedaco = ({ x, y, largura, altura }: PedacoDaPintura): void => {
      const textura = novaTextura(largura, altura, x, y)
      passoDaCor.passar(textura, 0, 0, true)
      textura.source.updateMipmaps()
    }
    try {
      const completa = await esperarAArte(cena, vale)
      // No Borrado os pedaços vão para uma textura só: borrados um a um, apareceriam as emendas.
      const inteira = nitido ? null : novaTextura(plano.largura, plano.altura, 0, 0)
      for (const pedaco of pedacos) {
        const [minX, minY] = [origem.x + pedaco.x / escala, origem.y + pedaco.y / escala]
        await cena.preparar({ minX, minY, maxX: minX + pedaco.largura / escala, maxY: minY + pedaco.altura / escala })
        if (!(await ceder())) {
          soltar()
          return null
        }
        renderer.render({ container: cena.no, target: mesa, clear: true, clearColor: TRANSPARENTE, transform: transformacao.set(escala, 0, 0, escala, -minX * escala, -minY * escala) })
        if (inteira === null) guardarPedaco(pedaco)
        else passoDaCor.passar(inteira, pedaco.x, pedaco.y, pedaco === pedacos[0])
      }
      if (inteira !== null) borrar(renderer, inteira, borraoNaPintura(borrao, mapa.grid, plano))
      return { no, incompleta: !completa, soltar }
    } catch (erro: unknown) {
      soltar()
      throw erro
    } finally {
      passoDaCor.destruir()
      mesa.destroy(true)
      cena.soltar()
      devolverSobrasDoPool(renderer)
    }
  }
}
