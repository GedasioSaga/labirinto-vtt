/**
 * AS CENAS PRONTAS DO RELEVO: os mesmos gestos do mestre, em fila. O que está aqui, ele também faz à mão. A cena entra por cima do
 * que existe e nada sai; o mapa só cresce, e só se for menor que ela. Pura.
 */
import type { MapData } from '../../types/map'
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

/** O mapa com a cena por cima. O gesto que não coube no que já existia fica de fora, com o recado dele. */
export function comACenaPronta(map: MapData, piso: number, { largura, altura, gestos }: CenaPronta): RelevoNoMapa {
  const maior = map.width >= largura && map.height >= altura ? map : { ...map, width: Math.max(map.width, largura), height: Math.max(map.height, altura) }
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
