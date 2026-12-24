import { describe, expect, it, vi } from 'vitest'
import { uno, type EstadoUno, type LanceUno } from '../../lib/jogosDeMesa/uno'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { EscolhaDoJogo } from './EscolhaDoJogo'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { postosDoLeque } from './leque'
import { botaoComTexto, clicar, montar } from './testeDaMesa'

const NOMES = ['Bia', 'Caio', 'Mestre']

/** Uma mesa a 3 na vez da Bia, com a mão e o topo escolhidos: as cartas trocam de lugar com o monte, e continuam 108. */
function mesaCom(mao: string[], topo: string): EstadoUno {
  const e = uno.comecar(3, 7)
  const usadas = new Set([...mao, topo])
  const sobras = [...e.maos.flat(), ...e.monte, ...e.descarte].filter((c) => !usadas.has(c))
  return { ...e, maos: [mao, sobras.slice(0, 7), sobras.slice(7, 14)], monte: sobras.slice(14), descarte: [topo], cor: 'verde', vez: 0, aPagar: 0, comprada: null, devendo: null, eventos: [] }
}

function telaDe(e: EstadoUno, lugar: number | null, extra: Partial<Parameters<typeof JanelaDoJogoDeMesa>[0]> = {}) {
  const lances = lugar === null ? [] : uno.lancesValidos(e, lugar)
  const estado: JogoDeMesaEstadoMessage = {
    type: 'jogoDeMesa.estado',
    partida: 'p1',
    jogo: 'uno',
    versao: 5,
    lugar,
    nomes: NOMES,
    vez: uno.vez(e),
    visao: JSON.parse(JSON.stringify(uno.visaoDoLugar(e, lugar))),
    lances: JSON.parse(JSON.stringify(lances)),
  }
  const onLance = vi.fn<(l: { indice: number }) => void>()
  const onDesistir = vi.fn()
  const onFechar = vi.fn()
  const tela = montar(<JanelaDoJogoDeMesa estado={estado} onLance={onLance} onDesistir={onDesistir} onFechar={onFechar} {...extra} />)
  const lanceDe = (vez: number): LanceUno | undefined => lances[onLance.mock.calls[vez]?.[0].indice ?? -1]
  return { tela, onLance, onDesistir, onFechar, lanceDe }
}

const naMao = (tela: HTMLElement, carta: string) => tela.querySelector(`[data-carta="${carta}"]`)

describe('mesa de uno', () => {
  it('o clique joga a carta que serve, a que não serve explica, e o coringa pergunta a cor antes de sair', () => {
    const { tela, onLance, lanceDe } = telaDe(mesaCom(['vd5.1', 'vm3.1', 'cg.1'], 'vd8.1'), 0)
    clicar(naMao(tela, 'vm3.1'))
    expect(onLance).not.toHaveBeenCalled()
    expect(tela.textContent).toContain('Essa carta não serve agora.')
    clicar(naMao(tela, 'vd5.1'))
    expect(lanceDe(0)).toEqual({ tipo: 'jogar', carta: 'vd5.1' })
    clicar(naMao(tela, 'cg.1'))
    expect(onLance).toHaveBeenCalledTimes(1)
    clicar(botaoComTexto(tela, 'azul'))
    expect(lanceDe(1)).toEqual({ tipo: 'jogar', carta: 'cg.1', cor: 'azul' })
  })

  it('com três na mesa, sair avisa que os outros continuam e fecha a janela; "Ver as mãos" só mostra as cartas com a chave ligada', () => {
    const e = mesaCom(['vd5.1', 'vm3.1'], 'vd8.1')
    const sentada = telaDe(e, 0)
    clicar(botaoComTexto(sentada.tela, 'Sair da partida'))
    expect(sentada.tela.textContent).toContain('os outros continuam')
    clicar(botaoComTexto(sentada.tela, 'Sim, sair'))
    expect(sentada.onDesistir).toHaveBeenCalledTimes(1)
    expect(sentada.onFechar).toHaveBeenCalledTimes(1)

    const onMudar = vi.fn()
    const fechada = telaDe(e, null, { verAsMaos: { ligado: false, maos: undefined, onMudar } })
    expect(fechada.tela.querySelectorAll('.un-mini')).toHaveLength(0)
    clicar(fechada.tela.querySelector('input[type="checkbox"]'))
    expect(onMudar).toHaveBeenCalledWith(true)
    const aberta = telaDe(e, null, { verAsMaos: { ligado: true, maos: uno.maosAbertas?.(e), onMudar } })
    expect(aberta.tela.querySelectorAll('.un-mini')).toHaveLength(16)
  })

  it('vinte cartas cabem na largura e cada uma deixa à vista a faixa do canto; o desafio leva as regras escolhidas', () => {
    const postos = postosDoLeque(20, 820, 88)
    const passos = postos.slice(1).map((p, i) => p.x - (postos[i]?.x ?? 0))
    expect(Math.min(...passos)).toBeGreaterThan(30)
    expect(postos[0]?.x).toBeGreaterThanOrEqual(0)
    expect((postos[19]?.x ?? 0) + 88).toBeLessThanOrEqual(820)

    const onDesafiar = vi.fn()
    const tela = montar(<EscolhaDoJogo jogos={[{ id: 'uno', nome: 'Uno', min: 2, max: 8 }]} convidaveis={[{ ref: 'r1', nome: 'Caio' }]} mestre eu="Bia" onDesafiar={onDesafiar} onCancelar={() => undefined} />)
    const marcar = (texto: string) => clicar([...tela.querySelectorAll('label')].find((l) => l.textContent?.startsWith(texto))?.querySelector('input'))
    for (const texto of ['Uno', 'Caio', 'Uma rodada só', 'Empilhar']) marcar(texto)
    clicar(botaoComTexto(tela, 'Desafiar'))
    expect(onDesafiar).toHaveBeenCalledWith('uno', ['r1'], { ate: 1, empilhar: 1 })
  })
})
