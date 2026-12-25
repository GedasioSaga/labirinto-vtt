import { act } from 'react'
import { describe, expect, it, vi } from 'vitest'
import { uno, type EstadoUno, type LanceUno } from '../../lib/jogosDeMesa/uno'
import type { JogoDeMesaEstadoMessage } from '../../net/protocoloDoJogoDeMesa'
import { EscolhaDoJogo } from './EscolhaDoJogo'
import { JanelaDoJogoDeMesa } from './JanelaDoJogoDeMesa'
import { postosDoLeque } from './leque'
import { botaoComTexto, clicar, clicarEmSeguida, montar, trocar } from './testeDaMesa'

const NOMES = ['Bia', 'Caio', 'Mestre']

/** Uma mesa a 3 na vez da Bia, com a mão e o topo escolhidos: as cartas trocam de lugar com o monte, e continuam 108. */
function mesaCom(mao: string[], topo: string): EstadoUno {
  const e = uno.comecar(3, 7)
  const usadas = new Set([...mao, topo])
  const sobras = [...e.maos.flat(), ...e.monte, ...e.descarte].filter((c) => !usadas.has(c))
  return { ...e, maos: [mao, sobras.slice(0, 7), sobras.slice(7, 14)], monte: sobras.slice(14), descarte: [topo], cor: 'verde', vez: 0, aPagar: 0, comprada: null, devendo: [], eventos: [] }
}

function estadoDe(e: EstadoUno, lugar: number | null): JogoDeMesaEstadoMessage {
  return {
    type: 'jogoDeMesa.estado',
    partida: 'p1',
    jogo: 'uno',
    versao: 5 + e.lancesFeitos,
    lugar,
    nomes: NOMES,
    vez: uno.vez(e),
    visao: JSON.parse(JSON.stringify(uno.visaoDoLugar(e, lugar))),
    lances: lugar === null ? [] : JSON.parse(JSON.stringify(uno.lancesValidos(e, lugar))),
  }
}

function telaDe(e: EstadoUno, lugar: number | null, extra: Partial<Parameters<typeof JanelaDoJogoDeMesa>[0]> = {}) {
  const lances = lugar === null ? [] : uno.lancesValidos(e, lugar)
  const estado = estadoDe(e, lugar)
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
    // O segundo clique do par cai na carta que a mão deixou debaixo do ponteiro: ela não sai.
    clicarEmSeguida(naMao(tela, 'cg.1'))
    expect(tela.textContent).not.toContain('Qual cor vale agora?')
    expect(lanceDe(0)).toEqual({ tipo: 'jogar', carta: 'vd5.1' })
    clicar(naMao(tela, 'cg.1'))
    expect(onLance).toHaveBeenCalledTimes(1)
    clicar(botaoComTexto(tela, 'azul'))
    expect(lanceDe(1)).toEqual({ tipo: 'jogar', carta: 'cg.1', cor: 'azul' })
  })

  it('a escolha da cor e a da pessoa ficam abertas quando outro grita ou acusa; só fecham se a carta deixou de servir', () => {
    const janela = (e: EstadoUno) => <JanelaDoJogoDeMesa estado={estadoDe(e, 0)} onLance={onLance} onDesistir={() => undefined} onFechar={() => undefined} />
    const onLance = vi.fn<(l: { indice: number }) => void>()
    const faz = (e: EstadoUno, lugar: number, lance: LanceUno): EstadoUno => {
      const r = uno.jogar(e, lugar, lance)
      if (!r.ok) throw new Error(r.motivo)
      return r.estado
    }
    // O Caio ficou com uma carta sem gritar e o Mestre pode acusar: os dois agem fora da vez da Bia.
    const base = mesaCom(['cg.1', 'vd7.1', 'am2.1'], 'vd8.1')
    const e: EstadoUno = { ...base, maos: [base.maos[0] ?? [], ['az1.1'], base.maos[2] ?? []], monte: [...base.monte, ...(base.maos[1] ?? []).filter((c) => c !== 'az1.1')].filter((c) => c !== 'az1.1'), devendo: [1], opcoes: { ...base.opcoes, seteZero: 1 } }
    const tela = montar(janela(e))
    clicar(naMao(tela, 'cg.1'))
    expect(tela.textContent).toContain('Qual cor vale agora?')
    const gritou = faz(e, 1, { tipo: 'gritar' })
    trocar(janela(gritou))
    expect(tela.textContent).toContain('Qual cor vale agora?')
    clicar(botaoComTexto(tela, 'Voltar'))
    clicar(naMao(tela, 'vd7.1'))
    expect(tela.textContent).toContain('Trocar de mão com quem?')
    trocar(janela(faz(e, 2, { tipo: 'acusar', lugar: 1 })))
    expect(tela.textContent).toContain('Trocar de mão com quem?')
    // A vez passou: a carta não serve mais, e a pergunta sai.
    trocar(janela(faz(e, 0, { tipo: 'comprar' })))
    expect(tela.textContent).not.toContain('Trocar de mão com quem?')
    expect(onLance).not.toHaveBeenCalled()
  })

  it('o par do clique na cor, no Voltar e no Uno! não compra nem passa: a mesa volta a ser da Bia debaixo do ponteiro', () => {
    const onLance = vi.fn<(l: { indice: number }) => void>()
    const janela = (e: EstadoUno) => <JanelaDoJogoDeMesa estado={{ ...estadoDe(e, 0), nomes: ['Bia', 'Caio'] }} onLance={onLance} onDesistir={() => undefined} onFechar={() => undefined} />
    const monte = (tela: HTMLElement) => tela.querySelector('.un-monte')
    // A dois, o +4 pula o Caio: a vez volta para ela em milésimos, com o monte onde estava a cor.
    const base = uno.comecar(2, 7)
    const mao = ['cq.1', 'vm3.1', 'az5.1', 'am6.1']
    const sobras = [...base.maos.flat(), ...base.monte, ...base.descarte].filter((c) => !mao.includes(c) && c !== 'vd8.1')
    const e: EstadoUno = { ...base, maos: [mao, sobras.slice(0, 7)], monte: sobras.slice(7), descarte: ['vd8.1'], cor: 'verde', vez: 0, aPagar: 0, comprada: null, devendo: [], eventos: [] }
    const tela = montar(janela(e))
    clicar(naMao(tela, 'cq.1'))
    clicar(botaoComTexto(tela, 'Voltar'))
    clicarEmSeguida(monte(tela))
    expect(onLance).not.toHaveBeenCalled()
    clicar(naMao(tela, 'cq.1'))
    clicar(botaoComTexto(tela, 'azul'))
    expect(onLance).toHaveBeenCalledTimes(1)
    const r = uno.jogar(e, 0, { tipo: 'jogar', carta: 'cq.1', cor: 'azul' })
    if (!r.ok) throw new Error(r.motivo)
    expect(uno.lancesValidos(r.estado, 0)).toContainEqual({ tipo: 'comprar' })
    trocar(janela(r.estado))
    clicarEmSeguida(monte(tela))
    expect(onLance).toHaveBeenCalledTimes(1)
    // Um clique de verdade, depois, compra.
    clicar(monte(tela))
    expect(onLance).toHaveBeenCalledTimes(2)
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

  it('um puxão rápido joga a carta, que segura o ponteiro já no apertar; solta fora da janela do jogo, ela volta para a mão', () => {
    const { tela, onLance, lanceDe } = telaDe(mesaCom(['vd5.1', 'vm3.1'], 'vd8.1'), 0)
    // O jsdom não tem captura: aqui ela é quem recebe o ponteiro depois do apertar. Sem captura, ele cai no fundo.
    let segura: EventTarget = document.body
    // A janela vai de 0 a 800 por 0 a 600, e a mão começa na altura 400.
    vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) { return this.classList.contains('un-mao') ? new DOMRect(0, 400, 800, 200) : new DOMRect(0, 0, 800, 600) })
    Object.defineProperty(HTMLElement.prototype, 'setPointerCapture', { configurable: true, value(this: HTMLElement) { segura = this } })
    try {
      const ponteiro = (onde: EventTarget | null, tipo: string, clientX: number, clientY: number) => act(() => { onde?.dispatchEvent(new MouseEvent(tipo, { bubbles: true, button: 0, clientX, clientY })) })
      for (const [x, y] of [[40, -120], [900, 200], [-30, 200], [40, 200]] as const) {
        ponteiro(naMao(tela, 'vd5.1'), 'pointerdown', 40, 450)
        ponteiro(segura, 'pointermove', x, y)
        ponteiro(segura, 'pointerup', x, y)
        expect(onLance, `solta em ${x}, ${y}`).toHaveBeenCalledTimes(y === 200 && x === 40 ? 1 : 0)
      }
    } finally {
      Reflect.deleteProperty(HTMLElement.prototype, 'setPointerCapture')
    }
    expect(onLance).toHaveBeenCalledTimes(1)
    expect(lanceDe(0)).toEqual({ tipo: 'jogar', carta: 'vd5.1' })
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
