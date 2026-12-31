/**
 * O CHÃO DO RELEVO: os chãos do programa, com menos cor e menos luz. Eles cobrem o mapa inteiro, e a pedra clara da beira tem de
 * saltar. Pintados aos pedaços e guardados: o mesmo pedaço serve a vários azulejos.
 */
import { mistura, suave } from '../../regras/cidade/contas'
import { ruido } from '../../regras/caverna/ruido'
import { texturaDoCatalogo } from '../catalogo'
import { LADO_DO_LADRILHO, pixelsDoLadrilho } from '../ladrilhos'
import { pintarPedaco, sementeDoChao, torcaoDaTextura, vidaDaTextura, type ChaoDaTextura } from '../meioTermo/chaoNoMundo'
import { PX } from './medidas'
import { cel, celula2, GRAMA, PEDRA, tingir } from './rocha'

const LADO_DO_PEDACO = 256
const GUARDA = 150
/** Quadrados que um ladrilho sem medida própria ocupa. */
const LADO_SEM_CASAS = 5

/** Na ordem de `MATERIAIS`: o chão do programa, quanto de cinza e quanto de luz entram nele. */
const CHAOS: readonly { readonly id: string; readonly cinza: number; readonly luz: number }[] = [
  { id: 'grama', cinza: 0.44, luz: 0.61 },
  { id: 'terra-batida', cinza: 0.04, luz: 0.85 },
  { id: 'pedra', cinza: 0.4, luz: 1 },
  { id: 'areia', cinza: 0.12, luz: 0.95 },
  { id: 'neve', cinza: 0, luz: 0.96 },
  { id: 'pedra-vulcanica', cinza: 0.25, luz: 0.98 },
  { id: 'gelo', cinza: 0.1, luz: 0.98 },
  { id: 'cinzas', cinza: 0.35, luz: 0.84 },
]

const prontos = new Map<number, ChaoDaTextura>()
function chaoDoPrograma(material: number): ChaoDaTextura {
  const pronto = prontos.get(material)
  if (pronto !== undefined) return pronto
  const { id } = CHAOS[material - 1]
  const textura = texturaDoCatalogo(id)
  if (textura === null) throw new Error(`o chão do relevo não está no catálogo: ${id}`)
  const lado = textura.lado ?? LADO_DO_LADRILHO
  const vida = vidaDaTextura(textura)
  const chao: ChaoDaTextura = {
    ladrilho: { lado, pixels: pixelsDoLadrilho(textura.cor, lado) },
    ladoNoMundo: (textura.casas ?? LADO_SEM_CASAS) * PX,
    semente: sementeDoChao(id),
    torcao: torcaoDaTextura(textura),
    manchas: false,
    ...(vida === undefined ? {} : { vida }),
  }
  prontos.set(material, chao)
  return chao
}

const pedacos = new Map<string, Uint8ClampedArray>()
const ultimo = CHAOS.map(() => ({ i: NaN, j: NaN, nivel: -1, px: new Uint8ClampedArray(0) }))

/** Outro azulejo: o pedaço da mão pode ter saído da guarda. */
export function esquecerOChao(): void {
  for (const u of ultimo) u.nivel = -1
}

function pedaco(material: number, nivel: number, i: number, j: number): Uint8ClampedArray {
  const chave = `${material}|${nivel}|${i}|${j}`
  const p = pedacos.get(chave) ?? pintarPedaco(chaoDoPrograma(material), { i, j, nivel })
  pedacos.delete(chave)
  pedacos.set(chave, p)
  const [maisVelho] = pedacos.keys()
  if (pedacos.size > GUARDA) pedacos.delete(maisVelho)
  return p
}

/** A cor de um material num ponto do mapa (em quadrados), em `g`. `passo` = quadrados por pixel. */
export function corDoChao(material: number, x: number, y: number, nivel: number, passo: number, g: Float32Array): void {
  const k = PX / 2 ** nivel
  const X = Math.floor(x * k)
  const Y = Math.floor(y * k)
  const i = Math.floor(X / LADO_DO_PEDACO)
  const j = Math.floor(Y / LADO_DO_PEDACO)
  const u = ultimo[material - 1]
  if (u.i !== i || u.j !== j || u.nivel !== nivel) {
    u.px = pedaco(material, nivel, i, j)
    u.i = i
    u.j = j
    u.nivel = nivel
  }
  const o = ((Y - j * LADO_DO_PEDACO) * LADO_DO_PEDACO + X - i * LADO_DO_PEDACO) * 4
  const [a, b, c] = [u.px[o], u.px[o + 1], u.px[o + 2]]
  const { cinza, luz } = CHAOS[material - 1]
  const l = a * 0.3 + b * 0.59 + c * 0.11
  if (material === PEDRA) {
    // Laje lisa de rocha: o tom da serra do programa em cima da escada da pedra, com poucas rachaduras compridas.
    celula2((x + ruido(x * 0.4, y * 0.4) * 2.4) / 4.6, (y + ruido(x * 0.4 + 9, y * 0.4) * 2.4) / 4.6)
    const racha = (1 - suave(0.004, 0.026 + passo * 0.3, cel.longe)) * suave(0, 0.2, ruido(x * 0.45 + 60, y * 0.45))
    tingir(PEDRA, 62 + (l - 145) * 0.22 + (cel.sorte - 0.5) * 6 + ruido(x * 0.33, y * 0.33) * 11 + ruido(x * 1.1, y * 1.1) * 6 + ruido(x * 2.6, y * 2.6) * 5 + ruido(x * 8, y * 8) * 3 - racha * 17, g)
    return
  }
  const n = (1 + ruido(x * 0.19, y * 0.19) * 0.16 + ruido(x * 0.7 + 20, y * 0.7) * 0.09) * luz
  if (material === GRAMA) {
    // Manchas de mato mais fundo: grama de uma cor só parece feltro, e o lado alto perde a escala.
    const funda = suave(-0.1, 0.5, ruido(x * 0.27 + 40 + ruido(y * 0.8, x * 0.8) * 0.9, y * 0.27 + ruido(x * 0.8 + 7, y * 0.8) * 0.9) + ruido(x * 3.7, y * 3.7 + 12) * 0.22) * 0.24
    g[0] = (mistura(a, l, cinza) * n + 9) * (1 - funda * 0.95)
    g[1] = mistura(b, l, cinza) * n * 0.95 * (1 - funda)
    g[2] = mistura(c, l, cinza) * n * 0.72 * (1 - funda)
    return
  }
  g[0] = mistura(a, l, cinza) * n
  g[1] = mistura(b, l, cinza) * n
  g[2] = mistura(c, l, cinza) * n
}
