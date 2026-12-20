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
const entornoDe = (regioes: Region[]): ReturnType<typeof entornoDaAgua> => entornoDaAgua({ largura: 40 * G, altura: 20 * G, regioes, ocultas: [], chao: [], props: [] })

/** Quanto o chão cobre a água no ponto (casas): 0 = a água aparece, 255 = o chão por cima. */
function chaoNoPonto(c: CampoComposto | null, x: number, y: number): number {
  if (c === null) return Number.NaN
  // Com G = 40, u = px de mundo.
  const i = (Math.floor((y * G) / c.texel) - c.y0) * c.w + (Math.floor((x * G) / c.texel) - c.x0)
  return c.f4[i * 4]
}

describe('o rio nas salas por onde passa', () => {
  it('o rio que atravessa duas salas aparece nas duas (40/60), no mestre e no recorte do jogador; dois rios que se cruzam na sala não fazem o X', () => {
    const salas = entornoDe([sala('esquerda', rect(2, 2, 16, 12)), sala('direita', rect(16, 2, 36, 12))])
    // 10 casas do traço na sala da esquerda e 15 na da direita.
    const atravessa = rio('atravessa', [P(6, 9), P(31, 9)])
    const doMestre = campoDasAguas([atravessa], G, salas)
    expect(chaoNoPonto(doMestre, 11, 9), 'na sala dos 40% a água aparece').toBe(0)
    expect(chaoNoPonto(doMestre, 24, 9), 'na sala dos 60% também').toBe(0)
    const doJogador = campoDasAguas([{ ...atravessa, pontos: [], recorte: { celula: G, trechos: [{ s0: 0, pontos: [6 * G, 9 * G, 31 * G, 9 * G] }] } }], G, salas)
    expect(chaoNoPonto(doJogador, 11, 9), 'o jogador vê o mesmo na sala dos 40%').toBe(0)
    // Um rio que desce na sala da esquerda e cruza o que vai para a direita (a ampulheta da imagem 24).
    const desce = rio('desce', [P(5, 3), P(5, 16)])
    const cruza = rio('cruza', [P(5, 9), P(33, 9)])
    const cruzados = campoDasAguas([desce, cruza], G, salas)
    for (const [x, y] of [[5.5, 9], [4.4, 9.1], [5.6, 8.6], [10, 9]]) expect(chaoNoPonto(cruzados, x, y), `no cruzamento (${x}, ${y}) a água aparece`).toBe(0)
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
