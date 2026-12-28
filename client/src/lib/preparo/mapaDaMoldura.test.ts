/**
 * A MOLDURA VIRA MAPA (24/12/2026, plano P6): um mapa por moldura, e a lista
 * "Para posicionar" que se esvazia pelo que ESTÁ no mapa, não por uma marca.
 */
import { expect, it } from 'vitest'
import { createEmptyMap } from '../mapFactory'
import type { MapData, Pin, Token } from '../../types/map'
import {
  comAListaMudada,
  comMapaDaMoldura,
  donoDaCena,
  estaPosto,
  imagemParaOFundo,
  jaNoMapa,
  mapaDaMoldura,
  mapaDaMolduraNaCena,
  mapasDasMoldurasDe,
  medidasDoMapaNovo,
  novosNaLista,
  semMapaDaMoldura,
  type MapaDaMoldura,
} from './mapaDaMoldura'
import { comSessaoNaCena, sessaoGuardada, sessoesDasCenasDe, sessoesDosMapasDe } from './sessaoDoMapa'
import type { IndiceDoPreparo } from './tipos'

const INDICE: IndiceDoPreparo = { formato: 1, campanhas: [] }
const PRAIA = { quadroId: 'q', molduraId: 'shape:praia' }
const daMoldura = (chave: string, itens: string[]): MapaDaMoldura => ({ chave, ...PRAIA, moldura: 'Praia', itens })

it('cada moldura tem um mapa só, e o que o mestre tirou da lista não volta por ela', () => {
  const primeiro = comMapaDaMoldura(INDICE, daMoldura('map_a', ['capitã', 'faca', 'farol']), 'sessao-1')
  expect(primeiro.sessoesDosMapas).toEqual([{ chave: 'map_a', sessaoId: 'sessao-1' }])
  const semFaca = comAListaMudada(primeiro, PRAIA, { tirar: 'faca' })
  const [registro] = mapasDasMoldurasDe(semFaca)
  expect(novosNaLista(registro, ['capitã', 'faca', 'farol', 'grumete'])).toEqual(['grumete'])
  expect(mapasDasMoldurasDe(comAListaMudada(semFaca, PRAIA, { mais: ['faca', 'grumete'] }))[0].itens).toEqual(['capitã', 'farol', 'grumete'])
  // O mapa foi apagado e o mestre fez outro: o novo fica no lugar do antigo.
  const outro = comMapaDaMoldura(semFaca, daMoldura('map_b', []), 'sessao-1')
  expect(mapaDaMoldura(mapasDasMoldurasDe(outro), 'q', 'shape:praia')?.chave).toBe('map_b')
  expect(mapasDasMoldurasDe(outro)).toHaveLength(1)
})

it('duas molduras em duas cenas do mesmo mapa convivem; a mesma cena troca de moldura; e desligar mexe só na moldura escolhida', () => {
  const RAIZ = 'cena-porto'
  const elo = (moldura: string, sceneId: string | undefined, itens: string[] = []): MapaDaMoldura => ({
    chave: 'map_a',
    quadroId: 'q',
    molduraId: `shape:${moldura}`,
    moldura,
    itens,
    ...(sceneId === undefined ? {} : { sceneId }),
  })
  const naCena = (indice: IndiceDoPreparo, cena: string | null) => mapaDaMolduraNaCena(mapasDasMoldurasDe(indice), { chave: 'map_a', cena, raiz: RAIZ })?.moldura
  const donos = (indice: IndiceDoPreparo) => mapasDasMoldurasDe(indice).map((um) => um.moldura)

  const duas = comMapaDaMoldura(comMapaDaMoldura(INDICE, elo('Porto', '', ['capitã', 'faca']), 's1', RAIZ), elo('Farol', 'cena-farol', ['capitã', 'faca']), 's1', RAIZ)
  expect(donos(duas)).toEqual(['Porto', 'Farol'])
  // '' e o id da primeira cena são a mesma cena; a cena de ninguém não mostra a moldura de outra.
  expect([naCena(duas, null), naCena(duas, RAIZ), naCena(duas, 'cena-farol'), naCena(duas, 'cena-gruta')]).toEqual(['Porto', 'Porto', 'Farol', undefined])
  expect(donoDaCena(mapasDasMoldurasDe(duas), 'map_a', RAIZ, RAIZ, elo('Cais', undefined))?.moldura).toBe('Porto')
  expect(donoDaCena(mapasDasMoldurasDe(duas), 'map_a', RAIZ, RAIZ, elo('Porto', undefined))).toBeUndefined()
  expect(donoDaCena(mapasDasMoldurasDe(duas), 'map_a', 'cena-gruta', RAIZ, elo('Cais', undefined))).toBeUndefined()

  // A cena que já era de uma moldura passa para a outra, e a primeira fica sem mapa.
  const trocada = comMapaDaMoldura(duas, elo('Cais', RAIZ), null, RAIZ)
  expect(donos(trocada)).toEqual(['Farol', 'Cais'])

  // O elo de antes das cenas vale no mapa inteiro, menos na cena que já tem a sua moldura.
  const deAntes = comMapaDaMoldura(comMapaDaMoldura(INDICE, elo('Vila', undefined), null, RAIZ), elo('Farol', 'cena-farol'), null, RAIZ)
  expect([naCena(deAntes, null), naCena(deAntes, 'cena-gruta'), naCena(deAntes, 'cena-farol')]).toEqual(['Vila', 'Vila', 'Farol'])

  const semFaca = comAListaMudada(duas, { quadroId: 'q', molduraId: 'shape:Farol' }, { tirar: 'faca' })
  expect(mapasDasMoldurasDe(semFaca).map((um) => um.itens)).toEqual([['capitã', 'faca'], ['capitã']])
  const desligada = semMapaDaMoldura(duas, { quadroId: 'q', molduraId: 'shape:Porto' })
  expect(donos(desligada)).toEqual(['Farol'])
  expect(desligada.sessoesDosMapas).toEqual(duas.sessoesDosMapas)

  // As duas são de sessões diferentes: cada cena abre na da moldura dela, a cena de ninguém segue a do mapa, e a troca à mão numa não mexe na outra.
  const onde = (cena: string | null) => ({ chave: 'map_a', cena, raiz: RAIZ })
  const abre = (indice: IndiceDoPreparo) =>
    [null, RAIZ, 'cena-farol', 'cena-gruta'].map((cena) => sessaoGuardada({ sessoesDosMapas: sessoesDosMapasDe(indice), sessoesDasCenas: sessoesDasCenasDe(indice) }, onde(cena)))
  const deDuasSessoes = comMapaDaMoldura(comMapaDaMoldura(INDICE, elo('Porto', ''), 's1', RAIZ), elo('Farol', 'cena-farol'), 's2', RAIZ)
  expect(abre(deDuasSessoes)).toEqual(['s1', 's1', 's2', 's1'])
  expect(abre(comSessaoNaCena(deDuasSessoes, onde('cena-farol'), 's3'))).toEqual(['s1', 's1', 's3', 's1'])
  expect(abre(comSessaoNaCena(deDuasSessoes, onde(RAIZ), 's3'))).toEqual(['s3', 's3', 's2', 's3'])
  // Desligar não muda onde cada cena abre; e o mapa de uma moldura só abre inteiro na sessão dela.
  expect(abre(semMapaDaMoldura(deDuasSessoes, { quadroId: 'q', molduraId: 'shape:Farol' }))).toEqual(['s1', 's1', 's2', 's1'])
  expect(abre(comMapaDaMoldura({ ...INDICE, sessoesDosMapas: [{ chave: 'map_a', sessaoId: 's9' }] }, elo('Farol', 'cena-farol'), 's2', RAIZ))).toEqual(['s2', 's2', 's2', 's2'])
})

it('sai da lista o que está no mapa: o token, o lugar inteiro, o item no chão, na mochila e a ficha de jogador', () => {
  const vazio = createEmptyMap('map_a', 'Praia', 30, 20, 64)
  const token = (id: string, mais: Partial<Token>): Token => ({ id, characterId: null, name: id, x: 0, y: 0, size: 1, image: null, ...mais })
  const pino = (id: string, mais: Partial<Pin>): Pin => ({ id, x: 0, y: 0, kind: 'exclamacao', description: '', image: null, ...mais })
  const fonte = (verbeteId: string, secaoId: string) => ({ verbeteId, formaId: 'f', secaoId, verbete: '', secao: '' })
  const cheio: MapData = {
    ...vazio,
    tokens: [token('t1', { nomeDoVerbete: 'capitã' }), token('t2', { characterId: 'ficha-da-ana' }), token('t3', { name: 'Vigia da Ponte ' })],
    pins: [pino('p1', { fonte: fonte('farol', '*') }), pino('p2', { fonte: fonte('caverna', 's1') }), pino('p3', { item: { itemId: 'i', nome: 'Faca', doVerbete: { verbeteId: 'faca' } } as Pin['item'] })], // só o que a lista lê do item
  }
  const posto = jaNoMapa([cheio], [{ mochila: [{ doVerbete: { verbeteId: 'luneta' } }] }])
  const sai = (id: string, fichas: string[] = []) => estaPosto({ id, tipo: 'personagem', titulo: id, liga: { fichas: fichas.map((personagemId) => ({ pastaId: 'pasta', personagemId })), cenas: [] } }, posto)
  expect(['capitã', 'farol', 'faca', 'luneta'].map((id) => sai(id))).toEqual([true, true, true, true])
  expect(sai('ana', ['ficha-da-ana'])).toBe(true)
  // O boneco posto à mão, sem elo com o verbete, conta pelo nome; o que já é de um verbete não vale por outro de mesmo nome.
  expect(sai('vigia da ponte')).toBe(true)
  expect(sai('t1')).toBe(false)
  expect(estaPosto({ id: 'ponte', tipo: 'lugar', titulo: 'Vigia da Ponte' }, posto)).toBe(false)
  // Uma seção solta do lugar não é o lugar posto; e desfazer (o mapa vazio) devolve tudo.
  expect(sai('caverna')).toBe(false)
  expect(estaPosto({ id: 'capitã', tipo: 'personagem', titulo: 'capitã' }, jaNoMapa([vazio]))).toBe(false)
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
