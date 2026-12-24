import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { useMapStore } from '../../stores/mapStore'
import type { Prop, Token } from '../../types/map'
import type { AoFlagrar, VidaDaFicha } from '../../types/mapa/vida'
import { AlarmeDoObjetoFicha } from './AlarmeDoObjetoFicha'
import { GuardaNaFicha } from './GuardaNaFicha'

/*
 * O GUARDA E O ALARME COM A FURTIVIDADE DESLIGADA (24/12/2026): a regra faz o guarda só avisar (`guardasNaCena`), e os
 * dois controles pareciam quebrados. Parado, cada um diz por quê e traz a chave; valendo, não dizem nada.
 */

Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})

afterEach(() => {
  act(() => root.unmount())
  container.remove()
})

const vida = (aoFlagrar: AoFlagrar): VidaDaFicha => ({ jeito: 'guarda', aoFlagrar })
const RUI: Token = { id: 'rui', characterId: null, name: 'Rui', x: 32, y: 32, size: 1, image: null, npc: true, vida: vida('corre') }
const SINO: Prop = { id: 'sino', src: '', x: 96, y: 96, width: 32, height: 32, linkedMapPath: null, alarme: { alcance: 40 } }

const avisos = () => Array.from(container.querySelectorAll('.lb-parado p')).map((p) => p.textContent)
const botao = (nome: string) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === nome)
const furtividade = () => useMapStore.getState().map.vidaDaCena?.furtividade
const desenhar = (ao: AoFlagrar, prop: Prop = SINO) =>
  act(() =>
    root.render(
      <>
        <GuardaNaFicha token={RUI} vida={vida(ao)} />
        <AlarmeDoObjetoFicha prop={prop} />
      </>,
    ),
  )

it('desligada, o "Ao flagrar" e o alarme dizem que só valem com ela e a ligam ali; o "Tocar agora" segue valendo', () => {
  act(() => useMapStore.getState().loadMap({ ...createEmptyMap('map_patio', 'Pátio', 10, 10, 64), tokens: [RUI], props: [SINO] }))
  desenhar('corre')
  expect(avisos()).toEqual(['Só vale com a Furtividade ligada. Sem ela, este guarda só avisa você.', 'Para os guardas, só vale com a Furtividade ligada. O Tocar agora funciona sem ela.'])
  expect(botao('Tocar agora')?.disabled).toBe(false)

  // "Só me avisa" é o que a regra já faz, e o objeto que não é alarme não promete nada: nenhum aviso.
  desenhar('avisa', { ...SINO, alarme: { alcance: 40, desligado: true } })
  expect(avisos()).toEqual([])

  desenhar('alarme')
  act(() => botao('Ligar a Furtividade')?.click())
  expect(furtividade()?.ligada).toBe(true)
  expect(avisos()).toEqual([])
  // A ficha não promete o que saiu da tela nem o que já chegou.
  expect(container.textContent).not.toMatch(/O alarme chega depois|entra em Caçada/)
})
