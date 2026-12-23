/**
 * A AUTOMAÇÃO DOS ACIONÁVEIS, o SOM DO AVISO: o efeito Avisar com um som da biblioteca toca esse som, uma vez, só a
 * quem o texto do aviso iria (só quem tocou, ou as donas das fichas na sala), pelos Sons ao vivo (`som.tocar`). Vale
 * no toque da jogadora e no "Acionar agora" do mestre. Sem som, nada de `som.tocar`; o som que saiu da biblioteca não
 * toca (e o aviso só com ele não sai). O que vai à mesa é só o que soa: nunca a lista, o nome nem o id da biblioteca.
 *
 * A ponte, a sessão e o app (`doApp/automacaoNoApp.ts`) são os de verdade; só o transporte é falso. A torre de
 * `lib/__fixtures__/hazardTower.ts` (grade 50): sala-a | sala-b | sala-c; a Ana em A (junto das alavancas), a Bia em C.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ficha, torre } from '../lib/__fixtures__/hazardTower'
import { acionarDoMestre, automacaoNoApp, ligarSalaAAutomacao } from '../doApp/automacaoNoApp'
import { useAdventureStore } from '../stores/adventureStore'
import { useBibliotecaDeSonsStore } from '../stores/bibliotecaDeSonsStore'
import { useMapStore } from '../stores/mapStore'
import { useToastStore } from '../stores/toastStore'
import type { EfeitoDaAutomacao, MapData, Prop } from '../types/map'
import { createHostBridge } from './hostBridge'
import type { HostWorld } from './hostSession'

const ROOM = { code: 'S0MAV1', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const MIDIA_DO_SINO = `${'c'.repeat(64)}.ogg`
const SEGREDOS = ['automacao', '"efeitos":', 'avisar', 'som-sino', 'som-apagado', 'Sino da torre', 'quemTocou']

const SO_SOM_A_QUEM_TOCOU: EfeitoDaAutomacao = { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: '', som: 'som-sino' }
const NA_SALA_C_COM_SOM: EfeitoDaAutomacao = { tipo: 'avisar', ligado: true, alvo: 'sala-c', valor: 'sala', frase: 'A grade range.', som: 'som-sino' }
const NA_SALA_C_SEM_SOM: EfeitoDaAutomacao = { tipo: 'avisar', ligado: true, alvo: 'sala-c', valor: 'sala', frase: 'Sem som.' }
const SOM_QUE_SAIU: EfeitoDaAutomacao = { tipo: 'avisar', ligado: true, alvo: '', valor: 'quemTocou', frase: '', som: 'som-apagado' }

function alavanca(id: string, x: number, efeitos: EfeitoDaAutomacao[]): Prop {
  return { id, src: '', x, y: 200, width: 50, height: 50, linkedMapPath: null, mobilia: 'alavancaDeParede', automacao: { quem: 'sozinho', soDePerto: false, deNovo: 'volta', travaS: 0, efeitos } }
}

function cena(): MapData {
  return {
    ...torre({ tokens: [ficha('ana', 75, 75), ficha('bia', 1075, 75)] }),
    props: [alavanca('alavanca-do-sino', 250, [SO_SOM_A_QUEM_TOCOU, NA_SALA_C_COM_SOM, NA_SALA_C_SEM_SOM, SOM_QUE_SAIU]), alavanca('alavanca-do-mestre', 350, [NA_SALA_C_COM_SOM])],
  }
}

interface Enviado {
  clientId: string
  msg: { type: string; [campo: string]: unknown }
}

async function mesa() {
  const enviados: Enviado[] = []
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_start_room') return ROOM
    if (cmd === 'net_send') {
      const { clientId, msg }: Enviado = JSON.parse(JSON.stringify(args))
      enviados.push({ clientId, msg })
    }
    return undefined
  })
  const listen = vi.fn(async (nome: string, handler: (event: { payload: unknown }) => void) => {
    ouvintes.set(nome, handler)
    return () => undefined
  })
  const mundo = (): HostWorld => ({ open: { sceneId: 's-torre', name: 'Torre', map: useMapStore.getState().map }, background: [] })
  let agora = 1_000
  const bridge = createHostBridge({ invoke, listen, getMap: () => useMapStore.getState().map, getWorld: mundo, applyMove: vi.fn(), applyDoor: vi.fn(), now: () => agora, redeDosSons: false, ...automacaoNoApp })
  await bridge.start()
  const doJogador = (clientId: string, msg: unknown) => ouvintes.get('net:message')?.({ payload: { clientId, msg } })
  const entra = (clientId: string, name: string, tokenId: string) => {
    doJogador(clientId, { type: 'join', code: ROOM.code, name })
    const player = bridge.players().find((p) => p.name === name)
    if (player === undefined) throw new Error(`${name} deveria ter entrado`)
    bridge.assignToken(player.playerId, tokenId)
  }
  entra('c-ana', 'Ana', 'ana')
  entra('c-bia', 'Bia', 'bia')
  enviados.length = 0
  const sons = (clientId: string) => enviados.filter((e) => e.clientId === clientId && e.msg.type === 'som.tocar').map((e) => e.msg)
  const comTexto = (clientId: string, texto: string) => enviados.filter((e) => e.clientId === clientId && e.msg.type !== 'som.tocar' && JSON.stringify(e.msg).includes(texto)).length
  const avanca = (ms: number) => {
    agora += ms
  }
  return { bridge, enviados, doJogador, sons, comTexto, avanca }
}

describe('o som do aviso: a quem o aviso vai, uma vez, só o que soa', () => {
  beforeEach(() => {
    useAdventureStore.getState().reset()
    useToastStore.setState({ toasts: [] })
    useMapStore.getState().loadMap(cena())
    useBibliotecaDeSonsStore.setState({
      biblioteca: {
        versao: 1,
        pastas: [],
        efeitos: [{ id: 'som-sino', nome: 'Sino da torre', fonte: { tipo: 'arquivo', ref: `midia:${MIDIA_DO_SINO}`, bytes: 4_000 }, volume: 0.6, loop: true, pastaId: null, ordem: 0 }],
      },
    })
  })
  afterEach(() => ligarSalaAAutomacao(null))

  it('no toque da Ana: o som só a ela (quem tocou) e à Bia (dona da ficha na sala C); sem som e som apagado não tocam; o "Acionar agora" leva o som à sala', async () => {
    const m = await mesa()
    const SOM = { type: 'som.tocar', instancia: expect.any(String), fonte: { tipo: 'arquivo', midia: MIDIA_DO_SINO }, volume: 0.6, loop: false, parte: 'efeitos' }

    m.doJogador('c-ana', { type: 'objeto.acionar', propId: 'alavanca-do-sino' })
    expect([m.comTexto('c-bia', 'A grade range.'), m.comTexto('c-bia', 'Sem som.'), m.comTexto('c-ana', 'A grade range.')], 'a lista rodou e a frase segue como era: só às da sala C').toEqual([1, 1, 0])
    expect(m.sons('c-ana'), 'o "só quem tocou" com som e sem frase: um som, só à Ana').toEqual([SOM])
    expect(m.sons('c-bia'), 'o "quem está na sala C" com som: um som à Bia; o aviso sem som não toca nada').toEqual([SOM])
    const [daAna] = m.sons('c-ana')
    const [daBia] = m.sons('c-bia')
    expect(daAna?.instancia, 'cada toque do som é uma instância nova (um som de uma vez, não um loop que troca)').not.toBe(daBia?.instancia)

    // O "Acionar agora" do mestre, pela sala aberta: o som vai à dona da ficha na sala C, e a Ana (fora dela) nada.
    ligarSalaAAutomacao(() => m.bridge)
    m.enviados.length = 0
    expect(acionarDoMestre({ acionavel: { tipo: 'objeto', id: 'alavanca-do-mestre' } })).not.toBeNull()
    expect([m.sons('c-ana'), m.sons('c-bia')]).toEqual([[], [SOM]])

    // Nada do que foi à mesa diz a lista (a chave "efeitos" da automação; a `parte` do som pode), o nome do som nem o id da biblioteca.
    useMapStore.getState().loadMap(cena())
    m.avanca(10_000)
    m.enviados.length = 0
    m.doJogador('c-ana', { type: 'objeto.acionar', propId: 'alavanca-do-sino' })
    expect(m.enviados.length).toBeGreaterThan(0)
    const tudo = JSON.stringify(m.enviados)
    for (const segredo of SEGREDOS) expect(tudo, `"${segredo}" foi à mesa`).not.toContain(segredo)
  })
})
