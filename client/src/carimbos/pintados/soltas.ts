/**
 * O DESENHO DA PLANTA E DA PEDRA QUE O MESTRE PEGOU no relevo e na caverna (`regras/soltas/tipos.ts`): a mesma cena, o mesmo giro e a mesma cor que
 * ela tinha no chão, para ela não mudar de cara na mão dele. Um desenho só por tipo: quem gira é a imagem (`imagemNoGiro`). Pesado, como o
 * `indice.ts`: só quem pinta abre este arquivo.
 */
import { APARENCIA_PADRAO } from '../../regras/caverna/aparencia'
import { carimboDeCima } from '../../regras/carimbosDeCima'
import { CASAS_DA_PEDRA, RAIO_DA_PEDRA, lerSolta, nomeDaSolta, type SoltaLida } from '../../regras/soltas/tipos'
import { cenaDaPeca as cenaDaCaverna, tintaDaFolha } from '../../texturas/caverna/pecas'
import { criarPintor } from '../../texturas/caverna/pintor'
import { cenaDaPeca as cenaDoRelevo } from '../../texturas/relevo/pecas'
import { CALMA_DO_VERDE, LUZ_DA_PEDRA_QUEIMADA, OLIVA, QUEIMADA, VERDES } from '../../texturas/relevo/tintaDasPlantas'
import { QUADRO_CENTRADO } from './definicao'
import type { CarimboDePixels } from './pintura'
import { pintarCenaNoQuadro } from './pintarNoQuadro'

type Cor = readonly [number, number, number]
type Tinta = (r: number, g: number, b: number, cinza: number) => Cor

/** O chão da caverna não é sol cheio: a média da luz que o azulejo dá à peça. */
const LUZ_DA_CAVERNA = 0.9
/** O cinza da ponta de pedra pintada, que a cor da rocha multiplica (`texturas/caverna/pecas.ts`). */
const CINZA_DA_ESTALAGMITE = 150
/** O quadrado do relevo de onde a pedra tira o grão: longe da beira, e sempre o mesmo. */
const LUGAR = 8.5
/** Sem parede em volta: só a pedra. */
const SEM_ROCHA = -9

const canais = (cor: string): Cor => [parseInt(cor.slice(0, 2), 16), parseInt(cor.slice(2, 4), 16), parseInt(cor.slice(4, 6), 16)]

/** A cor que o azulejo daria a esta peça; `null` = a do desenho. */
function tintaDe(s: Exclude<SoltaLida, { de: 'pedra' }>): Tinta | null {
  const familia = s.peca.replace(/\d$/, '')
  if (s.de === 'caverna') {
    if (s.cor !== null) {
      const [r, g, b] = canais(s.cor)
      return (_r, _g, _b, cinza) => [(r * cinza * LUZ_DA_CAVERNA) / CINZA_DA_ESTALAGMITE, (g * cinza * LUZ_DA_CAVERNA) / CINZA_DA_ESTALAGMITE, (b * cinza * LUZ_DA_CAVERNA) / CINZA_DA_ESTALAGMITE]
    }
    return (r, g, b, cinza) => {
      const [x, y, z] = tintaDaFolha(s.peca, r, g, b, cinza)
      return [x * LUZ_DA_CAVERNA, y * LUZ_DA_CAVERNA, z * LUZ_DA_CAVERNA]
    }
  }
  if (s.queimada) return (_r, _g, _b, cinza) => [cinza * QUEIMADA[0] * LUZ_DA_PEDRA_QUEIMADA, cinza * QUEIMADA[1] * LUZ_DA_PEDRA_QUEIMADA, cinza * QUEIMADA[2] * LUZ_DA_PEDRA_QUEIMADA]
  if (!VERDES.includes(familia)) return null
  const fica = 1 - CALMA_DO_VERDE
  return (r, g, b, cinza) => [(r * fica + cinza * CALMA_DO_VERDE) * OLIVA[0], (g * fica + cinza * CALMA_DO_VERDE) * OLIVA[1], (b * fica + cinza * CALMA_DO_VERDE) * OLIVA[2]]
}

function* pintarPeca(s: Exclude<SoltaLida, { de: 'pedra' }>, casas: number, lado: number): Generator<void, Uint8ClampedArray, void> {
  const pixels = yield* pintarCenaNoQuadro(s.de === 'relevo' ? cenaDoRelevo(s.peca) : cenaDaCaverna(s.peca), casas, lado)
  const tinta = tintaDe(s)
  if (tinta === null) return pixels
  for (let o = 0; o < pixels.length; o += 4) {
    if (pixels[o + 3] === 0) continue
    const [r, g, b] = [pixels[o], pixels[o + 1], pixels[o + 2]]
    const cor = tinta(r, g, b, r * 0.3 + g * 0.59 + b * 0.11)
    for (let k = 0; k < 3; k += 1) pixels[o + k] = cor[k]
  }
  return pixels
}

function pintarPedra({ rocha, jeito, cor }: Extract<SoltaLida, { de: 'pedra' }>, lado: number): Generator<void, Uint8ClampedArray, void> {
  const largura = QUADRO_CENTRADO.lado * CASAS_DA_PEDRA
  return criarPintor().pintarAvulsa({
    aparencia: { ...APARENCIA_PADRAO, plantas: 0, rocha, ...(cor === null ? {} : { corDaPedra: `#${cor}` }) },
    grao: 1, x0: LUGAR - largura / 2, y0: LUGAR - largura / 2, largura, w: lado, h: lado,
    contorno: () => SEM_ROCHA,
    pedras: [{ tipo: 'pedra', x: LUGAR, y: LUGAR, r: RAIO_DA_PEDRA, jeito }],
  })
}

/** O desenho do tipo; `undefined` = não é uma solta. */
export function soltaPintada(id: string): CarimboDePixels | undefined {
  const [s, ficha] = [lerSolta(id), carimboDeCima(id)]
  if (s === null || ficha === undefined) return undefined
  const { casas, altura } = ficha
  return { id, nome: nomeDaSolta(s), casas, altura, sombra: altura > 0 ? 'deitada' : 'nenhuma', pixels: (_variante, lado) => (s.de === 'pedra' ? pintarPedra(s, lado) : pintarPeca(s, casas, lado)) }
}
