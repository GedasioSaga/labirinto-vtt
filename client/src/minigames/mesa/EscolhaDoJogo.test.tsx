import { describe, expect, it, vi } from 'vitest'
import type { ConvidavelNaMesa, JogoNaMesa } from '../../net/protocoloDoJogoDeMesa'
import { EscolhaDoJogo } from './EscolhaDoJogo'
import { botaoComTexto, clicar, montar } from './testeDaMesa'

const JOGOS: JogoNaMesa[] = [
  { id: 'xadrez', nome: 'Xadrez', min: 2, max: 2 },
  { id: 'damas', nome: 'Damas', min: 2, max: 2 },
  { id: 'domino', nome: 'Dominó', min: 2, max: 4 },
]
const COLEGAS: ConvidavelNaMesa[] = [
  { ref: 'r-caio', nome: 'Caio' },
  { ref: 'r-davi', nome: 'Davi' },
]

function marcar(onde: ParentNode, rotulo: string): void {
  const caixa = Array.from(onde.querySelectorAll('label')).find((l) => l.textContent?.trim() === rotulo)?.querySelector('input')
  clicar(caixa)
}

describe('escolha do jogo', () => {
  it('Desafiar só acende com jogo e adversários na conta, e devolve o jogo e as referências', () => {
    const onDesafiar = vi.fn<(jogo: string, convidados: string[]) => void>()
    const tela = montar(<EscolhaDoJogo jogos={JOGOS} convidaveis={COLEGAS} mestre eu="Bia" onDesafiar={onDesafiar} onCancelar={() => undefined} />)
    expect(botaoComTexto(tela, 'Desafiar')?.disabled).toBe(true)
    marcar(tela, 'Mestre')
    marcar(tela, 'Caio')
    marcar(tela, 'Damas')
    expect(botaoComTexto(tela, 'Desafiar')?.disabled).toBe(true)
    expect(tela.textContent).toContain('tire 1 adversário')
    marcar(tela, 'Caio')
    clicar(botaoComTexto(tela, 'Desafiar'))
    expect(onDesafiar).toHaveBeenCalledWith('damas', ['mestre'])
  })

  it('dominó com 4: a dupla escolhida vai para o lugar 2', () => {
    const onDesafiar = vi.fn<(jogo: string, convidados: string[]) => void>()
    const tela = montar(<EscolhaDoJogo jogos={JOGOS} convidaveis={COLEGAS} mestre eu="Bia" onDesafiar={onDesafiar} onCancelar={() => undefined} />)
    marcar(tela, 'Dominó')
    marcar(tela, 'Mestre')
    marcar(tela, 'Caio')
    marcar(tela, 'Davi')
    expect(tela.textContent).toContain('Sua dupla')
    marcar(tela, 'Davi joga com você')
    expect(tela.textContent).toContain('Bia e Davi contra Mestre e Caio')
    clicar(botaoComTexto(tela, 'Desafiar'))
    expect(onDesafiar).toHaveBeenCalledWith('domino', ['mestre', 'r-davi', 'r-caio'])
  })
})
