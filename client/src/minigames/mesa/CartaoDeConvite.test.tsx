import { describe, expect, it, vi } from 'vitest'
import { CartaoDeConvite } from './CartaoDeConvite'
import { botaoComTexto, clicar, clicarEmSeguida, montar } from './testeDaMesa'

const acoes = () => ({ onAceitar: vi.fn(), onRecusar: vi.fn(), onCancelar: vi.fn() })

describe('cartão de convite', () => {
  it('quem é convidado vê quem desafia, o jogo e as duplas, e responde Aceitar ou Recusar', () => {
    const a = acoes()
    const tela = montar(<CartaoDeConvite jogo="domino" de="Bia" nomes={['Bia', 'Caio', 'Mestre', 'Davi']} lugar={2} {...a} />)
    expect(tela.textContent).toContain('Bia te desafia para Dominó')
    expect(tela.textContent).toContain('Bia e Mestre contra Caio e Davi')
    expect(botaoComTexto(tela, 'Cancelar')).toBeUndefined()
    clicar(botaoComTexto(tela, 'Recusar'))
    clicar(botaoComTexto(tela, 'Aceitar'))
    expect(a.onRecusar).toHaveBeenCalledTimes(1)
    expect(a.onAceitar).toHaveBeenCalledTimes(1)
  })

  it('dois cartões empilhados: cada diálogo se chama pelo PRÓPRIO título', () => {
    const tela = montar(
      <>
        <CartaoDeConvite jogo="damas" de="Bia" nomes={['Bia', 'Mestre']} lugar={1} {...acoes()} />
        <CartaoDeConvite jogo="xadrez" de="Caio" nomes={['Caio', 'Mestre']} lugar={1} {...acoes()} />
      </>,
    )
    const titulos = Array.from(tela.querySelectorAll('[role="dialog"]')).map((d) => document.getElementById(d.getAttribute('aria-labelledby') ?? '')?.textContent)
    expect(titulos).toEqual(['Bia te desafia para Damas', 'Caio te desafia para Xadrez'])
  })

  it('quem desafiou (lugar 0) espera os outros e só pode cancelar', () => {
    const a = acoes()
    // O relógio parado: o cartão só nasce surdo por 300 ms, e a máquina cheia levava mais que isso até o clique.
    vi.spyOn(performance, 'now').mockReturnValue(performance.now())
    const tela = montar(<CartaoDeConvite jogo="damas" de="Bia" nomes={['Bia', 'Mestre']} lugar={0} {...a} />)
    expect(tela.textContent).toContain('Esperando Mestre')
    expect(botaoComTexto(tela, 'Aceitar')).toBeUndefined()
    // O cartão nasce onde estava o "Desafiar": o segundo clique do par não desfaz o desafio.
    clicarEmSeguida(botaoComTexto(tela, 'Cancelar'))
    expect(a.onCancelar).not.toHaveBeenCalled()
    clicar(botaoComTexto(tela, 'Cancelar'))
    expect(a.onCancelar).toHaveBeenCalledTimes(1)
  })
})
