import { describe, expect, it } from 'vitest'
import type { MapData, Prop, Region, TipoMobilia, Token, Wall } from '../../types/map'
import { acharCaminhoNaMalha } from '../../lib/caminhamento/busca'
import { criarMalha } from '../../lib/caminhamento/malha'
import { mulberry32 } from '../../lib/dados3d/acaso'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { dentroDaSala, salaDaVida } from '../../lib/vida/sala'
import { CORPO_DO_FIGURANTE, type Ponto } from '../../lib/vida/tipos'
import { assentosDaSala, dividirAssentos, lugaresDoPiso, type PedidoDeAssento, type QuemSenta } from './assentos'

const G = 64
const px = (casas: number): number => casas * G

function parede(id: string, x1: number, y1: number, x2: number, y2: number, porta = false): Wall {
  return { id, x1: px(x1), y1: px(y1), x2: px(x2), y2: px(y2), blocksLight: true, blocksMove: true, door: porta ? { open: false, locked: false, kind: 'normal' } : null }
}

function movel(id: string, tipo: TipoMobilia, x: number, y: number, largura: number, altura: number, extra: Partial<Prop> = {}): Prop {
  return { id, src: '', x: px(x), y: px(y), width: px(largura), height: px(altura), linkedMapPath: null, mobilia: tipo, ...extra }
}

/**
 * A TAVERNA de prova, em casas: a sala de (2, 2) a (14, 10), com a porta embaixo, de x 3 a 4.
 * - A mesa (2x1) no meio de (7,5; 6) a (9,5; 7), com 4 cadeiras: duas em cima olhando para baixo, uma embaixo girada
 *   180°, uma à esquerda girada 300° (de lado para a mesa) e, à direita, o banco corrido de 3 lugares em pé (90°).
 * - A cadeira do canto de cima à direita, entre a parede e dois armários: sem chegada livre.
 * - A cadeira do cercado de cima à esquerda, presa por duas cercas que barram: a chegada é livre, mas sem caminho da porta.
 */
function taverna(): MapData {
  const sala: Region = {
    id: 'taverna',
    points: [
      { x: px(2), y: px(2) },
      { x: px(14), y: px(2) },
      { x: px(14), y: px(10) },
      { x: px(2), y: px(10) },
    ],
    tag: '',
    fillColor: '#888888',
    fillPattern: 'solid',
    data: {},
    room: { shape: 'polygon', name: 'Taverna' },
  }
  const ana: Token = { id: 'ana', characterId: null, name: 'Ana', x: px(5.5), y: px(9), size: 1, image: null }
  return {
    ...createEmptyMap('m', 'Vila', 16, 12, G),
    regions: [sala],
    walls: [parede('cima', 2, 2, 14, 2), parede('direita', 14, 2, 14, 10), parede('baixo1', 14, 10, 4, 10), parede('porta', 4, 10, 3, 10, true), parede('baixo2', 3, 10, 2, 10), parede('esquerda', 2, 10, 2, 2)],
    tokens: [ana],
    props: [
      movel('mesa', 'mesa', 8.5, 6.5, 2, 1),
      movel('c1', 'cadeira', 8, 5.65, 0.5, 0.5),
      movel('c2', 'cadeira', 9, 5.65, 0.5, 0.5),
      movel('c3', 'cadeira', 8, 7.35, 0.5, 0.5, { rotation: 180 }),
      movel('c4', 'cadeira', 7.1, 6.5, 0.5, 0.5, { rotation: 300 }),
      movel('banco', 'bancoCorrido', 10, 6.5, 2, 0.45, { rotation: 90 }),
      movel('cCanto', 'cadeira', 13.7, 2.3, 0.5, 0.5),
      movel('arm1', 'armario', 13.5, 3, 1, 0.5),
      movel('arm2', 'armario', 13, 2.5, 1, 0.5, { rotation: 90 }),
      movel('cPresa', 'cadeira', 3.5, 3.5, 0.5, 0.5),
      movel('cerca1', 'cerca', 5, 3.6, 3.4, 0.25, { rotation: 90, barraPassagem: true }),
      movel('cerca2', 'cerca', 3.45, 5, 3.3, 0.25, { barraPassagem: true }),
    ],
  }
}

const figurante = (id: number): PedidoDeAssento => ({ quem: { tipo: 'figurante', id } })
const ficha = (id: string): PedidoDeAssento => ({ quem: { tipo: 'ficha', id }, mesa: 'mesa' })
const nome = (q: QuemSenta): string => `${q.tipo}:${q.id}`

/** O raio que sai de `p` no ângulo `ang` entra na caixa (com 1 px de folga) a até 2 casas. */
function raioBate(p: Ponto, ang: number, caixa: { x1: number; y1: number; x2: number; y2: number }): boolean {
  let perto = 0
  let longe = Number.POSITIVE_INFINITY
  const eixos: readonly (readonly [number, number, number, number])[] = [
    [p.x, Math.cos(ang), caixa.x1 - 1, caixa.x2 + 1],
    [p.y, Math.sin(ang), caixa.y1 - 1, caixa.y2 + 1],
  ]
  for (const [origem, rumo, baixo, alto] of eixos) {
    if (Math.abs(rumo) < 1e-12) {
      if (origem < baixo || origem > alto) return false
      continue
    }
    const a = (baixo - origem) / rumo
    const b = (alto - origem) / rumo
    perto = Math.max(perto, Math.min(a, b))
    longe = Math.min(longe, Math.max(a, b))
    if (perto > longe) return false
  }
  return perto <= px(2)
}

describe('regras/vida/assentos: onde se senta', () => {
  it('o mestre e a jogadora dão o mesmo lugar, o mesmo olhar e o mesmo piso; a mesma semente dá a mesma divisão', () => {
    const mapa = taverna()
    const doMestre = lugaresDoPiso(mapa, 0)
    const daJogadora = lugaresDoPiso(filterMapForPlayer(mapa, 'p', { p: ['ana'] }, 2000).map, 0)
    // As 4 cadeiras da mesa, os 3 lugares do banco, a do canto e a do cercado.
    expect(doMestre).toHaveLength(9)
    expect(daJogadora).toHaveLength(doMestre.length)
    for (const lugar of daJogadora) expect(lugar).toEqual(doMestre.find((m) => m.chave === lugar.chave))

    const assentos = assentosDaSala(mapa, 'taverna')
    expect(assentosDaSala(mapa, 'taverna')).toEqual(assentos)
    const pedidos: PedidoDeAssento[] = [figurante(1), figurante(2), ficha('tome'), figurante(3), { ...figurante(4), perto: { x: px(13), y: px(9) } }]
    expect(dividirAssentos(assentos, pedidos, mulberry32(42))).toEqual(dividirAssentos(assentos, pedidos, mulberry32(42)))
  })

  it('mesa com 4 cadeiras e banco de 3: ninguém divide assento, toda chegada se alcança da porta e o olhar vai à mesa', () => {
    const mapa = taverna()
    const assentos = assentosDaSala(mapa, 'taverna')
    // A do canto (sem chegada livre) e a do cercado (sem caminho da porta) não contam.
    expect(assentos.map((a) => a.chave).sort()).toEqual(['banco#0', 'banco#1', 'banco#2', 'c1#0', 'c2#0', 'c3#0', 'c4#0'])

    const mesa = { x1: px(7.5), y1: px(6), x2: px(9.5), y2: px(7) }
    for (const a of assentos) {
      expect(a.mesa, a.chave).toBe('mesa')
      expect(raioBate(a.ponto, a.olha, mesa), a.chave).toBe(true)
    }

    // O caminho do figurante, com os números do passo dele (`lib/vida/gente/passo.ts`): preso à sala, porta fechada barra.
    const sala = salaDaVida(mapa, 'taverna')
    if (sala === null) throw new Error('a taverna sumiu')
    const malha = criarMalha({ walls: sala.paredes, grid: G, width: mapa.width, height: mapa.height }, CORPO_DO_FIGURANTE * G)
    const daPorta = { x: px(3.5), y: px(9.5) }
    const chega = (para: Ponto): boolean =>
      acharCaminhoNaMalha(malha, sala.paredes, { de: daPorta, para, fichas: [], mascara: (x, y) => dentroDaSala(sala, { x, y }), portaFechadaBarra: true }).tipo === 'caminho'
    for (const a of assentos) expect(chega(a.chegada), a.chave).toBe(true)
    // O cercado é fechado também para o motor: a frente da cadeira presa não tem caminho.
    expect(chega({ x: px(3.5), y: px(4.2) })).toBe(false)

    // 2 fichas e 9 figurantes para 7 lugares: cada lugar com uma pessoa, cada pessoa num lugar, as fichas sentadas.
    const divisao = dividirAssentos(assentos, [...[1, 2, 3, 4, 5, 6, 7, 8, 9].map(figurante), ficha('tome'), ficha('bento')], mulberry32(7))
    const sentados = [...divisao.ocupacao.values()].map(nome)
    expect(divisao.ocupacao.size).toBe(7)
    expect(new Set(sentados).size).toBe(7)
    expect(sentados).toEqual(expect.arrayContaining(['ficha:tome', 'ficha:bento']))
    expect(divisao.semLugar).toHaveLength(4)

    // Tudo cheio de figurantes: a ficha que chega à mesa tira um deles, e ninguém fica com dois.
    const cheia = dividirAssentos(assentos, [1, 2, 3, 4, 5, 6, 7].map(figurante), mulberry32(7)).ocupacao
    expect(cheia.size).toBe(7)
    const comFicha = dividirAssentos(assentos, [ficha('tome')], mulberry32(7), cheia)
    const depois = [...comFicha.ocupacao.values()].map(nome)
    expect(comFicha.desalojados).toHaveLength(1)
    const levantou = comFicha.desalojados[0]
    if (levantou === undefined) throw new Error('ninguém levantou')
    expect(levantou.tipo).toBe('figurante')
    expect(depois).toContain('ficha:tome')
    expect(new Set(depois).size).toBe(7)
    expect(depois).not.toContain(nome(levantou))
  })
})
