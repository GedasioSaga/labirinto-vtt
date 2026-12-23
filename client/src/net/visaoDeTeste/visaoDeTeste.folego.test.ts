/**
 * O FÔLEGO NA TELA DA JOGADORA (23/12/2026), com a página e a sessão de verdade: ela pede mais do que tem, para no limite
 * sem recusa e sem voltar, e anda de novo quando o tempo devolve. A caminhada com paradas para no mesmo ponto.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useMapStore } from '../../stores/mapStore'
import { ANA, GRADE, carregarMesaDeDuasCenas, criarBancada, semAventura, type Bancada } from './visaoDeTeste.fixture'

let bancada: Bancada

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  carregarMesaDeDuasCenas()
  const lab = useMapStore.getState().map
  useMapStore.setState({ map: { ...lab, pins: [], walls: [], regions: [], vidaDaCena: { furtividade: { ligada: true } } } })
  bancada = criarBancada()
})
afterEach(() => {
  bancada.controlador.fechar()
  semAventura()
  vi.useRealTimers()
})

it('ela pede 7 casas e para em 5, sem recusa; sem fôlego nada sai; 3 s depois anda de novo', async () => {
  const conexao = (await bancada.jogarCom(ANA.id)).conexao()
  const y = () => conexao.getState().map?.tokens.find((t) => t.id === ANA.id)?.y
  await vi.waitFor(() => expect(conexao.getState().avisosDaVida?.furtividade?.fo).toEqual([5, 3]))
  expect(conexao.folegoDa(ANA.id)).toBe(5)

  expect(conexao.requestMove(ANA.id, ANA.x, ANA.y + 7 * GRADE)).toBe(true)
  // O passo no ar já conta, antes de o mestre responder.
  expect(conexao.folegoDa(ANA.id)).toBe(0)
  await vi.waitFor(() => expect(conexao.getState().folego?.[ANA.id]).toHaveLength(1))
  expect(y()).toBe(ANA.y + 5 * GRADE)
  expect(conexao.getState().moveNotice).toBeUndefined()
  expect(conexao.requestMove(ANA.id, ANA.x, ANA.y)).toBe(false)
  expect(y()).toBe(ANA.y + 5 * GRADE)

  await vi.advanceTimersByTimeAsync(3_100)
  expect(conexao.folegoDa(ANA.id)).toBe(5)
  expect(conexao.requestMove(ANA.id, ANA.x, ANA.y + 2 * GRADE)).toBe(true)
  await vi.waitFor(() => expect(conexao.folegoDa(ANA.id)).toBe(2))
  expect(y()).toBe(ANA.y + 2 * GRADE)
})
