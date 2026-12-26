/**
 * S3 (24/12/2026): o item e a pessoa de um verbete OCULTO, postos pelo Prelúdio, chegam à mesa sem nome por toda porta
 * (o chão, o "Pegar", a mochila, a imagem), e o nome aparece sozinho quando o verbete é revelado. Dados inventados.
 */
import { expect, it } from 'vitest'
import { applyItemChange } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import { mapForImageExport } from '../lib/mapImageExport'
import { readPinItem } from '../lib/items'
import { itemEmDia, mapaComNomesEmDia, nomeParaOMestre } from '../regras/nomeDoVerbete'
import type { LeitorDoPreludio, PreludioDaMesa } from '../regras/reveladoNoPino'
import type { MapData, PinItem, Token } from '../types/map'
import { createHostSession } from './hostSession'

const ESPADA: PinItem = { nome: 'ISCA-ITEM', itemId: 'item_isca', descricao: 'ISCA-RESUMO', categoria: 'ISCA-TIPO', livre: true, doVerbete: { verbeteId: 'vb' } }
const token = (id: string, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: 200, y: 200, size: 1, image: null, ...resto })

function mesa(leitorDaAna: LeitorDoPreludio, espada: PinItem = ESPADA) {
  let n = 0
  const preludio: PreludioDaMesa = { campanhaId: 'c', leitorDe: (conta) => (conta === null ? () => ({ nome: false, texto: false, imagem: false }) : leitorDaAna), quemLe: () => 'ninguem', reveladosPara: () => [] }
  const oculta = itemEmDia(espada, () => 'esconde')
  let map: MapData = {
    ...createEmptyMap('m', 'M', 20, 20, 50),
    tokens: [token('ana'), token('vilao', { x: 300, name: 'ISCA-PESSOA', npc: true, publicName: null, nomeDoVerbete: 'vb' })],
    // Vai ao disco e volta: a ligação sobrevive ao salvar e reabrir.
    pins: [{ id: 'espada', x: 225, y: 200, kind: 'exclamacao', icon: 'item', description: '', image: null, item: readPinItem(JSON.parse(JSON.stringify(oculta))) }],
  }
  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map }, background: [] })
  const s = createHostSession({ code: 'PR12AB', visionRadius: 600, now: () => (n += 5000), randomId: () => `id-${(n += 1)}`, getPreludio: () => preludio })
  const welcome = s.joinWithAccount('c-ana', { code: 'PR12AB', conta: { id: 'conta-ana', nome: 'ana' } }, mundo()).outbound[0]?.msg
  if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(welcome.playerId, 'ana')
  return {
    pedir: () => s.handleMessage('c-ana', { type: 'pin.take', pinId: 'espada' }, mundo()),
    fio: () => JSON.stringify(s.broadcast(mundo()).outbound.map((o) => o.msg)),
    pegar() {
      const { outbound, applyItems } = s.handleMessage('c-ana', { type: 'pin.take', pinId: 'espada' }, mundo())
      if (applyItems === undefined) throw new Error('não pegou')
      map = applyItemChange(map, applyItems)
      return JSON.stringify(outbound.map((o) => o.msg))
    },
    // O que é desenhado: o nome de verdade guardado no item não é pintado em lugar nenhum.
    imagem: () => JSON.stringify(mapForImageExport(map, { grid: false, masterOnly: false }), (chave, valor: unknown) => (chave === 'doVerbete' ? undefined : valor)),
    map: () => map,
    revelar: () => (map = mapaComNomesEmDia(map, { rumoDe: () => 'mostra', tituloDe: () => null })),
  }
}

it('item e pessoa de verbete oculto chegam sem nome no chão, ao pegar, na mochila e na imagem; revelado, o nome aparece onde o item estiver', () => {
  const { fio, pegar, imagem, map, revelar } = mesa(() => ({ nome: false, texto: false, imagem: false }))
  const antes = [fio(), imagem(), pegar(), fio(), imagem()]
  expect(antes[0]).toContain('"vilao"')
  for (const saida of antes) expect(saida).not.toContain('ISCA')
  expect(antes[3]).toContain('Item desconhecido')
  // O mestre lê o de verdade.
  const naMochila = map().tokens[0]?.mochila?.[0]
  expect(naMochila === undefined ? '' : nomeParaOMestre(naMochila)).toBe('ISCA-ITEM')

  revelar()
  const depois = fio()
  for (const nome of ['ISCA-ITEM', 'ISCA-RESUMO', 'ISCA-PESSOA']) expect(depois).toContain(nome)
  expect(depois).not.toContain('doVerbete')
  expect(map().tokens[0]?.mochila?.[0]?.itemId).toBe('item_isca')
})

it('revelado só à Ana: ela lê o nome no mapa e na mochila, e o "Item desconhecido" continua para o resto da mesa', () => {
  const { fio, pegar, map } = mesa(() => ({ nome: true, texto: false, imagem: false }))
  expect(fio()).toContain('ISCA-PESSOA')
  pegar()
  expect(fio()).toContain('ISCA-ITEM')
  expect(map().tokens[0]?.mochila?.[0]?.nome).toBe('Item desconhecido')
})

it('no pedido de pegar do chão, o mestre lê o nome de verdade e que eles ainda não sabem; a ela não vai nada', () => {
  const { livre: _direto, ...comPedido } = ESPADA
  const { itemRequest, outbound } = mesa(() => ({ nome: false, texto: false, imagem: false }), comPedido).pedir()
  expect(itemRequest?.itemName).toBe('ISCA-ITEM (desconhecido para os jogadores)')
  expect(JSON.stringify(outbound)).not.toContain('ISCA')
})
