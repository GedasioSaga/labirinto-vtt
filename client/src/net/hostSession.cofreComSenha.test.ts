import { expect, it } from 'vitest'
import { senhaTravada } from '../lib/fechaduras/fechadura'
import type { Fechadura } from '../lib/fechaduras/tipos'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, PinItem, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { mapaComObjetoAberto } from './objetoNoHost'
import { mapaComPuzzle } from './puzzleNoHost'

/**
 * O COFRE COM SENHA NO HOST (23/12/2026). Diego e Nina encostam no cofre. Antes de acertar, nada do que há dentro, nem
 * quantas coisas são, nem a senha (ou a combinação do disco) sai para ninguém; pedir o conteúdo sem a senha não abre; o
 * freio é o da porta. Acertou, só Diego recebe, e Nina só vê o cofre aberto.
 */

const GRID = 40
const RUBI: PinItem = { nome: 'Rubi do capitão', itemId: 'item_rubi', categoria: 'Joia' }
const SENHA: Fechadura = { tipo: 'senha', dificuldade: 'normal', senha: 'Corvo7', dica: 'O nome da ave e os dias da semana', travaApos: 2 }
const DISCO: Fechadura = { tipo: 'cofre', dificuldade: 'normal', combinacao: [31, 7, 22], dica: 'O ano, o mês e o dia' }
/** O que nunca pode aparecer antes de acertar: o item, a conta das coisas, a senha e os números do disco. */
const SEGREDOS = [/rubi/i, /item_/i, /corvo/i, /31,7,22/, /combinacao/, /conteudo/, /"itens"/, /moedas"/, /documentos/, /travaApos|erros/]

const ficha = (id: string, y: number): Token => ({ id, characterId: null, name: id, x: 180, y, size: 1, image: null })
const cofre = (fechadura: Fechadura): Prop => ({
  id: 'cofre-1', src: '', x: 220, y: 180, width: 40, height: 40, linkedMapPath: null, mobilia: 'cofre',
  conteudo: { itens: [{ item: RUBI, quantidade: 3 }], moedas: 517, armadilha: null, documentos: ['doc_a'], fechadura },
})

function mesa(fechadura: Fechadura) {
  let n = 0
  let agora = 1000
  const s = createHostSession({ code: 'AB12CD', visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  let map: MapData = { ...createEmptyMap('mapa', 'Escritório', 1000, 1000, GRID), props: [cofre(fechadura)], tokens: [ficha('diego', 200), ficha('nina', 160)] }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Escritório', map }, background: [] })
  for (const [c, nome] of [['c1', 'diego'], ['c2', 'nina']] as const) {
    const entrou = s.handleMessage(c, { type: 'join', code: 'AB12CD', name: nome }, mundo()).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, nome)
  }
  /** Tudo o que saiu para os jogadores, na ordem. */
  const fio: string[] = []
  const anotar = (r: HostResult): HostResult => {
    fio.push(...r.outbound.map((o) => `${o.clientId} ${JSON.stringify(o.msg)}`))
    if (r.applyPuzzle !== undefined) map = mapaComPuzzle(map, r.applyPuzzle)
    if (r.applyObjetoAberto !== undefined) map = mapaComObjetoAberto(map, r.applyObjetoAberto)
    return r
  }
  const vista = () => anotar(s.broadcast(mundo()))
  /** Uma tentativa por vez, com a pausa de quem digita. */
  const mandar = (c: string, msg: Parameters<typeof s.handleMessage>[1], pausaMs = 2000) => {
    agora += pausaMs
    const r = anotar(s.handleMessage(c, msg, mundo()))
    return { r, msg: r.outbound.find((o) => o.clientId === c)?.msg }
  }
  const abrir = (c = 'c1') => {
    const { msg } = mandar(c, { type: 'objeto.abrir', propId: 'cofre-1' })
    if (msg?.type !== 'objeto.jogo') throw new Error(`esperava objeto.jogo, veio ${JSON.stringify(msg)}`)
    return msg
  }
  vista()
  return { fio, vista, mandar, abrir, fechaduraNoMapa: () => map.props[0]?.conteudo?.fechadura }
}

it('o conteúdo, a conta e a senha só saem depois de acertar; sem a senha não abre, e o erro trava como na porta', () => {
  for (const [fechadura, errada, certa, trancado] of [
    [SENHA, 'gaivota', 'corvo7', { tipo: 'senha', dificuldade: 'normal', dica: SENHA.dica }],
    [DISCO, '31-7-21', '31-7-22', { tipo: 'cofre', dificuldade: 'normal', dica: DISCO.dica, quantos: 3 }],
  ] as const) {
    const m = mesa(fechadura)
    const jogo = m.abrir()
    expect(jogo).toMatchObject({ jogo: 'cofre', trancado })
    const tentar = (senha?: string, pausaMs?: number) => m.mandar('c1', { type: 'objeto.venceu', sessao: jogo.sessao, propId: 'cofre-1', ...(senha === undefined ? {} : { senha }) }, pausaMs)
    // A tela que diz "venci" sem a senha não abre nada, nem conta como erro.
    expect(tentar().msg).toMatchObject({ type: 'objeto.recusado' })
    const erro = tentar(errada)
    expect(erro.msg).toMatchObject({ type: 'objeto.recusado', motivo: 'senha_errada' })
    expect(erro.r.applyPuzzle?.aviso?.titulo).toMatch(/^diego errou a (senha|combinação)$/)
    expect(m.fechaduraNoMapa()?.erros).toBe(1)
    // Em rajada, a segunda nem é conferida.
    tentar(certa, 10)
    expect(m.fechaduraNoMapa()?.erros).toBe(1)
    m.vista()
    for (const segredo of SEGREDOS) expect(m.fio.join('\n'), String(segredo)).not.toMatch(segredo)

    const { r, msg } = tentar(certa)
    expect(msg).toMatchObject({ type: 'objeto.desfecho', desfecho: { itens: [{ nome: 'Rubi do capitão', quantidade: 3 }], moedas: 517 } })
    expect(r.applyObjetoAberto?.registro.titulo).toBe('diego abriu o Cofre')
    m.vista()
    const nina = m.fio.filter((linha) => linha.startsWith('c2 ')).join('\n')
    expect(nina).toContain('"abrivel":"aberto"')
    for (const segredo of SEGREDOS) expect(nina, String(segredo)).not.toMatch(segredo)
    expect(m.mandar('c2', { type: 'objeto.abrir', propId: 'cofre-1' }).msg).toMatchObject({ type: 'objeto.recusado', motivo: 'aberto' })
  }

  // O freio da porta: no segundo erro trava, e nem a certa abre até o mestre destravar.
  const travada = mesa(SENHA)
  const { sessao } = travada.abrir()
  const tentar = (senha: string) => travada.mandar('c1', { type: 'objeto.venceu', sessao, propId: 'cofre-1', senha }).msg
  tentar('a')
  expect(tentar('b')).toMatchObject({ motivo: 'senha_errada', texto: expect.stringMatching(/travou/i) })
  const noMapa = travada.fechaduraNoMapa()
  expect(noMapa !== undefined && senhaTravada(noMapa)).toBe(true)
  expect(tentar('Corvo7')).toMatchObject({ type: 'objeto.recusado', motivo: 'trancado' })
  expect(travada.mandar('c2', { type: 'objeto.abrir', propId: 'cofre-1' }).msg).toMatchObject({ type: 'objeto.recusado', motivo: 'trancado' })
})
