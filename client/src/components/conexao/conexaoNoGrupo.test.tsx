/**
 * A CONEXÃO DE CADA JOGADOR, na tela (22/12/2026, item 38): o Grupo inteiro mostra os ms com a cor da faixa em quem joga e
 * em quem ainda espera ficha, a ficha aberta diz a frase, quem não tem medida fica como antes, e a chave esconde tudo.
 */
import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import type { PartyMember } from '../../lib/party'
import { useConexaoDosJogadoresStore } from '../../stores/conexaoDosJogadoresStore'
import { criarMostrarConexaoStore, useMostrarConexao } from '../../stores/mostrarConexaoStore'
import type { PlayerInfo } from '../../tipos/rede'
import { GrupoCompacto } from '../GrupoCompacto'
import { abrirFicha, cartaoDoJogador } from '../grupoTeste'

const noop = (): void => undefined
/** `sceneId` ausente = ainda espera a ficha, no "Chegando". */
const jogador = (playerId: string, name: string, sceneId?: string): PlayerInfo => ({
  clientId: `c-${playerId}`,
  playerId,
  name,
  status: sceneId === undefined ? 'waiting' : 'playing',
  connected: true,
  tokenIds: sceneId === undefined ? [] : [`t-${playerId}`],
  visionRadius: 700,
  visionFactor: 1,
  ...(sceneId === undefined ? {} : { sceneId, sceneName: 'Praça' }),
})
const JOGADORES = [jogador('ana', 'Ana', 's1'), jogador('bia', 'Bia', 's1'), jogador('caio', 'Caio', 's1'), jogador('duda', 'Duda', 's1'), jogador('enzo', 'Enzo')]
const membro = (p: PlayerInfo): PartyMember => ({
  playerId: p.playerId,
  name: p.name,
  connected: true,
  sceneId: p.sceneId ?? null,
  sceneName: p.sceneName ?? null,
  token: p.tokenIds[0] === undefined ? null : { id: p.tokenIds[0], color: '#3cff00', x: 0, y: 0 },
  travelPending: false,
  mochila: [],
})

let container: HTMLDivElement
let root: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  localStorage.clear()
  useMostrarConexao.setState({ mostra: true })
  useConexaoDosJogadoresStore.getState().clear()
  container = document.createElement('div')
  document.body.appendChild(container)
  root = createRoot(container)
})
afterEach(() => {
  act(() => root.unmount())
  container.remove()
  vi.restoreAllMocks()
})

it('o Grupo mostra os ms com a cor da faixa a quem joga e a quem espera, a ficha aberta diz a frase, e a chave esconde e fica gravada', () => {
  act(() =>
    root.render(
      <GrupoCompacto
        players={JOGADORES}
        party={{ members: JOGADORES.map(membro), destinations: [], onGoTo: noop, onSend: () => true }}
        tokens={[]}
        onAssign={noop}
        onUnassign={noop}
        onKick={noop}
        onVisionRadiusChange={noop}
        onVisionFactorChange={noop}
        onRevealPlan={noop}
        onHidePlan={noop}
        cenaAberta="s1"
        ordemDasCenas={[{ id: 's1', name: 'Praça' }]}
      />,
    ),
  )
  // As pontas das faixas; a Duda está com a página antiga, que não manda o tempo.
  act(() => {
    const { definir } = useConexaoDosJogadoresStore.getState()
    for (const [id, ms] of [['ana', 100], ['bia', 101], ['caio', 1_240], ['duda', null], ['enzo', 42]] as const) definir(id, ms)
  })
  const selo = (nome: string): string | null => {
    const el = cartaoDoJogador(container, nome).querySelector('.lb-conexao')
    return el === null ? null : `${el.getAttribute('data-faixa')} ${el.textContent}`
  }
  const todos = (): (string | null)[] => JOGADORES.map((p) => selo(p.name))
  expect(todos()).toEqual(['boa 100 ms', 'media 101 ms', 'ruim 1,2 s', null, 'boa 42 ms'])
  expect(abrirFicha(container, 'Bia').textContent).toContain('Conexão média: 101 ms de ida e volta.')
  // Caiu: o número sai, e os outros ficam.
  act(() => useConexaoDosJogadoresStore.getState().definir('ana', null))
  expect(todos()).toEqual([null, 'media 101 ms', 'ruim 1,2 s', null, 'boa 42 ms'])

  const chave = Array.from(container.querySelectorAll<HTMLButtonElement>('[role="switch"]')).find((b) => b.textContent?.startsWith('Mostrar a conexão de cada jogador'))
  expect(chave?.getAttribute('aria-checked')).toBe('true')
  act(() => chave?.click())
  expect(todos()).toEqual([null, null, null, null, null])
  expect(container.textContent).not.toContain('de ida e volta.')
  // O programa abre de novo com a escolha dele; storage bloqueado abre ligado.
  expect(criarMostrarConexaoStore(localStorage).getState().mostra).toBe(false)
  expect(criarMostrarConexaoStore(null).getState().mostra).toBe(true)
  act(() => chave?.click())
  expect(selo('Bia')).toBe('media 101 ms')
})
