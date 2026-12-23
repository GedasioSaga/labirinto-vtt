import { Texture } from 'pixi.js'
import { afterEach, expect, it } from 'vitest'
import { QUADRO_DA_BIBLIOTECA } from '../../carimbos/arte'
import { definirSolDaCena, definirSombrasDaCena } from '../../lib/sombra'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { solDaCena, type SolDaCena } from '../../regras/sombra/sol'
import type { Periodo, RegionPoint } from '../../types/map'
import { createCarimbosRenderer, type PedacoDeSombra } from '../drawCarimbos'
import { BEIRADA, pintarPedaco, type PedidoDoBloco, type PeNoChao } from './pinturaDoBloco'

const GRID = 64
const LADO = 8
const PX = 24
const n = LADO * PX + 2 * BEIRADA

function peca(casas: readonly (readonly [number, number])[], altura: number): PeNoChao {
  const contorno: RegionPoint[] = casas.map(([x, y]) => ({ x: x * GRID, y: y * GRID }))
  const xs = contorno.map((p) => p.x)
  const ys = contorno.map((p) => p.y)
  return { contornos: [contorno], parte: 1, forca: 1, altura, caixa: { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) } }
}

function solDe(periodo: Periodo): SolDaCena {
  const sol = solDaCena(SOMBRAS_PADRAO, { periodo })
  if (sol === null) throw new Error('sem sol')
  return sol
}

/** O escuro (0 a 255) numa casa do mapa, lido no bloco que a tem. */
function pintar(pes: readonly PeNoChao[], sol: SolDaCena, coluna = 0, telhados: readonly PeNoChao[] = []): (x: number, y: number) => number {
  const alvo = new Uint8Array(n * n * 4)
  const pedido: PedidoDoBloco = { coluna, linha: 0, lado: LADO, pxPorCasa: PX, grid: GRID, larguraDoMapa: 20, alturaDoMapa: 8, traco: { tipo: 'sol', sol }, pes, telhados }
  pintarPedaco(pedido, { x: 0, y: 0, w: n, h: n }, alvo)
  return (x, y) => alvo[(Math.floor(y * PX) + BEIRADA) * n * 4 + (Math.floor((x - coluna) * PX) + BEIRADA) * 4 + 3]
}

afterEach(() => {
  definirSombrasDaCena(undefined)
  definirSolDaCena(null)
})

it('a sombra do sol cai para um lado de dia e para o outro à tarde, cresce com a altura, não abre buraco onde duas se cruzam e emenda no bloco vizinho; a casa com telhado faz a do quarteirão inteiro, e a borda macia vale para a parede e para o carimbo', () => {
  // Uma coluna de 1 casa e 1,8 de altura, no meio do bloco.
  const coluna = peca([[3, 3], [4, 3], [4, 4], [3, 4]], 1.8)
  const dia = pintar([coluna], solDe('dia'))
  const tarde = pintar([coluna], solDe('tarde'))
  expect(dia(4.2, 4.1), 'à direita, de dia').toBeGreaterThan(200)
  expect(dia(2.7, 4.1), 'à esquerda, de dia').toBeLessThan(20)
  expect(tarde(2.5, 4.1), 'à esquerda, à tarde').toBeGreaterThan(200)
  expect(tarde(4.2, 4.1), 'à direita, à tarde').toBeLessThan(20)

  const baixa = pintar([peca([[3, 3], [4, 3], [4, 4], [3, 4]], 0.4)], solDe('dia'))
  expect(dia(3.6, 4.45), 'a alta chega longe').toBeGreaterThan(200)
  expect(baixa(3.6, 4.45), 'a baixa não').toBeLessThan(20)

  // A peça em U, com os braços colados: a sombra de um passa por baixo do outro, e onde as duas se cruzam é tudo cheio.
  const emU = pintar([peca([[2, 2], [3, 2], [3, 4], [2.6, 4], [2.6, 2.5], [2.4, 2.5], [2.4, 4], [2, 4]], 1.8)], solDe('dia'))
  for (let x = 2.2; x < 3.25; x += 0.05) expect(emU(x, 3.3), `dentro da sombra em ${x.toFixed(2)}`).toBeGreaterThan(245)

  // A sombra atravessa a divisa dos blocos (casa 8): a beirada de um é o miolo do outro.
  const naDivisa = peca([[7.2, 3], [7.8, 3], [7.8, 4], [7.2, 4]], 1.8)
  const deCa = pintar([naDivisa], solDe('dia'))
  const deLa = pintar([naDivisa], solDe('dia'), LADO)
  for (let y = 3; y < 5; y += 0.1) expect(Math.abs(deCa(8 + 0.5 / PX, y) - deLa(8 + 0.5 / PX, y)), `costura em ${y.toFixed(1)}`).toBeLessThanOrEqual(1)
  expect(deLa(8.02, 4.1), 'a sombra passou para o outro bloco').toBeGreaterThan(200)

  // Duas casas encostadas, só pelo telhado (a jogadora ainda não viu parede nenhuma): sombra na rua, e nada no chão de dentro de nenhuma das duas.
  const casas = [peca([[2, 2], [4, 2], [4, 4], [2, 4]], 1.8), peca([[4, 2], [5, 2], [5, 3.5], [4, 3.5]], 1.8)]
  const rua = pintar([], solDe('dia'), 0, casas)
  expect(rua(3.2, 4.4), 'na rua, embaixo da casa').toBeGreaterThan(200)
  expect(rua(5.2, 3), 'na rua, ao lado da outra').toBeGreaterThan(200)
  expect(rua(3, 3), 'dentro da casa').toBe(0)
  expect(rua(4.2, 3), 'dentro da vizinha').toBe(0)
  expect(rua(1.7, 3), 'do lado do sol').toBe(0)

  // A BORDA MACIA. Na parede, cada passo do controle conta, também do "firme" ao de fábrica.
  const naBeira = (desfoque: number): number => pintar([coluna], { x: 1, y: 0, comprimento: 1, desfoque, forca: 1 })(5.8 + 2.5 / PX, 3.5)
  const beiras = [0, 0.06, 0.12, 0.6].map(naBeira)
  expect(beiras, JSON.stringify(beiras)).toEqual([...new Set(beiras)].sort((a, b) => a - b))
  // No carimbo: a mesma borda, em px do mapa, e a sombra que encosta na divisa passa a cair também no pedaço vizinho.
  const pintados: PedacoDeSombra[] = []
  const pedra = createCarimbosRenderer({
    assar: () => ({ corpo: new Texture(), quadro: QUADRO_DA_BIBLIOTECA, sombra: document.createElement('canvas'), chao: false }),
    pintarPedaco: (pedaco) => {
      pintados.push(pedaco)
      return new Texture()
    },
  })
  const bordaCom = (desfoque: number): { borda: number; pedacos: number } => {
    pintados.length = 0
    definirSolDaCena({ ...solDe('dia'), desfoque })
    return { borda: pintados[0]?.borda ?? -1, pedacos: pintados.length }
  }
  definirSombrasDaCena(SOMBRAS_PADRAO)
  definirSolDaCena({ ...solDe('dia'), desfoque: 0.5 })
  pedra.atualizar({ cena: 'c', mapa: { width: 20, height: 20, grid: GRID }, carimbos: [{ id: 'p', tipo: 'pedra', x: 5 * GRID, y: 5 * GRID, tamanho: 1.5 * GRID, giro: 0 }], importados: undefined })
  expect(bordaCom(0)).toEqual({ borda: 0, pedacos: 1 })
  const macia = bordaCom(1)
  expect(macia.borda / GRID).toBeCloseTo(0.41, 1)
  expect(macia.pedacos, 'a beira macia passa para o pedaço vizinho').toBeGreaterThan(1)
  pedra.destruir()
})
