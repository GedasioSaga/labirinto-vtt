/**
 * O VULTO COM ID PRÓPRIO (27/12/2026), na ponte de verdade: a tela que a Duda monta com o que chega pelo fio, inteiro ou em pedaço, e o
 * que o mestre entende do pedido dela. Ela viu o Ladino de perto; ele sai da vista e um vulto aparece longe: é um desconhecido.
 */
import { expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { VULTO_NAME } from '../lib/tokenVulto'
import { EMPTY_LAST_SEEN, rememberSnapshot } from '../player/lastSeen'
import type { MapData, Token } from '../types/map'
import { criarApelidosDoVulto } from './apelidosDoVulto'
import { createHostBridge } from './hostBridge'
import { PATCH_MIN_SNAPSHOT_LENGTH } from './hostSession'
import type { HostMessage } from './protocol'
import { applyMapPatch } from './viewPatch'

const ROOM = { code: 'VULT02', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const DUDA = 'ficha-da-duda'
const LADINO = 'ficha-do-ladino'
const ANAO = 'ficha-do-anao'
const PERTO = 200
const LONGE = 600
/** Com ela a tela passa do tamanho em que o mestre manda só o que mudou. */
const FOTO_GRANDE = `data:image/png;base64,${'A'.repeat(PATCH_MIN_SNAPSHOT_LENGTH)}`

const ficha = (id: string, name: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x, y: 100, size: 1, image: null, ...extra })

/** Salão de 60 casas, com rostos só de perto a 3 casas. `x` = onde está o Ladino; `null` = fora da cena. No mapa ele vem antes do Anão. */
const salao = (x: number | null): MapData => ({
  ...createEmptyMap('m-salao', 'Salão', 60, 10, 50),
  tokens: [ficha(DUDA, 'Guerreira', 100), ...(x === null ? [] : [ficha(LADINO, 'Ladino', x)]), ficha(ANAO, 'Anão', 150, { image: FOTO_GRANDE })],
  faceRangeCells: 3,
})

async function mesa() {
  let mapa = salao(PERTO)
  let tela: MapData | null = null
  /** O que chegou desde a última mudança do mestre. */
  let chegou: HostMessage[] = []
  const receber = (msg: HostMessage): void => {
    chegou.push(msg)
    if (msg.type === 'snapshot') tela = msg.map
    else if (msg.type === 'patch' && msg.map !== undefined && tela !== null) tela = applyMapPatch(tela, msg.map)
  }
  const ouvintes = new Map<string, (event: { payload: unknown }) => void>()
  const invoke = vi.fn(async (cmd: string, args?: unknown) => {
    if (cmd === 'net_start_room') return ROOM
    if (cmd === 'net_send') {
      const { msg }: { msg: HostMessage } = JSON.parse(JSON.stringify(args))
      receber(msg)
    }
    return undefined
  })
  const listen = vi.fn(async (nome: string, handler: (event: { payload: unknown }) => void) => {
    ouvintes.set(nome, handler)
    return () => undefined
  })
  const bridge = createHostBridge({ invoke, listen, getMap: () => mapa, applyMove: vi.fn(), applyDoor: vi.fn() })
  const pede = (msg: object): HostMessage[] => {
    chegou = []
    ouvintes.get('net:message')?.({ payload: { clientId: 'c-duda', msg } })
    return chegou
  }
  const abre = async (x: number): Promise<void> => {
    mapa = salao(x)
    await bridge.start()
    pede({ type: 'join', code: ROOM.code, name: 'Duda' })
    pede({ type: 'view.patches', grupo: true })
    bridge.assignToken(bridge.players()[0]?.playerId ?? '', DUDA)
  }
  /** O Ladino vai para `x`; volta o que chegou a ela por isso. */
  const anda = (x: number | null): HostMessage[] => {
    chegou = []
    mapa = salao(x)
    bridge.notifyBatalhaChanged()
    return chegou
  }
  const fichas = (): Token[] => tela?.tokens ?? []
  /** Quem está na tela além dela e do Anão. */
  const outro = (): Token | undefined => fichas().find((t) => t.id !== DUDA && t.id !== ANAO)
  return { bridge, abre, anda, pede, fichas, outro }
}

it('quem aparece sem rosto é um desconhecido: id novo a cada vez, no fim da lista, e o pedido dela volta com o do mapa', async () => {
  const { bridge, abre, anda, pede, fichas, outro } = await mesa()
  await abre(PERTO)
  expect(outro()).toMatchObject({ id: LADINO, name: 'Ladino' })
  anda(null)
  expect(outro()).toBeUndefined()

  const primeiraVez = anda(LONGE)
  const primeiro = outro()?.id ?? ''
  expect(outro()?.name).toBe(VULTO_NAME)
  expect(primeiraVez.map((m) => m.type)).toContain('patch')
  // Nem o id, nem o lugar que ele tinha entre a Guerreira e o Anão, nem o aviso de que a ordem do mestre é outra.
  expect(JSON.stringify(primeiraVez)).not.toContain(LADINO)
  expect(JSON.stringify(primeiraVez)).not.toContain('"order"')
  expect(fichas().map((t) => t.id)).toEqual([DUDA, ANAO, primeiro])
  // Andando na vista dela, até ganhar rosto, é o mesmo.
  anda(LONGE + 50)
  expect(outro()?.id).toBe(primeiro)
  anda(PERTO)
  expect(outro()).toMatchObject({ id: primeiro, name: 'Ladino' })

  // Saiu: o apelido acabou, e nem o pedido que o repete depressa demais conta de quem era.
  anda(null)
  const pedido = { type: 'item.give', itemId: 'corda', toTokenId: primeiro }
  pede(pedido)
  expect(pede(pedido)).toMatchObject([{ type: 'dar.devagar', pedido }])
  anda(LONGE)
  expect(outro()?.name).toBe(VULTO_NAME)
  expect([primeiro, LADINO]).not.toContain(outro()?.id)

  // Sala nova: o mesmo número de conexão é outra pessoa, que nunca viu ninguém.
  anda(null)
  anda(PERTO)
  expect(outro()?.id).toBe(LADINO)
  await bridge.stop()
  await abre(LONGE)
  expect(outro()?.name).toBe(VULTO_NAME)
  expect(outro()?.id).not.toBe(LADINO)

  // Na porta: o pedido volta com o id do mapa, e a ficha dela mesma, sem nome nem cor, nunca é um vulto.
  const porta = criarApelidosDoVulto(() => 'apelido')
  const semRosto = [ficha(DUDA, '', 100, { color: null }), ficha(LADINO, '', LONGE, { color: null })]
  expect(porta.naSaida('c1', { type: 'snapshot', rev: 1, map: { ...salao(null), tokens: semRosto }, ownTokens: [DUDA] })).toMatchObject({ map: { tokens: [{ id: DUDA }, { id: 'apelido' }] }, ownTokens: [DUDA] })
  expect(porta.naEntrada('c1', { type: 'item.give', toTokenId: 'apelido' })).toEqual({ type: 'item.give', toTokenId: LADINO })

  // O contorno dele não sobra ao lado da ficha viva, nem um a cada volta de vulto; o do xará que nunca foi vulto fica.
  const vulto = (id: string): Token => ficha(id, '', LONGE, { color: null })
  const ladino = ficha(LADINO, 'Ladino', PERTO)
  const telas = [[ladino], [], [vulto('apelido')], [ficha('apelido', 'Ladino', PERTO), ficha('xara', 'Ladino', 300)], [], [ladino], [ladino, vulto('v2')], [ladino], [ladino, vulto('v3')]]
  let memoria = EMPTY_LAST_SEEN
  const contornos = telas.map((tokens, t) => {
    memoria = rememberSnapshot(memoria, { id: 'm', tokens }, [], t)
    return [...memoria.ghosts.keys()]
  })
  expect(contornos).toEqual([[], [LADINO], [LADINO], [], ['apelido', 'xara'], ['xara'], ['xara'], ['xara', 'v2'], ['xara']])
})
