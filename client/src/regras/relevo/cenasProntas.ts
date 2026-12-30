/**
 * AS CENAS PRONTAS DO RELEVO: os mesmos gestos do mestre, em fila. O que está aqui, ele também faz à mão. A cena entra por cima do
 * que existe e nada sai; o mapa só cresce, e só se for menor que ela. Pura.
 */
import { pisoDe } from '../../lib/pisoDaEntidade'
import type { FloorPiece, MapData } from '../../types/map'
import type { Ponto } from '../cidade/contas'
import { pintar, porMontanha, porPassagem, porPenhasco, type CenaDoRelevo, type FeitoNoRelevo } from './gestos'
import { cenaDoRelevo, comABase, comOGestoNoRelevo, type RelevoNoMapa } from './noMapa'

type Gesto = (cena: CenaDoRelevo) => FeitoNoRelevo

export interface CenaPronta {
  readonly id: string
  readonly nome: string
  readonly dica: string
  readonly largura: number
  readonly altura: number
  readonly gestos: readonly Gesto[]
}

const estrada = (...p: Ponto[]): Gesto => (c) => pintar(c, p, { tamanho: 3, material: 'terra' })

const PENHASCOS: CenaPronta = {
  id: 'penhascos',
  nome: 'Penhascos com estrada',
  dica: 'Um vale com a estrada de terra, seis altos em volta, escada, rampa e uma ponte de corda por cima.',
  largura: 72,
  altura: 54,
  gestos: [
    (c) => porPenhasco(c, [[25, -1], [27, 7], [24, 16], [26, 26], [22, 36], [13, 43], [5, 45], [-1, 44]], { lado: -1, fundo: 30, altura: 6 }),
    (c) => porMontanha(c, { x: 44, y: 7, raio: 8.5, altura: 6, andares: 1, irregular: 0.55, escadas: false, semente: 5 }),
    (c) => porPenhasco(c, [[58, -1], [57, 8], [61, 16], [73, 19]], { lado: 1, fundo: 22, altura: 7 }),
    (c) => porPenhasco(c, [[73, 33], [64, 33], [55, 37], [48, 44], [44, 55]], { lado: 1, fundo: 26, altura: 5 }),
    (c) => porMontanha(c, { x: 67, y: 48, raio: 8, altura: 4, andares: 1, irregular: 0.4, escadas: false, semente: 9 }),
    (c) => porMontanha(c, { x: 8, y: 10, raio: 9, altura: 5, andares: 1, irregular: 0.5, escadas: true, semente: 21 }),
    estrada([32, -1], [32.5, 8], [35, 15], [41, 23], [40, 32], [34, 42], [30, 55]),
    estrada([41, 23], [50, 27], [61, 26], [73, 27]),
    estrada([40, 31], [36, 31], [31, 30]),
    (c) => porPassagem(c, [32, 30], [17, 29], { que: 'escada', largura: 2 }),
    estrada([39, 33], [43, 34], [46, 36]),
    (c) => porPassagem(c, [45, 35.5], [57, 41.5], { que: 'rampa', largura: 3 }),
    (c) => porPassagem(c, [24, 12], [39, 9], { que: 'corda', largura: 1.5 }),
  ],
}

export const CENAS_PRONTAS: readonly CenaPronta[] = [PENHASCOS]

/**
 * O Chão que ia de ponta a ponta do mapa pequeno vai de ponta a ponta do que cresceu: sem isso sobra uma emenda reta onde o mapa
 * acabava, e a parte nova fica fora do Chão.
 */
function comOChaoAteABorda(antes: MapData, maior: MapData, piso: number): MapData {
  const { grid } = antes
  const [largura, altura] = [maior.width * grid, maior.height * grid]
  const cobria = (x0: number, y0: number, x1: number, y1: number): boolean => x0 <= grid / 2 && y0 <= grid / 2 && x1 >= antes.width * grid - grid / 2 && y1 >= antes.height * grid - grid / 2
  const crescer = (peca: FloorPiece): FloorPiece => {
    const { shape, op, rotation = 0 } = peca
    if (pisoDe(peca) !== piso || op !== 'add' || rotation !== 0) return peca
    if (shape.kind === 'rect') {
      const [x0, y0, x1, y1] = [shape.cx - shape.w / 2, shape.cy - shape.h / 2, shape.cx + shape.w / 2, shape.cy + shape.h / 2]
      if (!cobria(x0, y0, x1, y1)) return peca
      const [w, h] = [Math.max(x1, largura) - x0, Math.max(y1, altura) - y0]
      return { ...peca, shape: { ...shape, cx: x0 + w / 2, cy: y0 + h / 2, w, h } }
    }
    if (shape.kind !== 'blocos') return peca
    const { cell, cells } = shape
    const tem = new Set(cells.map(({ col, row }) => `${col},${row}`))
    const novas = Array.from({ length: Math.ceil(altura / cell) }, (_, row) => Array.from({ length: Math.ceil(largura / cell) }, (_v, col) => ({ col, row }))).flat().filter(({ col, row }) => !tem.has(`${col},${row}`))
    // Um buraco no mapa de antes: ele não ia de ponta a ponta, e a forma é do mestre.
    return novas.some(({ col, row }) => (col + 0.5) * cell < antes.width * grid && (row + 0.5) * cell < antes.height * grid) ? peca : { ...peca, shape: { ...shape, cells: [...cells, ...novas] } }
  }
  return { ...maior, floor: maior.floor.map(crescer) }
}

/** O mapa com a cena por cima. O gesto que não coube no que já existia fica de fora, com o recado dele. */
export function comACenaPronta(map: MapData, piso: number, { largura, altura, gestos }: CenaPronta): RelevoNoMapa {
  const maior = map.width >= largura && map.height >= altura ? map : comOChaoAteABorda(map, { ...map, width: Math.max(map.width, largura), height: Math.max(map.height, altura) }, piso)
  const comChao = cenaDoRelevo(maior, piso).piso.base === undefined ? comABase(maior, piso, 'grama') : maior
  const inicio = cenaDoRelevo(comChao, piso)
  const avisos: string[] = []
  const pronto = gestos.reduce<CenaDoRelevo>((cena, gesto) => {
    const feito = gesto(cena)
    avisos.push(...feito.avisos)
    return { ...cena, piso: feito.piso }
  }, inicio)
  return comOGestoNoRelevo(comChao, piso, { piso: pronto.piso, id: null, avisos })
}
