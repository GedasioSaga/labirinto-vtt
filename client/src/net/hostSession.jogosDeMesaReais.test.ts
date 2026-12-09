/**
 * JOGOS DE MESA com os motores de verdade, pelo caminho do host (fatia F8 de
 * docs/design/jogos-de-mesa/PLANO.md): a sessão sem catálogo injetado usa o
 * catálogo do app. Xadrez: lance legal pelo índice vale, índice fora da lista
 * morre calado. Damas: a captura obrigatória é o único lance. Dominó a 4:
 * nenhuma mensagem de lugar traz peça de outro, e quem assiste não vê mão.
 */
import { describe, expect, it } from 'vitest'
import type { LanceDamas, LanceXadrez, PecaDomino, VisaoDamas, VisaoDomino, VisaoXadrez } from '../lib/jogosDeMesa/index'
import { createEmptyMap } from '../lib/mapFactory'
import type { MapData, Prop, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { JogoDeMesaEstadoMessage } from './protocoloDoJogoDeMesa'

const CODE = 'AB12CD'
const GRID = 40
const MESA: Prop = { id: 'mesa-1', src: '', x: 220, y: 180, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' }

/** Quem desafia (o primeiro nome) fica encostado na mesa; os outros, longe, na mesma cena. */
function sala(nomes: readonly string[]) {
  let n = 0
  const tokens: Token[] = nomes.map((nome, i) => ({ id: `t-${nome}`, characterId: null, name: nome, x: i === 0 ? 180 : 500 + i * 60, y: i === 0 ? 200 : 600, size: 1, image: null }))
  const map: MapData = { ...createEmptyMap('taverna', 'Taverna', 1000, 1000, GRID), props: [MESA], tokens }
  const world: HostWorld = { open: { sceneId: 's-taverna', name: 'Taverna', map }, background: [] }
  const s = createHostSession({ code: CODE, visionRadius: 900, now: () => 0, randomId: () => `id-${(n += 1)}` })
  for (const nome of nomes) {
    const welcome = s.handleMessage(`c-${nome}`, { type: 'join', code: CODE, name: nome }, world).outbound[0]?.msg
    if (welcome?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(welcome.playerId, `t-${nome}`)
  }
  s.broadcast(world)
  return (nome: string, msg: Record<string, unknown>): HostResult => s.handleMessage(`c-${nome}`, msg, world)
}

const para = (r: HostResult, nome: string) => r.outbound.filter((o) => o.clientId === `c-${nome}`).map((o) => o.msg)

function estadoDe(r: HostResult, nome: string): JogoDeMesaEstadoMessage {
  const msg = para(r, nome).find((m) => m.type === 'jogoDeMesa.estado')
  if (msg?.type !== 'jogoDeMesa.estado') throw new Error(`${nome} devia receber o estado`)
  return msg
}

/** O primeiro desafia os outros na ordem dada, e todos aceitam: a partida e o resultado do último aceite. */
function comecar(de: ReturnType<typeof sala>, jogo: string, nomes: readonly string[]): { partida: string; inicio: HostResult } {
  const [quem = '', ...outros] = nomes
  const oferta = para(de(quem, { type: 'jogoDeMesa.abrir', propId: MESA.id }), quem)[0]
  if (oferta?.type !== 'jogoDeMesa.mesa') throw new Error('a mesa devia abrir')
  const convidados = outros.map((nome) => oferta.convidaveis.find((c) => c.nome === nome)?.ref ?? '')
  const convite = para(de(quem, { type: 'jogoDeMesa.desafiar', propId: MESA.id, jogo, convidados, reqId: 'r1' }), quem)[0]
  if (convite?.type !== 'jogoDeMesa.convite') throw new Error(`o desafio de ${jogo} devia sair`)
  const aceites = outros.map((nome) => de(nome, { type: 'jogoDeMesa.responder', convite: convite.convite, aceito: true }))
  return { partida: convite.convite, inicio: aceites[aceites.length - 1] ?? { outbound: [] } }
}

describe('jogos de mesa com os motores de verdade', () => {
  it('xadrez: índice fora da lista morre calado; e2-e4 pelo índice vale e o outro lado vê o peão em e4', () => {
    const de = sala(['Ana', 'Bruno'])
    const { partida, inicio } = comecar(de, 'xadrez', ['Ana', 'Bruno'])
    const lances = estadoDe(inicio, 'Ana').lances as LanceXadrez[]
    expect(lances).toHaveLength(20)
    expect(de('Ana', { type: 'jogoDeMesa.lance', partida, versao: 0, indice: lances.length }).outbound).toEqual([])
    const e4 = lances.findIndex((l) => l.de === 'e2' && l.para === 'e4')
    const doBruno = estadoDe(de('Ana', { type: 'jogoDeMesa.lance', partida, versao: 0, indice: e4 }), 'Bruno')
    expect(doBruno).toMatchObject({ versao: 1, vez: 1, lugar: 1 })
    const casas = (doBruno.visao as VisaoXadrez).casas
    expect(casas[28]).toBe('P')
    expect(casas[12]).toBeNull()
  })

  it('damas: depois de c3-d4 e f6-e5, a captura d4xf6 é o único lance, e a peça capturada sai', () => {
    const de = sala(['Ana', 'Bruno'])
    const comeco = comecar(de, 'damas', ['Ana', 'Bruno'])
    let ultimo = comeco.inicio
    const jogar = (nome: string, caminho: string[]) => {
      const estado = estadoDe(ultimo, nome)
      const indice = (estado.lances as LanceDamas[]).findIndex((l) => l.caminho.join() === caminho.join())
      ultimo = de(nome, { type: 'jogoDeMesa.lance', partida: comeco.partida, versao: estado.versao, indice })
    }
    jogar('Ana', ['c3', 'd4'])
    jogar('Bruno', ['f6', 'e5'])
    const daAna = estadoDe(ultimo, 'Ana')
    expect(daAna.lances).toHaveLength(1)
    expect(daAna.lances).toMatchObject([{ caminho: ['d4', 'f6'] }])
    expect(daAna.visao).toMatchObject({ capturaObrigatoria: true })
    jogar('Ana', ['d4', 'f6'])
    const casas = (estadoDe(ultimo, 'Bruno').visao as VisaoDamas).casas
    expect(casas[36]).toBeNull()
    expect(casas[45]).toBe('c')
  })

  it('dominó a 4: a mensagem de cada lugar só traz a mão dele, e quem assiste recebe a visão sem mão', () => {
    const lugares = ['Ana', 'Bruno', 'Caio', 'Duda']
    const de = sala([...lugares, 'Eva'])
    const { partida, inicio } = comecar(de, 'domino', lugares)
    const estados = lugares.map((nome) => estadoDe(inicio, nome))
    const maos = estados.map((e) => (e.visao as VisaoDomino).minhaMao ?? [])
    // 4 mãos de 7 são as 28 peças: o monte está vazio, e nenhuma peça se repete entre as mãos.
    expect(new Set(maos.flat().map((p) => p.join())).size).toBe(28)
    const abertura = JSON.stringify((estados[0]?.visao as VisaoDomino).abertura)
    const textoDe = (pecas: readonly PecaDomino[]) => pecas.map((p) => JSON.stringify(p)).filter((p) => p !== abertura)
    estados.forEach((estado, i) => {
      const texto = JSON.stringify(estado)
      for (const peca of textoDe(maos.filter((_, j) => j !== i).flat())) expect(texto).not.toContain(peca)
    })
    const assistindo = estadoDe(de('Eva', { type: 'jogoDeMesa.assistir', propId: MESA.id }), 'Eva')
    expect(assistindo).toMatchObject({ partida, lugar: null, visao: { minhaMao: null, monte: 0 } })
    for (const peca of textoDe(maos.flat())) expect(JSON.stringify(assistindo)).not.toContain(peca)
  })
})
