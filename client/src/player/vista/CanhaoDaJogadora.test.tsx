/** O que a jogadora lê do próprio tiro (25/12/2026): com o alvo visto, "O seu tiro pegou Orc." toma o lugar de "A bala caiu fora da sua vista.". */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { CanhaoDaPagina } from '../conexao/canhaoNaConexao'
import { criarEspelhoDaCamera } from '../espelhoDaCamera'
import { CanhaoDaJogadora } from './CanhaoDaJogadora'

const connection = { pegarCanhao: () => false, atirarDoCanhao: () => false, largarCanhao: () => undefined }
let caixa: HTMLDivElement
let raiz: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] })
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  vi.useRealTimers()
})

it('com o alvo visto, o recado do resultado cala o "caiu fora da sua vista"; sem resultado, ele fica', () => {
  const mostra = (canhao: CanhaoDaPagina) => act(() => raiz.render(<CanhaoDaJogadora map={null} grid={50} minhasFichas={[]} canhao={canhao} connection={connection} espelho={criarEspelhoDaCamera()} obstaculos={() => []} onIr={() => undefined} />))
  const passa = (ms: number) => act(() => vi.advanceTimersByTime(ms))
  const recados = () => [...caixa.querySelectorAll('.lb-canhao-dela__recado')].map((p) => p.textContent)
  const tiros: CanhaoDaPagina['tiros'] = [{ id: 't1', modelo: 'muralha', forma: 'reta', voo: 0.5, area: 1, quedas: [], foraDaVista: true, recebidoEm: performance.now() }]

  mostra({ tiros })
  expect(recados(), 'a bala ainda voa').toEqual([])
  passa(600)
  expect(recados()).toEqual(['A bala caiu fora da sua vista.'])
  // O mestre decidiu enquanto o aviso ainda estava na tela.
  mostra({ tiros, aviso: { n: 1, em: performance.now(), recado: { resultado: { decisao: 'valeu', pegos: ['Orc'] } } } })
  expect(recados()).toEqual(['O seu tiro pegou Orc.'])
  passa(20_000)
  expect(recados()).toEqual([])
})
