import { afterEach, expect, it } from 'vitest'
import { chaveDoMovel, textoDaChave } from '../pixi/moveis/chaveDoMovel'
import { malhasDosMateriais } from '../pixi/paredesComMaterial'
import { SOMBRAS_PADRAO } from '../regras/sombra/leitura'
import type { Wall } from '../types/map'
import { criarMovel } from './doMobilia/catalogo'
import { definirSombrasDaCena } from './sombra'

/**
 * SOMBRAS NOVAS LIGADAS (22/12/2026, item 1): a sombra que vinha pintada na parede e no móvel sai de cena, para não somar
 * com a do chão. Desligadas, a malha e a chave são as de antes, sem mudar um número.
 */
const parede: Wall = { id: 'a', x1: 0, y1: 0, x2: 256, y2: 0, blocksLight: true, blocksMove: true, door: null, material: 'castelo' }
const mesa = criarMovel('mesa', { x: 320, y: 320 }, 64, 'mesa')

function agora(): { cima: unknown; baixo: readonly number[]; mesa: string } {
  const [malha] = malhasDosMateriais([parede], 64)
  const chave = chaveDoMovel(mesa, 1, 1)
  if (chave === null) throw new Error('a mesa tem desenho')
  return { cima: malha.cima, baixo: [...malha.baixo.posicoes], mesa: textoDaChave(chave) }
}

afterEach(() => {
  definirSombrasDaCena(undefined)
})

it('ligar tira a sombra pintada na parede e no móvel e deixa o topo igual; desligar devolve tudo', () => {
  const antes = agora()
  expect(definirSombrasDaCena({ ...SOMBRAS_PADRAO, ligado: false }), 'desligada é o mesmo que sem o campo').toBe(false)
  expect(agora()).toEqual(antes)

  expect(definirSombrasDaCena(SOMBRAS_PADRAO)).toBe(true)
  const ligadas = agora()
  expect(ligadas.cima).toEqual(antes.cima)
  // Sem as sombras, a malha de baixo é só o contorno: não passa de 3 px da face (meia espessura de 10 px).
  const longe = (posicoes: readonly number[]): number => Math.max(...posicoes.filter((_, i) => i % 2 === 1).map(Math.abs))
  expect(longe(antes.baixo)).toBeGreaterThan(14)
  expect(longe(ligadas.baixo)).toBeLessThan(13)
  expect(ligadas.mesa).toBe(`${antes.mesa}|c0`)
  expect(definirSombrasDaCena({ ...SOMBRAS_PADRAO, pe: { largura: 1, forca: 1 } }), 'mudar um número não refaz parede nem móvel').toBe(false)

  expect(definirSombrasDaCena(undefined)).toBe(true)
  expect(agora()).toEqual(antes)
})
