import { describe, expect, it, vi } from 'vitest'
import { estadoDeFen, POSICAO_INICIAL, xadrez } from '../../lib/jogosDeMesa/xadrez'
import { TabuleiroXadrez } from './TabuleiroXadrez'
import { botaoComTexto, casa, clicar, montar } from './testeDaMesa'

const NOMES = ['Mestre', 'Bia']

function montarPosicao(fen: string) {
  const estado = estadoDeFen(fen)
  const lances = xadrez.lancesValidos(estado, 0)
  const onLance = vi.fn<(indice: number) => void>()
  const tela = montar(<TabuleiroXadrez visao={xadrez.visaoDoLugar(estado, 0)} lances={lances} nomes={NOMES} lugar={0} onLance={onLance} />)
  return { tela, lances, onLance }
}

describe('tabuleiro de xadrez', () => {
  it('tocar no peão mostra só os destinos dele, e tocar no destino devolve o índice do lance', () => {
    const { tela, lances, onLance } = montarPosicao(POSICAO_INICIAL)
    clicar(casa(tela, 'e2'))
    const marcadas = Array.from(tela.querySelectorAll('.jm-casa--alvo, .jm-casa--captura')).map((b) => b.getAttribute('data-casa'))
    expect(marcadas.sort()).toEqual(['e3', 'e4'])
    expect(onLance).not.toHaveBeenCalled()
    clicar(casa(tela, 'e4'))
    expect(onLance).toHaveBeenCalledWith(lances.findIndex((l) => l.de === 'e2' && l.para === 'e4'))
  })

  it('captura ganha anel, e a promoção pergunta a peça antes de devolver o índice', () => {
    const { tela, lances, onLance } = montarPosicao('1r2k3/P7/8/8/8/8/8/4K3 w - - 0 1')
    clicar(casa(tela, 'a7'))
    expect(casa(tela, 'b8')?.classList.contains('jm-casa--captura')).toBe(true)
    expect(casa(tela, 'a8')?.classList.contains('jm-casa--alvo')).toBe(true)
    clicar(casa(tela, 'b8'))
    expect(onLance).not.toHaveBeenCalled()
    clicar(botaoComTexto(tela, 'Promover a cavalo'))
    expect(onLance).toHaveBeenCalledWith(lances.findIndex((l) => l.de === 'a7' && l.para === 'b8' && l.promove === 'cavalo'))
  })
})
