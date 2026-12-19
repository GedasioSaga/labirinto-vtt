/**
 * O PRÉDIO (Cidade viva, parte 1, A1: `docs/planos/cidade-viva/PARTE-1-PREDIO-E-ASSENTO.md`). A regra pura que o mestre e
 * a jogadora usam, cada um com o mapa que tem: as peças, as faces sul, a caixa na tela, a ordem pela base, as portas da
 * fachada e quem tapa quem. Os números são os do protótipo aprovado (`docs/design/imersao/populacao/predio.js`): Média =
 * 0,8 casa por andar, Alta = 1, beiral de 0,25 casa.
 */
import { describe, expect, it } from 'vitest'
import type { PredioDaSala } from '../types/mapa/predios'
import type { MapData, Region, RegionPoint, Wall } from '../types/map'
import { fichasAtras, prediosDoMapa, type CaixaNaTela } from './predio'

const G = 50

/** Retângulo em CASAS, gravado em px como a ferramenta Sala grava. */
function retangulo(x0: number, y0: number, x1: number, y1: number): RegionPoint[] {
  return [
    { x: x0 * G, y: y0 * G },
    { x: x1 * G, y: y0 * G },
    { x: x1 * G, y: y1 * G },
    { x: x0 * G, y: y1 * G },
  ]
}

function sala(id: string, pontos: RegionPoint[], predio: PredioDaSala, teto = true): Region {
  return { id, points: pontos, tag: '', fillColor: '#654', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: id, roof: teto, predio } }
}

/** Parede em casas; `porta` = 'normal' ou 'secreta' põe uma porta nela. */
function parede(id: string, x1: number, y1: number, x2: number, y2: number, porta?: 'normal' | 'secreta'): Wall {
  const door = porta === undefined ? null : { open: false, locked: false, kind: 'normal' as const, ...(porta === 'secreta' ? { secret: true } : {}) }
  return { id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door }
}

function mapa(regions: Region[], walls: Wall[] = []): Pick<MapData, 'regions' | 'walls' | 'grid' | 'predios'> {
  return { regions, walls, grid: G }
}

function esperaCaixa(caixa: CaixaNaTela, [x, y, largura, altura]: [number, number, number, number]): void {
  expect(caixa.x).toBeCloseTo(x, 6)
  expect(caixa.y).toBeCloseTo(y, 6)
  expect(caixa.largura).toBeCloseTo(largura, 6)
  expect(caixa.altura).toBeCloseTo(altura, 6)
}

describe('predio: a ordem e a caixa de duas salas coladas pela parede', () => {
  it('a do norte desenha antes e a do sul por cima; a caixa conta os andares, a altura do andar e o beiral', () => {
    // Coladas pela parede y = 6: o sobrado de 2 andares ao sul, a casa de 1 andar ao norte. Chegam com o sul primeiro.
    const sul = sala('sul', retangulo(2, 6, 8, 10), { andares: 2, jeito: 'sobrado' })
    const norte = sala('norte', retangulo(2, 2, 8, 6), { andares: 1, jeito: 'casa' })
    const predios = prediosDoMapa(mapa([sul, norte]))
    expect(predios.map((p) => p.salaId)).toEqual(['norte', 'sul'])
    const [deNorte, deSul] = predios
    // Média = 0,8 casa por andar. Caixa: do beiral da esquerda ao da direita, do topo do telhado (y0 - altura - beiral) à base.
    esperaCaixa(deNorte.caixa, [1.75, 2 - 0.8 - 0.25, 6.5, 6 - (2 - 0.8 - 0.25)])
    esperaCaixa(deSul.caixa, [1.75, 6 - 1.6 - 0.25, 6.5, 10 - (6 - 1.6 - 0.25)])
    expect([deNorte.base, deSul.base]).toEqual([6, 10])
  })

  it('lado a lado, com a mesma base, o empate fica na ordem de chegada; a altura do andar da sala vence a da cena; sem teto não é prédio', () => {
    const leste = sala('leste', retangulo(8, 6, 12, 10), { andares: 3, jeito: 'apartamento', alturaDoAndar: 'alta' })
    const oeste = sala('oeste', retangulo(2, 6, 8, 10), { andares: 1, jeito: 'casa' })
    const semTeto = sala('semTeto', retangulo(14, 6, 18, 10), { andares: 4, jeito: 'torre' }, false)
    const predios = prediosDoMapa(mapa([leste, semTeto, oeste]))
    expect(predios.map((p) => p.salaId)).toEqual(['leste', 'oeste'])
    // Alta = 1 casa por andar: 3 andares sobem 3 casas.
    esperaCaixa(predios[0].caixa, [7.75, 6 - 3 - 0.25, 4.5, 10 - (6 - 3 - 0.25)])
    esperaCaixa(predios[1].caixa, [1.75, 6 - 0.8 - 0.25, 6.5, 10 - (6 - 0.8 - 0.25)])
  })
})

describe('predio: a porta secreta nunca vira porta da fachada', () => {
  it('na face sul, a porta comum vira porta da fachada e a secreta não; a porta da face norte também não', () => {
    const casa = sala('casa', retangulo(2, 2, 8, 6), { andares: 2, jeito: 'sobrado' })
    const paredes = [parede('comum', 4, 6, 5, 6, 'normal'), parede('secreta', 6, 6, 7, 6, 'secreta'), parede('dosFundos', 4, 2, 5, 2, 'normal')]
    const [predio] = prediosDoMapa(mapa([casa], paredes))
    expect(predio.portas.map((p) => ({ id: p.parede.id, deX: p.deX, ateX: p.ateX }))).toEqual([{ id: 'comum', deX: 4, ateX: 5 }])
  })

  it('no templo com só a porta secreta no sul, não há porta da fachada e a torre fica no meio, sem apontar a secreta', () => {
    const templo = sala('templo', retangulo(2, 2, 12, 8), { andares: 2, jeito: 'templo' })
    const [predio] = prediosDoMapa(mapa([templo], [parede('secreta', 9, 8, 10, 8, 'secreta')]))
    expect(predio.portas).toEqual([])
    const torre = predio.pecas.find((p) => p.tipo === 'torre')
    expect(torre).toBeDefined()
    if (torre === undefined) return
    // O meio da torre é o meio do corpo (x = 7), não o meio da porta secreta (x = 9,5).
    expect((torre.x0 + torre.x1) / 2).toBeCloseTo(7, 6)
  })
})

describe('predio: quem tapa quem', () => {
  it('devolve só as fichas atrás da caixa: nem a de dentro, nem a da frente, nem a de longe', () => {
    const [predio] = prediosDoMapa(mapa([sala('sul', retangulo(2, 6, 8, 10), { andares: 2, jeito: 'sobrado' })]))
    const ficha = (id: string, x: number, y: number) => ({ id, x: x * G, y: y * G, size: 1 })
    const fichas = [ficha('atras', 5, 5.5), ficha('dentro', 5, 8), ficha('frente', 5, 10.5), ficha('longe', 5, 2), ficha('aoLado', 12, 8)]
    expect(fichasAtras(predio, fichas, G)).toEqual(['atras'])
  })
})
