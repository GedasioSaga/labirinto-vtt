import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { guardAlerts } from '../../lib/npcWatch'
import { useMapStore } from '../../stores/mapStore'
import type { Token } from '../../types/map'
import { AndaEVigia } from './AndaEVigia'

/*
 * O CARTÃO "ANDA E VIGIA": Patrulha, Rotina e O dia dele já moram juntos na mesma ficha, e com o dia dele as outras duas
 * ficam paradas. O cartão só mostra qual vale: escolher uma linha não liga nem apaga nada, e a guardada diz por que parou.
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

const RUI: Token = { id: 'rui', characterId: null, name: 'Rui', x: 96, y: 96, size: 1, image: null, npc: true }
const COM_TUDO: Token = {
  ...RUI,
  patrulha: { pontos: [{ x: 96, y: 96 }, { x: 224, y: 96 }], atual: 0 },
  rotina: { estadoId: 'apito', postos: [{ valor: 'Aurora', sceneId: 'patio', x: 96, y: 96 }] },
  vida: { jeito: 'guarda' },
}

const nada = () => {}

/** A ficha como o painel a dá ao cartão: sempre a do mapa aberto, para o clique e o desfazer aparecerem. */
function Painel({ patrulhando = false }: { patrulhando?: boolean }) {
  const token = useMapStore((s) => s.map.tokens[0])
  return token === undefined ? null : (
    <AndaEVigia token={token} podeTerDia patrulha={{ onPatrolOp: nada, patrulhando }} rotinaDaFicha={<p>Os postos da rotina</p>} vigia={{ onWatchChange: nada }} />
  )
}

const abrir = (token: Token) => {
  act(() => useMapStore.getState().loadMap({ ...createEmptyMap('map_patio', 'Pátio', 10, 10, 64), tokens: [token] }))
  act(() => root.render(<Painel />))
}
const ficha = () => useMapStore.getState().map.tokens[0]
const linha = (nome: string) => Array.from(container.querySelectorAll<HTMLElement>('.lb-anda__linha')).find((l) => l.textContent?.startsWith(nome))
const aberta = () => container.querySelector('.lb-anda__linha[aria-checked="true"] .lb-anda__nome')?.textContent
const botao = (nome: string, em: ParentNode = container) => Array.from(em.querySelectorAll('button')).find((b) => b.textContent === nome)
const avisos = () => Array.from(container.querySelectorAll('.lb-parado p')).map((p) => p.textContent)

it('abre na que vale: com as três, o dia dele; a patrulha diz que está guardada, e tirar do dia a devolve inteira; sem o dia, a rotina', () => {
  abrir(COM_TUDO)
  expect(aberta()).toBe('O dia dele')
  expect(linha('O dia dele')?.textContent).toContain('Vale agora')
  expect(linha('Rotina')?.textContent).toContain('Guardada')

  act(() => linha('Patrulha')?.click())
  expect(aberta()).toBe('Patrulha')
  expect(ficha()).toEqual(COM_TUDO)
  expect(avisos()).toEqual(['Guardada: agora vale O dia dele, e ela não anda por aqui. Ctrl+Z traz o dia de volta.'])
  expect(container.querySelector('fieldset')?.disabled).toBe(true)

  act(() => botao('Tirar do dia dele')?.click())
  const { vida: _vida, ...semVida } = COM_TUDO
  expect(ficha()).toEqual(semVida)
  expect(avisos()).toEqual([])
  expect(container.querySelector('fieldset')?.disabled).toBe(false)

  // Rota parada e rotina com posto, sem o dia dele: quem leva a ficha na próxima troca do estado é a rotina.
  act(() => root.render(null))
  act(() => root.render(<Painel />))
  expect(aberta()).toBe('Rotina')
  expect(linha('Rotina')?.textContent).toContain('Vale agora')
  expect(linha('Patrulha')?.textContent).toContain('Parada')

  // Com a patrulha andando, só ela diz "agora": a rotina espera a troca do estado.
  act(() => root.render(<Painel patrulhando />))
  expect(linha('Patrulha')?.textContent).toContain('Andando agora')
  expect(linha('Rotina')?.textContent).toContain('Na próxima troca')
  act(() => root.render(<Painel />))

  act(() => useMapStore.getState().undo())
  expect(ficha()?.vida).toEqual(COM_TUDO.vida)
})

it('"Fazer correr atrás" dá o jeito Guarda, cala a vigia, mostra que a Furtividade falta e a liga ali; sozinho ele não a liga', () => {
  const VIGIA = { direcao: 0, abertura: 90, alcance: 6 }
  abrir({ ...RUI, vigia: VIGIA })
  expect(aberta()).toBe('Patrulha')
  const comABia = () => ({ ...useMapStore.getState().map, tokens: [...useMapStore.getState().map.tokens, { ...RUI, id: 'bia', npc: undefined, x: RUI.x + 64 }] })
  expect(guardAlerts(comABia(), new Set(['bia'])).get('rui')).toBe('!')
  act(() => botao('Fazer correr atrás')?.click())
  // O Guarda põe a marca dele: a da vigia junto daria "!" e "?" na mesma ficha.
  expect(guardAlerts(comABia(), new Set(['bia'])).size).toBe(0)
  expect(ficha()?.vigia).toEqual(VIGIA)

  expect(ficha()?.vida?.jeito).toBe('guarda')
  expect(aberta()).toBe('O dia dele')
  expect(document.activeElement?.textContent).toBe('Corre atrás')
  expect(useMapStore.getState().map.vidaDaCena?.furtividade).toBeUndefined()
  expect(avisos()).toEqual(['Só vale com a Furtividade ligada. Sem ela, este guarda só avisa você.', 'A vigia está calada: quem manda é o Guarda.'])

  act(() => botao('Ligar a Furtividade')?.click())
  expect(useMapStore.getState().map.vidaDaCena?.furtividade?.ligada).toBe(true)
  expect(avisos()).toEqual(['A vigia está calada: quem manda é o Guarda.'])
  expect(botao('Fazer correr atrás')).toBeUndefined()
})
