import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { damas } from '../lib/jogosDeMesa/index'
import { lerCss, lerPlayerCss, regraBase } from './cssDoJogador.testkit'
import { telasPorCima } from './pagina/telasPorCima'
import { ReconnectingOverlay } from './ReconnectingOverlay'

/*
 * Os avisos da jogadora no lugar deles (28/12/2026): a oferta de troca e o teste secreto moram embaixo, e o aviso de que a
 * ligação caiu fica por cima de qualquer jogo, sem pegar o clique dele. O jsdom não põe nada na tela: aqui fica a régua do CSS.
 */

let caixa: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  caixa = document.createElement('div')
  document.body.append(caixa)
  root = createRoot(caixa)
})

afterEach(() => {
  act(() => root.unmount())
  caixa.remove()
})

/** Os seletores da folha que declaram a propriedade, sem os comentários. */
function seletoresCom(css: string, propriedade: string): string[] {
  return [...css.replace(/\/\*[\s\S]*?\*\//g, '').matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(([, , corpo]) => corpo.split(';').some((declaracao) => declaracao.split(':')[0].trim() === propriedade))
    .map(([, seletor]) => seletor.trim())
}

describe('os avisos da jogadora', () => {
  it('a placa do cronômetro só puxa para o alto o recado: a oferta de troca e o teste secreto ficam embaixo', async () => {
    const pegos = (classes: string): string[] => {
      const cartao = document.createElement('section')
      cartao.className = classes
      caixa.append(cartao)
      return doAlto.filter((seletor) => cartao.matches(seletor))
    }
    const doAlto = seletoresCom(await lerCss('pagina/cronometro.css'), 'top').filter((seletor) => seletor.includes('.pp-note'))
    expect(pegos('pp-note')).not.toEqual([])
    expect(pegos('pp-note pp-troca')).toEqual([])
    expect(pegos('pp-note pp-note--secret')).toEqual([])
    // Baixo de verdade: a contraproposta com a mochila cheia rola por dentro, e o cartão não passa do meio da tela.
    expect(regraBase(await lerPlayerCss(), '.pp-troca').get('max-height')).toBe('50%')
  })

  it('com um jogo aberto, o "Reconectando…" fica por cima dele, sem véu e sem pegar o clique; só o botão pega; na partida de mesa o véu segura o mapa em volta', async () => {
    const aoReconectar = vi.fn()
    const info = { since: 0, attempt: 4, manual: true }
    act(() => root.render(<ReconnectingOverlay info={info} onRetry={aoReconectar} />))
    expect(caixa.querySelector('.pp-reconnecting__veu')).not.toBeNull()

    act(() => root.render(<ReconnectingOverlay info={info} onRetry={aoReconectar} comJogo />))
    expect(caixa.querySelector('.pp-reconnecting__veu')).toBeNull()
    act(() => caixa.querySelector<HTMLButtonElement>('.pp-reconnecting__card button')?.click())
    expect(aoReconectar).toHaveBeenCalledTimes(1)

    const css = await lerCss('ReconnectingOverlay.css')
    const cartao = regraBase(css, '.pp-reconnecting__card')
    expect(cartao.get('pointer-events')).toBe('none')
    expect(regraBase(css, '.pp-reconnecting__card button').get('pointer-events')).toBe('auto')

    // Todo jogo, puzzle e fechadura de hoje e os que entrarem: o maior z-index das folhas deles fica embaixo.
    const folhas = Object.keys(import.meta.glob(['../minigames/**/*.css', './puzzle/*.css', '../fechaduras/**/*.css']))
    const andares = (await Promise.all(folhas.map(lerCss))).flatMap((folha) => [...folha.matchAll(/z-index:\s*(\d+)/g)].map(([, z]) => Number(z)))
    expect(Math.max(...andares)).toBeGreaterThanOrEqual(10_000)
    expect(Number(cartao.get('z-index'))).toBeGreaterThan(Math.max(...andares))

    // A partida de mesa é uma janela (ou só a pílula dela), e o mapa em volta continua à vista: a linha é a mesma, e o véu fica
    // para segurar o mapa, com a janela acima dele.
    const inicio = damas.comecar(2, 1)
    const partida = { type: 'jogoDeMesa.estado', partida: 'p1', jogo: 'damas', versao: 0, lugar: 1, nomes: ['Bia', 'Ana'], vez: 0, visao: damas.visaoDoLugar(inicio, 1) }
    // Só o que esta tela lê do estado e da conexão: o resto fica de fora do molde.
    const mesa: unknown = { state: { reconnecting: info, jogoDeMesa: { convites: [], aberturas: 1, partida } }, connection: {}, linhasDosDocumentos: [] }
    act(() => root.render(telasPorCima(mesa as Parameters<typeof telasPorCima>[0])))
    expect(caixa.querySelector('.pp-jogo-de-mesa .jm-janela')).not.toBeNull()
    expect(caixa.querySelector('.pp-reconnecting--no-jogo')).not.toBeNull()
    expect(caixa.querySelector('.pp-reconnecting__veu')).not.toBeNull()
    const veu = Number(regraBase(css, '.pp-reconnecting__veu').get('z-index'))
    expect(Number(regraBase(css, 'body:has(.pp-reconnecting__veu) .pp-jogo-de-mesa').get('z-index'))).toBeGreaterThan(veu)
  })
})
