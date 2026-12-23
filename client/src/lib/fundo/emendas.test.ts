/**
 * O TOM DO REMENDO SÓ SAI DO QUE ELA CONHECE (23/12/2026, item 27). Uma fila de quartos: o segredo da esquerda é tapado com o
 * chão que fica encostado em outro segredo, de cor forte. Se a beira fosse medida nesse outro segredo, a cor dele mancharia o
 * remendo. Mutação que deixa vermelho: em `emendas.ts`, tirar o `fonteLivre`.
 */
import { expect, it } from 'vitest'
import { acertarTom, detalheDaBeira } from './acertoDoTom'
import { DE_VERDADE, NADA, REMENDO } from './conhecido'
import { emendasDosRemendos } from './emendas'

const LADO = 8
const COLUNAS = 9
/** O chão clareia da esquerda para a direita; o que ela não conhece é magenta. */
const CORES = [100, 104, 0, 0, 116, 120, 124, 0, 132].map((claro) => (claro === 0 ? [255, 0, 255] : [claro, claro, claro]))
const TAPADOS = [2, 3]
const PASSO = { dx: 3, dy: 0 }

const quartoDaImagem = (coluna: number): Uint8ClampedArray => Uint8ClampedArray.from({ length: LADO * LADO * 4 }, (_, i) => (i % 4 === 3 ? 255 : CORES[coluna][i % 4]))

it('o tom vem da beira que ela conhece, nunca do segredo ao lado da fonte, e o que já foi não muda', () => {
  const grade = { colunas: COLUNAS, linhas: 1, lado: LADO }
  const quartos = Uint8Array.from(CORES, (_, q) => (TAPADOS.includes(q) ? REMENDO : q === 7 ? NADA : DE_VERDADE))
  const copia = { largura: 1, altura: 1, escala: 1, px: new Uint8ClampedArray(4) }
  const aparencia = { cor: Float32Array.from(CORES.flat()), aspereza: new Float32Array(COLUNAS), salto: new Float32Array(COLUNAS), copia }
  const pedido = { grade, aparencia, quartos, passos: new Map(TAPADOS.map((q) => [q, PASSO])), livre: (q: number) => quartos[q] === DE_VERDADE }
  const emendas = emendasDosRemendos({ ...pedido, jaForam: new Map() })

  const colunasLidas = [...emendas.values()].flat().flatMap(({ dele, meu }) => [dele.x / LADO, meu.x / LADO])
  expect(new Set(colunasLidas)).toEqual(new Set([1, 4]))

  // O remendo é a coluna 5, mais clara, com o tom puxado para o da coluna 1, a vizinha de verdade.
  const pintado = quartoDaImagem(2 + PASSO.dx)
  acertarTom(pintado, LADO, (emendas.get(2) ?? []).map((emenda) => ({ ...emenda, detalhe: detalheDaBeira(quartoDaImagem(emenda.dele.x / LADO), quartoDaImagem(emenda.meu.x / LADO), LADO, emenda) })))
  const [r, g, b] = pintado
  expect([r, g, b]).toEqual([108, 108, 108])

  expect([...emendasDosRemendos({ ...pedido, jaForam: emendas }).keys()]).toEqual([])
})
