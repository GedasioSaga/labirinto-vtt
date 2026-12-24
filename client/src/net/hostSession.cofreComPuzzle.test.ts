import { expect, it } from 'vitest'
import { novoDesafio } from '../lib/desafios'
import type { Fechadura } from '../lib/fechaduras/tipos'
import { createEmptyMap } from '../lib/mapFactory'
import { progressoInicial } from '../puzzles/motor'
import type { Desafio, MapData, PinItem, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { mapaComObjetoAberto } from './objetoNoHost'
import { mapaComPuzzle } from './puzzleNoHost'

/**
 * O PUZZLE É A TRANCA DO COFRE (23/12/2026), conferido no mestre: sem resolver, nem o pedido forjado abre; resolvido, o
 * prêmio do puzzle e o que há dentro saem, cada um na sua hora; zerado, tranca de novo. E a senha certa só abre com a ficha
 * encostada e solta naquela hora, mesmo com a tela já aberta.
 */

const GRID = 40
const RUBI: PinItem = { nome: 'Rubi do capitão', itemId: 'item_rubi', categoria: 'Joia' }
const CHAVE: PinItem = { nome: 'Chave de latão', itemId: 'item_chave', categoria: 'Chave' }
const SENHA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: 'Corvo7', travaApos: 2 }

function puzzleDeUmBotao(): Desafio {
  const novo = novoDesafio('d1', 'puzzle', { tipo: 'objeto', propId: 'cofre-1' })
  if (novo.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const { puzzle } = novo.minigame
  const futuro = { tipo: 'combinacao', forma: 'botoes', rotulos: ['I', 'II'], resposta: [0] } as const
  return {
    ...novo,
    minigame: { ...novo.minigame, puzzle: { ...puzzle, encaixes: [], troca: null, futuro: { ...futuro, rotulos: [...futuro.rotulos], resposta: [...futuro.resposta] }, desfecho: { ...puzzle.desfecho, itens: [{ item: CHAVE, quantidade: 1 }] } } },
  }
}

function mesa(fechadura: Fechadura | undefined, desafios: Desafio[]) {
  let n = 0
  let agora = 1000
  const s = createHostSession({ code: 'AB12CD', visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const diego: Token = { id: 'diego', characterId: null, name: 'diego', x: 180, y: 200, size: 1, image: null }
  const cofre: Prop = {
    id: 'cofre-1', src: '', x: 220, y: 180, width: 40, height: 40, linkedMapPath: null, mobilia: 'cofre',
    conteudo: { itens: [{ item: RUBI, quantidade: 1 }], moedas: 0, armadilha: null, ...(fechadura === undefined ? {} : { fechadura }) },
  }
  let map: MapData = { ...createEmptyMap('mapa', 'Escritório', 1000, 1000, GRID), props: [cofre], tokens: [diego], desafios }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Escritório', map }, background: [] })
  const anotar = (r: HostResult): HostResult => {
    if (r.applyPuzzle !== undefined) map = mapaComPuzzle(map, r.applyPuzzle)
    if (r.applyObjetoAberto !== undefined) map = mapaComObjetoAberto(map, r.applyObjetoAberto)
    return r
  }
  const entrou = s.handleMessage('c1', { type: 'join', code: 'AB12CD', name: 'diego' }, mundo()).outbound[0]?.msg
  if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
  s.assignToken(entrou.playerId, 'diego')
  const vista = () => JSON.stringify(anotar(s.broadcast(mundo())).outbound.map((o) => o.msg))
  const mandar = (msg: Parameters<typeof s.handleMessage>[1]) => {
    agora += 2000
    return anotar(s.handleMessage('c1', msg, mundo())).outbound.map((o) => o.msg)
  }
  const primeira = vista()
  return { primeira, vista, mandar, mudar: (como: (m: MapData) => MapData) => void (map = como(map)), cofre: () => map.props[0]?.conteudo }
}

it('com puzzle preso o cofre só abre depois de resolvido; e a senha certa não abre de longe nem com a ficha parada', () => {
  const m = mesa(undefined, [puzzleDeUmBotao()])
  const abrir = () => m.mandar({ type: 'objeto.abrir', propId: 'cofre-1' })
  expect(m.primeira).toContain('"mobilia":"cofre"')
  expect(m.primeira).not.toContain('"abrivel"')
  expect(abrir()).toEqual([expect.objectContaining({ type: 'objeto.recusado', motivo: 'indisponivel' })])

  // Resolver dá o prêmio do puzzle, e só então o cofre se abre: o toque no selo, que está em cima dele, já o abre.
  const [entrou] = m.mandar({ type: 'puzzle.entrar', desafioId: 'd1' })
  if (entrou?.type !== 'puzzle.vista') throw new Error('esperava puzzle.vista')
  const resolveu = m.mandar({ type: 'puzzle.acao', desafioId: 'd1', rev: entrou.vista.rev, acao: { tipo: 'apertar', botao: 0 } })
  expect(resolveu).toContainEqual(expect.objectContaining({ type: 'puzzle.resolvido', premio: expect.objectContaining({ itens: [expect.objectContaining({ nome: 'Chave de latão' })] }) }))
  expect(m.cofre()?.aberto).toBeUndefined()
  expect(m.vista()).toContain('"abrivel":"fechado"')
  const [jogo] = m.mandar({ type: 'puzzle.entrar', desafioId: 'd1' })
  if (jogo?.type !== 'objeto.jogo') throw new Error(`esperava objeto.jogo, veio ${JSON.stringify(jogo)}`)

  // Zerado com a tela aberta, tranca de novo: a vitória que chega depois não vale.
  const venceu = () => m.mandar({ type: 'objeto.venceu', sessao: jogo.sessao, propId: 'cofre-1' })
  const comProgresso = (feito: boolean) => m.mudar((map) => ({ ...map, desafios: map.desafios?.map((d) => ({ ...d, progressoDoPuzzle: { ...progressoInicial({ encaixes: [] }), resolvido: feito ? { por: 'diego', em: 1 } : null } })) }))
  comProgresso(false)
  expect(venceu()).toEqual([expect.objectContaining({ type: 'objeto.recusado' })])
  expect(m.cofre()?.aberto).toBeUndefined()
  comProgresso(true)
  expect(venceu()).toEqual([expect.objectContaining({ type: 'objeto.desfecho', desfecho: expect.objectContaining({ itens: [expect.objectContaining({ nome: 'Rubi do capitão' })] }) })])

  // A senha certa, com a tela já aberta: de longe e parada não abre nem conta erro; de volta e solta, abre.
  const c = mesa(SENHA, [])
  const [tela] = c.mandar({ type: 'objeto.abrir', propId: 'cofre-1' })
  if (tela?.type !== 'objeto.jogo') throw new Error('esperava objeto.jogo')
  const digitar = () => c.mandar({ type: 'objeto.venceu', sessao: tela.sessao, propId: 'cofre-1', senha: 'corvo7' })
  const ficha = (muda: Partial<Token>) => c.mudar((map) => ({ ...map, tokens: map.tokens.map((t) => ({ ...t, ...muda })) }))
  ficha({ x: 500 })
  expect(digitar()).toEqual([expect.objectContaining({ type: 'objeto.recusado', motivo: 'longe' })])
  ficha({ x: 180, congelado: true })
  expect(digitar()).toEqual([expect.objectContaining({ type: 'objeto.recusado', motivo: 'congelado' })])
  expect(c.cofre()).toMatchObject({ fechadura: SENHA })
  ficha({ congelado: undefined })
  expect(digitar()).toEqual([expect.objectContaining({ type: 'objeto.desfecho' })])
})
