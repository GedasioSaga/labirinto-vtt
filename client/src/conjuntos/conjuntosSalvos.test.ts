/** "Meus conjuntos": a peça guardada é só como ela é, e volta igual do disco. */
import { expect, it } from 'vitest'
import type { Carimbo, Prop } from '../types/map'
import { conjuntoNovo, conjuntosDoTexto, serializarConjuntos, visualDoCarimbo, visualDoObjeto, type PecaDoConjunto } from './conjuntosSalvos'

const MESA: Prop = {
  id: 'p1', src: '', x: 640, y: 320, width: 128, height: 64, linkedMapPath: 'maps/porao.json', mobilia: 'mesa', rotation: 90, emCima: true, desgaste: 'velho', alturaDaSombra: 1.5,
  hidden: true, playerLabel: 'cofre do capitão', barraPassagem: true,
}
const PEDRA: Carimbo = { id: 'c1', tipo: 'pedras', x: 700, y: 320, tamanho: 64, giro: 30, locked: true, barra: true, copa: false }

it('guarda só como a peça é (nada de segredo, link ou nome), e volta igual do disco; o torto sai e é contado', () => {
  const visualDaMesa = visualDoObjeto(MESA)
  const visualDaPedra = visualDoCarimbo(PEDRA)
  if (visualDaMesa === null || visualDaPedra === null) throw new Error('as duas peças são do catálogo')
  const pecas: PecaDoConjunto[] = [
    { tipo: 'objeto', dx: -1, dy: 0, largura: 2, altura: 1, visual: visualDaMesa },
    { tipo: 'carimbo', dx: 1.5, dy: 0.5, tamanho: 1, visual: visualDaPedra },
  ]
  const conjunto = conjuntoNovo('  Mesa do capitão ', pecas, new Date('2026-12-22T06:00:00Z'), 'conjunto_1')
  expect(conjunto).toEqual({ id: 'conjunto_1', nome: 'Mesa do capitão', criadoEm: '2026-12-22T06:00:00.000Z', largura: 4, altura: 1.5, pecas })
  if (conjunto === null) return
  const texto = serializarConjuntos([conjunto])
  for (const segredo of ['porao', 'cofre', 'hidden', 'barraPassagem', 'locked']) expect(texto).not.toContain(segredo)
  expect(conjuntosDoTexto(texto)).toEqual({ conjuntos: [conjunto], versao: 1, tortos: 0 })

  const torto = { versao: 1, conjuntos: [conjunto, { ...conjunto }, { id: 'sem_peca', nome: 'Vazio', pecas: [{ tipo: 'objeto', dx: 0, dy: 0, largura: 1, altura: 1, visual: { mobilia: 'nave' } }] }] }
  expect(conjuntosDoTexto(JSON.stringify(torto))).toEqual({ conjuntos: [conjunto], versao: 1, tortos: 2 })
  // Imagem do computador só existe naquele mapa: não entra em conjunto.
  expect([visualDoCarimbo({ ...PEDRA, tipo: 'importado:farol' }), visualDoObjeto({ ...MESA, mobilia: undefined })]).toEqual([null, null])
})
