import { expect, it } from 'vitest'
import { ITENS_DE_FABRICA } from '../../regras/alquimia/itens'
import { frasesDoItem } from './editorDoItem'

it('o antídoto diz que vai em quem usa ou num aliado, como o botão da jogadora', () => {
  const ctx = { nomeDoItem: () => null, nomeDoAtributo: (id: string) => id, armasQueAceitam: () => [] }
  const usaSe = (item: Parameters<typeof frasesDoItem>[0]): string | undefined => frasesDoItem(item, ctx).find((frase) => frase.startsWith('Usa-se: '))
  const antidoto = ITENS_DE_FABRICA.find((item) => item.id === 'alq_antidoto')
  if (antidoto === undefined) throw new Error('sem o antídoto')
  expect(usaSe(antidoto)).toMatch(/^Usa-se: em quem usa ou num aliado \(/)
})
