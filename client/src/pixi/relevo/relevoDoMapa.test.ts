import { describe, expect, it } from 'vitest'
import { createEmptyMap, setTokenPosition } from '../../lib/mapFactory'
import { comAPonteQueConhece, relevoInteiro } from '../../lib/nevoa/relevoParaJogador'
import { naPonteEscolhida } from '../../regras/relevo/altura'
import { CENAS_PRONTAS, comACenaPronta } from '../../regras/relevo/cenasProntas'
import { relevosDoMapa } from '../../regras/relevo/dePe'
import { passarPincel, porPassagem } from '../../regras/relevo/gestos'
import { numeroDoMaterial } from '../../regras/relevo/medidas'
import { cenaDoRelevo, comABase, comOGestoNoRelevo } from '../../regras/relevo/noMapa'
import { NO_CHAO, tintaDe } from '../../texturas/relevo/medidas'
import type { FloorPiece, MapData, Region, RegionPoint, Token } from '../../types/map'
import { quemPassaEmbaixo, relevoDoMapa } from './relevoDoMapa'

const GRID = 64
type Ponto = readonly [number, number]
const px = ([x, y]: Ponto): RegionPoint => ({ x: x * GRID, y: y * GRID })
const ficha = (p: Ponto, size: number, movimento?: Token['movimento']): Token => ({ id: 'a', characterId: null, name: 'a', ...px(p), size, image: null, ...(movimento === undefined ? {} : { movimento }) })
const chao = (id: string, [x0, y0, x1, y1]: readonly [number, number, number, number], material: string): FloorPiece => ({ id, shape: { kind: 'rect', cx: ((x0 + x1) / 2) * GRID, cy: ((y0 + y1) / 2) * GRID, w: (x1 - x0) * GRID, h: (y1 - y0) * GRID }, op: 'add', modifiers: {}, material })

describe('o relevo do mapa', () => {
  it('na ponte só some quem está mesmo embaixo dela: nas duas pontas, no meio e voando a ficha fica à vista, nas duas telas', () => {
    // Dois altos de 6 com um vale no meio, e a ponte de um ao outro.
    let map: MapData = createEmptyMap('vale', 'Vale', 40, 26, GRID)
    for (const x of [10, 28]) map = comOGestoNoRelevo(map, 0, passarPincel(cenaDoRelevo(map, 0), [[x, 6], [x, 20]], { tamanho: 8, sobe: 6 })).map
    map = comOGestoNoRelevo(map, 0, porPassagem(cenaDoRelevo(map, 0), [12, 13], [26, 13], { que: 'pedra', largura: 2 })).map
    const ponte = relevosDoMapa(map)[0]?.malha.pontes[0]
    if (ponte === undefined) throw new Error('o vale tem uma ponte')
    const { relevo } = relevoInteiro(map)
    if (relevo === undefined) throw new Error('ela conhece o relevo')
    const naTelaDela = (m: MapData): MapData => ({ ...m, alturas: undefined, alturasVistas: relevo.blocos, caraDasAlturas: relevo.cara, tokens: comAPonteQueConhece(m.tokens, m, { caraDasAlturas: relevo.cara }) })
    const embaixo = (m: MapData): number[] => [m, naTelaDela(m)].map((dele) => relevosDoMapa(dele).flatMap((r) => quemPassaEmbaixo(dele, r, null)).length)
    const andar = (m: MapData, para: Ponto): MapData => setTokenPosition(m, 'a', px(para).x, px(para).y)

    for (const size of [1, 2]) {
      let andou: MapData = { ...map, tokens: [ficha([ponte.a[0] - 1.5, 13], size)] }
      const escondida: number[] = []
      for (let x = ponte.a[0] - 1; x <= ponte.b[0] + 1.5; x += 0.5) {
        andou = andar(andou, [x, 13])
        if (embaixo(andou).some((n) => n > 0)) escondida.push(x)
      }
      expect(escondida, `ficha de ${size}, de um alto ao outro`).toEqual([])
      for (const x of [ponte.a[0] + 0.69, ponte.b[0] - 0.69]) for (const camada of ['cima', 'baixo'] as const) expect(embaixo(naPonteEscolhida(andar(andou, [x, 13]), 'a', camada)), `na ponta ${x}, ${camada}`).toEqual([0, 0])
    }

    const noVale = andar({ ...map, tokens: [ficha([19, 20], 1)] }, [19, 13])
    expect([embaixo(noVale), embaixo(naPonteEscolhida(noVale, 'a', 'cima'))]).toEqual([[1, 1], [0, 0]])
    // O colega que voa por cima chega à jogadora só com a altura.
    expect([{ altura: 7 }, { altura: 2 }].map((movimento) => embaixo({ ...map, tokens: [ficha([19, 13], 1, movimento)] }))).toEqual([[0, 0], [1, 1]])
  })

  it('a estrada e o pincel Material aparecem no mapa já pintado, e o chão de antes acompanha o mapa que cresceu', () => {
    const sala: Region = { id: 'sala', points: ([[38, 12], [43, 12], [43, 17], [38, 17]] satisfies Ponto[]).map(px), tag: 'Sala', fillColor: '#888888', fillPattern: 'solid', data: {}, room: { shape: 'rect', name: 'Sala' } }
    const trilha: FloorPiece = { id: 'trilha', shape: { kind: 'corridor', points: [[34, 19], [43, 19]].map(([x, y]) => ({ x: x * GRID, y: y * GRID, width: 2 * GRID })) }, op: 'add', modifiers: {}, material: 'cascalho' }
    const pequeno: MapData = { ...createEmptyMap('pintado', 'Pintado', 44, 30, GRID), floor: [chao('grama', [0, 0, 44, 30], 'grama'), chao('praca', [31, 11, 37, 14], 'calcamento'), trilha], regions: [sala] }
    const { map } = comACenaPronta(pequeno, 0, CENAS_PRONTAS[0])
    expect([map.floor[0], map.floor[1].shape]).toEqual([chao('grama', [0, 0, 72, 54], 'grama'), pequeno.floor[1].shape])

    const terra = tintaDe(NO_CHAO, numeroDoMaterial('terra'))
    const naEstrada = (m: MapData): readonly number[] => {
      const p = relevoDoMapa(m, 0)
      const em = ([x, y]: Ponto): number => (p === null ? -1 : p.tinta[Math.floor(y * 2) * p.L + Math.floor(x * 2)])
      // O Caminho e a praça de pedra, que gente fez, continuam por cima dela.
      return [em([32.5, 8.2]), em([36, 16.5]), em([34, 12.5]), em([38, 19])]
    }
    expect(naEstrada(map)).toEqual([terra, terra, 0, 0])
    // O mapa que o mestre aumentou na mão: o chão dele fica do tamanho que era, e o pincel aparece por cima.
    const aumentado = comABase({ ...pequeno, width: 72, height: 54 }, 0, 'grama')
    expect(naEstrada({ ...aumentado, alturas: map.alturas })).toEqual([terra, terra, 0, 0])
    const p = relevoDoMapa({ ...aumentado, alturas: map.alturas }, 0)
    expect(p?.mato[Math.floor(24.5 * 2) * p.L + 30 * 2]).toBe(numeroDoMaterial('grama'))
  })
})
