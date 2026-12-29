import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useAdventureStore } from '../../stores/adventureStore'
import { useCronometroStore } from '../../stores/cronometroStore'
import { useMapStore } from '../../stores/mapStore'
import type { Agua, AutomacaoDoAcionavel, Light, Prop } from '../../types/map'
import type { PlayerConnection } from '../../player/playerConnection'
import { ANA, GRADE, PORTA_TRANCADA, carregarMesaDeDuasCenas, criarBancada, semAventura, type Bancada } from './visaoDeTeste.fixture'
import type { GasDaCena } from '../../types/mapa/gas'
import { comPincelada, gasEm } from '../../regras/gas'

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
/** A PLACA DE PRESSÃO à esquerda dela (29/12/2026): enquanto há peso, a luz do laboratório fica acesa. */
const placa: Prop = { ...painel, id: 'placa-do-lab', x: ANA.x - GRADE, mobilia: 'placaDePressao', placa: {}, automacao: { ...LISTA, efeitos: [{ ligado: true, tipo: 'luz', alvo: LUZ, valor: 'acender' }] } }
const luz: Light = { id: LUZ, x: ANA.x, y: ANA.y - 50, radius: 150, color: '#ffcc66', intensity: 1 }
const poco: Agua = { id: POCO, tipo: 'lago', pontos: [{ x: 300, y: 50 }, { x: 400, y: 50 }, { x: 400, y: 150 }, { x: 300, y: 150 }], cor: '#2f7f8f' }

/** O que a jogadora de teste vê das três coisas da lista (a tranca não vai a ela, a luz apagada não sai, a água baixa vai sem o `nivel`). */
function vistoPelaJogadora(conexao: PlayerConnection) {
  const map = conexao.getState().map
  const agua = map?.aguas?.find((a) => a.id === POCO)
  return {
    portaAberta: map?.walls.find((w) => w.id === PORTA_TRANCADA.id)?.door?.open === true,
    luzAcesa: map?.lights.some((l) => l.id === LUZ) === true,
    poco: agua === undefined ? 'sem água' : (agua.nivel ?? 'baixa'),
  }
}

const COMO_NO_EDITOR = { portaAberta: false, luzAcesa: true, poco: 'baixa' }

/** O RALO QUE SUGA O GÁS (21/12/2026): a fileira de gás da linha 2 (casas 1 a 8), o ralo na casa 5 (alcance 1). */
const VALVULA_DO_RALO = 'valvula-do-ralo'
const RALO_DO_LAB = 'ralo-do-lab'
const ENTRE_TOQUES_MS = 3_000
const LINHA_DO_GAS = 2
const casaDoLab = (x: number) => ({ x: x * GRADE + GRADE / 2, y: LINHA_DO_GAS * GRADE + GRADE / 2 })
const GAS_DO_LAB: GasDaCena = (() => {
  const casas = Array.from({ length: 8 }, (_, i) => [i + 1, LINHA_DO_GAS] as const)
  const gas = comPincelada(undefined, { casas, modo: 'pincel', cor: '#6fa452', piso: 0 }, { casa: GRADE, largura: 20 * GRADE, altura: 10 * GRADE }, () => 'gas-do-lab')
  if (gas === null || gas === undefined) throw new Error('a pincelada não pintou')
  return gas
})()
const LISTA_DO_RALO: AutomacaoDoAcionavel = { quem: 'sozinho', soDePerto: false, deNovo: 'volta', travaS: 0, efeitos: [{ ligado: true, tipo: 'ralo', alvo: RALO_DO_LAB, valor: 'sugar' }] }
const valvulaDoRalo: Prop = { id: VALVULA_DO_RALO, src: '', x: ANA.x, y: ANA.y + GRADE * 2, width: 50, height: 50, linkedMapPath: null, mobilia: 'manivelaDeValvula', automacao: LISTA_DO_RALO }
const raloDoLab: Prop = { id: RALO_DO_LAB, src: '', ...casaDoLab(5), width: 50, height: 50, linkedMapPath: null, mobilia: 'raloDeMasmorra', ralo: { ligado: true, alcance: 1, gas: 'todos', paraNaParede: true } }

/** As colunas da linha do gás que a jogadora recebe com gás. */
function casasDeGasVistas(conexao: PlayerConnection): number[] {
  const gas = conexao.getState().map?.gas
  return Array.from({ length: 10 }, (_, x) => x).filter((x) => gasEm(gas, casaDoLab(x), 0) !== null)
}

describe('a lista "Ao acionar" na Visão de jogador', () => {
  let bancada: Bancada

  beforeEach(() => {
    // O relógio anda sozinho (a ponte e o canal seguem), e o teste pula o atraso da água quando quer.
    vi.useFakeTimers({ shouldAdvanceTime: true })
    carregarMesaDeDuasCenas()
    const lab = useMapStore.getState().map
    useMapStore.setState({ map: { ...lab, props: [painel, placa], lights: [luz], aguas: [poco] } })
    bancada = criarBancada()
  })

  afterEach(() => {
    bancada.controlador.fechar()
    semAventura()
    vi.useRealTimers()
  })

  it('a porta abre e a luz apaga na hora, a água sobe depois do atraso, a placa vale enquanto ela pisa, só no mundo do teste', async () => {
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

    // Ela pisa na placa: a luz acende, e apaga de novo quando ela sai.
    for (const [x, acesa] of [[placa.x, true], [ANA.x, false]] as const) {
      expect(conexao.requestMove(ANA.id, x, ANA.y)).toBe(true)
      await vi.waitFor(() => expect(vistoPelaJogadora(conexao).luzAcesa).toBe(acesa))
    }

    // VAZAMENTO: nada do teste tocou o jogo de verdade.
    expect(useMapStore.getState().map).toBe(mapaDoEditor)
    expect(useAdventureStore.getState().adventure).toBe(aventura)
    expect(useCronometroStore.getState().lista).toBe(cronometros)
  })

  it('o ralo que suga o gás: a válvula liga, a jogadora deixa de receber as casas em volta do ralo; puxar de novo devolve todas (21/12/2026)', async () => {
    const lab = useMapStore.getState().map
    useMapStore.setState({ map: { ...lab, props: [valvulaDoRalo, raloDoLab], lights: [{ ...luz, ...casaDoLab(5), radius: 400 }], gas: GAS_DO_LAB } })
    const mapaDoEditor = useMapStore.getState().map
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    const antes = casasDeGasVistas(conexao)
    // Ela vê as casas do alcance do ralo (4, 5 e 6) e outras fora dele antes de puxar.
    expect(antes).toEqual(expect.arrayContaining([2, 4, 5, 6]))

    expect(conexao.acionarObjeto(VALVULA_DO_RALO)).toBe(true)
    await vi.waitFor(() => expect(casasDeGasVistas(conexao)).toEqual(antes.filter((x) => x < 4 || x > 6)))

    // O toque seguido logo depois é o duplo clique, e o mestre o ignora (como em `visaoDeTeste.automacaoEstados.test.ts`).
    await vi.advanceTimersByTimeAsync(ENTRE_TOQUES_MS)
    expect(conexao.acionarObjeto(VALVULA_DO_RALO)).toBe(true)
    await vi.waitFor(() => expect(casasDeGasVistas(conexao)).toEqual(antes))
    // VAZAMENTO: o ralo nunca vai à jogadora, e o jogo de verdade não mudou.
    expect(JSON.stringify(conexao.getState().map)).not.toContain('sugando')
    expect(useMapStore.getState().map).toBe(mapaDoEditor)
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
