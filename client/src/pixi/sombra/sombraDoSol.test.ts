import { expect, it } from 'vitest'
import { SOMBRAS_PADRAO } from '../../regras/sombra/leitura'
import { solDaCena, type SolDaCena } from '../../regras/sombra/sol'
import type { Periodo, RegionPoint } from '../../types/map'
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
function pintar(pes: readonly PeNoChao[], sol: SolDaCena, coluna = 0): (x: number, y: number) => number {
  const alvo = new Uint8Array(n * n * 4)
  const pedido: PedidoDoBloco = { coluna, linha: 0, lado: LADO, pxPorCasa: PX, grid: GRID, larguraDoMapa: 20, alturaDoMapa: 8, traco: { tipo: 'sol', sol }, pes }
  pintarPedaco(pedido, { x: 0, y: 0, w: n, h: n }, alvo)
  return (x, y) => alvo[(Math.floor(y * PX) + BEIRADA) * n * 4 + (Math.floor((x - coluna) * PX) + BEIRADA) * 4 + 3]
}

it('a sombra do sol cai para um lado de dia e para o outro à tarde, cresce com a altura, não abre buraco onde duas se cruzam e emenda no bloco vizinho', () => {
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
  for (let x = 2.2; x < 3.3; x += 0.05) expect(emU(x, 3.3), `dentro da sombra em ${x.toFixed(2)}`).toBeGreaterThan(245)

  // A sombra atravessa a divisa dos blocos (casa 8): a beirada de um é o miolo do outro.
  const naDivisa = peca([[7.2, 3], [7.8, 3], [7.8, 4], [7.2, 4]], 1.8)
  const deCa = pintar([naDivisa], solDe('dia'))
  const deLa = pintar([naDivisa], solDe('dia'), LADO)
  for (let y = 3; y < 5; y += 0.1) expect(Math.abs(deCa(8 + 0.5 / PX, y) - deLa(8 + 0.5 / PX, y)), `costura em ${y.toFixed(1)}`).toBeLessThanOrEqual(1)
  expect(deLa(8.02, 4.1), 'a sombra passou para o outro bloco').toBeGreaterThan(200)
})
