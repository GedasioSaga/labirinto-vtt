import { act } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { criarSorteio } from '../../lib/jogosDeMesa/sorteio'
import { cassinoDaPeca } from '../../minigames/cassino/tipos'
import type { HostResult } from '../../net/hostSession'
import { duracaoDoGiro } from '../../regras/cassino/ritmo'
import { girar } from '../../regras/cassino/rolos'

/**
 * O PRÊMIO DO ACERVO E A MOCHILA QUE O MESTRE LÊ (27/12/2026): o item entra no mapa na hora da puxada, e o Grupo só o mostra
 * quando o último rolo dela para. Com a sessão, o mapa e o painel de verdade.
 */
vi.mock('../../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { applyItemsInScene, useAdventureStore } = await import('../../stores/adventureStore')
const { useMapStore } = await import('../../stores/mapStore')
const { useCassinoDoMestreStore } = await import('../../stores/cassinoDoMestreStore')
const { createEmptyMap } = await import('../../lib/mapFactory')
const { novoDesafio } = await import('../../lib/desafios')
const { partyMembers } = await import('../../lib/party')
const { createHostSession } = await import('../../net/hostSession')
const { GrupoCompacto } = await import('../GrupoCompacto')
const { abrirFicha, escolherAba } = await import('../grupoTeste')

const APOSTA = { valor: 1, linhas: 1 }
const PREMIO = 'Espada do Farol'
const nada = (): void => undefined

/** A semente em que a primeira puxada já é o prêmio grande. */
function sementeDoGrande(): number {
  for (let semente = 1; semente < 400_000; semente++) if (girar('antigo', 'amigavel', APOSTA, 0, criarSorteio(semente)).giro.grande !== undefined) return semente
  throw new Error('nenhuma semente dá o prêmio grande')
}

let caixa: HTMLDivElement
let raiz: Root

beforeEach(() => {
  Reflect.set(globalThis, 'IS_REACT_ACT_ENVIRONMENT', true)
  useAdventureStore.getState().reset()
  vi.useFakeTimers()
  caixa = document.body.appendChild(document.createElement('div'))
  raiz = createRoot(caixa)
})
afterEach(() => {
  act(() => raiz.unmount())
  caixa.remove()
  vi.useRealTimers()
})

it('a mochila que o mestre vê no Grupo só mostra o prêmio do Acervo depois do último rolo', () => {
  useMapStore.getState().loadMap({
    ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
    tokens: [{ id: 'ana', characterId: null, name: 'Ana', x: 225, y: 225, size: 1, image: null, mochila: [{ id: 'v1', nome: 'Corda', quantidade: 1 }] }],
    props: [{ id: 'maq', src: '', x: 225, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'cacaNiquelAntigo' }],
    desafios: [{ ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'maq' }), minigame: { ...cassinoDaPeca('antigo'), nivel: 'amigavel', premioItemId: 'item-1' } }],
    cassino: { contas: [{ de: 'ana', nome: 'Ana', mentira: 100 }] },
  })
  let ids = 0
  const s = createHostSession({ code: 'PR12AB', visionRadius: 900, now: () => Date.now(), randomId: () => `id-${(ids += 1)}`, sorteioDoCassino: criarSorteio(sementeDoGrande()), pecaDoAcervo: () => ({ nome: PREMIO }) })
  const mundo = () => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] })
  // Como `doApp/ponteDaSalaDoApp.ts`: a puxada paga avisa o painel do mestre antes de o mapa mudar.
  const vale = ({ applyItems, outbound }: HostResult) => {
    if (applyItems?.cassino?.noAr !== undefined) useCassinoDoMestreStore.getState().esconder(applyItems.cassino.noAr, 's')
    if (applyItems !== undefined) applyItemsInScene(applyItems)
    return outbound.map(({ msg }) => msg)
  }
  const manda = (msg: Record<string, unknown>) => vale(s.handleMessage('c1', JSON.stringify(msg), mundo()))
  const [entrou] = vale(s.joinWithAccount('c1', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'Ana' } }, mundo()))
  if (entrou?.type !== 'welcome') throw new Error('não entrou')
  vale(s.assignToken(entrou.playerId, 'ana'))
  vale(s.broadcast(mundo()))
  const mostrar = () => {
    const players = s.listPlayers(mundo())
    act(() =>
      raiz.render(
        <GrupoCompacto
          players={players}
          party={{ members: partyMembers(players, mundo()), destinations: [], onGoTo: nada, onSend: () => true, onItem: () => true }}
          tokens={[]} onAssign={nada} onUnassign={nada} onKick={nada} onVisionRadiusChange={nada} onVisionFactorChange={nada} onRevealPlan={nada} onHidePlan={nada}
          cenaAberta="s" ordemDasCenas={[{ id: 's', name: 'Salão' }]}
        />,
      ),
    )
  }
  mostrar()
  const ficha = abrirFicha(caixa, 'Ana')
  escolherAba(ficha, 'mochila')
  const maquina = manda({ type: 'cassino.pedir', pinId: 'd1' }).find((msg) => msg.type === 'cassino.maquina')
  if (maquina?.type !== 'cassino.maquina') throw new Error('a máquina não abriu')
  const giro = manda({ type: 'cassino.girar', sessao: maquina.sessao, vez: 1, pinId: 'd1', tokenId: 'ana', ...APOSTA }).find((msg) => msg.type === 'cassino.giro')
  if (giro?.type !== 'cassino.giro') throw new Error('não girou')
  const noMapa = () => useMapStore.getState().map.tokens[0]?.mochila?.map(({ nome }) => nome)
  expect([giro.levouOPremio, noMapa()], 'o mapa já tem o prêmio').toEqual([true, ['Corda', PREMIO]])
  mostrar()
  expect(ficha.textContent).toContain('Corda')
  expect(ficha.textContent, 'os rolos dela ainda correm').not.toContain(PREMIO)
  act(() => void vi.advanceTimersByTime(duracaoDoGiro('antigo', giro.giro) - 1))
  expect(ficha.textContent, 'e o último ainda não parou').not.toContain(PREMIO)
  act(() => void vi.advanceTimersByTime(5_000))
  expect(ficha.textContent).toContain(PREMIO)
})
