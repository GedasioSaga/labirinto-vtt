/**
 * O CLARO DAS LUZES ANIMADAS (22/12/2026, item 12), no mapa de luz e no halo do dia: a malha do polígono da luz fica
 * pronta uma vez (a parede e o cone já recortam nela), e a cada passo só a TEXTURA anda por cima, girada, esticada ou
 * deslocada (`QuadroDaAnimacao`, de `regras/luz/animacoes.ts`). Nenhum triângulo é refeito para animar.
 *
 * As quatro animações de antes seguem no caminho delas: o claro parado, só a opacidade muda.
 */
import { Container, Matrix, Mesh, MeshGeometry, type BLEND_MODES, type Texture } from 'pixi.js'
import type { FormaDaLuz } from '../../types/mapa/luzViva'
import type { RegionPoint } from '../../types/map'
import type { QuadroDaAnimacao } from '../../regras/luz/animacoes'
import { camadasDoDesenho, claroDaFigura, type FiguraDoDesenho } from '../../regras/luz/desenhosDaLuz'
import { areaDaLuz } from '../../regras/luz/formaDaLuz'
import { matrizRedonda, texturaPintada } from './quedas'
import { comRealce, tomaODaTinta } from './realce'

/** Lado da textura do desenho: o facho é fino junto da lâmpada. */
const LADO_DO_DESENHO = 192
const EM_GRAUS = 180 / Math.PI
/** O desenho some na beira do cone em tantos degraus: o cone inteiro e outros mais fechados, um por cima do outro. */
const DEGRAUS_DA_BEIRA = 7
const MAIS_FECHADO = 0.45

export interface TexturasDosDesenhos {
  /** A textura desta figura com este realce (0 a 1). */
  de(figura: FiguraDoDesenho, realce: number): Texture
  destruir(): void
}

/** Uma textura por figura, a da força de realce de agora: o deslizante do mestre troca as que estão em uso. */
export function criarTexturasDosDesenhos(): TexturasDosDesenhos {
  const prontas = new Map<FiguraDoDesenho, { textura: Texture; realce: number }>()
  return {
    de(figura, realce) {
      const guardada = prontas.get(figura)
      if (guardada !== undefined && guardada.realce === realce) return guardada.textura
      const textura = texturaPintada((t, dx, dy) => {
        const claro = comRealce(claroDaFigura(figura, t, Math.atan2(dy, dx)), realce)
        return [claro, realce > 0 ? tomaODaTinta(claro, realce) : claro]
      }, LADO_DO_DESENHO)
      guardada?.textura.destroy(true)
      prontas.set(figura, { textura, realce })
      return textura
    },
    destruir() {
      for (const { textura } of prontas.values()) textura.destroy(true)
      prontas.clear()
    },
  }
}

/** A luz que o claro vivo desenha: a do mapa de luz (`LuzNoMapa`) ou a do halo do dia. */
export interface LuzAnimada {
  x: number
  y: number
  raio: number
  poligono: RegionPoint[]
  forma?: FormaDaLuz
  poligonoInteiro?: RegionPoint[]
}

/** Como este claro é pintado: muda entre o mapa de luz (com e sem realce) e o halo do dia. */
export interface PinturaDoClaro {
  /** O claro por igual: a queda desta luz com o centro e o raio de agora, já no lugar. */
  queda(x: number, y: number, raio: number): { texture: Texture; matrix: Matrix }
  desenho(figura: FiguraDoDesenho): Texture
  /** A cor da luz como ela entra no desenho (mais viva com o realce). */
  cor(cor: number): number
  mistura: BLEND_MODES
  /** A queda que entra em `multiply` por baixo do claro (o filtro da cor do mapa de luz). Ausente = sem filtro. */
  filtro?: { queda(x: number, y: number, raio: number): { texture: Texture; matrix: Matrix }; opacidade: number }
}

/** Uma malha com a textura solta por cima dela. */
interface Folha {
  readonly malha: Mesh
  deitar(texture: Texture, matrix: Matrix): void
  destruir(): void
}

const paraATextura = new Matrix()

/** O leque de cada polígono em volta da luz: ela vê todos os cantos dele, então ele cabe em triângulos com a ponta nela. */
function criarFolha(luz: Pick<LuzAnimada, 'x' | 'y'>, poligonos: readonly (readonly RegionPoint[])[], mistura: BLEND_MODES): Folha {
  const pontos: number[] = []
  const indices: number[] = []
  for (const poligono of poligonos) {
    const centro = pontos.length / 2
    pontos.push(luz.x, luz.y)
    poligono.forEach((p, i) => {
      pontos.push(p.x, p.y)
      indices.push(centro, centro + 1 + i, centro + 1 + ((i + 1) % poligono.length))
    })
  }
  const positions = new Float32Array(pontos)
  const uvs = new Float32Array(positions.length)
  const geometria = new MeshGeometry({ positions, uvs, indices: new Uint32Array(indices) })
  const malha = new Mesh({ geometry: geometria })
  malha.blendMode = mistura
  return {
    malha,
    deitar(texture, matrix) {
      if (malha.texture !== texture) malha.texture = texture
      const { a, b, c, d, tx, ty } = paraATextura.copyFrom(matrix).invert()
      const lado = texture.width
      for (let i = 0; i < positions.length; i += 2) {
        const x = positions[i]
        const y = positions[i + 1]
        uvs[i] = (a * x + c * y + tx) / lado
        uvs[i + 1] = (b * x + d * y + ty) / lado
      }
      geometria.getBuffer('aUV').update()
    },
    destruir() {
      malha.destroy()
      geometria.destroy(true)
    },
  }
}

/**
 * O recorte do desenho: o da luz. No cone, também os cones mais fechados: cada um leva uma parte do claro, e a beira some
 * aos poucos, como a do claro por igual (que a traz pintada na textura; o desenho gira por cima dela e não pode).
 */
function recortesDoDesenho(luz: LuzAnimada): RegionPoint[][] {
  const { forma, poligonoInteiro } = luz
  if (forma?.cone === undefined || poligonoInteiro === undefined) return [luz.poligono]
  const cone = forma.cone
  return Array.from({ length: DEGRAUS_DA_BEIRA }, (_, i) => {
    const aberto = 1 - (1 - MAIS_FECHADO) * ((i + 0.5) / DEGRAUS_DA_BEIRA)
    return areaDaLuz({ x: luz.x, y: luz.y, radius: luz.raio, forma: { ...forma, cone: cone * aberto } }, poligonoInteiro)
  })
}

export interface ClaroVivo {
  readonly no: Container
  /** O filtro da cor (`PinturaDoClaro.filtro`), que mora noutra camada; anda junto com o claro. */
  readonly filtro: Mesh | null
  /** Põe o claro no quadro da animação. `forca`: a da luz no período, que multiplica a da animação. */
  por(quadro: QuadroDaAnimacao, cor: number, forca: number): void
  destruir(): void
}

export function criarClaroVivo(luz: LuzAnimada, pintura: PinturaDoClaro): ClaroVivo {
  const no = new Container()
  no.eventMode = 'none'
  const porIgual = criarFolha(luz, [luz.poligono], pintura.mistura)
  no.addChild(porIgual.malha)
  const filtro = pintura.filtro === undefined ? null : { ...pintura.filtro, folha: criarFolha(luz, [luz.poligono], 'multiply') }
  const recortes = recortesDoDesenho(luz)
  const desenhos: Folha[] = []

  function folhaDoDesenho(i: number): Folha {
    while (desenhos.length <= i) {
      const nova = criarFolha(luz, recortes, pintura.mistura)
      desenhos.push(nova)
      no.addChild(nova.malha)
    }
    return desenhos[i]
  }

  /** Vários recortes por cima um do outro têm de dar, juntos, a opacidade de um só. */
  const parteDe = (alfa: number): number => (pintura.mistura === 'add' ? alfa / recortes.length : 1 - (1 - alfa) ** (1 / recortes.length))

  return {
    no,
    filtro: filtro?.folha.malha ?? null,
    por(quadro, cor, forca) {
      const tinta = pintura.cor(quadro.cor ?? cor)
      const x = luz.x + quadro.dx * luz.raio
      const y = luz.y + quadro.dy * luz.raio
      no.alpha = forca * quadro.forca
      const { texture, matrix } = pintura.queda(x, y, luz.raio * quadro.raio)
      porIgual.deitar(texture, matrix)
      porIgual.malha.tint = tinta
      porIgual.malha.alpha = quadro.fundo
      if (filtro !== null) {
        const queda = filtro.queda(x, y, luz.raio * quadro.raio)
        filtro.folha.deitar(queda.texture, queda.matrix)
        filtro.folha.malha.tint = quadro.cor ?? cor
        filtro.folha.malha.alpha = no.alpha * quadro.fundo * filtro.opacidade
      }
      camadasDoDesenho(quadro.desenho, quadro.volta).forEach(({ figura, giro, escala, peso }, i) => {
        const folha = folhaDoDesenho(i)
        folha.deitar(pintura.desenho(figura), matrizRedonda(luz.x, luz.y, luz.raio * escala, giro * EM_GRAUS, LADO_DO_DESENHO))
        folha.malha.tint = tinta
        folha.malha.alpha = parteDe((1 - quadro.fundo) * peso)
      })
    },
    destruir() {
      porIgual.destruir()
      filtro?.folha.destruir()
      for (const folha of desenhos) folha.destruir()
      no.destroy()
    },
  }
}
