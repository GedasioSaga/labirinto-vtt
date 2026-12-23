/**
 * A FURTIVIDADE NA TELA DA JOGADORA, DE PONTA A PONTA (pedido do dono, 23/12/2026): a página de verdade sobre a ponte e a
 * sessão de verdade, pela Visão de jogador. Sem guarda e sem dono na ficha, o anel aparece e cresce com o passo; a pedra
 * e a lanterna são conferidas pelo mestre. SEGREDO: a pedra barrada pela sala secreta responde igual à barrada por uma
 * parede comum. Nada do teste chega ao jogo de verdade.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { parede, sala } from '../../lib/perigoPlanta.fixture'
import { useMapStore } from '../../stores/mapStore'
import { useVidaStore } from '../../stores/vidaStore'
import { ANA, GRADE, carregarMesaDeDuasCenas, criarBancada, editorSerializado, semAventura, type Bancada } from './visaoDeTeste.fixture'

let bancada: Bancada

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  carregarMesaDeDuasCenas()
  const lab = useMapStore.getState().map
  // A sala secreta à direita (x 325 a 475) e uma parede comum à esquerda (x 75), à mesma distância da Ana (175, 125).
  const segredo = [parede('seg-o', 325, 0, 325, 250), parede('seg-l', 475, 0, 475, 250), parede('seg-s', 325, 250, 475, 250)]
  useMapStore.setState({
    map: { ...lab, pins: [], walls: [...segredo, parede('comum', 75, 0, 75, 250)], regions: [sala('cofre', 'Cofre', 325, 0, 475, 250, { secret: true })], vidaDaCena: { furtividade: { ligada: true } } },
  })
  bancada = criarBancada()
})
afterEach(() => {
  bancada.controlador.fechar()
  semAventura()
  vi.useRealTimers()
})

it('o anel, a pedra e a lanterna valem sem guarda, e a recusa não conta a sala secreta', async () => {
  const mesa = editorSerializado()
  const { telasDaFurtividade, furtividade } = useVidaStore.getState()
  const conexao = (await bancada.jogarCom(ANA.id)).conexao()
  const naTela = () => conexao.getState().avisosDaVida?.furtividade
  const jogar = async (x: number, y: number) => {
    const antes = conexao.getState().pedra?.n ?? 0
    expect(conexao.jogarPedra(x, y)).toBe(true)
    await vi.waitFor(() => expect(conexao.getState().pedra?.n).toBe(antes + 1))
    return conexao.getState().pedra?.resposta
  }
  await vi.waitFor(() => expect(naTela()).toEqual({ a: 0, pd: [6, 10, 10], fo: [5, 3], la: 0, t: ANA.id }))

  // O segredo primeiro: a mesma resposta dos dois lados, sem dizer qual parede é.
  const naSecreta = await jogar(400, ANA.y)
  expect(naSecreta).toEqual({ type: 'furtiva.pedraNao', porque: 'parede' })
  expect(await jogar(25, ANA.y)).toEqual(naSecreta)
  expect(await jogar(ANA.x, ANA.y + 7 * GRADE)).toEqual({ type: 'furtiva.pedraNao', porque: 'longe' })
  // Nenhuma recusa gastou a espera; a jogada boa gasta.
  expect(await jogar(ANA.x, ANA.y + 2 * GRADE)).toEqual({ type: 'furtiva.pedraFoi', de: [ANA.x, ANA.y], para: [ANA.x, ANA.y + 2 * GRADE], esperaS: 10 })
  expect(await jogar(ANA.x, ANA.y + 2 * GRADE)).toMatchObject({ porque: 'espera', faltaS: 10 })

  expect(conexao.acenderLanterna(true)).toBe(true)
  await vi.waitFor(() => expect(naTela()?.la).toBe(1))
  expect(conexao.requestMove(ANA.id, ANA.x, ANA.y + 4 * GRADE)).toBe(true)
  await vi.waitFor(() => expect(naTela()?.a).toBeGreaterThanOrEqual(3))
  // Parada, o anel fecha sozinho.
  await vi.advanceTimersByTimeAsync(5_000)
  await vi.waitFor(() => expect(naTela()?.a).toBe(0))

  expect(editorSerializado()).toBe(mesa)
  expect(useVidaStore.getState().telasDaFurtividade).toBe(telasDaFurtividade)
  expect(useVidaStore.getState().furtividade).toBe(furtividade)
})
