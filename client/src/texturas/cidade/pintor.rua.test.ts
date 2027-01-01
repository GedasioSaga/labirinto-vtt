import { describe, expect, it } from 'vitest'
import { MATERIAIS_DO_CHAO, comTerreno } from '../../lib/terrenoDoChao'
import { caixasMudadas, cidadeDoMapa } from '../../pixi/cidade/cenaDaCidade'
import { pecaDaRua } from '../../regras/cidade/ruas'
import type { FloorPiece } from '../../types/map'
import { texturaDoCatalogo } from '../catalogo'
import { pixelsDoLadrilho } from '../ladrilhos'
import { criarPintor, type CenaDoPintor } from './pintor'

/** A RUA DA CIDADE IGUAL À DO PROTÓTIPO (P45): a cor medida nele, o cruzamento sem emenda e a amostra que diz a verdade. */
const G = 64
const S = 256
const rua = (id: string, pontos: [number, number][], largura: number, material = 'paralelepipedo'): FloorPiece => {
  const peca = pecaDaRua(id, pontos, largura, material, G)
  if (peca === null) throw new Error(`rua ${id} curta demais`)
  return peca
}

/** Um pintor só: calçar o ladrilho de cada chão é a parte cara, e ele o guarda. */
const pintor = criarPintor()

/** O azulejo de 6,4 casas da rua, no nível 0 (40 px por casa), com o canto na origem. */
function pintar(floor: FloorPiece[], width = 40): Uint8Array {
  const cidade = cidadeDoMapa({ grid: G, width, height: 40, floor })
  if (cidade === null) throw new Error('nada para o pintor')
  pintor.trocarCena(cidade)
  return pintor.pintarAzulejo('rua', 0, 0, 0) ?? new Uint8Array(S * S * 4)
}

/** A cor média de um retângulo do azulejo, em casas. */
function media(px: ArrayLike<number>, lado: number, [x0, y0, x1, y1]: readonly number[], porCasa: number): number[] {
  const soma = [0, 0, 0, 0]
  let n = 0
  for (let y = Math.round(y0 * porCasa); y < y1 * porCasa; y += 1) {
    for (let x = Math.round(x0 * porCasa); x < x1 * porCasa; x += 1, n += 1) for (let k = 0; k < 4; k += 1) soma[k] += px[(y * lado + x) * 4 + k]
  }
  return soma.map((v) => v / n)
}

const luz = ([r, g, b]: number[]): number => r * 0.3 + g * 0.59 + b * 0.11
const naPista = [0.2, 1.8, 6.2, 4.2] as const
const DO_PROTOTIPO = [151, 143, 131]

describe('a rua do pintor da cidade', () => {
  it('tem a cor do protótipo, cruza sem sarjeta no meio e some embaixo do chão que o mestre põe depois', () => {
    const [deitada, em] = [rua('a', [[-6, 3], [14, 3]], 3), rua('b', [[3.2, -6], [3.2, 14]], 3)]
    const cor = media(pintar([deitada]), S, naPista, 40)
    DO_PROTOTIPO.forEach((v, k) => expect(Math.abs(cor[k] - v)).toBeLessThan(8))

    // A beira de uma passa pelo meio da outra: ali o chão é o mesmo do miolo do cruzamento, e não a sarjeta escura.
    const cruz = pintar([deitada, em])
    const naBeiraDaOutra = media(cruz, S, [1.7, 2.2, 1.95, 3.8], 40)
    expect(luz(naBeiraDaOutra) / luz(media(cruz, S, [2.4, 2.2, 4, 3.8], 40))).toBeGreaterThan(0.93)

    const canteiro = comTerreno({ id: 'c', op: 'add', modifiers: {}, shape: { kind: 'rect', cx: 3 * G, cy: 3 * G, w: 2 * G, h: 6 * G } }, { material: 'grama', larguraEmCasas: 1, borda: 0, contaComoChao: false })
    const tapada = pintar([deitada, canteiro])
    expect([media(tapada, S, [2.4, 2.4, 3.6, 3.6], 40)[3], Math.round(media(tapada, S, [5, 2.4, 6, 3.6], 40)[3])]).toEqual([0, 255])
    // O chão que já estava lá quando a rua passou fica embaixo dela.
    expect(Math.round(media(pintar([canteiro, deitada]), S, [2.4, 2.4, 3.6, 3.6], 40)[3])).toBe(255)
  })

  it('a rua que chega à borda do mapa acaba nela, reta e sem sarjeta; a que o mestre puxou para fora continua inteira', () => {
    const [fora, naBorda, noMeio] = [[5.1, 2.4, 6, 3.6], [4.6, 2.4, 4.95, 3.6], [3, 2.4, 4, 3.6]]
    const ateABorda = pintar([rua('a', [[0, 3], [5, 3]], 3)], 5)
    expect([media(ateABorda, S, fora, 40)[3], Math.round(media(ateABorda, S, naBorda, 40)[3])]).toEqual([0, 255])
    expect(luz(media(ateABorda, S, naBorda, 40)) / luz(media(ateABorda, S, noMeio, 40))).toBeGreaterThan(0.93)
    expect(Math.round(media(pintar([rua('a', [[0, 3], [14, 3]], 3)], 5), S, fora, 40)[3])).toBe(255)
  })

  it('a terra em volta das casas não cobre o chão que o mestre pôs à mão', () => {
    const semEle: CenaDoPintor = { casas: [[-2, 3, 0, 0, 0, 0]], quintal: [], ruas: [] }
    const posto: FloorPiece = { id: 'chao-a', op: 'add', modifiers: {}, material: 'areia', shape: { kind: 'rect', cx: 3 * G, cy: 3 * G, w: 4 * G, h: 4 * G } }
    const comEle: CenaDoPintor = { ...semEle, chaoDaMao: { grade: G, pecas: [posto] } }
    const terra = (cena: CenaDoPintor, onde: readonly number[]): number => {
      pintor.trocarCena(cena)
      return media(pintor.pintarAzulejo('quintal', 0, 0, 0) ?? new Uint8Array(S * S * 4), S, onde, 40)[3]
    }
    const [dentro, fora] = [[2.5, 2.5, 3.5, 3.5], [0.3, 2.5, 0.8, 3.5]]
    expect(terra(semEle, dentro)).toBeGreaterThan(60)
    expect(terra(comEle, dentro)).toBe(0)
    expect(terra(comEle, fora)).toBe(terra(semEle, fora))
    // Só o lugar dele se pinta de novo.
    expect([caixasMudadas(semEle, comEle).quintal, caixasMudadas(comEle, comEle).quintal]).toEqual([[[1, 1, 5, 5]], []])
  })

  it('a amostra do painel do Caminho é a cor que o chão tem no mapa', () => {
    const tortas = MATERIAIS_DO_CHAO.flatMap(({ textura, nome, amostra }) => {
      if (textura === null) return []
      const t = texturaDoCatalogo(textura)
      if (t === null) return [`${nome}: sem textura`]
      const naTela = textura === 'paralelepipedo'
        ? media(pintar([rua('a', [[-6, 3], [14, 3]], 3)]), S, naPista, 40)
        : media(pixelsDoLadrilho(t.cor, 128), 128, [0, 0, 1, 1], 128)
      const doPainel = [1, 3, 5].map((k) => Number.parseInt(amostra.slice(k, k + 2), 16))
      return doPainel.every((v, k) => Math.abs(v - naTela[k]) < 14) ? [] : [`${nome}: ${amostra} no painel, ${naTela.slice(0, 3).map(Math.round).join()} no mapa`]
    })
    expect(tortas).toEqual([])
    expect(MATERIAIS_DO_CHAO.map((m) => m.nome)).toEqual(expect.arrayContaining(['Paralelepípedo', 'Campo']))
  })
})
