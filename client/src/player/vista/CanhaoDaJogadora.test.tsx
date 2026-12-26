/**
 * O que a jogadora lê do próprio tiro (25/12/2026): com o alvo visto, "O seu tiro pegou Orc." toma o lugar de "A bala caiu
 * fora da sua vista.". E a ficha que ela viu ser pega recua e clareia na hora em que o mestre aplica (26/12/2026).
 */
import { act } from 'react'
import { Container } from 'pixi.js'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { registrarFichasDoImpacto } from '../../pixi/impactoNasFichas'
import type { MapData, Token } from '../../types/map'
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

it('o mestre aplicou: a ficha que ela viu ser pega recua e clareia; "não vale" e nome repetido à vista não mexem em ninguém', () => {
  const ficha = (id: string, name: string): Token => ({ id, characterId: null, name, x: 300, y: 100, size: 1, image: null })
  const map: MapData = { ...createEmptyMap('m', 'Patio', 20, 10, 50), tokens: [ficha('orc', 'Orc'), ficha('g1', 'Guarda'), ficha('g2', 'Guarda')] }
  const naTela = new Map(map.tokens.map((t) => [t.id, new Container()]))
  const passos = new Set<() => void>()
  const relogio = { add: (f: () => void) => passos.add(f), remove: (f: () => void) => passos.delete(f) }
  const soltar = registrarFichasDoImpacto((id) => naTela.get(id) ?? null, relogio as unknown as Parameters<typeof registrarFichasDoImpacto>[1] /* só o add e o remove são usados */)
  const decide = (n: number, decisao: 'valeu' | 'naoVale', pegos: string[]) => {
    act(() => raiz.render(<CanhaoDaJogadora map={map} grid={50} minhasFichas={[]} canhao={{ tiros: [], aviso: { n, em: performance.now(), recado: { resultado: { decisao, pegos } } } }} connection={connection} espelho={criarEspelhoDaCamera()} obstaculos={() => []} onIr={() => undefined} />))
    act(() => vi.advanceTimersByTime(60))
    for (const passo of [...passos]) passo()
    const mexeu = [...naTela].filter(([, c]) => c.pivot.x !== 0 || c.children.length > 0).map(([id]) => id)
    // Até o fim: a ficha volta ao lugar e o clarão sai dela.
    for (let i = 0; i < 40; i++) {
      act(() => vi.advanceTimersByTime(20))
      for (const passo of [...passos]) passo()
    }
    expect([...naTela.values()].map((c) => [Math.abs(c.pivot.x) < 0.01, c.children.length])).toEqual([[true, 0], [true, 0], [true, 0]])
    return mexeu
  }
  expect(decide(1, 'naoVale', ['Orc'])).toEqual([])
  expect(decide(2, 'valeu', ['Guarda'])).toEqual([])
  expect(decide(3, 'valeu', ['Orc', 'Guarda'])).toEqual(['orc'])
  soltar()
})
