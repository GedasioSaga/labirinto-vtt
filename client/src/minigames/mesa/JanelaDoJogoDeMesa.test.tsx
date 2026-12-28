import { describe, expect, it, vi } from 'vitest'
import { damas, domino, poquer, xadrez } from '../../lib/jogosDeMesa/index'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { botaoComTexto, casa, clicar, montar, trocar } from './testeDaMesa'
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

  it('a cena parou: a janela se guarda na pílula "Mesa parada" e reabre quando a mesa volta, menos se a pessoa mexeu nela', () => {
    const aoMinimizar = vi.fn()
    const naTela = (extra: Partial<JogoDeMesaEstadoMessage>) => <JanelaDoJogoDeMesa estado={estadoDeXadrez(extra)} {...acoes()} onMinimizar={aoMinimizar} />
    const tela = montar(naTela({}))
    const guardada = (): boolean => tela.querySelector('.jm-tabuleiro') === null
    trocar(naTela({ parada: true }))
    expect(guardada()).toBe(true)
    expect(tela.querySelector('.jm-pilula')?.textContent).toContain('Mesa parada')
    trocar(naTela({}))
    expect(guardada()).toBe(false)
    expect(aoMinimizar.mock.calls).toEqual([[true], [false]])

    // Reabriu com a mesa parada, e guardou de novo: a escolha é dela, e a volta não abre nada.
    trocar(naTela({ parada: true }))
    clicar(tela.querySelector('.jm-pilula'))
    expect(guardada()).toBe(false)
    clicar(botaoComTexto(tela, 'Minimizar'))
    trocar(naTela({}))
    expect(guardada()).toBe(true)
  })

  it('no pôquer, quem largou e mostra a mão depois do pote é visto por todos, e o relato conta', () => {
    let e = poquer.comecar(3, 5)
    const largou = poquer.vez(e) ?? 0
    const joga = (lugar: number, tipo: string): void => {
      const lance = poquer.lancesValidos(e, lugar).find((l) => l.tipo === tipo)
      const r = lance === undefined ? null : poquer.jogar(e, lugar, lance)
      if (r === null || !r.ok) throw new Error(`${tipo} não vale`)
      e = r.estado
    }
    joga(largou, 'desistir')
    joga(poquer.vez(e) ?? 0, 'desistir')
    const quemVe = [0, 1, 2].find((l) => l !== largou) ?? 0
    const estado = (): JogoDeMesaEstadoMessage => ({
      type: 'jogoDeMesa.estado',
      partida: 'p2',
      jogo: 'poquer',
      versao: 1,
      lugar: quemVe,
      nomes: ['Ana', 'Bia', 'Caio'],
      vez: poquer.vez(e),
      visao: JSON.parse(JSON.stringify(poquer.visaoDoLugar(e, quemVe))),
      lances: JSON.parse(JSON.stringify(poquer.lancesValidos(e, quemVe))),
    })
    const tela = montar(<JanelaDoJogoDeMesa estado={estado()} {...acoes()} />)
    const nome = estado().nomes[largou]
    const cartas = (): Element | null => tela.querySelector(`.pq-lugar[aria-label^="${nome}"] .pq-cartas`)
    expect(cartas()?.className).toContain('pq-cartas--largou')
    joga(largou, 'mostrar')
    trocar(<JanelaDoJogoDeMesa estado={estado()} {...acoes()} />)
    expect(cartas()?.className).not.toContain('pq-cartas--largou')
    expect(tela.querySelector('.un-relato')?.textContent).toContain(`${nome} abriu a mão.`)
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
