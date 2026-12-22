/**
 * ITEM 10 (22/12/2026): o realce e o brilho são nós a mais por cima da tinta. Mapa sem a luz viva desenha como antes; ligado,
 * eles entram logo acima da tinta; de dia somem; e no jogador nada deles passa do que ele conhece.
 */
import { Container, GraphicsContext } from 'pixi.js'
import { describe, expect, it } from 'vitest'
import { AMBIENTE_PADRAO } from '../../lib/periodo'
import type { LuzViva } from '../../types/map'
import { criarMapaDeLuz, tintaDoPeriodo, type QuadroDoMapaDeLuz } from '../mapaDeLuz'

const LIGADA: LuzViva = { realce: { ligado: true, valor: 60 }, brilho: { ligado: true, valor: 50 } }

function montar() {
  const palcos: Container[] = []
  const mapa = criarMapaDeLuz({ render: ({ container }) => void palcos.push(container) })
  const mundo = new Container()
  const teto = new Container()
  mundo.addChild(...mapa.nos, teto)
  const quadro = (over: Partial<QuadroDoMapaDeLuz> = {}): QuadroDoMapaDeLuz => ({
    tinta: tintaDoPeriodo('noite', AMBIENTE_PADRAO.noite, 1),
    revisao: 1,
    luzes: () => [],
    obstaculos: () => [],
    fogos: [{ id: 'f', x: 300, y: 300, width: 50, height: 50, mobilia: 'fogueira' }],
    mapa: { largura: 1000, altura: 800 },
    vista: { x: 0, y: 0, escala: 1, largura: 800, altura: 600 },
    fichas: [],
    ...over,
  })
  return { mapa, mundo, teto, palcos, quadro }
}

describe('o realce e o brilho por cima da tinta', () => {
  it('sem a luz viva nada muda; ligada, entram logo acima da tinta e só no que a jogadora conhece; de dia saem do mundo', () => {
    const { mapa, mundo, teto, palcos, quadro } = montar()
    mapa.atualizar(quadro())
    expect(palcos).toHaveLength(1)
    expect(mapa.nos).toEqual([mapa.sprite])
    expect(mundo.children).toEqual([mapa.sprite, teto])

    mapa.atualizar(quadro({ luzViva: LIGADA }))
    expect(mundo.children.map((no) => no.label)).toEqual(['mapaDeLuz', 'realceDaLuz', 'brilhoDaChama', teto.label])
    expect(mapa.nos).toEqual(mundo.children.slice(0, 3))

    // O claro à parte, a tinta, o ganho e o brilho: só o primeiro, que não vai à tela, fica sem a máscara do conhecido.
    palcos.length = 0
    const contexto = new GraphicsContext().rect(0, 0, 100, 100).fill(0xffffff)
    mapa.atualizar(quadro({ luzViva: LIGADA, conhecido: { contexto, revisao: 1 } }))
    const mascaras = palcos.map((palco) => palco.children.find((filho) => filho.mask instanceof Container)?.mask)
    expect(mascaras.map((mascara) => mascara !== undefined && 'context' in mascara && mascara.context === contexto)).toEqual([false, true, true, true])

    mapa.atualizar(quadro({ luzViva: { ...LIGADA, realce: { ligado: false, valor: 60 } } }))
    expect(mundo.children.map((no) => no.label)).toEqual(['mapaDeLuz', 'brilhoDaChama', teto.label])

    mapa.atualizar(null)
    expect(mundo.children).toEqual([teto])
  })
})
