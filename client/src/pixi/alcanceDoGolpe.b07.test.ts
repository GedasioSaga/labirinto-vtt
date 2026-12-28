import { describe, expect, it } from 'vitest'
import { Container, Graphics } from 'pixi.js'
import { TINTA_DO_ALVO_ATINGIDO } from '../lib/batalha/alcance/cores'
import { pegadaDaCasa, type Casa } from '../lib/batalha/area'
import { pegadaDaFichaEm } from '../lib/batalha/movimentoEmBatalha'
import type { MiraNoDesenho } from '../stores/batalha/miraNoMapa'
import { criarAlcanceDoGolpe } from './alcanceDoGolpe'

/**
 * B07 (pedido do dono, 27/11/2026: "Quando os quadrados azuis acertarem um inimigo deixe o quadrado vermelho"): a ficha
 * cobre a casa dela quase inteira, então o vermelho tem de aparecer em volta da ficha, em ficha de 1, 2 e 3 casas.
 */
const GRADE = 50
const LATAO = 0xf3ba66

type Traco = { cor: unknown; largura: number; x: number; y: number; lado: number }

function graficosDe(raiz: Container): Graphics[] {
  return raiz.children.flatMap((filho) => (filho instanceof Graphics ? [filho] : filho instanceof Container ? graficosDe(filho) : []))
}

/** Os retângulos traçados na camada (a cor, a largura do traço e onde estão). */
function retangulosTracados(raiz: Container): Traco[] {
  return graficosDe(raiz).flatMap((g) =>
    g.context.instructions.flatMap((instrucao) => {
      if (instrucao.action !== 'stroke') return []
      const { color, width } = instrucao.data.style
      return instrucao.data.path.instructions.flatMap((passo): Traco[] => {
        if (passo.action !== 'rect') return []
        const [x, y, lado] = passo.data
        return typeof x === 'number' && typeof y === 'number' && typeof lado === 'number' ? [{ cor: color, largura: width ?? 1, x, y, lado }] : []
      })
    }),
  )
}

/** As pontas dos traços de latão (os cantos do marcado). */
function pontosDeLatao(raiz: Container): { x: number; y: number }[] {
  return graficosDe(raiz).flatMap((g) =>
    g.context.instructions.flatMap((instrucao) => {
      if (instrucao.action !== 'stroke' || instrucao.data.style.color !== LATAO) return []
      return instrucao.data.path.instructions.flatMap((passo) => {
        const [x, y] = passo.data
        return typeof x === 'number' && typeof y === 'number' ? [{ x, y }] : []
      })
    }),
  )
}

/** Quem mira na casa (1, 4), virado para o leste, com uma linha de 9 casas; o marcado começa na casa (4, 3). */
function mira(tamanho: number, dados: Partial<MiraNoDesenho>): MiraNoDesenho {
  const centro = (4 + tamanho / 2) * GRADE
  const alvo = pegadaDaFichaEm({ x: centro, y: (3 + tamanho / 2) * GRADE }, tamanho, GRADE)
  return {
    tokenId: 'ana',
    forma: { tipo: 'linha', ate: 9 },
    cor: 'azul',
    quemUsa: pegadaDaFichaEm({ x: 1.5 * GRADE, y: 3.5 * GRADE }, 1, GRADE),
    direcao: 'leste',
    acendeQuemUsa: false,
    mapa: { segmentos: [], colunas: 20, linhas: 12, grade: GRADE },
    centro: null,
    alvos: [alvo],
    fichas: [alvo],
    foco: null,
    ...dados,
  }
}

function camadaCom(desenho: MiraNoDesenho): Container {
  const alcance = criarAlcanceDoGolpe()
  alcance.desenhar([desenho], 1)
  return alcance.camada
}

describe('a casa vermelha do alvo marcado (B07)', () => {
  it.each([1, 2, 3])('ficha de %i casa(s): uma faixa vermelha por fora da ficha, sem latão por cima; sem marcar, ou na ajuda (verde), nada de vermelho', (tamanho) => {
    const camada = camadaCom(mira(tamanho, {}))
    const [x, y, lado] = [4 * GRADE, 3 * GRADE, tamanho * GRADE]
    const faixas = retangulosTracados(camada).filter((traco) => traco.cor === TINTA_DO_ALVO_ATINGIDO.forte && traco.largura >= GRADE * 0.1)
    expect(faixas, 'uma faixa vermelha em volta da ficha').toHaveLength(1)
    const [faixa] = faixas
    const meia = faixa.largura / 2
    // A borda de dentro da faixa não entra na ficha, dos quatro lados.
    expect(faixa.x + meia).toBeLessThanOrEqual(x)
    expect(faixa.y + meia).toBeLessThanOrEqual(y)
    expect(faixa.x + faixa.lado - meia).toBeGreaterThanOrEqual(x + lado)
    expect(faixa.y + faixa.lado - meia).toBeGreaterThanOrEqual(y + lado)
    // Os cantos de latão não cobrem a faixa.
    const fora = faixa.x - meia
    for (const ponto of pontosDeLatao(camada)) expect(ponto.x < fora || ponto.x > faixa.x + faixa.lado + meia || ponto.y < faixa.y - meia || ponto.y > faixa.y + faixa.lado + meia).toBe(true)

    const vermelhos = (desenho: MiraNoDesenho) => retangulosTracados(camadaCom(desenho)).filter((traco) => traco.cor === TINTA_DO_ALVO_ATINGIDO.forte)
    expect(vermelhos(mira(tamanho, { alvos: [] }))).toEqual([])
    expect(vermelhos(mira(tamanho, { cor: 'verde' }))).toEqual([])
    // Marcado que a linha não alcança (virada para o outro lado): não ficou vermelho.
    expect(vermelhos(mira(tamanho, { direcao: 'oeste' }))).toEqual([])

    // A granada (a área numa casa escolhida): as casas acesas são só onde o centro cai; o vermelho, na faixa e na casa pintada, é de quem a explosão pega.
    const granada = (casa: Casa | null) => mira(tamanho, { forma: { tipo: 'ponto', ate: 6, raio: 1 }, direcao: null, centro: casa === null ? null : pegadaDaCasa(casa) })
    const casasVermelhas = (desenho: MiraNoDesenho) => retangulosTracados(camadaCom(desenho)).filter((traco) => traco.cor === TINTA_DO_ALVO_ATINGIDO.borda && traco.lado < GRADE)
    const longeDoAlvo = granada({ col: 1, row: 8 })
    expect([vermelhos(longeDoAlvo), casasVermelhas(longeDoAlvo)], 'o marcado fora da explosão não é atingido').toEqual([[], []])
    expect(pontosDeLatao(camadaCom(longeDoAlvo)).some((ponto) => ponto.x >= x + lado && ponto.y <= y), 'ele segue com os cantos de latão').toBe(true)
    for (const pega of [granada({ col: 4, row: 3 }), granada(null)]) expect([vermelhos(pega).length, casasVermelhas(pega).length > 0]).toEqual([1, true])
  })
})
