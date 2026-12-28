import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useLivroDoMestreStore } from '../../stores/livroDoMestreStore'
import { useMapStore } from '../../stores/mapStore'
import { PaginaAcervo } from './PaginaAcervo'
import { PaginaMesa } from './PaginaMesa'

/*
 * O RUÍDO NUM LUGAR SÓ: o botão que faz o barulho e a escolha de quem reage a ele moram na mesma ficha da página Mesa. A
 * escolha é da cena, então vale com a sala fechada; e a frase que manda dar um Jeito ao NPC leva até os Jeitos.
 */

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const botao = (nome: string) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === nome)

it('com a sala fechada, "Me avisa" grava na cena; sem NPC que reaja, "Abrir os Jeitos" mostra os Jeitos do Acervo', () => {
  act(() => useMapStore.getState().loadMap(createEmptyMap('map_patio', 'Pátio', 10, 10, 64)))
  act(() =>
    root.render(
      <>
        <PaginaMesa room={null} players={[]} />
        <PaginaAcervo tokens={<p>as fichas</p>} jeitos={<p>os jeitos de arrastar</p>} />
      </>,
    ),
  )
  const grupo = Array.from(container.querySelectorAll('[role="radiogroup"]')).find((g) => document.getElementById(g.getAttribute('aria-labelledby') ?? '')?.textContent === 'NPCs reagem nesta cena')
  expect(grupo).toBeDefined()
  act(() => botao('Me avisa')?.click())
  expect(useMapStore.getState().map.vidaDaCena?.ruido).toBe('avisa')

  act(() => botao('Abrir os Jeitos')?.click())
  expect(useLivroDoMestreStore.getState().pagina).toBe('acervo')
  const parte = Array.from(container.querySelectorAll<HTMLElement>('.lb-acervo-pagina__parte')).find((p) => p.textContent === 'os jeitos de arrastar')
  expect(parte?.hidden).toBe(false)
})
