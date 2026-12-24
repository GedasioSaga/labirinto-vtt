/**
 * A MOLDURA VIRA MAPA (24/12/2026, plano P6): um mapa por moldura, e a lista
 * "Para posicionar" que se esvazia pelo que ESTÁ no mapa, não por uma marca.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import type { MapData, Pin, Token } from '../../types/map'
import { comAListaMudada, comMapaDaMoldura, estaPosto, imagemParaOFundo, jaNoMapa, mapaDaMoldura, mapasDasMoldurasDe, medidasDoMapaNovo, novosNaLista, type MapaDaMoldura } from './mapaDaMoldura'
import type { IndiceDoPreparo } from './tipos'

const INDICE: IndiceDoPreparo = { formato: 1, campanhas: [] }
const daMoldura = (chave: string, itens: string[]): MapaDaMoldura => ({ chave, quadroId: 'q', molduraId: 'shape:praia', moldura: 'Praia', itens })

it('cada moldura tem um mapa só, e o que o mestre tirou da lista não volta por ela', () => {
  const primeiro = comMapaDaMoldura(INDICE, daMoldura('map_a', ['capitã', 'faca', 'farol']), 'sessao-1')
  expect(primeiro.sessoesDosMapas).toEqual([{ chave: 'map_a', sessaoId: 'sessao-1' }])
  const semFaca = comAListaMudada(primeiro, 'map_a', { tirar: 'faca' })
  const [registro] = mapasDasMoldurasDe(semFaca)
  expect(novosNaLista(registro, ['capitã', 'faca', 'farol', 'grumete'])).toEqual(['grumete'])
  expect(mapasDasMoldurasDe(comAListaMudada(semFaca, 'map_a', { mais: ['faca', 'grumete'] }))[0].itens).toEqual(['capitã', 'farol', 'grumete'])
  // O mapa foi apagado e o mestre fez outro: o novo fica no lugar do antigo.
  const outro = comMapaDaMoldura(semFaca, daMoldura('map_b', []), 'sessao-1')
  expect(mapaDaMoldura(mapasDasMoldurasDe(outro), 'q', 'shape:praia')?.chave).toBe('map_b')
  expect(mapasDasMoldurasDe(outro)).toHaveLength(1)
})

it('sai da lista o que está no mapa: o token, o lugar inteiro, o item no chão, na mochila e a ficha de jogador', () => {
  const vazio = createEmptyMap('map_a', 'Praia', 30, 20, 64)
  const token = (id: string, mais: Partial<Token>): Token => ({ id, characterId: null, name: id, x: 0, y: 0, size: 1, image: null, ...mais })
  const pino = (id: string, mais: Partial<Pin>): Pin => ({ id, x: 0, y: 0, kind: 'exclamacao', description: '', image: null, ...mais })
  const fonte = (verbeteId: string, secaoId: string) => ({ verbeteId, formaId: 'f', secaoId, verbete: '', secao: '' })
  const cheio: MapData = {
    ...vazio,
    tokens: [token('t1', { nomeDoVerbete: 'capitã' }), token('t2', { characterId: 'ficha-da-ana' })],
    pins: [pino('p1', { fonte: fonte('farol', '*') }), pino('p2', { fonte: fonte('caverna', 's1') }), pino('p3', { item: { itemId: 'i', nome: 'Faca', doVerbete: { verbeteId: 'faca' } } as Pin['item'] })], // só o que a lista lê do item
  }
  const posto = jaNoMapa([cheio], [{ mochila: [{ doVerbete: { verbeteId: 'luneta' } }] }])
  const sai = (id: string, fichas: string[] = []) => estaPosto({ id, liga: { fichas: fichas.map((personagemId) => ({ pastaId: 'pasta', personagemId })), cenas: [] } }, posto)
  expect(['capitã', 'farol', 'faca', 'luneta'].map((id) => sai(id))).toEqual([true, true, true, true])
  expect(sai('ana', ['ficha-da-ana'])).toBe(true)
  // Uma seção solta do lugar não é o lugar posto; e desfazer (o mapa vazio) devolve tudo.
  expect(sai('caverna')).toBe(false)
  expect(estaPosto({ id: 'capitã' }, jaNoMapa([vazio]))).toBe(false)
})

it('a imagem grande vira fundo sem esticar nem perder definição, e só vem marcada quando o nome diz que é planta', () => {
  const imagem = { midia: 'midia/x.png', nome: 'planta-do-farol.png', largura: 3200, altura: 1600, parte: 0.6 }
  expect(imagemParaOFundo([{ ...imagem, parte: 0.1 }, { ...imagem, largura: 300, altura: 200 }])).toBeNull()
  expect(imagemParaOFundo([imagem])?.parecePlanta).toBe(true)
  expect(imagemParaOFundo([{ ...imagem, nome: 'pôr do sol.png' }])?.parecePlanta).toBe(false)
  expect(medidasDoMapaNovo(null)).toMatchObject({ largura: 30, altura: 20 })
  expect(medidasDoMapaNovo({ width: 3200, height: 1600 })).toEqual({ largura: 50, altura: 25, ladoMaior: 3200 })
  expect(medidasDoMapaNovo({ width: 600, height: 900 })).toEqual({ largura: 20, altura: 30, ladoMaior: 1920 })
})
