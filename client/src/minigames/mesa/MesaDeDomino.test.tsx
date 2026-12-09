import { describe, expect, it, vi } from 'vitest'
import { domino, type EstadoDomino } from '../../lib/jogosDeMesa/domino'
import { MesaDeDomino } from './MesaDeDomino'
import { clicar, montar } from './testeDaMesa'

const NOMES = ['Mestre', 'Bia', 'Caio']
const semAcao = (): void => undefined

describe('mesa de dominó', () => {
  it('mostra só a mão do lugar; os outros lugares aparecem de costas, e quem assiste não vê mão', () => {
    const estado = domino.comecar(3, 7)
    const tela = montar(<MesaDeDomino visao={domino.visaoDoLugar(estado, 1)} lances={[]} nomes={NOMES} lugar={1} onLance={semAcao} />)
    const naMao = Array.from(tela.querySelectorAll('.jm-mao-peca')).map((b) => b.getAttribute('data-peca'))
    expect(naMao).toEqual((estado.maos[1] ?? []).map(([a, b]) => `${a}${b}`))
    expect(tela.querySelectorAll('.jm-assento .jm-costas-svg')).toHaveLength(14)
    const alheias = [...(estado.maos[0] ?? []), ...(estado.maos[2] ?? [])].map(([a, b]) => `Peça ${a} e ${b}`)
    expect(alheias.filter((texto) => tela.innerHTML.includes(texto))).toEqual([])

    const assistindo = montar(<MesaDeDomino visao={domino.visaoDoLugar(estado, null)} lances={[]} nomes={NOMES} lugar={null} onLance={semAcao} />)
    expect(assistindo.querySelectorAll('.jm-mao-peca')).toHaveLength(0)
  })

  it('peça que serve nas duas pontas pergunta a ponta antes de devolver o índice', () => {
    const estado: EstadoDomino = {
      lugares: 2,
      duplas: false,
      maos: [[[2, 5], [6, 6], [0, 1]], [[1, 1], [4, 4]]],
      monte: [[0, 0]],
      mesa: [[2, 3], [3, 5]],
      centro: 0,
      vez: 0,
      abertura: [2, 3],
      passesSeguidos: 0,
      lancesFeitos: 2,
      ultimo: { lugar: 1, tipo: 'jogar', peca: [3, 5], lado: 'direita' },
      fim: null,
    }
    const lances = domino.lancesValidos(estado, 0)
    const onLance = vi.fn<(indice: number) => void>()
    const tela = montar(<MesaDeDomino visao={domino.visaoDoLugar(estado, 0)} lances={lances} nomes={NOMES} lugar={0} onLance={onLance} />)
    clicar(tela.querySelector('.jm-mao-peca[data-peca="66"]'))
    expect(onLance).not.toHaveBeenCalled()
    clicar(tela.querySelector('.jm-mao-peca[data-peca="25"]'))
    expect(onLance).not.toHaveBeenCalled()
    expect(tela.querySelectorAll('.jm-ponta-alvo')).toHaveLength(2)
    clicar(tela.querySelector('.jm-ponta-alvo[data-lado="direita"]'))
    expect(onLance).toHaveBeenCalledWith(lances.findIndex((l) => l.tipo === 'jogar' && l.lado === 'direita' && l.peca[0] === 2 && l.peca[1] === 5))
  })
})
