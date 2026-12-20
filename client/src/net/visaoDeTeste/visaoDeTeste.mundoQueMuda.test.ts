import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { EstadoDoMundo } from '../../lib/estadoDoMundo'
import { buildPin } from '../../lib/mapFactory'
import type { PlayerConnection } from '../../player/playerConnection'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import type { Agua, DoorState, MapData, Pin, Prop } from '../../types/map'
import type { HostBridgeDeps } from '../hostBridge'
import type { PedidoDoMundo } from '../hostSession'
import { singleSceneWorld } from '../sessao/mundoDaSessao'
import { criarAutomacaoDeTeste, criarRelogiosDoTeste } from './automacaoDeTeste'
import { criarCamadaDeTeste } from './camadaDeTeste'
import { ANA, PORTA_TRANCADA, carregarMesaDeDuasCenas, criarBancada, semAventura, type Bancada } from './visaoDeTeste.fixture'

/**
 * O MUNDO QUE MUDA NA VISÃO DE JOGADOR (E3, 20/12/2026): a alavanca com `mudaOMundo` (a do mercado: troca a Energia,
 * e a porta ligada ao estado segue) muda SÓ o mundo do teste, sobre o mesmo estado por cima da E2. O Desfazer do aviso
 * "mudou na hora" é `info` e fica mudo no teste (LIMITE CONHECIDO, decisão do dono): aqui ele é provado pelo retorno
 * `desfazerMudancaDoMundo`, que a ponte chamaria. E a alavanca ligada a uma água (`aguaLigada`, 08/12/2026) sobe o
 * nível só no teste.
 */

const ENERGIA = 'energia-do-mercado'
const LIGADA = 'Ligada'
const DESLIGADA = 'Desligada'
const ESTADOS: EstadoDoMundo[] = [{ id: ENERGIA, nome: 'Energia', valores: [LIGADA, DESLIGADA], atual: LIGADA }]
const ALAVANCA = 'alavanca-do-mercado'
const VALVULA = 'valvula-do-poco'
const POCO = 'poco-do-mercado'

const alavanca: Prop = {
  id: ALAVANCA,
  src: '',
  x: ANA.x + 50,
  y: ANA.y - 50,
  width: 50,
  height: 50,
  linkedMapPath: null,
  mobilia: 'alavancaDeParede',
  mudaOMundo: { estadoId: ENERGIA, valor: DESLIGADA, perguntar: false, deNovo: 'volta' },
}
const valvula: Pin = { ...buildPin(VALVULA, { x: ANA.x - 50, y: ANA.y }, 'alavanca'), description: 'Válvula', aguaLigada: POCO }
const poco: Agua = { id: POCO, tipo: 'lago', pontos: [{ x: 300, y: 50 }, { x: 400, y: 50 }, { x: 400, y: 150 }, { x: 300, y: 150 }], cor: '#2f7f8f', nivel: 'baixa' }

/** A mesa de duas cenas com a alavanca, a válvula, o poço e a porta trancada ligada à Energia (Desligada = aberta). */
function mapaDoMercado(lab: MapData): MapData {
  const porEstado: NonNullable<DoorState['porEstado']> = { estadoId: ENERGIA, efeitos: [{ valor: LIGADA, efeito: 'trancada' }, { valor: DESLIGADA, efeito: 'aberta' }] }
  const walls = lab.walls.map((w) => (w.id === PORTA_TRANCADA.id && w.door !== null ? { ...w, door: { ...w.door, porEstado } } : w))
  return { ...lab, walls, props: [alavanca], pins: [...lab.pins, valvula], aguas: [poco] }
}

const portaNo = (map: MapData) => map.walls.find((w) => w.id === PORTA_TRANCADA.id)?.door
function portaAbertaPara(conexao: PlayerConnection): boolean {
  const map = conexao.getState().map
  return map !== null && portaNo(map)?.open === true
}
/** A água baixa vai à jogadora sem o `nivel` (`lib/agua/recorte.ts`). */
const pocoPara = (conexao: PlayerConnection) => conexao.getState().map?.aguas?.find((a) => a.id === POCO)?.nivel ?? 'baixa'

describe('o mundo que muda na Visão de jogador', () => {
  let bancada: Bancada

  beforeEach(() => {
    carregarMesaDeDuasCenas()
    const aventura = useAdventureStore.getState().adventure
    if (aventura === null) throw new Error('a mesa de duas cenas tem aventura')
    useAdventureStore.setState({ adventure: { ...aventura, estados: ESTADOS } })
    useMapStore.setState({ map: mapaDoMercado(useMapStore.getState().map) })
    bancada = criarBancada({ estados: () => useAdventureStore.getState().adventure?.estados ?? [] })
  })

  afterEach(() => {
    bancada.controlador.fechar()
    semAventura()
  })

  it('a alavanca do mercado desliga a Energia só no teste: a porta ligada abre para a jogadora, o vivo fica igual', async () => {
    const mapaDoEditor = useMapStore.getState().map
    const estadosVivos = useAdventureStore.getState().adventure?.estados
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    expect(portaAbertaPara(conexao)).toBe(false)

    expect(conexao.acionarObjeto(ALAVANCA)).toBe(true)
    await vi.waitFor(() => expect(portaAbertaPara(conexao)).toBe(true))

    expect(useMapStore.getState().map).toBe(mapaDoEditor)
    expect(useAdventureStore.getState().adventure?.estados).toBe(estadosVivos)
    expect(estadosVivos?.[0]?.atual).toBe(LIGADA)
  })

  it('o Desfazer pelo retorno devolve o mapa do teste (a porta e a marca da alavanca); o mundo vivo nunca muda', () => {
    const base = useMapStore.getState().map
    const mundo = singleSceneWorld(base)
    const camada = criarCamadaDeTeste()
    const retornos: Pick<HostBridgeDeps, 'mudarOMundo' | 'desfazerMudancaDoMundo'> = criarAutomacaoDeTeste({
      camada,
      mundoBase: () => mundo,
      fontes: { estados: () => ESTADOS },
      relogios: criarRelogiosDoTeste(),
      embrulhar: (aoRodar) => aoRodar,
    })
    const { mudarOMundo, desfazerMudancaDoMundo } = retornos
    if (mudarOMundo === undefined || desfazerMudancaDoMundo === undefined) throw new Error('a Visão de jogador não tem os retornos do mundo que muda')
    const doTeste = () => camada.aplicarNoMundo(mundo).open.map
    const pedido: PedidoDoMundo = { origem: { tipo: 'objeto', id: ALAVANCA }, playerId: 'p-ana', playerName: 'Ana' }

    const feita = mudarOMundo(pedido, new Set())
    if (feita === null) throw new Error('a alavanca do mercado não mudou o mundo do teste')
    expect(feita).toMatchObject({ estadoId: ENERGIA, antes: LIGADA })
    expect(portaNo(doTeste())).toMatchObject({ open: true, locked: false })

    desfazerMudancaDoMundo(feita, new Set())
    expect(portaNo(doTeste())).toEqual(portaNo(base))
    expect(doTeste().props).toEqual(base.props)
    expect(mundo.open.map).toBe(base)
    expect(ESTADOS[0]?.atual).toBe(LIGADA)
  })

  it('a válvula ligada ao poço sobe a água só no teste', async () => {
    const mapaDoEditor = useMapStore.getState().map
    const conexao = (await bancada.jogarCom(ANA.id)).conexao()
    expect(pocoPara(conexao)).toBe('baixa')

    expect(conexao.pullLever(VALVULA)).toBe(true)
    await vi.waitFor(() => expect(pocoPara(conexao)).toBe('alta'))

    expect(useMapStore.getState().map).toBe(mapaDoEditor)
  })
})
