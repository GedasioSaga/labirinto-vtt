/**
 * O PRÉDIO ENTRE AS FICHAS (Cidade viva, parte 1, A3): quem abre, quem só fica translúcido e quem continua fechado. É a
 * regra que esconde ou mostra uma ficha, então ela é provada sem tela nenhuma.
 */
import { describe, expect, it } from 'vitest'
import type { Region, Token } from '../types/map'
import { prediosDoMapa } from './predio'
import { estadosDosPredios, type CenaDosPredios } from './predioNaCena'

const G = 50

/** Prédio de 4 x 4 casas com o canto em (`x`, 10): 2 andares, a caixa vai de y = 8,15 até a base em y = 14. */
function sala(id: string, x: number): Region {
  const [x0, y0, x1, y1] = [x * G, 10 * G, (x + 4) * G, 14 * G]
  const points = [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  return { id, points, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id, roof: true, predio: { andares: 2, jeito: 'sobrado' } } }
}

const PREDIOS = prediosDoMapa({ regions: [sala('taverna', 2), sala('ferraria', 10)], walls: [], grid: G })

/** O centro da ficha em casas, uma casa de tamanho. */
const ficha = (id: string, x: number, y: number): Pick<Token, 'id' | 'x' | 'y' | 'size'> => ({ id, x: x * G, y: y * G, size: 1 })

function estados(cena: Partial<CenaDosPredios>): Record<string, string> {
  const completa: CenaDosPredios = { pontosQueAbrem: [], abertosAMao: new Set(), fichas: [], todosVelados: false, veuLigado: true, ...cena }
  return Object.fromEntries(estadosDosPredios(PREDIOS, completa, G))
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
})
