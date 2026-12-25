/** AS MELHORIAS DO BARCO NA MÃO DO MESTRE (25/12/2026): dá para tirar sem o puzzle, apagar pergunta, e o número novo vale no barco. */
import { act, type ReactElement } from 'react'
import { createRoot } from 'react-dom/client'
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { barco, cais, EFEITOS, GRADE } from '../../puzzles/barco/cais.fixture'
import { ligarOBarco, porNoBarco } from '../../puzzles/barco/noMapa'
import { barcoDoPuzzle } from '../../puzzles/barco/barco'
import type { BarcoDoPuzzle } from '../../puzzles/doTipos/barco'
import type { PatchDoDesafio } from '../../lib/desafios'
import { focoDeixaDesfazerGlobal } from '../../lib/keymap'
import { useMapStore } from '../../stores/mapStore'
import { BarcoDoMapa } from '../controlesDoMinigame/BarcoDoMapa'
import { MelhoriasDaFicha } from './MelhoriasDaFicha'

const LIVRES = 4
/** O barco com lugar de sobra e as três melhorias que valem já somadas: 4 lugares e mais 5 do porão. */
const cheio = () => {
  const base = cais()
  const folgado = { ...base, tokens: base.tokens.map((token) => (token.id === 'barco' ? { ...token, veiculo: { lugares: LIVRES, passageiros: ['ana', 'bia'] } } : token)) }
  return EFEITOS.reduce((map, { id }) => porNoBarco(map, 'd1', id), ligarOBarco(folgado, 'd1', 'barco'))
}
const mapa = () => useMapStore.getState().map
const barcoInteiro = () => {
  const token = mapa().tokens.find(({ id }) => id === 'barco')
  if (token === undefined) throw new Error('sem o barco')
  return token
}
const casas = () => barco(mapa())?.melhorias?.find(({ id }) => id === 'velaMaior')?.casas
const luz = () => mapa().lights.map(({ radius }) => radius / GRADE)

let caixa: HTMLElement
let raiz: ReturnType<typeof createRoot>
const mostrar = (o: ReactElement) => act(() => raiz.render(o))
const botao = (nome: string): HTMLButtonElement => {
  const achado = [...caixa.querySelectorAll('button')].find((el) => (el.getAttribute('aria-label') ?? el.textContent) === nome)
  if (achado === undefined) throw new Error(`sem o botão ${nome}: ${caixa.textContent}`)
  return achado
}
const clicar = (nome: string) => act(() => botao(nome).click())

beforeEach(() => {
  caixa = document.createElement('div')
  document.body.append(caixa)
  raiz = createRoot(caixa)
  useMapStore.getState().loadMap(cheio())
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
})

/** O puzzle como o editor o salva, com as melhorias mudadas. */
function puzzleCom(mudar: (melhorias: BarcoDoPuzzle['melhorias']) => BarcoDoPuzzle['melhorias'], modo: 'reparar' | 'melhorar' = 'melhorar'): PatchDoDesafio {
  const minigame = mapa().desafios?.[0]?.minigame
  const futuro = minigame?.jogo === 'puzzle' ? barcoDoPuzzle(minigame.puzzle) : null
  if (minigame?.jogo !== 'puzzle' || futuro === null) throw new Error('esperava o barco')
  return { minigame: { ...minigame, puzzle: { ...minigame.puzzle, futuro: { ...futuro, modo, melhorias: mudar(futuro.melhorias) } } } }
}

describe('As melhorias do barco na mão do mestre', () => {
  it('a ficha do barco lista o que ele tem, e "Tirar" funciona com o puzzle, sem ele e depois de virar Reparar', () => {
    const loja = useMapStore.getState()
    mostrar(<MelhoriasDaFicha tokenId="barco" />)
    expect([...caixa.querySelectorAll('li b')].map((el) => el.textContent)).toEqual(['Vela maior', 'Porão', 'Lanterna de proa'])
    act(() => loja.updateDesafio('d1', puzzleCom((lista) => lista, 'reparar')))
    expect(barco(mapa())?.lugares, 'trocar para Reparar não mexe no barco sozinho').toBe(LIVRES + 5)
    clicar('Tirar do barco: Porão')
    expect(barco(mapa())?.lugares).toBe(LIVRES)
    act(() => loja.removeDesafio('d1'))
    clicar('Tirar do barco: Vela maior')
    clicar('Tirar do barco: Lanterna de proa')
    expect([barco(mapa()), mapa().lights]).toEqual([{ lugares: LIVRES, passageiros: ['ana', 'bia'] }, []])
    expect(caixa.textContent, 'sem melhoria, a ficha não fala nisso').toBe('')
  })

  it('o número mudado no puzzle vale no barco na hora, num Ctrl+Z só, sem derrubar ninguém; o desligado sai', () => {
    const loja = useMapStore.getState()
    loja.updateDesafio('d1', puzzleCom((lista) => lista.map((m) => (m.id === 'figura' ? m : { ...m, valor: m.valor + 1 }))))
    expect([casas(), barco(mapa())?.lugares, barco(mapa())?.passageiros, luz()]).toEqual([3, LIVRES + 6, ['ana', 'bia'], [5]])
    loja.undo()
    expect([casas(), barco(mapa())?.lugares, luz()], 'um passo do desfazer').toEqual([2, LIVRES + 5, [4]])
    loja.updateDesafio('d1', puzzleCom((lista) => lista.filter(({ id }) => id !== 'velaMaior').map((m) => (m.id === 'lanterna' ? { ...m, efeito: false } : m))))
    expect([casas(), barco(mapa())?.lugares, luz()]).toEqual([undefined, LIVRES + 5, []])
  })

  it('com o barco fora desta cena o painel diz isso, e de volta mostra o que ele tem de verdade e deixa pôr em dia com o puzzle', () => {
    const loja = useMapStore.getState()
    const noPainel = () => {
      const minigame = mapa().desafios?.[0]?.minigame
      if (minigame?.jogo !== 'puzzle') throw new Error('esperava o puzzle')
      mostrar(<BarcoDoMapa desafioId="d1" puzzle={minigame.puzzle} />)
      return caixa.textContent ?? ''
    }
    const aFicha = barcoInteiro()
    act(() => loja.mudarBarcoDoPuzzle((map) => ({ ...map, tokens: map.tokens.filter(({ id }) => id !== 'barco') })))
    act(() => loja.updateDesafio('d1', puzzleCom((lista) => lista.map((m) => (m.id === 'velaMaior' ? { ...m, valor: 7 } : m)))))
    expect(noPainel()).toContain('não está neste mapa')
    act(() => loja.mudarBarcoDoPuzzle((map) => ({ ...map, tokens: [...map.tokens, aFicha] })))
    expect(noPainel()).toMatch(/Vela maior.*2 casas/)
    expect(noPainel()).not.toContain('não está neste mapa')
    clicar('Atualizar o barco')
    expect(casas()).toBe(7)
    expect(caixa.contains(document.activeElement) && focoDeixaDesfazerGlobal(document.activeElement?.tagName ?? ''), 'o foco segue no painel, onde o Ctrl+Z vale').toBe(true)
    expect(noPainel()).toMatch(/Vela maior.*7 casas/)
    expect(noPainel(), 'em dia, o botão some').not.toContain('Atualizar o barco')
    act(() => loja.undo())
    expect([casas(), noPainel().includes('Atualizar o barco')], 'um passo do desfazer').toEqual([2, true])
  })
})
