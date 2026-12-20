import { describe, expect, it } from 'vitest'
import type { Agua, Region, RegionPoint } from '../../types/map'
import type { CampoComposto } from './campo'
import { campoDasAguas } from './corpos'
import { entornoDaAgua } from './entorno'

/**
 * O RIO E AS SALAS (20/12/2026, "a agua ta muito bugada", imagens 23 e 24 do dono): o chão da sala fica por cima
 * da água que não é dela. Até aqui, o rio só era da sala que guardava mais da metade dele: o rio que atravessa duas
 * salas sumia debaixo da outra, e onde dois rios se juntam o chão tapava o rio da sala nos pontos em que o outro é
 * mais fundo (o X e o entalhe diagonal).
 */
const G = 40
const P = (x: number, y: number): RegionPoint => ({ x: x * G, y: y * G })
const rect = (x0: number, y0: number, x1: number, y1: number): RegionPoint[] => [P(x0, y0), P(x1, y0), P(x1, y1), P(x0, y1)]
const sala = (id: string, pontos: RegionPoint[]): Region => ({ id, points: pontos, tag: 'region', fillColor: '#4d2f05', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id } })
const rio = (id: string, pontos: RegionPoint[], extra: Partial<Agua> = {}): Agua => ({ id, tipo: 'rio', cor: '#2d5f8c', largura: 2, pontos, ...extra })
const entornoDe = (regioes: Region[], lado = 60): ReturnType<typeof entornoDaAgua> => entornoDaAgua({ largura: lado * G, altura: lado * G, regioes, ocultas: [], chao: [], props: [] })

/**
 * O CASO REAL (o dono confirmou a cena do subsolo do castelo, 20/12/2026), em casas, com ids novos: as 3 salas do
 * piso e os 2 rios (largura 2, beira de pedra). O horizontal tem 14,1 casas na sala A (43%) e 18,9 na B (57%); o
 * vertical nasce na sala C, desce pela A e cruza o horizontal dentro dela.
 */
const SALAS_DO_CASO = [sala('sala-c', rect(8.79, 24.07, 20.65, 34.96)), sala('sala-a', rect(8.77, 34.96, 24.7, 45.92)), sala('sala-b', rect(24.7, 30.01, 44.04, 45.93))]
const HORIZONTAL_DO_CASO: [number, number][] = [[10.63, 44.58], [12.76, 44.59], [16.2, 44.63], [21.07, 44.57], [27.67, 44.54], [35.46, 44.56], [40.91, 44.47], [43.59, 44.42]]
const VERTICAL_DO_CASO: [number, number][] = [[9.36, 32.53], [10.09, 32.59], [10.82, 32.77], [10.93, 34.96], [10.85, 37.18], [10.83, 39.39], [10.82, 41.67], [10.79, 43.96], [10.77, 46.17], [10.75, 47.63]]
const canalDoCaso = (id: string, pontos: [number, number][]): Agua => rio(id, pontos.map(([x, y]) => P(x, y)), { beira: 'pedra' })

/** Quanto o chão cobre a água no ponto (casas): 0 = a água aparece, 255 = o chão por cima. */
function chaoNoPonto(c: CampoComposto | null, x: number, y: number): number {
  if (c === null) return Number.NaN
  // Com G = 40, u = px de mundo.
  const i = (Math.floor((y * G) / c.texel) - c.y0) * c.w + (Math.floor((x * G) / c.texel) - c.x0)
  return c.f4[i * 4]
}

describe('o rio nas salas por onde passa', () => {
  it('o caso real: o rio que atravessa duas salas (43/57) aparece nas duas, no mestre e no recorte do jogador; o que cruza o outro na sala não faz o X', () => {
    const salas = entornoDe(SALAS_DO_CASO)
    const horizontal = canalDoCaso('rio-horizontal', HORIZONTAL_DO_CASO)
    const doMestre = campoDasAguas([horizontal], G, salas)
    expect(chaoNoPonto(doMestre, 17, 44.6), 'na sala A (43%) a água aparece').toBe(0)
    expect(chaoNoPonto(doMestre, 35, 44.56), 'na sala B (57%) também').toBe(0)
    const trecho = HORIZONTAL_DO_CASO.flatMap(([x, y]) => [x * G, y * G])
    const doJogador = campoDasAguas([{ ...horizontal, pontos: [], recorte: { celula: G, trechos: [{ s0: 0, pontos: trecho }] } }], G, salas)
    expect(chaoNoPonto(doJogador, 17, 44.6), 'o jogador vê o mesmo na sala A').toBe(0)
    // Os dois rios do caso: o vertical desce da sala C, pela A, e cruza o horizontal dentro dela (a ampulheta da imagem 24).
    const cruzados = campoDasAguas([canalDoCaso('rio-vertical', VERTICAL_DO_CASO), horizontal], G, salas)
    for (const [x, y] of [[11.5, 44.0], [11.6, 45.2], [10.1, 43.9], [17, 44.6], [10.5, 34]]) expect(chaoNoPonto(cruzados, x, y), `nos rios (${x}, ${y}) a água aparece`).toBe(0)
  })

  it('o rio da sala que desce no canal de fora não tem entalhe; o canal rente à parede segue tapado pela sala', () => {
    const salas = entornoDe([sala('sala', rect(2, 2, 16, 12))])
    // O rio desce de dentro da sala para o canal, que corre meia casa abaixo da parede de baixo (y = 12) e entra 0,5 casa na sala.
    const desce = rio('desce', [P(6, 3), P(6, 15)])
    const canal = rio('canal', [P(3, 12.5), P(30, 12.5)])
    const c = campoDasAguas([desce, canal], G, salas)
    // Dentro do rio que desce, junto da parede, onde o canal é mais fundo (o entalhe diagonal da imagem 23).
    for (const [x, y] of [[6.85, 11.8], [5.15, 11.8], [6.75, 11.9]]) expect(chaoNoPonto(c, x, y), `no rio da sala (${x}, ${y}) a água aparece`).toBe(0)
    // O canal não passa pela sala: o pedaço dele dentro dela, longe do rio que desce, fica debaixo do chão.
    expect(chaoNoPonto(c, 10, 11.8), 'o canal dentro da sala, longe do rio dela').toBe(255)
  })
})
