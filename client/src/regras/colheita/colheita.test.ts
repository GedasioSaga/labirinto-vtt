import { describe, expect, it } from 'vitest'
import { cloneSceneMap } from '../../lib/entityClone'
import { filterMapForPlayer } from '../../lib/fogFilter'
import { createEmptyMap } from '../../lib/mapFactory'
import { applyItemChange } from '../../lib/items'
import { itemRevelado, revelarNaMochila } from '../itemEscondido'
import type { CarriedItem, MapData, Prop, Token, Wall } from '../../types/map'
import type { ColheitaDoObjeto } from '../../types/mapa/objetos'
import { alcancaAColheita, alcancaNaTela } from './alcance'
import { colher, type ColheitaPronta } from './colher'
import { vistaDaColheita } from './vista'

/** O LABORATÓRIO DÁ OS INGREDIENTES (ideia 5 do dono, 25/12/2026): a lista é do mestre, e nenhum objeto dá nada sozinho. */

const ERVA = { nome: 'Erva-cidreira', itemId: 'ing-erva', empilhavel: true as const }
const RAIZ = { nome: 'Raiz do Rei Afogado', itemId: 'ing-raiz', empilhavel: true as const, descricao: 'O segredo do mestre' }

const colheita = (mudanca: Partial<ColheitaDoObjeto> = {}): ColheitaDoObjeto => ({
  itens: [
    { id: 'l1', item: ERVA, quantidade: 3 },
    { id: 'l2', item: RAIZ, quantidade: 2, desconhecido: true },
  ],
  vezes: 'dia',
  para: 'grupo',
  sai: 'tudo',
  ...mudanca,
})

const horta = (dela?: ColheitaDoObjeto): Prop => ({
  id: 'horta-1', src: '', x: 200, y: 200, width: 80, height: 40, rotation: 0, linkedMapPath: null, mobilia: 'horta', ...(dela === undefined ? {} : { colheita: dela }),
})

let proximo = 0
const novoId = () => `vaga-${++proximo}`
const pedir = (prop: Prop, quem: string, dia: number, mochila: CarriedItem[] = [], linha?: string, sorteio = () => 0) =>
  colher({ prop, de: { chave: quem, nome: quem }, dia, mochila, linha, sorteio, novoId })

function deuCerto(resposta: ReturnType<typeof colher>): ColheitaPronta {
  if (typeof resposta === 'string') throw new Error(`recusou: ${resposta}`)
  return resposta
}

/** O pedido no mapa do mestre, como a ponte grava: a mochila e o registro numa mudança só. */
function gravar(map: MapData, tokenId: string, pronta: ColheitaPronta): MapData {
  return applyItemChange(map, { mochilas: [{ tokenId, mochila: pronta.mochila }], ...(pronta.colhido === undefined ? {} : { colhido: pronta.colhido }) })
}
const hortaDe = (map: MapData): Prop => {
  const prop = map.props.find((p) => p.id === 'horta-1')
  if (prop === undefined) throw new Error('sem horta')
  return prop
}

describe('o que se colhe aqui', () => {
  it('sem lista é enfeite, e cada regra do mestre acaba e volta quando ele disse', () => {
    expect(vistaDaColheita(horta(), 'bia', 1)).toBeNull()
    expect(vistaDaColheita(horta(colheita({ itens: [] })), 'bia', 1)).toBeNull()
    expect(vistaDaColheita(horta(colheita({ desligada: true })), 'bia', 1)).toBeNull()
    expect(pedir(horta(), 'bia', 1)).toBe('indisponivel')

    // Por dia, para o grupo: uma linha de cada vez, e o que uma levou a outra não leva.
    const token: Token = { id: 'ficha', characterId: null, name: 'Bia', x: 200, y: 260, size: 1, image: null }
    let map: MapData = { ...createEmptyMap('map_lab', 'Laboratório', 640, 640, 64), props: [horta(colheita())], tokens: [token] }
    const umaLinha = deuCerto(pedir(hortaDe(map), 'bia', 4, [], 'l1'))
    expect(umaLinha.levou).toEqual([{ id: 'l1', nome: 'Erva-cidreira', quantidade: 3 }])
    map = gravar(map, 'ficha', umaLinha)
    expect(vistaDaColheita(hortaDe(map), 'ana', 4)?.itens.map((i) => i.id)).toEqual(['l2'])
    map = gravar(map, 'ficha', deuCerto(pedir(hortaDe(map), 'ana', 4, umaLinha.mochila)))
    expect(pedir(hortaDe(map), 'bia', 4)).toBe('acabou')
    expect(vistaDaColheita(hortaDe(map), 'bia', 4)).toMatchObject({ itens: [], volta: 1 })
    // O dia voltou para trás: não dá de novo. Virou o dia: dá.
    expect(vistaDaColheita(hortaDe(map), 'bia', 2)).toMatchObject({ itens: [], volta: 3 })
    expect(vistaDaColheita(hortaDe(map), 'bia', 5)?.itens).toHaveLength(2)

    // Uma vez só, por jogador: cada um tem a dele, e não volta nunca.
    let uma = horta(colheita({ vezes: 'uma', para: 'jogador' }))
    const mapaUma: MapData = { ...map, props: [uma] }
    uma = hortaDe(gravar(mapaUma, 'ficha', deuCerto(pedir(uma, 'bia', 1))))
    expect(vistaDaColheita(uma, 'bia', 90)).toMatchObject({ itens: [], volta: null })
    expect(vistaDaColheita(uma, 'ana', 1)?.itens).toHaveLength(2)

    // Sem limite: nada fica anotado no objeto. Sorteado: sai um, e o sorteio não se refaz com a mochila cheia.
    expect(deuCerto(pedir(horta(colheita({ vezes: 'sempre' })), 'bia', 1)).colhido).toBeUndefined()
    const cheia: CarriedItem[] = [{ id: 'v', nome: 'Erva-cidreira', itemId: 'ing-erva', empilhavel: true, quantidade: 9999 }]
    const sorteada = horta(colheita({ sai: 'sorteado' }))
    const semLugar = deuCerto(pedir(sorteada, 'bia', 1, cheia, undefined, () => 0))
    expect(semLugar.levou).toEqual([])
    const depois = hortaDe(gravar({ ...map, props: [sorteada] }, 'ficha', semLugar))
    expect(deuCerto(pedir(depois, 'bia', 1, [], undefined, () => 0.99)).levou.map((i) => i.id)).toEqual(['l1'])
  })

  it('o desconhecido entra com o nome escondido, e o Revelar do mestre o devolve inteiro', () => {
    const vista = vistaDaColheita(horta(colheita()), 'bia', 1)
    expect(JSON.stringify(vista)).not.toMatch(/Rei Afogado|ing-raiz|segredo/)
    const { mochila, levou } = deuCerto(pedir(horta(colheita()), 'bia', 1, [{ id: 'antiga', nome: RAIZ.nome, itemId: RAIZ.itemId, empilhavel: true }]))
    expect(JSON.stringify(levou)).not.toMatch(/Rei Afogado|ing-raiz/)
    // Não soma na pilha conhecida: a pilha crescendo contaria o que é.
    const escondida = mochila.find((vaga) => vaga.nome === 'Item desconhecido')
    expect(escondida).toMatchObject({ quantidade: 2 })
    expect(escondida?.itemId).toBeUndefined()
    if (escondida === undefined) throw new Error('sem o item escondido')
    expect(itemRevelado(escondida)).toMatchObject({ nome: RAIZ.nome, itemId: RAIZ.itemId, quantidade: 2, descricao: RAIZ.descricao })
    // Revelado, junta na pilha do mesmo item, que é a que a mesa de alquimia lê.
    const revelada = revelarNaMochila(mochila, escondida.id)
    expect(revelada?.filter((vaga) => vaga.itemId === RAIZ.itemId)).toEqual([expect.objectContaining({ id: 'antiga', quantidade: 3 })])
  })

  it('a cena duplicada nasce com a lista cheia, como a cópia do objeto, e a original continua colhida', () => {
    const cheia = horta(colheita({ vezes: 'uma' }))
    const original = gravar({ ...createEmptyMap('m', 'Horta', 10, 10, 50), props: [cheia] }, 'ficha', deuCerto(pedir(cheia, 'bia', 3)))
    expect(hortaDe(original).colheita?.feitas).toHaveLength(1)
    const [copia] = cloneSceneMap(original, 'm2', 'Horta (cópia)', new Set()).props
    expect(copia?.colheita).toEqual(cheia.colheita)
    expect(hortaDe(original).colheita?.feitas).toHaveLength(1)
  })

  it('atrás da parede ou em outro andar não se colhe, e o Ctrl+Z do mestre não repõe o que saiu', () => {
    const parede: Wall = { id: 'w', x1: 100, y1: 230, x2: 300, y2: 230, door: null, blocksLight: true, blocksMove: true }
    const perto = { x: 200, y: 250, size: 1 }
    const mapa = (walls: Wall[]) => ({ grid: 40, walls })
    expect(alcancaAColheita(horta(), perto, mapa([]))).toBe(true)
    expect(alcancaAColheita(horta(), perto, mapa([parede]))).toBe(false)
    expect(alcancaAColheita(horta(), { ...perto, piso: 1 }, mapa([]))).toBe(false)
    expect(alcancaAColheita(horta(), { ...perto, y: 420 }, mapa([]))).toBe(false)

    // Na página, no andar de cima: a horta chega sem o piso, e o botão aparece do mesmo jeito, com a parede valendo.
    const deCima = (walls: Wall[]) => {
      const heroi: Token = { id: 'heroi', characterId: null, name: 'Heroi', image: null, ...perto, piso: 1 }
      const cena: MapData = { ...createEmptyMap('m', 'Estufa', 16, 16, 40), externa: true, props: [{ ...horta(colheita()), piso: 1 }], tokens: [heroi], walls }
      const recorte = filterMapForPlayer(cena, 'ana', { ana: ['heroi'] }, 600).map
      return alcancaNaTela(recorte.props[0], recorte.tokens[0], recorte)
    }
    expect(deCima([])).toBe(true)
    // Pelo vidro ela vê a horta e não a alcança.
    expect(deCima([{ ...parede, piso: 1, blocksLight: false }])).toBe(false)

    // A mudança é refeita em cada passo do desfazer: antes de o mestre mudar a regra, o colhido também já saiu.
    const antes: MapData = { ...createEmptyMap('map_lab', 'Laboratório', 640, 640, 64), props: [horta(colheita())] }
    const agora: MapData = { ...antes, props: [horta(colheita({ sai: 'sorteado' }))] }
    const pronta = deuCerto(pedir(hortaDe(agora), 'bia', 1))
    const desfeito = gravar(antes, 'ficha', pronta)
    expect(vistaDaColheita(hortaDe(desfeito), 'bia', 1)?.itens.map((i) => i.id)).toEqual(['l2'])
  })
})
