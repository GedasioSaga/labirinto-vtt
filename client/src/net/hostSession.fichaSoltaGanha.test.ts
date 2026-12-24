import { expect, it } from 'vitest'
import { armadilhaPadrao } from '../lib/conteudoDoObjeto'
import { novoDesafio } from '../lib/desafios'
import { createEmptyMap } from '../lib/mapFactory'
import { deserializeMap, serializeMap } from '../lib/mapFile'
import type { Desafio, MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { mapaComObjetoAberto } from './objetoNoHost'
import { mapaComPuzzle } from './puzzleNoHost'

/** A FICHA SEM PERSONAGEM GANHA DE VERDADE (24/12/2026): o cartão só diz o que aconteceu, e o que ele diz está no mapa. */
function puzzleDeUmBotao(): Desafio {
  const novo = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 200, y: 200 })
  if (novo.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const { puzzle } = novo.minigame
  return { ...novo, minigame: { ...novo.minigame, puzzle: { ...puzzle, encaixes: [], troca: null, futuro: { tipo: 'combinacao', forma: 'botoes', rotulos: ['I', 'II'], resposta: [0] }, desfecho: { ...puzzle.desfecho, itens: [], moedas: 15 } } } }
}

it('as moedas do baú e do puzzle entram na bolsa do token; a picada sem vida para tirar não diz que tirou', () => {
  let n = 0
  let agora = 1000
  const s = createHostSession({ code: 'AB12CD', visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const lia: Token = { id: 'lia', characterId: null, name: 'Lia', x: 180, y: 200, size: 1, image: null, moedas: 5 }
  const bau: Prop = {
    id: 'bau-1', src: '', x: 220, y: 180, width: 40, height: 40, linkedMapPath: null, mobilia: 'bau',
    conteudo: { itens: [{ item: { nome: 'Corda' }, quantidade: 2 }], moedas: 20, armadilha: armadilhaPadrao('cobra') },
  }
  let map: MapData = { ...createEmptyMap('mapa', 'Porão', 1000, 1000, 40), props: [bau], tokens: [lia], desafios: [puzzleDeUmBotao()] }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Porão', map }, background: [] })
  const anotar = (r: HostResult): HostResult => {
    if (r.applyPuzzle !== undefined) map = mapaComPuzzle(map, r.applyPuzzle)
    if (r.applyObjetoAberto !== undefined) map = mapaComObjetoAberto(map, r.applyObjetoAberto)
    return r
  }
  const mandar = (msg: Parameters<typeof s.handleMessage>[1]) => {
    agora += 2000
    return anotar(s.handleMessage('c1', msg, mundo())).outbound.map((o) => o.msg)
  }
  const bolsa = () => map.tokens[0]?.moedas
  const entrou = s.handleMessage('c1', { type: 'join', code: 'AB12CD', name: 'Lia' }, mundo()).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'lia')
  anotar(s.broadcast(mundo()))

  const [jogo] = mandar({ type: 'objeto.abrir', propId: 'bau-1' })
  if (jogo?.type !== 'objeto.jogo') throw new Error('esperava objeto.jogo')
  const venceu = mandar({ type: 'objeto.venceu', sessao: jogo.sessao, propId: 'bau-1' })
  expect(venceu).toContainEqual(expect.objectContaining({ type: 'objeto.desfecho', desfecho: expect.objectContaining({ moedas: 20, dano: 0, efeito: 'Envenenado' }) }))
  expect(bolsa()).toBe(25)
  expect(map.tokens[0]?.mochila?.map((vaga) => vaga.nome)).toEqual(['Corda', 'Corda'])

  const [tela] = mandar({ type: 'puzzle.entrar', desafioId: 'd1' })
  if (tela?.type !== 'puzzle.vista') throw new Error('esperava puzzle.vista')
  const resolveu = mandar({ type: 'puzzle.acao', desafioId: 'd1', rev: tela.vista.rev, acao: { tipo: 'apertar', botao: 0 } })
  expect(resolveu).toContainEqual(expect.objectContaining({ type: 'puzzle.resolvido', premio: expect.objectContaining({ moedas: 15 }) }))
  expect(bolsa()).toBe(40)
  // O que ela ganhou vai ao arquivo do mapa com a mochila.
  expect(deserializeMap(serializeMap(map)).tokens[0]).toMatchObject({ moedas: 40, mochila: [{ nome: 'Corda' }, { nome: 'Corda' }] })
})
