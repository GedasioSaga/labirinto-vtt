import { expect, it } from 'vitest'
import { itemParaDar } from '../../../lib/itemParaDar'
import { frasesDoItem } from '../../../lib/itens/editorDoItem'
import type { CarriedItem } from '../../../types/map'
import { AGUA, GESTOS_DA_PLANTA, type IngredienteNaMesa } from '../bancadaLivre'
import type { AjustesDaMistura } from '../grupo'
import { trocarPorFrasco } from '../preparo'
import { INGREDIENTES } from '../tabela'
import { frascoDaMistura, misturar } from './misturar'
import { porDentroDe } from './porDentro'

/** O FRASCO NA MOCHILA: só empilha o que é igual de verdade, e o que já foi feito não muda. */

const PLANTAS = INGREDIENTES.filter(({ id }) => id !== AGUA).map(({ id }) => id)
const certo = (id: string): IngredienteNaMesa => ({ id, gesto: id === AGUA ? null : (porDentroDe(id)?.gesto ?? null) })
const mesaDe = (...ids: string[]): IngredienteNaMesa[] => ids.map(certo)

/** Toda mistura que a mesa aceita: de uma a três coisas, com os três gestos de cada planta. */
function todasAsMesas(): IngredienteNaMesa[][] {
  const comGesto = (mesas: IngredienteNaMesa[][], id: string): IngredienteNaMesa[][] => mesas.flatMap((mesa) => GESTOS_DA_PLANTA.map((gesto) => [...mesa, { id, gesto }]))
  const trios = PLANTAS.flatMap((a, i) => [[a], ...PLANTAS.slice(i + 1).flatMap((b, j) => [[a, b], ...PLANTAS.slice(i + j + 2).map((c) => [a, b, c])])])
  return trios.flatMap((ids) => {
    const mesas = ids.reduce(comGesto, [[]])
    return ids.length === 3 ? mesas : [...mesas, ...mesas.map((mesa) => [...mesa, { id: AGUA, gesto: null }])]
  })
}

it('de todas as misturas, com a mão boa ou fraca e com os números do mestre, o mesmo id é sempre o mesmo frasco', () => {
  const mesas = todasAsMesas()
  expect(mesas).toHaveLength(14_265)
  const doMestre: (AjustesDaMistura | undefined)[] = [undefined, { numeros: { 'aquatica.hp': 500, 'regra.alcance': 7 }, desligados: ['rubra.clara', 'olho.mania'] }]
  const conteudo = new Map<string, string>()
  const trocados = new Set<string>()
  for (const mesa of mesas) {
    for (const ajustes of doMestre) {
      const feito = misturar(mesa, ajustes)
      for (const qualidade of ['boa', 'fraca'] as const) {
        const { id, imagem: _imagem, ...resto } = frascoDaMistura(feito, qualidade, null)
        const escrito = JSON.stringify(resto)
        if ((conteudo.get(id) ?? escrito) !== escrito) trocados.add(id)
        conteudo.set(id, escrito)
      }
    }
  }
  expect([...trocados]).toEqual([])
  // O id do item viaja no fio, que tem teto.
  expect(Math.max(...[...conteudo.keys()].map((id) => id.length))).toBeLessThanOrEqual(64)
}, 60_000)

it('mudar o número vale para os próximos: o frasco já feito fica como estava, em outra pilha', () => {
  const plantas = ['aquatica', AGUA].map((id): CarriedItem => ({ id: `v-${id}`, nome: id, itemId: INGREDIENTES.find((um) => um.id === id)?.itemId, empilhavel: true, quantidade: 3 }))
  const faz = (mochila: readonly CarriedItem[], vaga: string, ajustes?: AjustesDaMistura): CarriedItem[] =>
    trocarPorFrasco(mochila, ['aquatica', AGUA], itemParaDar(frascoDaMistura(misturar(mesaDe('aquatica', AGUA), ajustes), 'boa', null), []), 1, vaga)?.mochila ?? []
  const depois = faz(faz(faz(plantas, 'a'), 'b'), 'c', { numeros: { 'aquatica.hp': 500 } })
  const frascos = depois.filter(({ itemId }) => itemId?.startsWith('alq_m_') === true)
  expect(frascos.map(({ quantidade, descricao }) => [quantidade ?? 1, descricao?.match(/Cura (\d+)/)?.[1]])).toEqual([[2, '90'], [1, '500']])
})
