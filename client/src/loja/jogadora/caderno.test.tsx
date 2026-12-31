/** O CADERNO DELA: com "Debaixo do balcão" ligado há onde dizer a senha, mesmo sem "Pegar de volta". */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { ChaveNaTela, MesaDela, VitrineParaEla } from '../../regras/loja/vista'
import { CadernoDela } from './Caderno'
import { FazeresDela } from './Faixa'

const MESA: MesaDela = {
  bolsa: 10, animo: 'calma', mochila: [], leva: [], entrega: [], conta: { etiqueta: 0, leva: 0, entrega: 0, saldo: 0, sobra: 10, poupou: 0 }, pagando: false, acordo: null, negocio: null, fila: null, gente: [], com: [],
  barrado: [], conversado: [], bilhetes: [], recompra: [], deperto: null,
}
const vitrine = (tem: ChaveNaTela[]): VitrineParaEla => ({ nome: 'Armazém', cenario: 'feira', porPagina: 24, prateleiras: [], itens: [], noticias: [], tem })
const nada = (): void => undefined

it('o botão do caderno aparece com o balcão ligado, e a palavra dita vai ao mestre como foi escrita', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const casa = document.createElement('div')
  document.body.append(casa)
  const root = createRoot(casa)
  const botaoDoCaderno = (tem: ChaveNaTela[]): boolean => {
    act(() => root.render(<FazeresDela vitrine={vitrine(tem)} mesa={MESA} esperando={false} caderno={false} aoPagar={nada} aoPendurar={nada} aoPresentear={nada} aoDisputar={nada} aoPechinchar={nada} aoCaderno={nada} aoPassarAVez={nada} aoSair={nada} />))
    return [...casa.querySelectorAll('button')].some((b) => b.textContent === 'Caderno')
  }
  expect([botaoDoCaderno([]), botaoDoCaderno(['balcao']), botaoDoCaderno(['recompra'])]).toEqual([false, true, true])

  const aoFazer = vi.fn()
  act(() => root.render(<CadernoDela tem={['balcao']} mesa={MESA} aoFazer={aoFazer} aoFechar={nada} />))
  expect(casa.textContent).not.toContain('Vendido hoje')
  const campo = casa.querySelector<HTMLInputElement>('input')
  if (campo === null) throw new Error('sem onde dizer a senha')
  campo.value = 'maré alta'
  act(() => campo.form?.requestSubmit())
  expect([aoFazer.mock.calls, campo.value]).toEqual([[[{ t: 'senha', texto: 'maré alta' }]], ''])
  act(() => root.unmount())
  casa.remove()
})
