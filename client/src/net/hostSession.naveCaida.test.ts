/**
 * O DESTRUÍDO NÃO ANDA (30/12/2026): a Ana no volante e a Bia num canhão, no Alto. O mestre destrói a nave: as duas caem e leem por quê, e nem de
 * volta em cima dela alguém a tira do lugar. O mestre a move como qualquer ficha.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../lib/mapFactory'
import { objetoViraVeiculo } from '../regras/veiculo/conversao'
import { useMapStore } from '../stores/mapStore'
import type { MapData, Token } from '../types/map'
import type { AcoesDoCanhao } from './canhaoNoHost'
import { createHostSession, type HostResult } from './hostSession'
import { hostPlayerChanges } from './playerChanges'
import type { HostMessage } from './protocol'

const G = 50
const CODIGO = 'QUEDA1'
const ficha = (id: string, x: number, y: number): Token => ({ id, characterId: null, name: id, x: x * G, y: y * G, size: 1, image: null, playerCharacter: true })

it('destruída no ar, ela solta o volante e o canhão com um aviso, e a mão da jogadora não a move mais; a do mestre move', () => {
  let agora = 1_000_000
  let n = 0
  const nave = { id: 'casco', src: '', x: 20 * G, y: 15 * G, width: 14 * G, height: 7 * G, linkedMapPath: null, mobilia: 'dirigivelDeGuerra' as const }
  const campo: MapData = { ...createEmptyMap('m', 'Campo', 44, 30, G), offFloor: 'free', props: [nave], tokens: [ficha('ana', 20, 14), ficha('bia', 20, 16)] }
  useMapStore.getState().loadMap(objetoViraVeiculo(campo, 'casco', 'v'))
  const mapa = (): MapData => useMapStore.getState().map
  const lugar = (id: string) => {
    const t = mapa().tokens.find((um) => um.id === id)
    return { x: t?.x, y: t?.y, rotation: t?.rotation }
  }
  const canhao: AcoesDoCanhao = { mestreEstaCom: () => false, mudouQuemUsa: () => undefined, tiroDaJogadora: () => undefined, sorte: () => 0.5 }
  const s = createHostSession({ code: CODIGO, visionRadius: 20 * G, now: () => agora, randomId: () => `id-${(n += 1)}`, canhao })
  const chegou: { para: string; msg: HostResult['outbound'][number]['msg'] }[] = []
  const guarda = ({ outbound }: Pick<HostResult, 'outbound'>): void => outbound.forEach(({ clientId, msg }) => chegou.push({ para: clientId, msg }))
  for (const id of ['ana', 'bia']) {
    const r = s.handleMessage(id, { type: 'join', code: CODIGO, name: id }, mapa())
    const welcome = r.outbound.find((o) => o.msg.type === 'welcome')?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, id)
  }
  guarda(s.broadcast(mapa()))
  const manda = (quem: string, msg: Record<string, unknown>): HostMessage | undefined => {
    agora += 1000
    const r = s.handleMessage(quem, JSON.stringify(msg), mapa())
    guarda(r)
    if (r.applyVehicle !== undefined) hostPlayerChanges.applyVehicle(r.applyVehicle)
    for (const passo of r.volante ?? []) if (passo.tipo !== 'travessia') hostPlayerChanges.applyVehicle(passo.change)
    if (r.applyMove !== undefined) hostPlayerChanges.applyMove(r.applyMove.tokenId, r.applyMove.x, r.applyMove.y, r.applyMove.sceneId, r.applyMove.rumo)
    guarda(s.broadcast(mapa()))
    return r.outbound.find((o) => o.clientId === quem)?.msg
  }
  for (const id of ['ana', 'bia']) manda(id, { type: 'vehicle.board', reqId: 's', tokenId: id, vehicleId: 'v' })
  manda('ana', { type: 'volante.altura', nivel: 'alto' })
  expect(manda('bia', { type: 'canhao.pegar', propId: 'bordo:direita' })).toMatchObject({ type: 'canhao.naMao' })

  chegou.length = 0
  useMapStore.getState().trocarVersaoDoVeiculo('v', 'destruido')
  guarda(s.broadcast(mapa()))
  const paraAna = chegou.filter((r) => r.para === 'ana').map((r) => r.msg)
  // O recado vem depois do estado novo, que apagaria na página o que veio antes dele.
  expect(paraAna.filter((m) => m.type.startsWith('volante.'))).toEqual([{ type: 'volante.estado', volante: null }, { type: 'volante.nao', motivo: 'caiu' }])
  expect(chegou.filter((r) => r.para === 'bia').map((r) => r.msg)).toContainEqual(expect.objectContaining({ type: 'canhao.largou', porque: 'mudou' }))
  expect(mapa().tokens.filter((t) => t.conditions?.includes('caido') === true).map((t) => t.id).sort()).toEqual(['ana', 'bia'])

  const caida = lugar('v')
  manda('ana', { type: 'vehicle.board', reqId: 's2', tokenId: 'ana', vehicleId: 'v' })
  expect(mapa().tokens.find((t) => t.id === 'v')?.veiculo?.passageiros).toEqual(['ana'])
  expect(manda('ana', { type: 'volante.dirigir' })).toMatchObject({ type: 'volante.nao', motivo: 'caiu' })
  const passo = { type: 'token.move', reqId: 'm', tokenId: 'ana', x: 26 * G, y: 15 * G, trilha: [[20 * G, 15 * G, 0], [26 * G, 15 * G, 90]] }
  expect(manda('ana', passo)).toMatchObject({ type: 'token.move.rejected', reason: 'a_bordo' })
  expect(lugar('v')).toEqual(caida)
  useMapStore.getState().setTokenPosition('v', 24 * G, 15 * G)
  expect(lugar('v')).toMatchObject({ x: 24 * G })
})
