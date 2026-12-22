/** A BARRA, os BARALHOS e a NÉVOA DO GRUPO na store da aventura (22/12/2026): o que muda pede Salvar, e o vazio tira a chave. */
import { beforeEach, expect, it, vi } from 'vitest'
import { TETO_DE_BARALHOS } from '../../lib/cartas/leitor'
import type { Baralho } from '../../lib/cartas/tipos'

vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined), isTauri: () => false }))

const { useAdventureStore } = await import('../adventureStore')
const { parseAdventure } = await import('../../lib/adventure')
const { ligarVisualNovo } = await import('../visualNovo')
const loja = () => useAdventureStore.getState()

const ATAQUE = { pagina: 0, casa: 3, nome: 'Ataque', acao: { tipo: 'rolagem', formula: '1d20+5' } } as const // as const: 'rolagem' é o discriminante de `AcaoDaBarra`
const VILA = { pagina: 0, casa: 7, nome: 'Vila', acao: { tipo: 'cena', cenaId: 'vila' } } as const // as const: idem, 'cena'

beforeEach(() => {
  const adventure = parseAdventure(JSON.stringify({ version: 1, id: 'adv_vila', name: 'Vila', startSceneId: 'vila', scenes: [{ id: 'vila', name: 'Vila', file: 'scenes/vila/map.json' }] }))
  useAdventureStore.setState({ adventure, structureDirty: false })
})

it('põe, troca e tira da barra; baralho torto ou a mais não entra; tirar tudo volta à aventura de antes', () => {
  const antes = loja().adventure
  ligarVisualNovo()
  expect([loja().adventure === antes, loja().structureDirty], 'neutro até a frente H').toEqual([true, false])

  expect([loja().porNaBarra(VILA), loja().porNaBarra(ATAQUE), loja().porNaBarra({ ...ATAQUE, casa: 10 })]).toEqual([true, true, false])
  expect([loja().adventure?.barra, loja().structureDirty]).toEqual([[ATAQUE, VILA], true])
  loja().trocarNaBarra(ATAQUE, VILA)
  expect(loja().adventure?.barra).toEqual([{ ...VILA, casa: 3 }, { ...ATAQUE, casa: 7 }])
  loja().trocarNaBarra({ pagina: 0, casa: 3 }, { pagina: 4, casa: 0 })
  expect(loja().adventure?.barra).toEqual([{ ...ATAQUE, casa: 7 }, { ...VILA, pagina: 4, casa: 0 }])
  expect([loja().tirarDaBarra(0, 7), loja().tirarDaBarra(0, 7), loja().tirarDaBarra(4, 0)?.nome]).toEqual([{ ...ATAQUE, casa: 7 }, null, 'Vila'])

  const baralho = (id: string): Baralho => ({ id, nome: 'Presságios', verso: '#224466', cartas: [{ id: 'corvo', nome: 'O Corvo', figura: { tipo: 'texto', texto: 'Alguém mente.' } }] })
  expect(loja().setBaralhos([baralho('a')])).toBe(true)
  expect(loja().setBaralhos(Array.from({ length: TETO_DE_BARALHOS + 1 }, (_, i) => baralho(`b${i}`)))).toBe(false)
  expect(loja().adventure?.baralhos).toEqual([baralho('a')])
  loja().setNevoaDoGrupo({ quemFaltouRecebe: true })
  expect(loja().adventure?.nevoaDoGrupo).toEqual({ quemFaltouRecebe: true })

  loja().setNevoaDoGrupo(undefined)
  expect(loja().setBaralhos([])).toBe(true)
  expect(loja().adventure).toEqual(antes)
})
