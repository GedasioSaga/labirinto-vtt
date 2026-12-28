import { describe, expect, it } from 'vitest'
import { pointInRing } from '../../lib/floorContour'
import type { FloorPiece, MapData, RegionPoint } from '../../types/map'
import { escuroDeDentro, escuroNoPonto, type OQueElaConhece } from './escuroDeDentro'
import { conhecidoDela, G, muro, SITUACOES } from './escuroDeDentro.fixture'

/*
 * FUNDO NO LUGAR DO ESCURO, só do lado de fora (28/12/2026). A opção já falhou três vezes consertada uma situação por vez: aqui
 * as situações são cobradas juntas, com o recorte de verdade da mesa.
 */

const px = ([x, y]: readonly [number, number]): RegionPoint => ({ x: x * G, y: y * G })
const conhece = (o: OQueElaConhece, p: RegionPoint): boolean => o.contornos.some((anel) => pointInRing(p, [...anel]))

describe('escuroDeDentro', () => {
  it('em todas as situações, o nunca visto de dentro fica escuro, o de fora mostra o fundo, e nada pisca enquanto ela anda', () => {
    const erros: string[] = []
    for (const { nome, mapa, caminho, escuros, fundos } of SITUACOES) {
      const pontos = [...escuros.map((c) => ({ c, escuro: true })), ...fundos.map((c) => ({ c, escuro: false }))]
      const jaEscuro = new Set<string>()
      for (let passos = 1; passos <= caminho.length; passos += 1) {
        const o = conhecidoDela(mapa, caminho.slice(0, passos))
        const e = escuroDeDentro(o)
        for (const { c, escuro } of pontos) {
          const onde = `${nome}, passo ${passos}: ${c.join(' x ')}`
          if (conhece(o, px(c))) { erros.push(`${onde} já é conhecido: a situação está errada`); continue }
          const alfa = e === null ? 0 : escuroNoPonto(e, px(c))
          if (alfa > 0.5) jaEscuro.add(c.join())
          else if (jaEscuro.has(c.join())) erros.push(`${onde} ficou escuro e voltou a ser fundo`)
          if (passos === caminho.length && (escuro ? alfa < 0.9 : alfa > 0.05)) erros.push(`${onde} devia ser ${escuro ? 'escuro' : 'fundo'} e saiu ${alfa.toFixed(2)}`)
        }
      }
    }
    expect(erros).toEqual([])

    // Um fio que faltou ver no pé da parede não mancha o lado de fora.
    const contorno = [[4, 4], [12, 4], [12, 10], [8.5, 10], [8.25, 9.7], [8, 10], [4, 10]].map(([x, y]) => px([x, y]))
    const chao: FloorPiece[] = [{ id: 'chao', op: 'add', modifiers: {}, shape: { kind: 'poly', points: [px([4, 4]), px([12, 4]), px([12, 10]), px([4, 10])] } }]
    const comFio = escuroDeDentro({ largura: 20 * G, altura: 16 * G, grid: G, contornos: [contorno], explorado: undefined, chao, paredes: [muro('sul', [4, 10], [12, 10])] })
    expect(comFio === null ? 1 : escuroNoPonto(comFio, px([8.2, 10.1]))).toBeLessThan(0.05)
  })

  it('a conta sai só do que ela conhece: o que o mestre esconde, e o que ela não viu, não mudam nada', () => {
    const [navio] = SITUACOES
    const sala = (id: string, cantos: readonly (readonly [number, number])[]): MapData['regions'][number] => ({ id, tag: 'sala', fillColor: '#ff00ff', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Cripta' }, secret: true, points: cantos.map(px) })
    const escondido: MapData = {
      ...navio.mapa,
      // Dentro da primeira cabine, uma sala secreta; na segunda e no céu, uma zona oculta com gente dentro.
      regions: [...navio.mapa.regions, sala('segredo', [[10, 8], [13, 8], [13, 9], [10, 9]])],
      walls: [...navio.mapa.walls, muro('s1', [10, 8], [13, 8]), muro('s2', [10, 9], [13, 9])],
      concealZones: [{ id: 'z', name: 'Zona', revealed: false, points: [[17.5, 7.8], [21.5, 7.8], [21.5, 9], [17.5, 9]].map(([x, y]) => px([x, y])) }],
      tokens: [{ id: 'vulto', characterId: null, name: 'Vulto', ...px([19, 8.4]), size: 1, image: null, color: '#ff00ff' }],
    }
    const o = conhecidoDela(navio.mapa, navio.caminho)
    const limpa = escuroDeDentro(o)
    expect(limpa).not.toBeNull()
    expect(escuroDeDentro(conhecidoDela(escondido, navio.caminho))).toEqual(limpa)
    // Mesmo que o pacote trouxesse chão e parede de onde ela não viu, a conta não os leria.
    const piso = (id: string, x: number, y: number): FloorPiece => ({ id, op: 'add', modifiers: {}, shape: { kind: 'poly', points: [[x, y], [x + 1, y], [x + 1, y + 0.5], [x, y + 0.5]].map(([a, b]) => px([a, b])) } })
    const alem = escuroDeDentro({ ...o, chao: [...o.chao, piso('na cabine', 27, 8.5), piso('no céu', 23.5, 18)], paredes: [...o.paredes, muro('x', [27, 8.5], [28, 8.5]), muro('y', [23.5, 18.2], [24.5, 18.2])] })
    expect(alem?.alfa).toEqual(limpa?.alfa)
  })
})
