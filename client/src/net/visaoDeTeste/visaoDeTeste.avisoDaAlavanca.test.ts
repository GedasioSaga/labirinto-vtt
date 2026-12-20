import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ficha, torre } from '../../lib/__fixtures__/hazardTower'
import { automacaoNoApp } from '../../doApp/automacaoNoApp'
import { useAdventureStore } from '../../stores/adventureStore'
import { useMapStore } from '../../stores/mapStore'
import { useToastStore } from '../../stores/toastStore'
import type { AutomacaoDoAcionavel, Prop } from '../../types/map'
import { createHostBridge } from '../hostBridge'
import type { HostWorld } from '../hostSession'
import { ANA, carregarMesaDeDuasCenas, criarBancada, semAventura, type Bancada } from './visaoDeTeste.fixture'

/**
 * O RELATO DO DONO (20/12/2026, ~15:30): o painel de válvulas com "Ao girar: avisar quem tocou: 'Não está funcionando,
 * falta algumas engrenagens.'" e, na tela da jogadora, só "Você puxou a alavanca". A lista é a do relato: Avisar a
 * quem tocou, com a frase e sem som, "Girar de novo: faz tudo de novo".
 *
 * 1. Na SALA DE VERDADE (a ponte do App, com o `automacaoNoApp`), quem tocou recebe o "pulled" E o recado só dela com
 *    a frase: a página mostra o aviso da alavanca embaixo e o cartão do recado em cima.
 * 2. Na VISÃO DE JOGADOR (a segunda ponte, `visaoDeTeste.ts`), a ponte nasce sem `rodarAutomacao`: o toque responde
 *    "pulled" e a lista não roda, então o recado nunca chega. LIMITE CONHECIDO (`it.fails`): a Visão de jogador escreve
 *    só na camada de teste, e o `automacaoNoApp` grava nas stores do editor; ligar a lista aqui pede uma decisão do dono.
 */

const FRASE = 'Não está funcionando, falta algumas engrenagens.'
const PAINEL = 'painel-de-valvulas'

const LISTA_DO_RELATO: AutomacaoDoAcionavel = {
  quem: 'sozinho',
  // O alcance não é o assunto: o relato já mostra o "pulled", então o toque passou da conferência de perto.
  soDePerto: false,
  deNovo: 'repete',
  travaS: 2,
  efeitos: [{ ligado: true, tipo: 'avisar', alvo: '', valor: 'quemTocou', frase: FRASE }],
}

function painel(x: number, y: number): Prop {
  return { id: PAINEL, src: '', x, y, width: 50, height: 50, linkedMapPath: null, mobilia: 'painelDeValvulas', automacao: LISTA_DO_RELATO }
}

interface Enviado {
  clientId: string
  msg: { type: string; [campo: string]: unknown }
}

const ROOM = { code: 'AV1SO1', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }

describe('o Avisar a quem tocou no painel de válvulas', () => {
  beforeEach(() => {
    useAdventureStore.getState().reset()
    useToastStore.setState({ toasts: [] })
  })

  it('na sala de verdade: quem tocou recebe o "pulled" e, depois, o recado só dela com a frase do Avisar', async () => {
    useMapStore.getState().loadMap({ ...torre({ tokens: [ficha('ana', 75, 75)] }), props: [painel(250, 200)] })
    const enviados: Enviado[] = []
    const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
    const invoke = vi.fn(async (cmd: string, args?: unknown) => {
      if (cmd === 'net_start_room') return ROOM
      if (cmd === 'net_send') enviados.push(JSON.parse(JSON.stringify(args)))
      return undefined
    })
    const listen = vi.fn(async (nome: string, handler: (event: { payload: unknown }) => void) => {
      ouvintes.set(nome, handler)
      return () => undefined
    })
    const mundo = (): HostWorld => ({ open: { sceneId: 's-torre', name: 'Torre', map: useMapStore.getState().map }, background: [] })
    const bridge = createHostBridge({ invoke, listen, getMap: () => useMapStore.getState().map, getWorld: mundo, applyMove: vi.fn(), applyDoor: vi.fn(), redeDosSons: false, ...automacaoNoApp })
    await bridge.start()
    const doJogador = (msg: unknown) => ouvintes.get('net:message')?.({ payload: { clientId: 'c-ana', msg } })
    doJogador({ type: 'join', code: ROOM.code, name: 'Ana' })
    const ana = bridge.players().find((p) => p.name === 'Ana')
    if (ana === undefined) throw new Error('a Ana deveria ter entrado')
    bridge.assignToken(ana.playerId, 'ana')
    enviados.length = 0

    doJogador({ type: 'objeto.acionar', propId: PAINEL })

    await vi.waitFor(() => expect(enviados.some((e) => e.msg.type === 'scene.note')).toBe(true))
    const daAna = enviados.filter((e) => e.clientId === 'c-ana' && (e.msg.type === 'pin.lever.answer' || e.msg.type === 'scene.note')).map((e) => e.msg)
    expect(daAna).toEqual([
      { type: 'pin.lever.answer', answer: 'pulled' },
      { type: 'scene.note', id: expect.any(String), text: FRASE, at: expect.any(Number), onlyYou: true },
    ])
  })

  describe('na Visão de jogador do app', () => {
    let bancada: Bancada

    beforeEach(() => {
      carregarMesaDeDuasCenas()
      const lab = useMapStore.getState().map
      useMapStore.setState({ map: { ...lab, props: [painel(ANA.x + 50, ANA.y)] } })
      bancada = criarBancada()
    })

    afterEach(() => {
      bancada.controlador.fechar()
      semAventura()
    })

    // LIMITE CONHECIDO (20/12/2026): a ponte da Visão (`visaoDeTeste.ts`, `createHostBridge` sem `rodarAutomacao`) não
    // roda a lista. Quando a Visão rodar a automação, este `it.fails` fica vermelho: troque por `it`.
    it.fails('a jogadora de teste vê o aviso da alavanca e o recado com a frase do Avisar', async () => {
      const janela = await bancada.jogarCom(ANA.id)
      const conexao = janela.conexao()
      expect(conexao.acionarObjeto(PAINEL)).toBe(true)
      await vi.waitFor(() => expect(conexao.getState().lever?.phase).toBe('pulled'))
      await vi.waitFor(() => expect(conexao.getState().note?.text).toBe(FRASE), { timeout: 1_500 })
    })
  })
})
