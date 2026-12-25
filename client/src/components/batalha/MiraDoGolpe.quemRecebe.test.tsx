import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it } from 'vitest'
import { itensParaJogador } from '../../lib/batalha/itemNaBatalha'
import { itemParaDar } from '../../lib/itemParaDar'
import { ITENS_DE_FABRICA } from '../../regras/alquimia/itens'
import { frascoDaMistura, misturar } from '../../regras/alquimia/livre/misturar'
import type { ItemDoCatalogo } from '../../lib/itens/modelo'
import { golpesDosItensDoJogador, type AlvoNaMira } from './dadosDoMenu'
import { MiraDoGolpe } from './MiraDoGolpe'

/** A mira diz quem recebe de verdade: a área que pega todos não é "você e aliados". */

const ALVOS: readonly AlvoNaMira[] = [
  { tokenId: 'tok_lara', nome: 'Lara', lado: 'eu', caiu: false },
  { tokenId: 'tok_orc', nome: 'Orc', lado: 'outro', caiu: false },
]
const agua = { id: 'agua', gesto: null }
const GAS = frascoDaMistura(misturar([{ id: 'liana', gesto: 'ferver' }, agua]), 'boa', null)

function legendaDe(item: ItemDoCatalogo): string {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const [golpe] = golpesDosItensDoJogador(itensParaJogador([{ id: 'vaga', ...itemParaDar(item, []) }]), null)
  const raiz = document.body.appendChild(document.createElement('div'))
  const root = createRoot(raiz)
  act(() => root.render(<MiraDoGolpe golpe={golpe} carga={0} alvos={ALVOS} onLancar={() => true} onVoltar={() => undefined} />))
  const legenda = raiz.querySelector('.bt-mira__alvos legend')?.textContent ?? ''
  act(() => root.unmount())
  raiz.remove()
  return legenda
}

it('o frasco de gás diz que pega os dois lados, e o antídoto continua sendo para você e aliados', () => {
  expect(legendaDe(GAS)).toBe('Quem recebe · quem estiver na área, dos dois lados; Espaço marca, ou clique na ficha no mapa')
  const antidoto = ITENS_DE_FABRICA.find(({ id }) => id === 'alq_antidoto')
  if (antidoto === undefined) throw new Error('sem o antídoto')
  expect(legendaDe(antidoto)).toBe('Quem recebe · você e aliados; Espaço marca, ou clique na ficha no mapa')
})
