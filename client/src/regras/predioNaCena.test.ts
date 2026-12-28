/**
 * O PRÉDIO ENTRE AS FICHAS (Cidade viva, parte 1, A3): quem abre, quem só fica translúcido e quem continua fechado. É a
 * regra que esconde ou mostra uma ficha, então ela é provada sem tela nenhuma.
 */
import { describe, expect, it } from 'vitest'
import type { Region, Token, Wall } from '../types/map'
import { portaCoberta, prediosDoMapa } from './predio'
import { estadosDosPredios, type CenaDosPredios } from './predioNaCena'

const G = 50

/** Prédio de 4 x 4 casas com o canto em (`x`, `y`). O de sempre: 2 andares em y = 10, a caixa vai de y = 8,15 até a base em y = 14. */
function sala(id: string, x: number, y = 10, andares = 2): Region {
  const [x0, y0, x1, y1] = [x * G, y * G, (x + 4) * G, (y + 4) * G]
  const points = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  return { id, points, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id, roof: true, predio: { andares, jeito: 'sobrado' } } }
}

const PREDIOS = prediosDoMapa({ regions: [sala('taverna', 2), sala('ferraria', 10)], walls: [], grid: G })

/** O centro da ficha em casas, uma casa de tamanho. */
const ficha = (id: string, x: number, y: number): Pick<Token, 'id' | 'x' | 'y' | 'size'> => ({ id, x: x * G, y: y * G, size: 1 })

function estados(cena: Partial<CenaDosPredios>, predios = PREDIOS): Record<string, string> {
  const completa: CenaDosPredios = { pontosQueAbrem: [], abertosAMao: new Set(), fichas: [], todosVelados: false, veuLigado: true, ...cena }
  return Object.fromEntries(estadosDosPredios(predios, completa, G))
}

describe('o prédio entre as fichas', () => {
  it('a ficha de jogador dentro abre só o prédio dela; o NPC dentro não abre nem deixa translúcido', () => {
    const jogadora = ficha('jogadora', 4, 12)
    const npc = ficha('npc', 12, 12)
    expect(estados({ pontosQueAbrem: [jogadora], fichas: [jogadora, npc] })).toEqual({ taverna: 'aberto', ferraria: 'fechado' })
  })

  it('a ficha atrás deixa o prédio translúcido; na borda ela ainda está fora; aberto vence translúcido', () => {
    const atras = ficha('atras', 4, 9)
    expect(estados({ fichas: [atras] })).toEqual({ taverna: 'velado', ferraria: 'fechado' })
    // Na soleira, em cima da linha da parede sul: não abre, e está na frente, então também não vela.
    const naBorda = ficha('borda', 4, 14)
    expect(estados({ pontosQueAbrem: [naBorda], fichas: [naBorda] })).toEqual({ taverna: 'fechado', ferraria: 'fechado' })
    expect(estados({ abertosAMao: new Set(['taverna']), fichas: [atras] })).toEqual({ taverna: 'aberto', ferraria: 'fechado' })
  })

  it('com a ferramenta de desenho na mão todos ficam translúcidos; com o véu desligado, nenhum', () => {
    expect(estados({ todosVelados: true })).toEqual({ taverna: 'velado', ferraria: 'velado' })
    expect(estados({ todosVelados: true, fichas: [ficha('atras', 4, 9)], veuLigado: false })).toEqual({ taverna: 'fechado', ferraria: 'fechado' })
  })

  it('o NPC dentro de um prédio fechado não deixa translúcido o da frente; com o dele aberto, deixa', () => {
    // A torre ao sul sobe até y = 9,35 e passa por cima da taverna inteira.
    const rua = prediosDoMapa({ regions: [sala('taverna', 2), sala('torre', 2, 16, 8)], walls: [], grid: G })
    const lojista = ficha('lojista', 4, 12)
    expect(estados({ fichas: [lojista] }, rua)).toEqual({ taverna: 'fechado', torre: 'fechado' })
    expect(estados({ fichas: [lojista], abertosAMao: new Set(['taverna']) }, rua)).toEqual({ taverna: 'aberto', torre: 'velado' })
    expect(estados({ fichas: [lojista, ficha('na rua', 4, 15)] }, rua)).toEqual({ taverna: 'fechado', torre: 'velado' })
  })

  it('a porta que um prédio em pé cobre: a dos fundos dele e a de outra casa atrás dele, nunca a da própria frente', () => {
    const porta = (x1: number, y1: number, x2: number, y2: number): Wall => ({
      id: 'porta', x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: { open: false, locked: false, kind: 'normal' },
    })
    const predio = (region: Region) => prediosDoMapa({ regions: [region], walls: [], grid: G })[0]
    const torre = predio(sala('torre', 2, 16, 8))
    expect(portaCoberta(torre, porta(3.5, 14, 4.5, 14), G), 'a da casa do outro lado da rua').toBe('atras')
    expect(portaCoberta(torre, porta(8, 14, 9, 14), G), 'a da casa vizinha').toBeNull()
    expect(portaCoberta(torre, porta(3.5, 16, 4.5, 16), G)).toBe('fundos')
    for (const dele of [porta(3.5, 20, 4.5, 20), porta(6, 17, 6, 18)]) expect(portaCoberta(torre, dele, G), 'a da frente e a do lado').toBeNull()
    expect(portaCoberta(predio(sala('casa', 2, 16, 1)), porta(3.5, 14, 4.5, 14), G), 'a casa baixa não chega lá').toBeNull()
    // No vão da planta em L não há prédio: a caixa dele cobre a porta, e a parede erguida não.
    const emL: Region = { ...sala('em L', 2), points: [[2, 10], [6, 10], [6, 14], [10, 14], [10, 18], [2, 18]].map(([x, y]) => ({ x: x * G, y: y * G })) }
    expect(portaCoberta(predio(emL), porta(7.5, 12, 8.5, 12), G)).toBeNull()
    expect(portaCoberta(predio(emL), porta(7.5, 13, 8.5, 13), G)).toBe('atras')
  })
})
