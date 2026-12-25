// @vitest-environment jsdom
import { act } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blackjack, type EstadoBlackjack, type LanceBlackjack, type MaoBlackjack } from '../../lib/jogosDeMesa/blackjack'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { botaoComTexto, montar, trocar } from './testeDaMesa'

const mao = (cartas: string, aposta: number): MaoBlackjack => ({ cartas: cartas.split(' '), aposta, fim: null, dobrou: false, dividida: false, resultado: null })

/** A Ana sozinha contra a banca, com as cartas escolhidas; `proximas` são as que saem do monte, na ordem. */
function mesa(dela: string, banca: string, proximas: string): EstadoBlackjack {
  const base = blackjack.comecar(1, 7, {})
  const seguem = proximas.split(' ')
  const fora = new Set([...dela.split(' '), ...banca.split(' '), ...seguem])
  return {
    ...base,
    jogadores: base.jogadores.map((j) => ({ ...j, aposta: 50, fichas: 450, seguro: 0, maos: [mao(dela, 50)] })),
    banca: banca.split(' '),
    monte: [...base.monte.filter((c) => !fora.has(c)), ...seguem.reverse()],
    fase: 'jogando',
    vez: { lugar: 0, mao: 0 },
  }
}

function janela(e: EstadoBlackjack, versao: number, onLance = vi.fn()) {
  const mensagem: JogoDeMesaEstadoMessage = {
    type: 'jogoDeMesa.estado',
    partida: 'p',
    jogo: 'blackjack',
    versao,
    lugar: 0,
    nomes: ['Ana'],
    vez: blackjack.vez(e),
    visao: JSON.parse(JSON.stringify(blackjack.visaoDoLugar(e, 0))),
    lances: JSON.parse(JSON.stringify(blackjack.lancesValidos(e, 0))),
    ...(e.fim === null ? {} : { resultado: e.fim }),
  }
  return <JanelaDoJogoDeMesa estado={mensagem} onLance={onLance} onDesistir={vi.fn()} onFechar={vi.fn()} />
}
const clique = (alvo: Element | undefined, detail: number): void => {
  if (alvo === undefined) throw new Error('sem o botão')
  act(() => void alvo.dispatchEvent(new MouseEvent('click', { bubbles: true, detail })))
}
const faz = (e: EstadoBlackjack, lance: LanceBlackjack): EstadoBlackjack => {
  const r = blackjack.jogar(e, 0, lance)
  if (!r.ok) throw new Error(r.motivo)
  return r.estado
}

beforeEach(() => void vi.useFakeTimers())
afterEach(() => void vi.useRealTimers())

describe('MesaDeBlackjack', () => {
  it('clique duplo no Pedir pede uma carta só, mesmo quando a resposta chega entre os dois cliques', () => {
    const e = mesa('p5.1 o4.1', 'o10.1 e7.1', 'c2.1 p3.1')
    const onLance = vi.fn()
    const caixa = montar(janela(e, 1, onLance))
    act(() => void vi.advanceTimersByTime(1000))
    clique(botaoComTexto(caixa, 'Pedir'), 1)
    trocar(janela(faz(e, { tipo: 'pedir', mao: 0, cartas: 2 }), 2, onLance))
    act(() => void vi.advanceTimersByTime(120))
    // O navegador que junta o par manda 2; o que não junta manda outro 1.
    clique(botaoComTexto(caixa, 'Pedir'), 2)
    clique(botaoComTexto(caixa, 'Pedir'), 1)
    expect(onLance).toHaveBeenCalledTimes(1)
    act(() => void vi.advanceTimersByTime(400))
    clique(botaoComTexto(caixa, 'Pedir'), 1)
    expect(onLance).toHaveBeenCalledTimes(2)
  })

  it('a banca joga uma carta por vez, e nem as fichas, nem o resultado, nem o texto adiantam o fim', () => {
    const e = mesa('p10.1 c9.1', 'o6.1 e7.1', 'c5.1 pJ.1')
    const caixa = montar(janela(e, 1))
    trocar(janela(faz(e, { tipo: 'parar', mao: 0, cartas: 2 }), 2))
    const tela = () => ({
      banca: caixa.querySelector('.bj-banca')?.getAttribute('aria-label') ?? '',
      fichas: caixa.querySelector('.bj-caixa strong')?.textContent,
      saldo: caixa.querySelector('.bj-saldo')?.textContent,
      nota: caixa.querySelector('.bj-eu .bj-nota')?.textContent ?? '',
      relato: caixa.querySelector('.un-relato')?.textContent ?? '',
    })
    // A banca vira o 7 (13), compra o 5 (18) e para: ela perde para os 19 da Ana.
    expect(tela()).toMatchObject({ banca: expect.stringContaining('uma carta virada'), fichas: '450', saldo: 'Saldo 0', nota: '' })
    expect(caixa.querySelector('.un-mesa')?.textContent).not.toContain('Venceu')
    act(() => void vi.advanceTimersByTime(500))
    expect(tela().banca).toContain('13')
    expect(tela()).toMatchObject({ fichas: '450', nota: '' })
    expect(tela().relato).not.toContain('ficou')
    act(() => void vi.advanceTimersByTime(520))
    expect(tela().banca).toContain('18')
    expect(tela()).toMatchObject({ fichas: '450', nota: '' })
    act(() => void vi.advanceTimersByTime(500))
    expect(tela()).toMatchObject({ fichas: '550', saldo: 'Saldo +50', nota: 'Venceu +50' })
  })

  it('quem sai deixando só robôs lê que a partida acaba; com gente na mesa, que os outros continuam', () => {
    const e = blackjack.comecar(3, 7, {})
    const tela = (robos: number[]) => {
      const estado: JogoDeMesaEstadoMessage = { type: 'jogoDeMesa.estado', partida: 'p', jogo: 'blackjack', versao: 1, lugar: 0, nomes: ['Ana', 'Robô 1', 'Caio'], robos, vez: 0, visao: JSON.parse(JSON.stringify(blackjack.visaoDoLugar(e, 0))), lances: [] }
      const caixa = montar(<JanelaDoJogoDeMesa estado={estado} onLance={vi.fn()} onDesistir={vi.fn()} onFechar={vi.fn()} />)
      clique(botaoComTexto(caixa, 'Sair da partida'), 1)
      return caixa.querySelector('.jm-confirmar')?.textContent ?? ''
    }
    expect(tela([1])).toContain('os outros continuam')
    expect(tela([1, 2])).toContain('acaba agora')
    expect(tela([1, 2])).not.toContain('continuam')
  })

  it('com 35 fichas e a última aposta de 50, o Repetir aposta 30, e não fica mudo', () => {
    const base = blackjack.comecar(1, 7, {})
    const onLance = vi.fn()
    const caixa = montar(janela({ ...base, jogadores: base.jogadores.map((j) => ({ ...j, fichas: 35, ultimaAposta: 50 })) }, 1, onLance))
    act(() => void vi.advanceTimersByTime(1000))
    clique(botaoComTexto(caixa, 'Repetir 30'), 1)
    expect(onLance).toHaveBeenCalledTimes(1)
  })

  it('quem termina abaixo do que começou lê o placar com o saldo negativo', () => {
    const e = { ...mesa('p10.1 c6.1', 'o10.1 e9.1', 'c5.1'), rodada: 10 }
    const caixa = montar(janela(faz(e, { tipo: 'parar', mao: 0, cartas: 2 }), 2))
    expect(caixa.querySelector('.jm-indisponivel')).toBeNull()
    expect(caixa.querySelector('.jm-fim')?.textContent).toContain('A banca venceu')
    expect(caixa.querySelector('.jm-fim-pontos')?.textContent).toContain('−50 fichas')
  })
})
