// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EscolhaDeMovimento } from './movimento'

/**
 * A ESCOLHA DE ANIMAÇÕES deste computador (seguir o sistema, sempre ligadas ou
 * reduzidas): quem manda, o que fica guardado e o aviso de outra janela.
 */

const CHAVE = 'labirinto.animacoes'

/** O "menos movimento" do sistema, que pode mudar com a página aberta. */
let oSistemaReduz = false
const ouvintesDoSistema = new Set<() => void>()

/** Módulo novo a cada vez: é o que acontece quando a página abre. */
async function abrirAPagina() {
  vi.resetModules()
  return import('./movimento')
}

beforeEach(() => {
  oSistemaReduz = false
  ouvintesDoSistema.clear()
  localStorage.clear()
  vi.stubGlobal('matchMedia', (consulta: string) => ({
    media: consulta,
    get matches() {
      return oSistemaReduz
    },
    addEventListener: (_tipo: string, avisar: () => void) => ouvintesDoSistema.add(avisar),
    removeEventListener: (_tipo: string, avisar: () => void) => ouvintesDoSistema.delete(avisar),
  }))
})

afterEach(() => {
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

describe('a escolha de animações', () => {
  it('manda na tela, fica guardada, aguenta armazenamento torto, chega às outras janelas e vai do Lobby para a mesa no link', async () => {
    const casos: readonly [EscolhaDeMovimento, boolean, boolean][] = [
      ['sistema', false, false],
      ['sistema', true, true],
      ['ligadas', false, false],
      ['ligadas', true, false],
      ['reduzidas', false, true],
      ['reduzidas', true, true],
    ]
    for (const [escolha, sistema, reduzido] of casos) {
      const daVez = await abrirAPagina()
      oSistemaReduz = sistema
      daVez.definirMovimento(escolha)
      expect(daVez.movimentoReduzido(), `${escolha} com o sistema ${sistema ? 'desligado' : 'ligado'}`).toBe(reduzido)
      // Abrir de novo lê o que ficou guardado.
      expect((await abrirAPagina()).escolhaDeMovimento()).toBe(escolha)
    }
    // "Seguir" não deixa rastro: quem nunca mexeu e quem voltou atrás são iguais.
    const m = await abrirAPagina()
    m.definirMovimento('sistema')
    expect(localStorage.getItem(CHAVE)).toBeNull()

    // Guardado torto, ou guardar bloqueado: segue o sistema, e a escolha vale nesta abertura.
    localStorage.setItem(CHAVE, 'turbo')
    expect((await abrirAPagina()).escolhaDeMovimento()).toBe('sistema')
    const bloqueada = await abrirAPagina()
    const semAcesso = vi.spyOn(window, 'localStorage', 'get').mockImplementation(() => {
      throw new DOMException('bloqueado', 'SecurityError')
    })
    expect(bloqueada.escolhaDeMovimento()).toBe('sistema')
    bloqueada.definirMovimento('reduzidas')
    expect(bloqueada.movimentoReduzido()).toBe(true)
    semAcesso.mockRestore()

    // Outra janela do app trocou: esta fica sabendo na hora. O Windows também avisa.
    localStorage.clear()
    oSistemaReduz = true
    const aberta = await abrirAPagina()
    expect(aberta.movimentoReduzido()).toBe(true)
    const avisar = vi.fn()
    const parar = aberta.ouvirMovimento(avisar)
    localStorage.setItem(CHAVE, 'ligadas')
    window.dispatchEvent(new StorageEvent('storage', { key: CHAVE, newValue: 'ligadas' }))
    expect(avisar).toHaveBeenCalledTimes(1)
    expect(aberta.movimentoReduzido()).toBe(false)
    window.dispatchEvent(new StorageEvent('storage', { key: 'outra-coisa', newValue: '1' }))
    expect(avisar).toHaveBeenCalledTimes(1)
    for (const doSistema of ouvintesDoSistema) doSistema()
    expect(avisar).toHaveBeenCalledTimes(2)
    parar()
    expect(ouvintesDoSistema.size).toBe(0)
    aberta.definirMovimento('reduzidas')
    expect(avisar).toHaveBeenCalledTimes(2)

    // O LINK DO LOBBY: o endereço público da mesa muda de nome a cada abertura e nasce sem nada guardado.
    localStorage.clear()
    const lobby = await abrirAPagina()
    expect(lobby.animacoesNoLink(), 'quem nunca escolheu nem viu o aviso não leva nada').toBe('')
    lobby.marcarAvisoDeMovimentoVisto()
    const soViu = lobby.animacoesNoLink()
    lobby.definirMovimento('ligadas')
    const ligou = lobby.animacoesNoLink()

    localStorage.clear()
    const mesa = await abrirAPagina()
    mesa.receberAnimacoesDoLink('#entrar=v1.a.b')
    mesa.receberAnimacoesDoLink('#entrar=v1.a.b&animacoes=turbo')
    expect(mesa.avisoDeMovimentoVisto(), 'link sem a escolha não mexe em nada').toBe(false)
    mesa.receberAnimacoesDoLink(`#entrar=v1.a.b${soViu}`)
    expect([mesa.avisoDeMovimentoVisto(), mesa.escolhaDeMovimento()], 'viu o aviso no Lobby: não vê de novo na mesa').toEqual([true, 'sistema'])
    mesa.receberAnimacoesDoLink(`#entrar=v1.a.b${ligou}`)
    expect(mesa.movimentoReduzido()).toBe(false)
    // Na rede local o endereço é o mesmo de sempre: o que ela trocou no Painel vale até ela mudar de ideia no Lobby.
    mesa.definirMovimento('reduzidas')
    mesa.receberAnimacoesDoLink(`#entrar=v1.a.b${ligou}`)
    expect(mesa.escolhaDeMovimento()).toBe('reduzidas')
    mesa.receberAnimacoesDoLink(`#entrar=v1.a.b${soViu}`)
    expect(mesa.escolhaDeMovimento()).toBe('sistema')
  })
})
