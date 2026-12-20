import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import type { PlayerConnection } from '../../player/playerConnection'
import { novoCronometro } from '../../regras/cronometro'
import { useAdventureStore } from '../../stores/adventureStore'
import { useCronometroStore } from '../../stores/cronometroStore'
import { useMapStore } from '../../stores/mapStore'
import type { AutomacaoDoAcionavel, EfeitoDaAutomacao, Prop } from '../../types/map'
import { ANA, PORTA_TRANCADA, carregarMesaDeDuasCenas, criarBancada, semAventura, type Bancada } from './visaoDeTeste.fixture'

/**
 * A AUTOMAÇÃO NA VISÃO DE JOGADOR (E2, 20/12/2026): o estado do mundo e o relógio da mesa que a lista muda no TESTE
 * ficam por cima dos vivos, na camada da janela. A válvula do esgoto (o molde de `e2e/esgoto/pecasDaT1b.ts`, emperrada
 * enquanto o Esgoto está Parado) destrava depois da alavanca que põe o Esgoto Rodando, só no teste; e o relógio que a
 * alavanca anda 1 segmento (−60 s) aparece assim à jogadora de teste. A aventura e os cronômetros de verdade ficam iguais.
 */

const ESGOTO = 'esgoto'
const PARADO = 'Parado'
const RODANDO = 'Rodando'
const ESTADOS: EstadoDoMundo[] = [{ id: ESGOTO, nome: 'Esgoto', valores: [PARADO, RODANDO], atual: PARADO }]
const FRASE_EMPERRADA = 'Emperrada. O eixo-mestre está parado.'
const RELOGIO = 'relogio-do-dreno'
const CINCO_MINUTOS_MS = 300_000
const UM_SEGMENTO_S = -60
const MS_POR_S = 1000
/** Entre dois toques: passa da trava e do ritmo da sessão. */
const ENTRE_TOQUES_MS = 3_000

const ALAVANCA = 'alavanca-do-eixo'
const VALVULA = 'valvula-do-coletor'

function acionavel(id: string, x: number, efeitos: EfeitoDaAutomacao[], extra: Partial<AutomacaoDoAcionavel> = {}): Prop {
  const automacao: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: false, deNovo: 'volta', travaS: 0, efeitos, ...extra }
  return { id, src: '', x, y: ANA.y - 50, width: 50, height: 50, linkedMapPath: null, mobilia: 'painelDeValvulas', automacao }
}

const emperradaNoParado: AutomacaoDoAcionavel['emperrada'] = {
  ligada: true,
  quando: { tipo: 'estado', estadoId: ESGOTO, valor: PARADO },
  frase: FRASE_EMPERRADA,
  fraseAoJogador: true,
}

/** Toca o objeto e espera a resposta nova da sessão (a fase do aviso da alavanca). */
async function tocar(conexao: PlayerConnection, propId: string) {
  const antes = conexao.getState().lever?.id ?? -1
  expect(conexao.acionarObjeto(propId)).toBe(true)
  await vi.waitFor(() => expect(conexao.getState().lever?.id ?? -1).toBeGreaterThan(antes))
  const lever = conexao.getState().lever
  await vi.advanceTimersByTimeAsync(ENTRE_TOQUES_MS)
  return lever
}

describe('o estado e o relógio da lista "Ao acionar" na Visão de jogador', () => {
  let bancada: Bancada

  beforeEach(() => {
    vi.useFakeTimers({ shouldAdvanceTime: true })
    carregarMesaDeDuasCenas()
    const aventura = useAdventureStore.getState().adventure
    if (aventura === null) throw new Error('a mesa de duas cenas tem aventura')
    useAdventureStore.setState({ adventure: { ...aventura, estados: ESTADOS } })
    useCronometroStore.setState({ lista: [novoCronometro({ id: RELOGIO, rotulo: 'Dreno', totalMs: CINCO_MINUTOS_MS, cena: null, quemVe: 'todas' })] })
    // As fontes vivas, como o App as liga (`useVisaoDeTesteNoEditor`).
    bancada = criarBancada({
      estados: () => useAdventureStore.getState().adventure?.estados ?? [],
      cronometros: () => useCronometroStore.getState().lista,
    })
  })

  afterEach(() => {
    bancada.controlador.fechar()
    useCronometroStore.setState({ lista: [] })
    semAventura()
    vi.useRealTimers()
  })

  it('a válvula emperrada no Parado destrava no teste depois da alavanca que põe o Esgoto Rodando; o vivo segue Parado', async () => {
    const lab = useMapStore.getState().map
    const alavanca = acionavel(ALAVANCA, ANA.x - 50, [{ ligado: true, tipo: 'estado', alvo: ESGOTO, valor: RODANDO }])
    const valvula = acionavel(VALVULA, ANA.x + 50, [{ ligado: true, tipo: 'porta', alvo: PORTA_TRANCADA.id, valor: 'abrir' }], { emperrada: emperradaNoParado })
    useMapStore.setState({ map: { ...lab, props: [alavanca, valvula] } })
    const mapaDoEditor = useMapStore.getState().map
    const estadosVivos = useAdventureStore.getState().adventure?.estados
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()

    expect(await tocar(conexao, VALVULA)).toMatchObject({ phase: 'stuck', frase: FRASE_EMPERRADA })
    expect(await tocar(conexao, ALAVANCA)).toMatchObject({ phase: 'pulled' })
    expect(await tocar(conexao, VALVULA)).toMatchObject({ phase: 'pulled' })
    await vi.waitFor(() => expect(conexao.getState().map?.walls.find((w) => w.id === PORTA_TRANCADA.id)?.door?.open).toBe(true))

    // VAZAMENTO: a aventura de verdade segue com o Esgoto Parado, na mesma referência, e o mapa do editor igual.
    expect(useAdventureStore.getState().adventure?.estados).toBe(estadosVivos)
    expect(estadosVivos?.[0]?.atual).toBe(PARADO)
    expect(useMapStore.getState().map).toBe(mapaDoEditor)
  })

  it('o relógio que a alavanca anda 1 segmento (−60 s) aparece assim à jogadora de teste; o da mesa fica igual', async () => {
    const lab = useMapStore.getState().map
    const alavanca = acionavel(ALAVANCA, ANA.x + 50, [{ ligado: true, tipo: 'relogio', alvo: RELOGIO, valor: 'somar', segundos: UM_SEGMENTO_S }])
    useMapStore.setState({ map: { ...lab, props: [alavanca] } })
    const cronometrosVivos = useCronometroStore.getState().lista
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    const restante = () => conexao.getState().cronometros?.lista.find((c) => c.id === RELOGIO)?.restanteMs
    await vi.waitFor(() => expect(restante()).toBe(CINCO_MINUTOS_MS))

    expect(await tocar(conexao, ALAVANCA)).toMatchObject({ phase: 'pulled' })
    await vi.waitFor(() => expect(restante()).toBe(CINCO_MINUTOS_MS + UM_SEGMENTO_S * MS_POR_S))

    expect(useCronometroStore.getState().lista).toBe(cronometrosVivos)
    expect(cronometrosVivos[0]?.restanteMs).toBe(CINCO_MINUTOS_MS)
  })
})
