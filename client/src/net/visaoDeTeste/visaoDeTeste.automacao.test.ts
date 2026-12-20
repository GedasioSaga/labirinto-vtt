import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAdventureStore } from '../../stores/adventureStore'
import { useCronometroStore } from '../../stores/cronometroStore'
import { useMapStore } from '../../stores/mapStore'
import type { Agua, AutomacaoDoAcionavel, Light, MapData, Prop } from '../../types/map'
import type { PlayerConnection } from '../../player/playerConnection'
import { ANA, PORTA_TRANCADA, carregarMesaDeDuasCenas, criarBancada, semAventura, type Bancada } from './visaoDeTeste.fixture'

/**
 * A AUTOMAÇÃO NA VISÃO DE JOGADOR (E1, 20/12/2026): a lista "Ao acionar" do painel de válvulas roda na ponte de teste
 * e muda SÓ o mundo do teste (a camada da janela). A lista: abre a porta trancada e apaga a luz na hora; 5 s depois,
 * sobe a água do poço. O jogo de verdade (as stores do editor) fica com a MESMA referência, e fechar o teste esquece
 * o que ele mudou, inclusive o passo com atraso que ainda não tinha rodado.
 */

const PAINEL = 'painel-de-valvulas'
const LUZ = 'luz-do-lab'
const POCO = 'poco-do-lab'
const ATRASO_S = 5
const MS_POR_S = 1000

const LISTA: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  soDePerto: false,
  deNovo: 'volta',
  travaS: 0,
  efeitos: [
    { ligado: true, tipo: 'porta', alvo: PORTA_TRANCADA.id, valor: 'abrir' },
    { ligado: true, tipo: 'luz', alvo: LUZ, valor: 'apagar' },
    { ligado: true, tipo: 'nivel', alvo: POCO, valor: 'alta', atrasoS: ATRASO_S },
  ],
}

const painel: Prop = { id: PAINEL, src: '', x: ANA.x + 50, y: ANA.y, width: 50, height: 50, linkedMapPath: null, mobilia: 'painelDeValvulas', automacao: LISTA }
const luz: Light = { id: LUZ, x: ANA.x, y: ANA.y - 50, radius: 150, color: '#ffcc66', intensity: 1 }
const poco: Agua = { id: POCO, tipo: 'lago', pontos: [{ x: 300, y: 50 }, { x: 400, y: 50 }, { x: 400, y: 150 }, { x: 300, y: 150 }], cor: '#2f7f8f', nivel: 'baixa' }

/** O que a jogadora de teste vê das três coisas da lista (a tranca não vai a ela, a luz apagada não sai, a água baixa vai sem o `nivel`). */
function vistoPelaJogadora(conexao: PlayerConnection) {
  const map: MapData | null = conexao.getState().map
  const agua = map?.aguas?.find((a) => a.id === POCO)
  return {
    portaAberta: map?.walls.find((w) => w.id === PORTA_TRANCADA.id)?.door?.open === true,
    luzAcesa: map?.lights.some((l) => l.id === LUZ) === true,
    poco: agua === undefined ? 'sem água' : (agua.nivel ?? 'baixa'),
  }
}

const COMO_NO_EDITOR = { portaAberta: false, luzAcesa: true, poco: 'baixa' }

describe('a lista "Ao acionar" na Visão de jogador', () => {
  let bancada: Bancada

  beforeEach(() => {
    // O relógio anda sozinho (a ponte e o canal seguem), e o teste pula o atraso da água quando quer.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    carregarMesaDeDuasCenas()
    const lab = useMapStore.getState().map
    useMapStore.setState({ map: { ...lab, props: [painel], lights: [luz], aguas: [poco] } })
    bancada = criarBancada()
  })

  afterEach(() => {
    bancada.controlador.fechar()
    semAventura()
    vi.useRealTimers()
  })

  it('a porta abre e a luz apaga na hora, a água sobe depois do atraso, só no mundo do teste', async () => {
    const mapaDoEditor = useMapStore.getState().map
    const aventura = useAdventureStore.getState().adventure
    const cronometros = useCronometroStore.getState().lista
    const janela = await bancada.jogarCom(ANA.id)
    const conexao = janela.conexao()
    expect(vistoPelaJogadora(conexao)).toEqual(COMO_NO_EDITOR)

    expect(conexao.acionarObjeto(PAINEL)).toBe(true)
    await vi.waitFor(() => expect(vistoPelaJogadora(conexao).portaAberta).toBe(true))
    expect(vistoPelaJogadora(conexao)).toMatchObject({ luzAcesa: false, poco: 'baixa' })

    await vi.advanceTimersByTimeAsync(ATRASO_S * MS_POR_S + MS_POR_S)
    await vi.waitFor(() => expect(vistoPelaJogadora(conexao).poco).toBe('alta'))

    // VAZAMENTO: nada do teste tocou o jogo de verdade.
    expect(useMapStore.getState().map).toBe(mapaDoEditor)
    expect(useAdventureStore.getState().adventure).toBe(aventura)
    expect(useCronometroStore.getState().lista).toBe(cronometros)
  })

  it('fechar esquece: o atraso que ficou não roda nem lança erro, e a reabertura vê o mundo vivo', async () => {
    const mapaDoEditor = useMapStore.getState().map
    const primeira = (await bancada.jogarCom(ANA.id)).conexao()
    expect(primeira.acionarObjeto(PAINEL)).toBe(true)
    await vi.waitFor(() => expect(vistoPelaJogadora(primeira).portaAberta).toBe(true))

    bancada.controlador.fechar()
    await vi.advanceTimersByTimeAsync(ATRASO_S * MS_POR_S + MS_POR_S)
    expect(useMapStore.getState().map).toBe(mapaDoEditor)

    const reaberta = (await bancada.jogarCom(ANA.id)).conexao()
    await vi.waitFor(() => expect(vistoPelaJogadora(reaberta)).toEqual(COMO_NO_EDITOR))
    await vi.advanceTimersByTimeAsync(ATRASO_S * MS_POR_S + MS_POR_S)
    expect(vistoPelaJogadora(reaberta).poco).toBe('baixa')
  })
})
