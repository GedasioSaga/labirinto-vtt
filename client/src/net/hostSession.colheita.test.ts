import { describe, expect, it } from 'vitest'
import { applyItemChange } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import type { ColheitaDoObjeto, MapData, Prop, Token, Wall } from '../types/map'
import { textoDaRecusa } from '../regras/colheita/textos'
import { createHostSession } from './hostSession'
import { parseColheitaHostMessage } from './protocoloDaColheita'

/**
 * O QUE SE COLHE AQUI, NO FIO (ideia 5 do dono, 25/12/2026): a isca é o item que o mestre marcou como desconhecido. O nome,
 * o id do Acervo e a descrição dele não saem em mensagem nenhuma, nem depois de colhido, e o recorte não conta nem que há lista.
 */
const ISCA = /ISCA/
const COLHEITA: ColheitaDoObjeto = {
  itens: [
    { id: 'linha-1', item: { nome: 'Erva-cidreira', itemId: 'ing-erva', empilhavel: true }, quantidade: 3 },
    { id: 'linha-2', item: { nome: 'ISCA-NOME', itemId: 'ISCA-ID', descricao: 'ISCA-TEXTO', categoria: 'ISCA-TIPO', empilhavel: true }, quantidade: 2, desconhecido: true },
  ],
  vezes: 'dia',
  para: 'grupo',
  sai: 'tudo',
}
const HORTA: Prop = { id: 'horta', src: '', x: 250, y: 200, width: 60, height: 40, rotation: 0, linkedMapPath: null, mobilia: 'horta', colheita: COLHEITA }
const ficha = (id: string, x: number, resto: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x, y: 250, size: 1, image: null, ...resto })

function sala(mudanca: Partial<MapData> = {}) {
  let n = 0
  let map: MapData = { ...createEmptyMap('m', 'M', 20, 20, 50), tokens: [ficha('ana', 230), ficha('bia', 280)], props: [HORTA], ...mudanca }
  const mesa = { dia: 3, batalha: false }
  const fio: string[] = []
  const s = createHostSession({
    code: 'PR12AB', visionRadius: 900, now: () => (n += 1000), randomId: () => `id-${(n += 1)}`,
    getDiaDoMapa: () => mesa.dia,
    getBatalha: () => mesa.batalha,
  })
  const mundo = () => ({ open: { sceneId: 's', name: 'Cena', map }, background: [] })
  const difunde = () => void s.broadcast(mundo()).outbound.forEach(({ msg }) => fio.push(JSON.stringify(msg)))
  for (const nome of ['ana', 'bia']) {
    const welcome = s.joinWithAccount(nome, { code: 'PR12AB', conta: { id: `conta-${nome}`, nome } }, mundo()).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, nome)
  }
  difunde()
  return {
    mesa,
    fio,
    difunde,
    pausar: (sim: boolean) => void s.setScenePaused('s', sim, mundo()),
    map: () => map,
    mochila: (id: string) => (map.tokens.find((t) => t.id === id)?.mochila ?? []).map(({ nome, quantidade }) => [nome, quantidade ?? 1]),
    reabrir: () => (map = deserializeMap(serializeMap(map))),
    pede(quem: string, msg: Record<string, unknown>) {
      const { outbound, applyItems, colheitaFeita } = s.handleMessage(quem, JSON.stringify({ propId: 'horta', ...msg }), mundo())
      if (applyItems !== undefined) map = applyItemChange(map, applyItems)
      fio.push(...outbound.map(({ msg: uma }) => JSON.stringify(uma)))
      return { minha: outbound.find(({ clientId }) => clientId === quem)?.msg, outras: outbound.filter(({ clientId }) => clientId !== quem), aviso: colheitaFeita?.texto }
    },
  }
}

describe('o que se colhe, no fio', () => {
  it('o nome do desconhecido não chega nunca, e duas colhendo ao mesmo tempo não dobram nem perdem item, também depois de reabrir', () => {
    const { fio, pede, map, mochila, mesa, difunde, reabrir } = sala()
    // O recorte só diz que ali se colhe: nem o item conhecido.
    expect(fio.join()).toContain('"colheNaTela":true')
    expect(fio.join()).not.toMatch(/Erva-cidreira|colheita"/)

    expect(pede('ana', { type: 'colheita.abrir' }).minha).toMatchObject({ type: 'colheita.vista', vista: { itens: [{ nome: 'Erva-cidreira', quantidade: 3 }, { nome: 'Item desconhecido', quantidade: 2 }] } })
    pede('bia', { type: 'colheita.abrir' })
    // As duas tocam no mesmo instante: cada pedido é refeito sobre o que o anterior gravou.
    const dela = pede('ana', { type: 'colheita.colher', linha: 'linha-1' })
    expect(dela.outras).toEqual([expect.objectContaining({ clientId: 'bia', msg: expect.objectContaining({ vista: expect.objectContaining({ itens: [expect.objectContaining({ id: 'linha-2' })] }) }) })])
    const daOutra = pede('bia', { type: 'colheita.colher' })
    expect(daOutra.aviso, 'o mestre lê o nome de verdade').toContain('ISCA-NOME')
    expect(pede('ana', { type: 'colheita.colher' }).minha).toMatchObject({ vista: { itens: [], volta: 1 } })
    expect([mochila('ana'), mochila('bia')]).toEqual([[['Erva-cidreira', 3]], [['Item desconhecido', 2]]])

    // Salvou, fechou e reabriu: continua colhido. Virou o dia: dá de novo, e o escondido soma na mesma vaga.
    reabrir()
    difunde()
    expect(pede('bia', { type: 'colheita.colher' }).minha).toMatchObject({ vista: { itens: [], volta: 1 } })
    expect(JSON.stringify(map().props[0]?.colheita?.itens)).toMatch(ISCA)
    mesa.dia = 4
    pede('bia', { type: 'colheita.colher' })
    expect(mochila('bia')).toEqual([['Item desconhecido', 4], ['Erva-cidreira', 3]])
    difunde()
    expect(fio.join()).not.toMatch(ISCA)
  })

  it('longe, atrás da parede, em outro andar, na batalha e no objeto sem lista, nada sai do lugar', () => {
    const parede: Wall = { id: 'w', x1: 100, y1: 226, x2: 400, y2: 226, door: null, blocksLight: false, blocksMove: true } // a janela baixa: ela vê a horta por cima e a mão não passa
    const motivo = (mudanca: Partial<MapData>, batalha = false) => {
      const { pede, mesa, mochila } = sala(mudanca)
      mesa.batalha = batalha
      const { minha } = pede('ana', { type: 'colheita.colher' })
      expect(mochila('ana')).toEqual([])
      return minha
    }
    expect(motivo({ walls: [parede] })).toMatchObject({ type: 'colheita.recusado', motivo: 'longe' })
    expect(motivo({ tokens: [ficha('ana', 600), ficha('bia', 280)] })).toMatchObject({ motivo: 'longe' })
    expect(motivo({ tokens: [ficha('ana', 230, { piso: 1 }), ficha('bia', 280)] })).toMatchObject({ type: 'colheita.recusado' })
    expect(motivo({}, true)).toMatchObject({ motivo: 'batalha' })
    expect(motivo({ props: [{ ...HORTA, colheita: { ...COLHEITA, itens: [] } }] })).toMatchObject({ motivo: 'indisponivel' })
    expect(motivo({ props: [{ ...HORTA, colheita: { ...COLHEITA, desligada: true } }] })).toMatchObject({ motivo: 'indisponivel' })
  })

  it('com a cena em pausa ela lê que é a pausa, e não que acabou; despausou, colhe', () => {
    const { pausar, pede, mochila } = sala()
    pausar(true)
    for (const type of ['colheita.abrir', 'colheita.colher']) {
      // Pelo leitor da página: motivo que ela não conhece some calado.
      const lida = parseColheitaHostMessage(pede('ana', { type }).minha)
      expect(lida?.type === 'colheita.recusado' ? textoDaRecusa(lida.motivo) : lida).toBe('O jogo está em pausa: espere para colher.')
    }
    expect(mochila('ana')).toEqual([])
    pausar(false)
    pede('ana', { type: 'colheita.colher', linha: 'linha-1' })
    expect(mochila('ana')).toEqual([['Erva-cidreira', 3]])
  })
})
