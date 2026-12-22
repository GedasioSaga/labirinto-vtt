import { describe, expect, it } from 'vitest'
import { caixaDaAgua, dentroDoContorno, distanciaAoTraco, pontoNaAgua } from '../../lib/agua/forma'
import { createEmptyMap } from '../../lib/mapFactory'
import { formasDoTerreno } from '../../lib/terrenoDoChao'
import type { Agua, FloorPiece, MapData, PinceladaDeTextura, RegionPoint, Wall } from '../../types/map'
import { lerBloco, pecasDasBordas, type PecaDaBorda } from './pecas'
import { raioDaPeca } from './tabelas'

const G = 64
const LADO = 24

/** Sorteio de semente fixa: o mapa 37 é sempre o mesmo mapa. */
function sorteador(semente: number): () => number {
  let s = semente * 7907 + 13
  return () => {
    s = (s * 16807) % 2147483647
    return s / 2147483647
  }
}

/** Um traço torto que atravessa o mapa, de uma beira à outra. */
function traco(rnd: () => number, deitado: boolean): RegionPoint[] {
  const base = 4 + rnd() * (LADO - 8)
  return Array.from({ length: 6 }, (_, i) => {
    const ao = ((i * (LADO + 4)) / 5 - 2) * G
    const de = (base + (rnd() - 0.5) * 5) * G
    return deitado ? { x: ao, y: de } : { x: de, y: ao }
  })
}

function roda(rnd: () => number, raio: number): RegionPoint[] {
  const cx = 5 + rnd() * (LADO - 10)
  const cy = 5 + rnd() * (LADO - 10)
  return Array.from({ length: 8 }, (_, i) => {
    const a = (i / 8) * Math.PI * 2
    const r = raio * (0.75 + rnd() * 0.5)
    return { x: (cx + Math.cos(a) * r) * G, y: (cy + Math.sin(a) * r) * G }
  })
}

const parede = (id: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ id, x1: x1 * G, y1: y1 * G, x2: x2 * G, y2: y2 * G, blocksLight: true, blocksMove: true, door: null })

/** Mapa sorteado: três tipos de trilha, três de água, grama e duas paredes soltas. */
function mapaSorteado(n: number): MapData {
  const rnd = sorteador(n + 1)
  const vazio = createEmptyMap(`mapa-${n}`, 'Sorteado', LADO, LADO, G)
  const material = ['terra', 'cascalho', 'calcamento', 'areia'][n % 4]
  const chao: FloorPiece = {
    id: 'trilha', op: 'add', material, borda: 0.3 + rnd() * 0.7, soPintura: true, modifiers: {},
    shape: { kind: 'corridor', suave: true, points: traco(rnd, true).map((p) => ({ ...p, width: (0.8 + rnd()) * G })) },
  }
  const agua: Agua[] = [
    n % 3 === 0 ? { id: 'rio', tipo: 'rio', pontos: traco(rnd, false), cor: '#3f86a8', largura: 1 + rnd() * 3 } : { id: 'lago', tipo: n % 3 === 1 ? 'lago' : 'mar', pontos: roda(rnd, 3 + rnd() * 3), cor: '#3f86a8' },
  ]
  const x = 3 + rnd() * 18
  return {
    ...vazio,
    bordas: { beira: { ligado: true, valor: 60 + (n % 5) * 10 } },
    texturas: [
      { id: 'campo', tipo: 'pincel', textura: n % 2 === 0 ? 'grama' : 'grama-escura', forca: 1, raio: LADO * G, pontos: [{ x: (LADO * G) / 2, y: (LADO * G) / 2 }] },
      { id: 'pintada', tipo: 'pincel', textura: 'terra-batida', forca: 1, raio: (0.5 + rnd()) * G, pontos: traco(rnd, false) },
    ],
    drawings: [{ id: 'caminho', kind: 'path', points: traco(rnd, true), color: '#8a6a45', width: (0.5 + rnd()) * G }],
    floor: [chao],
    aguas: agua,
    walls: [parede('a', x, 2, x, 10), parede('b', x, 10, x + 3, 12)],
  }
}

function todas(map: MapData): PecaDaBorda[] {
  return pecasDasBordas(map).flatMap((b) => lerBloco(b, map.grid))
}

/** O disco da peça em quatro anéis: a pedrinha solta da trilha cabe entre o centro e o contorno sem tocar em nenhum dos dois. */
function pontosDaPeca(p: PecaDaBorda): RegionPoint[] {
  const r = raioDaPeca(p.tipo, p.variante) * p.escala * G
  return [[0, 1], [0.4, 16], [0.75, 32], [1, 48]].flatMap(([parte, quantos]) =>
    Array.from({ length: quantos }, (_, i) => ({ x: p.x + Math.cos((i * 2 * Math.PI) / quantos) * r * parte, y: p.y + Math.sin((i * 2 * Math.PI) / quantos) * r * parte })),
  )
}

const emLinha = (pontos: readonly RegionPoint[]): number[] => pontos.flatMap((p) => [p.x, p.y])

/** O que se desenha com a caixa dele: a peça longe dela não precisa da conta. */
interface NaCaixa {
  tem: (p: RegionPoint) => boolean
  x0: number
  y0: number
  x1: number
  y1: number
}

function daTrilha(pontos: readonly RegionPoint[]): NaCaixa {
  const xy = emLinha(pontos)
  const xs = pontos.map((p) => p.x)
  const ys = pontos.map((p) => p.y)
  return { tem: (p) => dentroDoContorno(xy, p.x, p.y), x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) }
}

const encosta = (c: NaCaixa, p: PecaDaBorda): boolean => {
  const r = raioDaPeca(p.tipo, p.variante) * p.escala * G
  return p.x + r >= c.x0 && p.x - r <= c.x1 && p.y + r >= c.y0 && p.y - r <= c.y1
}

describe('a beira viva (item 6)', () => {
  it('em 200 mapas sorteados, nenhuma peça pisa na trilha nem na água', () => {
    const emCima: string[] = []
    let quantas = 0
    for (let n = 0; n < 200; n += 1) {
      const map = mapaSorteado(n)
      // A trilha como ela é PINTADA: o contorno do desenho, com a onda e as pedras soltas da borda.
      const aneis = formasDoTerreno(map.floor, G).flatMap((f) => f.aneis.map(daTrilha))
      const tracos = [
        ...(map.texturas ?? []).flatMap((t) => (t.id === 'pintada' && t.tipo === 'pincel' ? [{ xy: emLinha(t.pontos), meia: t.raio }] : [])),
        ...map.drawings.flatMap((d) => (d.kind === 'path' ? [{ xy: emLinha(d.points), meia: d.width / 2 }] : [])),
      ]
      const aguas = (map.aguas ?? []).map((a): NaCaixa => ({ tem: (p) => pontoNaAgua(a, G, p.x, p.y), ...caixaDaAgua(a, G) }))
      for (const peca of todas(map)) {
        quantas += 1
        const aneisPerto = aneis.filter((a) => encosta(a, peca))
        const aguasPerto = aguas.filter((a) => encosta(a, peca))
        for (const p of pontosDaPeca(peca)) {
          // Anel dentro de anel é buraco: par ou ímpar, como o desenho enche.
          const naTrilha = aneisPerto.filter((a) => a.tem(p)).length % 2 === 1 || tracos.some((t) => distanciaAoTraco(t.xy, p.x, p.y) < t.meia)
          if (naTrilha || aguasPerto.some((a) => a.tem(p))) emCima.push(`mapa ${n}: ${peca.tipo} em ${Math.round(p.x)},${Math.round(p.y)}`)
        }
      }
    }
    expect(emCima).toEqual([])
    // Zero peças em cima também seria um mapa sem peça nenhuma.
    expect(quantas / 200).toBeGreaterThan(40)
  }, 60_000)

  it('a mesma semente dá o mesmo mato, em trechos, e mexer longe não troca o de cá', () => {
    const map = mapaSorteado(3)
    const antes = pecasDasBordas(map)
    // Outro objeto com o mesmo conteúdo: nada vem do que ficou guardado.
    const copia: MapData = structuredClone(map)
    expect(pecasDasBordas(copia)).toEqual(antes)
    expect(pecasDasBordas({ ...copia, bordas: { ...copia.bordas, semente: 99 } })).not.toEqual(antes)

    const longe = pecasDasBordas({ ...copia, walls: [...copia.walls, parede('nova', 22, 22, 24, 22)] })
    const deCima = (blocos: typeof antes) => blocos.filter((b) => /^0,|^1,0/.test(b.id))
    expect(deCima(longe)).toEqual(deCima(antes))
    expect(deCima(antes).length).toBeGreaterThan(0)

    // A sombra e a luz pintadas por cima não são chão: nem tiram o mato, nem tapam a trilha para ele nascer em cima.
    const veus = ['sombra-lisa', 'claro-de-sol'].map((textura): PinceladaDeTextura => ({ id: textura, tipo: 'pincel', textura, forca: 0.5, raio: LADO * G, pontos: [{ x: (LADO * G) / 2, y: (LADO * G) / 2 }] }))
    expect(pecasDasBordas({ ...copia, texturas: [...(copia.texturas ?? []), ...veus] })).toEqual(antes)

    // Trechos: ao longo de uma trilha comprida e reta, há duas casas seguidas sem nada e duas com três peças ou mais.
    const reta: MapData = {
      ...createEmptyMap('reta', 'Reta', 80, 8, G),
      bordas: { beira: { ligado: true, valor: 60 } },
      texturas: [{ id: 'campo', tipo: 'pincel', textura: 'grama', forca: 1, raio: 80 * G, pontos: [{ x: 40 * G, y: 4 * G }] }],
      drawings: [{ id: 'reta', kind: 'path', points: [{ x: 0, y: 4 * G }, { x: 80 * G, y: 4 * G }], color: '#8a6a45', width: G }],
    }
    const porVao = Array.from({ length: 40 }, (_, i) => todas(reta).filter((p) => p.y < 4 * G && Math.floor(p.x / (2 * G)) === i).length)
    expect(porVao.filter((n) => n === 0).length).toBeGreaterThan(4)
    expect(porVao.filter((n) => n >= 3).length).toBeGreaterThan(8)

    // A trilha que corre por fora do mapa chama o mato para perto dela, e ele para na beira do mapa.
    const porFora = todas({ ...reta, height: 7, drawings: [{ id: 'fora', kind: 'path', points: [{ x: 0, y: 8.5 * G }, { x: 80 * G, y: 8.5 * G }], color: '#8a6a45', width: G }] })
    expect(porFora.length).toBeGreaterThan(10)
    expect(porFora.filter((p) => p.y > 7 * G)).toEqual([])
  })
})
