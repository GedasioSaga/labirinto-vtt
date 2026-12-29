/**
 * O VULTO COM ID PRÓPRIO (27/12/2026), na ponte de verdade: a tela que a Duda monta com o que chega pelo fio, inteiro ou em pedaço, e o
 * que o mestre entende do pedido dela. Ela viu o Ladino de perto; ele sai da vista e um vulto aparece longe: é um desconhecido.
 */
import { expect, it, vi } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { idDaLuzSemDona } from '../lib/nevoa/idOpaco'
import { VULTO_NAME } from '../lib/tokenVulto'
import { EMPTY_LAST_SEEN, rememberSnapshot } from '../player/lastSeen'
import type { Light, MapData, Token } from '../types/map'
import { criarApelidosDoVulto } from './apelidosDoVulto'
import { createHostBridge } from './hostBridge'
import { PATCH_MIN_SNAPSHOT_LENGTH } from './hostSession'
import type { HostMessage } from './protocol'
import { applyMapPatch, diffMap } from './viewPatch'

const ROOM = { code: 'VULT02', urls: ['http://192.168.0.2:7777'], qrSvg: '<svg/>' }
const DUDA = 'ficha-da-duda'
const LADINO = 'ficha-do-ladino'
const ANAO = 'ficha-do-anao'
const PERTO = 200
const LONGE = 600
/** A luz que o mestre prendeu nele, no mapa antes dos lampiões da parede. */
const LANTERNA = 'lanterna-do-ladino'
const LAMPIOES = ['lampiao-1', 'lampiao-2', 'lampiao-3']
const luz = (id: string, x: number, extra: Partial<Light> = {}): Light => ({ id, x, y: 100, radius: 100, color: '#ffe2b0', intensity: 0.8, ...extra })
/** Com ela a tela passa do tamanho em que o mestre manda só o que mudou. */
const FOTO_GRANDE = `data:image/png;base64,${'A'.repeat(PATCH_MIN_SNAPSHOT_LENGTH)}`

const ficha = (id: string, name: string, x: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name, x, y: 100, size: 1, image: null, ...extra })

/**
 * Salão de 60 casas, com rostos só de perto a 3 casas. `x` = onde está o Ladino; `null` = fora da cena. No mapa ele vem antes do Anão. Leva
 * uma tocha acesa na mochila, e a lanterna presa nele.
 */
const salao = (x: number | null): MapData => ({
  ...createEmptyMap('m-salao', 'Salão', 60, 10, 50),
  tokens: [
    ficha(DUDA, 'Guerreira', 100),
    ...(x === null ? [] : [ficha(LADINO, 'Ladino', x, { mochila: [{ id: 'tocha', nome: 'Tocha', acesa: true, luz: { cor: '#ffd29c', alcanceEmCasas: 2, forca: 0.8 } }] })]),
    ficha(ANAO, 'Anão', 150, { image: FOTO_GRANDE }),
  ],
  lights: [...(x === null ? [] : [luz(LANTERNA, x, { attachedTokenId: LADINO })]), ...LAMPIOES.map((id, i) => luz(id, 200 + i * 50))],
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
  const luzes = (): Light[] => tela?.lights ?? []
  return { bridge, abre, anda, pede, fichas, outro, luzes }
}

it('quem aparece sem rosto é um desconhecido: id novo a cada vez, dele e da luz que leva, no fim da lista, e o pedido dela volta com o do mapa', async () => {
  const { bridge, abre, anda, pede, fichas, outro, luzes } = await mesa()
  await abre(PERTO)
  expect(outro()).toMatchObject({ id: LADINO, name: 'Ladino' })
  expect(luzes().map((l) => l.id)).toEqual([LANTERNA, ...LAMPIOES, `item:${LADINO}:tocha`])
  anda(null)
  expect(outro()).toBeUndefined()

  const primeiraVez = anda(LONGE)
  const primeiro = outro()?.id ?? ''
  expect(outro()?.name).toBe(VULTO_NAME)
  expect(primeiraVez.map((m) => m.type)).toContain('patch')
  // Nem o id, nem o lugar que ele tinha entre a Guerreira e o Anão, nem o aviso de que a ordem do mestre é outra.
  expect(JSON.stringify(primeiraVez)).not.toContain(LADINO)
  expect(JSON.stringify(primeiraVez)).not.toContain(LANTERNA)
  expect(JSON.stringify(primeiraVez)).not.toContain('"order"')
  expect(fichas().map((t) => t.id)).toEqual([DUDA, ANAO, primeiro])
  // As luzes dele também: as duas presas nele, no fim, e a da tocha segue sendo de item.
  const luzesDele = luzes().filter((l) => l.attachedTokenId === primeiro).map((l) => l.id)
  expect(luzes().map((l) => l.id)).toEqual([...LAMPIOES, ...luzesDele])
  expect(luzesDele.map((id) => id.startsWith('item:'))).toEqual([false, true])
  // Andando na vista dela, até ganhar rosto, é o mesmo, e a luz também.
  anda(LONGE + 50)
  expect(outro()?.id).toBe(primeiro)
  anda(PERTO)
  expect(outro()).toMatchObject({ id: primeiro, name: 'Ladino' })
  expect(luzes().filter((l) => l.attachedTokenId === primeiro).map((l) => l.id)).toEqual(luzesDele)

  // Saiu: o apelido acabou, e nem o pedido que o repete depressa demais conta de quem era.
  anda(null)
  const pedido = { type: 'item.give', itemId: 'corda', toTokenId: primeiro }
  pede(pedido)
  expect(pede(pedido)).toMatchObject([{ type: 'dar.devagar', pedido }])
  expect(luzes().map((l) => l.id)).toEqual(LAMPIOES)
  const segundaVez = anda(LONGE)
  const segundo = outro()?.id ?? ''
  expect(outro()?.name).toBe(VULTO_NAME)
  expect([primeiro, LADINO]).not.toContain(segundo)
  for (const id of luzesDele) expect(JSON.stringify(segundaVez)).not.toContain(id)

  // O mestre não responde de quem é o vulto: o id que ela guardou do Ladino volta como ela o mandou, e não é a ficha de ninguém aqui.
  const comOIdGuardado = { type: 'item.give', itemId: 'corda', toTokenId: LADINO }
  const respostas = [
    ...pede(comOIdGuardado),
    ...pede(comOIdGuardado),
    ...pede({ type: 'token.move', reqId: LADINO, tokenId: LADINO, x: 100, y: 100 }),
    ...pede({ type: 'chat.send', reqId: LADINO, channel: 'global', text: LADINO, mentions: [] }),
  ]
  expect(respostas).toContainEqual(expect.objectContaining({ type: 'dar.devagar', pedido: comOIdGuardado }))
  expect(respostas).toContainEqual({ type: 'token.move.rejected', reqId: LADINO, reason: 'not_owner' })
  expect(respostas).toContainEqual(expect.objectContaining({ type: 'chat.msg', msg: expect.objectContaining({ text: LADINO }) }))
  expect(JSON.stringify(respostas)).not.toContain(segundo)
  // Nem o contrário: o do vulto, escrito no chat, não volta com o do mapa.
  expect(JSON.stringify(pede({ type: 'chat.send', reqId: segundo, channel: 'global', text: segundo, mentions: [] }))).not.toContain(LADINO)

  // Sala nova: o mesmo número de conexão é outra pessoa, que nunca viu ninguém.
  anda(null)
  anda(PERTO)
  expect(outro()?.id).toBe(LADINO)
  await bridge.stop()
  await abre(LONGE)
  expect(outro()?.name).toBe(VULTO_NAME)
  expect(outro()?.id).not.toBe(LADINO)
  expect(JSON.stringify([fichas(), luzes()])).not.toMatch(new RegExp(`${LADINO}|${LANTERNA}`))

  // Na porta: o pedido volta com o id do mapa, e a ficha dela mesma, sem nome nem cor, nunca é um vulto.
  const porta = criarApelidosDoVulto(() => 'apelido')
  const semRosto = [ficha(DUDA, '', 100, { color: null }), ficha(LADINO, '', LONGE, { color: null })]
  expect(porta.naSaida('c1', { type: 'snapshot', rev: 1, map: { ...salao(null), tokens: semRosto }, ownTokens: [DUDA] })).toMatchObject({ map: { tokens: [{ id: DUDA }, { id: 'apelido' }] }, ownTokens: [DUDA] })
  expect(porta.naEntrada('c1', { type: 'item.give', toTokenId: 'apelido' })).toEqual({ type: 'item.give', toTokenId: LADINO })
  // O que ela escreve fica como escreveu: guardado com o id do mapa, ele apareceria a ela quando o apelido acabasse.
  for (const text of ['apelido', LADINO]) {
    const recado = { type: 'chat.send', reqId: text, channel: 'global', text, mentions: [] }
    expect(porta.naEntrada('c1', recado)).toEqual(recado)
    expect(porta.naSaida('c1', recado)).toEqual(recado)
  }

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

it.each([['z', 'a', 'm'], ['a', 'z', 'm'], ['m', 'a', 'z']])('as luzes de quem não está na tela vão na ordem do sorteio (%s, %s, %s), e não na do mapa: na tela inteira, no que mudou e no que apagou', (...sorteio) => {
  const fila = [...sorteio, 'y', 'b']
  const porta = criarApelidosDoVulto(() => fila.shift() ?? 'acabou')
  const [um, dois, tres] = ['segredo-1', 'segredo-2', 'segredo-3'].map((id) => luz(idDaLuzSemDona(id), 300))
  const base: MapData = { ...salao(null), tokens: [ficha(DUDA, 'Guerreira', 100)] }
  const lampioes = Array.from({ length: 8 }, (_, i) => luz(`poste-${i}`, 200 + i * 50))
  const POSTES = lampioes.map((l) => l.id)
  let tela: MapData | null = null
  let rev = 0
  /** O mapa dela depois do que o mestre manda (inteiro, ou só o que mudou), e os ids das luzes como foram no fio. */
  const manda = (antes: Light[] | null, agora: Light[]): { naTela: string[]; noFio: string[] } => {
    rev += 1
    const map = { ...base, lights: agora }
    const msg = antes === null ? { type: 'snapshot', rev, map, ownTokens: [DUDA] } : { type: 'patch', rev, base: rev - 1, map: diffMap({ ...base, lights: antes }, map) }
    const fio: HostMessage = JSON.parse(JSON.stringify(porta.naSaida('c1', msg)))
    if (fio.type === 'snapshot') tela = fio.map
    else if (fio.type === 'patch' && fio.map !== undefined && tela !== null) tela = applyMapPatch(tela, fio.map)
    const pedaco = fio.type === 'patch' ? fio.map?.items?.lights : undefined
    const inteiras = fio.type === 'snapshot' ? fio.map.lights : fio.type === 'patch' ? (fio.map?.set.lights ?? []) : []
    const luzesNoFio = [...[...inteiras, ...(pedaco?.change ?? [])].map((l) => l.id), ...(pedaco?.remove ?? [])]
    return { naTela: tela?.lights.map((l) => l.id) ?? [], noFio: luzesNoFio.filter((id) => !POSTES.includes(id)) }
  }
  const emOrdem = (quantas: number): string[] => sorteio.slice(0, quantas).sort()
  const andou = (l: Light): Light => ({ ...l, x: l.x + 50 })

  const duas = [um, ...lampioes, dois]
  expect(manda(null, duas)).toEqual({ naTela: [...POSTES, ...emOrdem(2)], noFio: emOrdem(2) })
  const andaram = [andou(um), ...lampioes, andou(dois)]
  expect(manda(duas, andaram), 'andaram').toEqual({ naTela: [...POSTES, ...emOrdem(2)], noFio: emOrdem(2) })
  const comATerceira = [andou(um), ...lampioes, tres, andou(dois)]
  expect(manda(andaram, comATerceira), 'a terceira se acende').toEqual({ naTela: [...POSTES, ...emOrdem(3)], noFio: [sorteio[2]] })
  expect(manda(comATerceira, lampioes), 'apagam').toEqual({ naTela: POSTES, noFio: emOrdem(3) })
  // Mudou quase tudo: a lista vai inteira, com um sorteio novo.
  expect(manda(lampioes, [um, ...lampioes.map(andou), dois]), 'inteira').toEqual({ naTela: [...POSTES, 'b', 'y'], noFio: ['b', 'y'] })
})
