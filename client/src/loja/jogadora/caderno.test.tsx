/** O CADERNO E OS BOTÕES DELA: a senha do balcão mesmo sem "Pegar de volta"; o que não dá para pagar não oferece Pagar. */
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import type { ChaveNaTela, LinhaDaBandeja, MesaDela, VitrineParaEla } from '../../regras/loja/vista'
import { CadernoDela } from './Caderno'
import { FazeresDela } from './Faixa'

const MESA: MesaDela = {
  bolsa: 10, animo: 'calma', mochila: [], leva: [], entrega: [], conta: { etiqueta: 0, leva: 0, entrega: 0, saldo: 0, sobra: 10, poupou: 0 }, pagando: false, acordo: null, negocio: null, fila: null, gente: [], com: [],
  barrado: [], conversado: [], bilhetes: [], recompra: [], deperto: null,
}
const vitrine = (tem: ChaveNaTela[]): VitrineParaEla => ({ nome: 'Armazém', cenario: 'feira', porPagina: 24, prateleiras: [], itens: [], noticias: [], tem })
const nada = (): void => undefined

it('o botão do caderno aparece com o balcão ligado, e a palavra dita vai ao mestre como foi escrita; a última disputada no lance e o que é só de presente não se pagam', () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  const casa = document.createElement('div')
  document.body.append(casa)
  const root = createRoot(casa)
  const botoes = (tem: ChaveNaTela[], mesa: MesaDela = MESA): HTMLButtonElement[] => {
    act(() => root.render(<FazeresDela vitrine={vitrine(tem)} mesa={mesa} esperando={false} caderno={false} aoPagar={nada} aoPendurar={nada} aoPresentear={nada} aoDisputar={nada} aoPechinchar={nada} aoCaderno={nada} aoPassarAVez={nada} aoSair={nada} />))
    return [...casa.querySelectorAll('button')]
  }
  const botaoDoCaderno = (tem: ChaveNaTela[]): boolean => botoes(tem).some((b) => b.textContent === 'Caderno')
  expect([botaoDoCaderno([]), botaoDoCaderno(['balcao']), botaoDoCaderno(['recompra'])]).toEqual([false, true, true])

  const linha = (nome: string, valor: number, mais: Partial<LinhaDaBandeja> = {}): LinhaDaBandeja => ({ id: nome, nome, desenho: 'curiosidade', n: 1, valor, ...mais })
  const vale = (tem: ChaveNaTela[], mesa: MesaDela): string[] => botoes(tem, mesa).filter((b) => !b.disabled).map((b) => b.textContent ?? '')
  const comElmo: MesaDela = { ...MESA, leva: [linha('Elmo', 8)], conta: { ...MESA.conta, etiqueta: 8, leva: 8, saldo: 8, sobra: 2 } }
  expect(vale(['fiado'], { ...comElmo, disputada: ['Elmo'] })).toEqual(expect.arrayContaining(['Pagar 8', 'Pendurar a conta']))
  const noLance = vale(['fiado'], { ...comElmo, disputada: ['Elmo'], porLance: true })
  expect(noLance).toContain('Disputar no lance')
  expect(noLance.filter((nome) => /^Pagar|^Pendurar/.test(nome))).toEqual([])
  const comFlor = vale(['amizade'], { ...MESA, entrega: [linha('Flor', 0, { presente: true })] })
  expect(comFlor).toContain('Dar de presente')
  expect(comFlor.filter((nome) => /^Pagar|^Vender|^Trocar|^Pechinchar/.test(nome))).toEqual([])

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
