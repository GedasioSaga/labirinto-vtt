import { describe, expect, it, vi } from 'vitest'
import { damas, domino, xadrez } from '../../lib/jogosDeMesa/index'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { botaoComTexto, casa, clicar, montar } from './testeDaMesa'
import { propsDoTabuleiro } from './visaoNoFio'

function estadoDeXadrez(extra: Partial<JogoDeMesaEstadoMessage> = {}): JogoDeMesaEstadoMessage {
  const e = xadrez.comecar(2, 1)
  return {
    type: 'jogoDeMesa.estado',
    partida: 'p1',
    jogo: 'xadrez',
    versao: 3,
    lugar: 0,
    nomes: ['Bia', 'Mestre'],
    vez: 0,
    visao: JSON.parse(JSON.stringify(xadrez.visaoDoLugar(e, 0))),
    lances: JSON.parse(JSON.stringify(xadrez.lancesValidos(e, 0))),
    ...extra,
  }
}

const acoes = () => ({ onLance: vi.fn(), onDesistir: vi.fn(), onFechar: vi.fn() })

describe('janela do jogo de mesa', () => {
  it('a visão do fio vira o tabuleiro tipado e o toque devolve partida, versão e índice; lixo vira "Partida indisponível"', () => {
    const a = acoes()
    const tela = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez()} {...a} />)
    expect(tela.textContent).toContain('Bia de brancas contra Mestre de pretas')
    clicar(casa(tela, 'e2'))
    clicar(casa(tela, 'e4'))
    const lances = xadrez.lancesValidos(xadrez.comecar(2, 1), 0)
    expect(a.onLance).toHaveBeenCalledWith({ partida: 'p1', versao: 3, indice: lances.findIndex((l) => l.de === 'e2' && l.para === 'e4') })

    const quebrada = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez({ visao: { casas: [1, 2, 3] } })} {...acoes()} />)
    expect(quebrada.textContent).toContain('Partida indisponível')
    expect(quebrada.querySelector('.jm-tabuleiro')).toBeNull()
  })

  it('desistir pede confirmação dentro da janela antes de chamar onDesistir', () => {
    const a = acoes()
    const tela = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez()} {...a} />)
    clicar(botaoComTexto(tela, 'Desistir'))
    expect(a.onDesistir).not.toHaveBeenCalled()
    clicar(botaoComTexto(tela, 'Continuar jogando'))
    clicar(botaoComTexto(tela, 'Desistir'))
    clicar(botaoComTexto(tela, 'Sim, desistir'))
    expect(a.onDesistir).toHaveBeenCalledTimes(1)
  })

  it('Desistir não larga o lugar dele no topo: o segundo clique do par não cai no Chat, que guardaria a janela', () => {
    const tela = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez()} {...acoes()} chat={{ novas: 0, onAbrir: () => undefined }} />)
    const noTopo = () => [...tela.querySelectorAll('.jm-janela-acoes button')].map((b) => b.getAttribute('aria-label') ?? b.textContent)
    const antes = noTopo()
    clicar(botaoComTexto(tela, 'Desistir'))
    expect(noTopo()).toEqual(antes)
    expect(botaoComTexto(tela, 'Desistir')?.disabled).toBe(true)
    clicar(botaoComTexto(tela, 'Continuar jogando'))
    expect(botaoComTexto(tela, 'Desistir')?.disabled).toBe(false)
  })

  it('minimizar vira uma pílula com a vez, e tocar nela reabre', () => {
    const tela = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez()} {...acoes()} />)
    clicar(botaoComTexto(tela, 'Minimizar'))
    expect(tela.querySelector('.jm-tabuleiro')).toBeNull()
    const pilula = tela.querySelector('.jm-pilula')
    expect(pilula?.textContent).toContain('Sua vez')
    clicar(pilula)
    expect(tela.querySelector('.jm-tabuleiro')).not.toBeNull()
  })

  it('o lugar que caiu aparece como "X caiu, esperando"; sem conectados, nada', () => {
    const caiu = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez({ conectados: [true, false] })} {...acoes()} />)
    expect(caiu.querySelector('.jm-caiu')?.textContent).toBe(`${estadoDeXadrez().nomes[1]} caiu, esperando`)
    const semCampo = montar(<JanelaDoJogoDeMesa estado={estadoDeXadrez()} {...acoes()} />)
    expect(semCampo.querySelector('.jm-caiu')).toBeNull()
  })
})

describe('visão do fio', () => {
  it('aceita a visão real dos três motores e recusa casas tortas, peça inventada e pedra fora do dominó', () => {
    const fio = (x: unknown): unknown => JSON.parse(JSON.stringify(x))
    const fioLista = (x: readonly unknown[]): unknown[] => JSON.parse(JSON.stringify(x))
    const ex = xadrez.comecar(2, 1)
    const ed = damas.comecar(2, 1)
    const eo = domino.comecar(4, 9)
    expect(propsDoTabuleiro('xadrez', fio(xadrez.visaoDoLugar(ex, 0)), fioLista(xadrez.lancesValidos(ex, 0)))?.jogo).toBe('xadrez')
    expect(propsDoTabuleiro('damas', fio(damas.visaoDoLugar(ed, 1)), [])?.jogo).toBe('damas')
    expect(propsDoTabuleiro('domino', fio(domino.visaoDoLugar(eo, 2)), fioLista(domino.lancesValidos(eo, domino.vez(eo) ?? 0)))?.jogo).toBe('domino')
    expect(propsDoTabuleiro('domino', fio(domino.visaoDoLugar(eo, null)), [])?.jogo).toBe('domino')

    const v = xadrez.visaoDoLugar(ex, 0)
    expect(propsDoTabuleiro('xadrez', { ...v, casas: v.casas.slice(1) }, [])).toBeNull()
    expect(propsDoTabuleiro('xadrez', { ...v, casas: ['x', ...v.casas.slice(1)] }, [])).toBeNull()
    expect(propsDoTabuleiro('xadrez', fio(v), [{ de: 'e2' }])).toBeNull()
    const vd = domino.visaoDoLugar(eo, 0)
    expect(propsDoTabuleiro('domino', { ...vd, minhaMao: [[9, 1]] }, [])).toBeNull()
    expect(propsDoTabuleiro('damas', fio(xadrez.visaoDoLugar(ex, 0)), [])).toBeNull()
  })
})
