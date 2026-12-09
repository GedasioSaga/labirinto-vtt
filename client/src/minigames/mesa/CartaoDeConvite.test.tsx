import { describe, expect, it, vi } from 'vitest'
import { CartaoDeConvite } from './CartaoDeConvite'
import { botaoComTexto, clicar, montar } from './testeDaMesa'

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

  it('quem desafiou (lugar 0) espera os outros e só pode cancelar', () => {
    const a = acoes()
    const tela = montar(<CartaoDeConvite jogo="damas" de="Bia" nomes={['Bia', 'Mestre']} lugar={0} {...a} />)
    expect(tela.textContent).toContain('Esperando Mestre')
    expect(botaoComTexto(tela, 'Aceitar')).toBeUndefined()
    clicar(botaoComTexto(tela, 'Cancelar'))
    expect(a.onCancelar).toHaveBeenCalledTimes(1)
  })
})
