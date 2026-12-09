import { describe, expect, it, vi } from 'vitest'
import { damas, estadoDePosicao, type LanceDamas } from '../../lib/jogosDeMesa/damas'
import { TabuleiroDamas } from './TabuleiroDamas'
import { botaoComTexto, casa, clicar, montar } from './testeDaMesa'

const NOMES = ['Mestre', 'Bia']

describe('tabuleiro de damas', () => {
  it('tocar na peça mostra onde ela termina, e tocar no destino devolve o índice do lance', () => {
    const estado = damas.comecar(2, 1)
    const lances = damas.lancesValidos(estado, 0)
    const onLance = vi.fn<(indice: number) => void>()
    const tela = montar(<TabuleiroDamas visao={damas.visaoDoLugar(estado, 0)} lances={lances} nomes={NOMES} lugar={0} onLance={onLance} />)
    clicar(casa(tela, 'c3'))
    const marcadas = Array.from(tela.querySelectorAll('.jm-casa--alvo')).map((b) => b.getAttribute('data-casa'))
    expect(marcadas.sort()).toEqual(['b4', 'd4'])
    clicar(casa(tela, 'd4'))
    expect(onLance).toHaveBeenCalledWith(lances.findIndex((l) => l.caminho.join('-') === 'c3-d4'))
  })

  it('dois caminhos para a mesma casa: escolhe o caminho antes de devolver o índice', () => {
    const estado = estadoDePosicao({ claras: ['c3'], escuras: ['d4', 'd6', 'b4', 'b6', 'h8'] })
    // A lista vem do host; aqui, os dois caminhos da cadeia que terminam em c7.
    const lances: LanceDamas[] = [
      { caminho: ['c3', 'e5', 'c7'], capturadas: ['d4', 'd6'] },
      { caminho: ['c3', 'a5', 'c7'], capturadas: ['b4', 'b6'] },
    ]
    const onLance = vi.fn<(indice: number) => void>()
    const tela = montar(<TabuleiroDamas visao={damas.visaoDoLugar(estado, 0)} lances={lances} nomes={NOMES} lugar={0} onLance={onLance} />)
    clicar(casa(tela, 'c3'))
    clicar(casa(tela, 'c7'))
    expect(onLance).not.toHaveBeenCalled()
    expect(tela.textContent).toContain('2 caminhos chegam em c7')
    clicar(botaoComTexto(tela, 'Outro caminho'))
    clicar(botaoComTexto(tela, 'Jogar este caminho'))
    expect(onLance).toHaveBeenCalledWith(1)
  })
})
