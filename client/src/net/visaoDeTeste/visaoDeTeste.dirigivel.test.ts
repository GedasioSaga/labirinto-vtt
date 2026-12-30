/**
 * O DIRIGÍVEL DE CARGA NA VISÃO DE JOGADOR (30/12/2026): a janela de teste pilota, ergue e solta como a jogadora na mesa, com a página, a ponte e a
 * sessão de verdade. Duas mesas, uma com o que o mestre esconde no lugar da carga: a tela dela é a mesma, passo a passo, e o editor não muda.
 */
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createEmptyMap } from '../../lib/mapFactory'
import { parede as trecho, sala } from '../../lib/perigoPlanta.fixture'
import { objetoViraVeiculo } from '../../regras/veiculo/conversao'
import { useMapStore } from '../../stores/mapStore'
import type { MapData, Prop, Wall } from '../../types/map'
import { ANA, GRADE as G, MAPA_LAB, carregarMesaDeDuasCenas, criarBancada, editorSerializado, semAventura, type Bancada } from './visaoDeTeste.fixture'

let bancada: Bancada

beforeEach(() => {
  vi.useFakeTimers({ shouldAdvanceTime: true })
  carregarMesaDeDuasCenas()
})
afterEach(() => {
  bancada.controlador.fechar()
  semAventura()
  vi.useRealTimers()
})

const objeto = (id: string, x: number, y: number, extra: Partial<Prop> = {}): Prop => ({ id, src: '', x: x * G, y: y * G, width: G, height: G, linkedMapPath: null, mobilia: 'caixa', ...extra })
/** Um lado da sala que o mestre esconde: é dela, e sai com ela. */
const parede = (lado: string, x1: number, y1: number, x2: number, y2: number): Wall => ({ ...trecho(`segredo-${lado}`, x1, y1, x2, y2), regionId: 'segredo-sala' })

/** Um campo aberto, o dirigível e uma caixa embaixo da rota do gancho; com `segredo`, um vaso em cima dela e uma sala no caminho. */
function campo(segredo: boolean): MapData {
  const base: MapData = {
    ...createEmptyMap(MAPA_LAB, 'Campo', 44, 24, G),
    offFloor: 'free',
    props: [objeto('nave', 6, 10, { width: 7 * G, height: 3.5 * G, mobilia: 'dirigivelDeCarga' }), objeto('caixote', 13, 11)],
    tokens: [{ ...ANA, x: 6 * G, y: 12.4 * G }],
  }
  const [x0, y0, x1, y1] = [21 * G, 7 * G, 26 * G, 13 * G]
  const escondido: Partial<MapData> = {
    props: [...base.props, objeto('segredo-vaso', 13, 11, { secret: true, emCima: true })],
    walls: [parede('n', x0, y0, x1, y0), parede('s', x0, y1, x1, y1), parede('o', x0, y0, x0, y1), parede('l', x1, y0, x1, y1)],
    regions: [sala('segredo-sala', 'segredo-sala', x0, y0, x1, y1, { secret: true })],
  }
  return objetoViraVeiculo(segredo ? { ...base, ...escondido } : base, 'nave', 'v')
}

it('a janela de teste pilota, ergue e solta a carga, e a tela segue o que ela mostra', async () => {
  const telas: unknown[][] = []
  for (const segredo of [false, true]) {
    useMapStore.setState({ map: campo(segredo) })
    bancada = criarBancada()
    const mesa = editorSerializado()
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    const passos: unknown[] = []
    const tela = () => conexao.getState()
    const nave = () => tela().map?.tokens.find((t) => t.id === 'v')
    const caixote = () => tela().map?.props.find((p) => p.id === 'caixote')
    /** Espera a tela chegar e guarda o que ela mostra. */
    const depois = async (pronta: () => void): Promise<void> => {
      await vi.waitFor(pronta)
      await vi.advanceTimersByTimeAsync(1_000)
      passos.push([tela().map, tela().volante?.dela])
    }
    const voa = async (x: number): Promise<void> => {
      const [de, y] = [nave()?.x ?? 0, nave()?.y ?? 0]
      const partes = Math.ceil(Math.abs(x * G - de) / 12)
      expect(conexao.requestMove(ANA.id, x * G, y, [[de, y, nave()?.rotation ?? 0], ...Array.from({ length: partes }, (_, i): [number, number, number] => [de + ((x * G - de) * (i + 1)) / partes, y, 90])])).toBe(true)
      await depois(() => expect(nave()?.x).toBe(x * G))
    }

    expect(conexao.boardVehicle(ANA.id, 'v')).toBe(true)
    await depois(() => expect(tela().volante?.dela?.leme).toBe('eu'))
    expect(conexao.mudarAltura('baixo')).toBe(true)
    await depois(() => expect(tela().volante?.dela?.altura?.agora).toBe('baixo'))
    await voa(16)
    expect(tela().volante?.dela?.guindaste).toMatchObject({ acao: 'erguer' })
    expect(conexao.usarGuindaste()).toBe(true)
    await depois(() => expect(nave()?.corpo?.carga).toBeDefined())
    expect(caixote()).toBeUndefined()
    await voa(27)
    expect(conexao.usarGuindaste()).toBe(true)
    await depois(() => expect(caixote()?.x).toBeCloseTo(23.6 * G, 0))

    expect(editorSerializado(), 'o teste não toca o editor').toBe(mesa)
    telas.push(passos)
    bancada.controlador.fechar()
  }
  expect(JSON.stringify(telas[1])).not.toContain('segredo')
  expect(telas[1]).toEqual(telas[0])
})
