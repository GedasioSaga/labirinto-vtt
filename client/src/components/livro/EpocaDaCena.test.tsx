import { act, useState } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { ROTULO_MOBILIA } from '../../lib/mobilia'
import { TIPOS_MOBILIA } from '../../lib/mobilia/tipos'
import { retangulo, salaDeProva } from '../../regras/interior/salasDeProva.fixture'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { InteriorDaSala } from '../interior/InteriorDaSala'
import { EpocaDaCena } from './EpocaDaCena'
import { EscolhaDoObjeto } from './EscolhaDoObjeto'

/*
 * A ÉPOCA DA CENA, só por cliques (28/12/2026): ela troca o padrão do filtro do painel Objeto e do Interior, a busca continua
 * achando o que é de outra época, e o filtro do painel nunca muda a cena.
 */

const PROVA = salaDeProva({ nome: 'prova', pontos: retangulo(5, 9), portas: [{ aresta: 0, casa: 2 }] })
const OPCOES = TIPOS_MOBILIA.map((tipo) => ({ id: tipo, label: ROTULO_MOBILIA[tipo], description: '' }))

let caixa: HTMLDivElement
let raiz: Root

/** A página Cena, o painel Objeto e a ficha da sala lado a lado. */
function Mesa() {
  const [objeto, setObjeto] = useState<string | null>(null)
  return (
    <>
      <section data-parte="cena">
        <EpocaDaCena />
      </section>
      <section data-parte="objeto" data-escolhido={objeto ?? ''}>
        <EscolhaDoObjeto rotulo="Objeto" opcoes={OPCOES} marcada={objeto} escolher={setObjeto} />
      </section>
      <section data-parte="sala">
        <InteriorDaSala salaId={PROVA.salaId} />
      </section>
    </>
  )
}

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  // O jsdom não rola a tela, e a lista de versões do Interior rola até a marcada.
  Element.prototype.scrollIntoView = () => undefined
  window.localStorage.clear()
  useAdventureStore.getState().reset()
  useMapStore.getState().loadMap({ ...createEmptyMap('m-cena', 'Cena', 20, 20, 64), ...PROVA.mapa })
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
  act(() => raiz.render(<Mesa />))
})

afterEach(() => {
  act(() => raiz.unmount())
  document.body.replaceChildren()
  useAdventureStore.getState().reset()
})

function parte(nome: 'cena' | 'objeto' | 'sala'): HTMLElement {
  const achada = caixa.querySelector<HTMLElement>(`[data-parte="${nome}"]`)
  if (achada === null) throw new Error(`sem a parte ${nome}`)
  return achada
}
function clicar(onde: 'cena' | 'objeto' | 'sala', texto: string): void {
  const botao = [...parte(onde).querySelectorAll('button')].find((b) => (b.getAttribute('aria-label') ?? b.textContent ?? '').trim() === texto)
  if (botao === undefined) throw new Error(`sem o botão "${texto}" em ${onde}`)
  act(() => botao.click())
}
/** O marcado do grupo de opções chamado `rotulo`. */
function marcado(onde: 'cena' | 'objeto' | 'sala', rotulo: string): string | undefined {
  const grupo = [...parte(onde).querySelectorAll('[role="radiogroup"]')].find((g) => document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent === rotulo)
  return grupo?.querySelector('[aria-checked="true"]')?.textContent?.trim()
}
/** Quantas peças o grupo mostra no título dele. */
function quantos(grupo: string): number {
  const titulo = [...parte('objeto').querySelectorAll('[data-cabeca-do-grupo]')].map((b) => b.textContent ?? '').find((t) => t.startsWith(grupo))
  return titulo === undefined ? 0 : Number(titulo.slice(grupo.length))
}
const epoca = () => useMapStore.getState().map.epoca

it('Moderna na cena: o Objeto e o Interior abrem no Moderno, a busca acha o trono, e o filtro em Tudo não muda a cena', () => {
  expect(marcado('cena', 'Época da cena')).toBe('Sem escolha')
  expect(marcado('objeto', 'Época')).toBe('Tudo')
  const antes = quantos('Castelo')
  expect(antes).toBeGreaterThan(10)

  clicar('cena', 'Moderna')
  expect(epoca()).toBe('moderno')
  expect(marcado('objeto', 'Época')).toBe('Moderno')
  // Só fica no Castelo o que serve às duas épocas (o guarda-corpo).
  expect(quantos('Castelo')).toBeLessThan(3)

  const busca = parte('objeto').querySelector('input')
  if (busca === null) throw new Error('sem a busca')
  act(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set?.call(busca, 'trono')
    busca.dispatchEvent(new Event('input', { bubbles: true }))
  })
  expect(parte('objeto').textContent).toContain('De outra época (pode usar)')
  clicar('objeto', ROTULO_MOBILIA.tronoReal)
  expect(parte('objeto').dataset.escolhido).toBe('tronoReal')
  clicar('objeto', 'Limpar busca')

  clicar('objeto', 'Tudo')
  expect(marcado('objeto', 'Época')).toBe('Tudo')
  expect(epoca(), 'o filtro é só da lista').toBe('moderno')

  clicar('sala', 'Mobiliar')
  expect(marcado('sala', 'Época')).toBe('Moderno')

  // Trocar a época da cena leva o painel junto; um Ctrl+Z volta as duas coisas.
  clicar('cena', 'Medieval')
  expect(marcado('objeto', 'Época')).toBe('Medieval')
  act(() => useMapStore.getState().undo())
  expect([epoca(), marcado('objeto', 'Época')]).toEqual(['moderno', 'Tudo'])
})

it('com cidade, a página diz qual época vale para quê, e a moderna oferece "Usar na cena"', () => {
  act(() => void useAdventureStore.getState().criarCidade({ nome: 'Porto', semente: 'porto', epoca: 'medieval', moradores: 100 }))
  expect(parte('cena').textContent, 'as duas dão no mesmo: nada a dizer').not.toContain('Porto')
  clicar('cena', 'Moderna')
  expect(parte('cena').textContent).toContain('Porto é Medieval. Aqui vale a época da cena')

  clicar('cena', 'Sem escolha')
  const cidade = useAdventureStore.getState().adventure?.populacao?.cidades[0]
  if (cidade === undefined) throw new Error('sem a cidade')
  act(() => void useAdventureStore.getState().mudarCidade(cidade.id, { epoca: 'moderno' }))
  expect(parte('cena').textContent).toContain('A cidade Porto é Moderna, mas isso só muda nomes e ofícios.')
  clicar('cena', 'Usar na cena')
  expect(epoca()).toBe('moderno')
})
