import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { pararDeEsperar, receberCassino, type CassinoDoJogador } from '../../../player/estadoDoCassino'
import type { CassinoGiroMessage, CassinoMaquinaMessage } from '../../../net/protocoloDoCassino'
import { CassinoOverlay, type AcoesDoCassino } from './CassinoOverlay'

/**
 * O QUE A TELA CONTA, E QUANDO: o mestre paga antes de os rolos pararem, e nada na tela pode dizer isso antes. Se a conexão ou a
 * batalha entram no meio, os rolos param, ela sabe o que houve com as fichas dela e o mapa volta a aparecer.
 */

const CONTA = { saldo: 100, modo: 'mentira', cotacao: 10, bolsa: 0, pilha: 0, pote: 2 } as const
const MAQUINA: CassinoMaquinaMessage = { type: 'cassino.maquina', sessao: 's', pinId: 'd1', tokenId: 'ana', peca: 'moderno', npc: 'Sorte', fala: '', apostaMinima: 1, conta: CONTA, vez: 0, balcaoAqui: true, som: 0, festa: 0 }
const RODADA = { janela: Array.from({ length: 5 }, () => ['sete', 'sete', 'sete'] as const), ganhos: [], premio: 402 }
/** O prêmio grande com as 9 linhas: a mesa zera e o saldo sobe, tudo já nesta mensagem. */
const GRANDE: CassinoGiroMessage = { type: 'cassino.giro', sessao: 's', vez: 1, aposta: { valor: 1, linhas: 9 }, giro: { rodadas: [RODADA], premio: 402, grande: { doPote: 2 } }, conta: { ...CONTA, saldo: 493, pote: 0 } }

let raiz: Root
let cassino: CassinoDoJogador
const fechar = vi.fn()
const acoes: AcoesDoCassino = {
  entrarNoCassino: () => undefined,
  trocarNoCassino: () => false,
  pilhaDoCassino: () => false,
  fecharCassino: fechar,
  girarNoCassino: () => {
    cassino = { ...cassino, vez: cassino.vez + 1, esperando: true, pedido: 'giro' }
    return true
  },
}

const mostrar = (mais: { emBatalha?: boolean } = {}) => act(async () => raiz.render(<CassinoOverlay cassino={cassino} acoes={acoes} {...mais} />))
const passar = (ms: number) => act(async () => void (await vi.advanceTimersByTimeAsync(ms)))
const chega = (msg: Parameters<typeof receberCassino>[1]) => {
  const novo = receberCassino(cassino, msg)
  if (novo === undefined) throw new Error('a máquina sumiu')
  cassino = novo
}
const texto = (seletor: string): string => document.querySelector(`.cassino ${seletor}`)?.textContent ?? ''
const naTela = () => ({ saldo: texto('.cas-saldo strong'), tabela: texto('.cas-premios__grande strong'), letreiro: texto('.cas-letreiro'), recado: texto('.cas-recado'), botao: texto('.cas-botao') })
const girar = async () => {
  await act(async () => document.querySelector<HTMLButtonElement>('.cas-botao')?.click())
  await mostrar()
}

beforeEach(async () => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'setInterval', 'clearInterval', 'requestAnimationFrame', 'cancelAnimationFrame', 'performance'] })
  vi.stubGlobal('matchMedia', () => ({ matches: true, addEventListener: () => undefined, removeEventListener: () => undefined }))
  fechar.mockClear()
  const caixa = document.createElement('div')
  document.body.append(caixa)
  raiz = createRoot(caixa)
  const { type: _type, conta, vez, ...convite } = MAQUINA
  cassino = { sessao: 's', convite, perguntando: false, conta, vez, esperando: false, encenar: false }
  await mostrar()
})

afterEach(async () => {
  await act(async () => raiz.unmount())
  document.body.replaceChildren()
  vi.useRealTimers()
  vi.unstubAllGlobals()
})

it('com o prêmio grande já pago, o saldo, a tabela e o letreiro só mudam quando o último rolo para', async () => {
  expect(naTela()).toMatchObject({ saldo: '100', tabela: '402', letreiro: 'Prêmio grande 402' })
  await girar()
  chega(GRANDE)
  await mostrar()
  // A aposta de outra pessoa também mexe no pote no meio do giro.
  chega({ type: 'cassino.conta', sessao: 's', conta: { ...GRANDE.conta, pote: 1 } })
  await mostrar()
  for (let ms = 0; ms < 2_600; ms += 200) {
    await passar(200)
    expect(naTela(), `${ms + 200} ms`).toMatchObject({ saldo: '91', tabela: '402', letreiro: 'Prêmio grande 402', recado: '', botao: 'Parar' })
  }
  await passar(1_500)
  expect(naTela()).toMatchObject({ saldo: '493', tabela: '401', letreiro: 'Prêmio grande 401', recado: 'Prêmio grande: 402 fichas!', botao: 'Girar' })
})

it('no prêmio grande a tela para um instante, depois o valor sobe; o primeiro toque o traz inteiro, e só o segundo gira', async () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false, addEventListener: () => undefined, removeEventListener: () => undefined }))
  Element.prototype.animate ??= () => ({ cancel: () => undefined }) as unknown as Animation
  cassino = { ...cassino, sessao: 'f', convite: { ...cassino.convite, sessao: 'f', festa: 100 } }
  await mostrar()
  await girar()
  chega({ ...GRANDE, sessao: 'f' })
  await mostrar()
  const segura = () => document.querySelector('.cassino')?.hasAttribute('data-segura') === true
  for (let i = 0; i < 60 && !segura(); i++) await passar(100)
  expect(segura()).toBe(true)
  expect(naTela(), 'parada, a tela ainda não diz quanto').toMatchObject({ saldo: '91', recado: '' })
  await passar(1_100)
  expect(naTela()).toMatchObject({ botao: 'Pular', recado: '' })
  const antes = cassino.vez
  await act(async () => document.querySelector<HTMLButtonElement>('.cas-botao')?.click())
  await passar(800)
  expect([texto('.cas-placa__valor'), naTela().saldo, cassino.vez]).toEqual(['+402', '493', antes])
  await girar()
  expect(cassino.vez).toBe(antes + 1)
})

it('o pedido que se perdeu na queda: os rolos param, nada foi cobrado, e ela pode girar de novo', async () => {
  await girar()
  await passar(1_000)
  await act(async () => document.querySelector<HTMLButtonElement>('.cas-botao')?.click())
  expect(naTela()).toMatchObject({ saldo: '91', botao: 'Parando' })
  chega({ ...MAQUINA, volta: true })
  await mostrar()
  expect(naTela()).toMatchObject({ saldo: '100', botao: 'Girar' })
  expect(naTela().recado).toContain('Nada foi cobrado')
  // O que chegou ao mestre volta com o giro, e a tela o mostra em vez de dizer que se perdeu.
  await girar()
  chega({ ...MAQUINA, volta: true, vez: 2, conta: GRANDE.conta, ultimo: { vez: 2, aposta: GRANDE.aposta, giro: GRANDE.giro } })
  await mostrar()
  await passar(5_000)
  expect(naTela()).toMatchObject({ saldo: '493', recado: 'Prêmio grande: 402 fichas!' })
})

it('o mestre não respondeu: os rolos param, a tela diz e dá o botão; a mesa reaberta segue na mesma tela, com a aposta dela', async () => {
  const botao = (nome: string) => [...document.querySelectorAll<HTMLButtonElement>('.cas-mesa button')].find(({ textContent }) => textContent === nome)
  await act(async () => botao('5')?.click())
  await girar()
  await passar(1_000)
  cassino = pararDeEsperar(cassino)
  await mostrar()
  expect(naTela()).toMatchObject({ saldo: '100', botao: 'Girar' })
  expect(naTela().recado).toContain('O mestre não respondeu')
  await act(async () => botao('Tentar de novo')?.click())
  await mostrar()
  expect([cassino.vez, naTela().botao, botao('Tentar de novo')]).toEqual([1, 'Parar', undefined])
  expect(document.activeElement, 'o botão saiu, e a barra de espaço ainda gira').toBe(document.querySelector('.cassino'))
  // O mestre reabriu a mesa com este giro no ar.
  chega({ ...MAQUINA, sessao: 's2', de: 's', volta: true, vez: 1, conta: { ...CONTA, saldo: 90 } })
  await mostrar()
  expect(naTela()).toMatchObject({ saldo: '90', botao: 'Girar' })
  expect(naTela().recado).toContain('O mestre reabriu a mesa')
  expect(botao('5')?.getAttribute('aria-checked')).toBe('true')
})

it('o convite da ilha diz que é a ilha', async () => {
  const aberta = receberCassino(undefined, { ...MAQUINA, sessao: 'ilha', npc: 'Ilha de caça-níqueis', convite: true })
  if (aberta === undefined) throw new Error('o convite não abriu')
  cassino = aberta
  await mostrar()
  expect(texto('.cas-convite__texto p')).toBe('Ilha de caça-níqueis. As fichas são de mentira.')
})

it('a batalha começa: avisa na hora, os rolos param com o que deu, e a máquina sai da frente contando o resultado', async () => {
  await girar()
  await mostrar({ emBatalha: true })
  expect(texto('.cas-aviso')).toContain('A batalha começou')
  await passar(2_000)
  expect(fechar, 'sem a resposta do mestre, ela espera').not.toHaveBeenCalled()
  chega(GRANDE)
  await mostrar({ emBatalha: true })
  await passar(1_000)
  expect(naTela()).toMatchObject({ saldo: '493', recado: 'Prêmio grande: 402 fichas!' })
  await passar(1_500)
  expect(fechar.mock.calls).toEqual([['A batalha começou, e você saiu da máquina. No último giro: Prêmio grande: 402 fichas!']])
})
