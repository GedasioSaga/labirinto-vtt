import { describe, expect, it } from 'vitest'
import { novoDesafio } from '../lib/desafios'
import { createEmptyMap } from '../lib/mapFactory'
import { aFalsa, balancaNoProgresso, balancaPadrao, comAPronta, PRONTAS_DA_BALANCA } from '../puzzles/balanca/balanca'
import type { AcaoNoPuzzle, BalancaDoPuzzle, BalancaNaVista, VistaDoPuzzle } from '../puzzles/tipos'
import type { Desafio, MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { lerVistaDoPuzzle } from './protocoloDoPuzzle'
import { mapaComPuzzle } from './puzzleNoHost'

/**
 * A BALANÇA no fio (25/12/2026). O SEGREDO: qual é a falsa, a semente e o peso
 * da carga nunca saem do mestre; o jogador só lê o que a balança mostrou.
 */
const NOMES = ['Ana', 'Bia'] as const
type Nome = (typeof NOMES)[number]

function mesa(id: string, muda: Partial<BalancaDoPuzzle> = {}) {
  let n = 0
  let agora = 1000
  const s = createHostSession({ code: 'AB12CD', visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const pronta = PRONTAS_DA_BALANCA.find((p) => p.id === id)
  if (pronta === undefined) throw new Error('sem a pronta')
  const balanca: BalancaDoPuzzle = { ...comAPronta(balancaPadrao(), pronta), ...muda }
  const base = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 200, y: 200 })
  if (base.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const desafio: Desafio = { ...base, minigame: { ...base.minigame, puzzle: { ...base.minigame.puzzle, encaixes: [], troca: null, futuro: balanca } } }
  const fichas = NOMES.map((nome, i): Token => ({ id: `t-${nome}`, characterId: null, name: nome, x: 180 + i * 40, y: 200, size: 1, image: null }))
  let map: MapData = { ...createEmptyMap('mapa', 'Feira', 1000, 1000, 40), tokens: fichas, desafios: [desafio] }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Feira', map }, background: [] })
  const fio = new Map<string, string[]>()
  const vistas = new Map<string, VistaDoPuzzle>()
  const anotar = (r: HostResult): HostResult => {
    for (const { clientId, msg } of r.outbound) {
      fio.set(clientId, [...(fio.get(clientId) ?? []), JSON.stringify(msg)])
      if (msg.type !== 'puzzle.vista') continue
      const lida = lerVistaDoPuzzle(JSON.parse(JSON.stringify(msg.vista)))
      if (lida === null) throw new Error('a página não leu a vista')
      vistas.set(clientId, lida)
    }
    if (r.applyPuzzle !== undefined) {
      map = mapaComPuzzle(map, r.applyPuzzle)
      anotar(s.broadcast(mundo()))
    }
    return r
  }
  const mandar = (nome: Nome, msg: Parameters<typeof s.handleMessage>[1]): HostResult => {
    agora += 2000
    return anotar(s.handleMessage(nome, msg, mundo()))
  }
  for (const nome of NOMES) {
    const entrou = mandar(nome, { type: 'join', code: 'AB12CD', name: nome }).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    s.assignToken(entrou.playerId, `t-${nome}`)
    anotar(s.broadcast(mundo()))
    mandar(nome, { type: 'puzzle.entrar', desafioId: 'd1' })
  }
  const vista = (nome: Nome): BalancaNaVista => {
    const daPagina = vistas.get(nome)?.balanca
    if (daPagina === undefined) throw new Error(`${nome} não recebeu a balança`)
    return daPagina
  }
  const agir = (nome: Nome, acao: AcaoNoPuzzle, rev?: number): HostResult => mandar(nome, { type: 'puzzle.acao', desafioId: 'd1', rev: rev ?? vistas.get(nome)?.rev ?? 0, acao })
  const progresso = () => map.desafios?.[0]?.progressoDoPuzzle
  const falsa = (): number => aFalsa(balanca, balancaNoProgresso({ balanca: progresso()?.balanca }, balanca).trocas).peca
  return { agir, vista, progresso, falsa, tudoQueChegou: (nome: Nome): string => (fio.get(nome) ?? []).filter((texto) => texto.includes('puzzle.')).join(' ') }
}

describe('Balança, no fio', () => {
  it('achar a falsa: as duas pesam juntas, a errada recomeça, e nada diz qual é a falsa', () => {
    const m = mesa('seis')
    for (const peca of [0, 1, 2]) m.agir('Ana', { tipo: 'prato', peca, lugar: 'esquerda' })
    // O prato vale sobre o que o host tem agora: a tela velha da Bia também põe.
    for (const peca of [3, 4, 5]) m.agir('Bia', { tipo: 'prato', peca, lugar: 'direita' }, 0)
    m.agir('Bia', { tipo: 'pesar' })
    expect(m.vista('Ana')).toMatchObject({ solta: true, feitas: 1, limite: 2, diferenca: 'pesada', ultima: { fez: 'pesou', por: 'Bia' } })
    expect(m.vista('Ana').desce).toBe(m.falsa() < 3 ? -2 : 2)
    expect(m.vista('Ana').notas).toEqual(m.vista('Bia').notas)

    const antes = m.falsa()
    m.agir('Ana', { tipo: 'prato', peca: (antes + 1) % 6, lugar: 'apontada' })
    m.agir('Ana', { tipo: 'acusar' })
    expect(m.progresso()).toMatchObject({ erros: 1, balanca: { trocas: 1, feitas: 0 } })
    expect(m.vista('Bia')).toMatchObject({ feitas: 0, notas: [], ultima: { fez: 'apontouErrada', por: 'Ana' } })
    m.agir('Bia', { tipo: 'prato', peca: m.falsa(), lugar: 'apontada' })
    // Com a tela de antes, "é esta" pode ser outra: recusa sem castigo.
    expect(m.agir('Ana', { tipo: 'acusar' }, 0).outbound[0]?.msg).toMatchObject({ type: 'puzzle.recusado', motivo: 'velho' })
    m.agir('Ana', { tipo: 'acusar' })
    expect(m.progresso()).toMatchObject({ resolvido: { por: expect.any(String) }, erros: 1 })
    for (const nome of NOMES) {
      const tudo = m.tudoQueChegou(nome)
      for (const segredo of ['semente', '"falsa":', 'trocas', 'pesaMais', 'trocaNoErro']) expect(tudo).not.toContain(segredo)
      expect(tudo).toContain('puzzle.resolvido')
    }
  })

  it('equilibrar: o peso da carga só sai do mestre quando os pratos igualam, e acabar as pesagens castiga', () => {
    const m = mesa('feira', { limite: 2 })
    m.agir('Ana', { tipo: 'prato', peca: 0, lugar: 'direita' })
    m.agir('Ana', { tipo: 'pesar' })
    expect(m.vista('Bia')).toMatchObject({ desce: -3, feitas: 1 })
    expect(m.agir('Bia', { tipo: 'pesar' }).outbound[0]?.msg).toMatchObject({ type: 'puzzle.recusado', motivo: 'ja_pesou' })
    expect(m.agir('Bia', { tipo: 'prato', peca: 1, lugar: 'esquerda' }).outbound[0]?.msg).toMatchObject({ type: 'puzzle.recusado', motivo: 'mudou' })
    m.agir('Bia', { tipo: 'prato', peca: 5, lugar: 'direita' })
    m.agir('Bia', { tipo: 'pesar' })
    expect(m.progresso()).toMatchObject({ erros: 1, balanca: { feitas: 0, notas: [] } })
    // 1 + 16 + 7 = 24.
    m.agir('Bia', { tipo: 'prato', peca: 3, lugar: 'direita' })
    for (const nome of NOMES) expect(m.tudoQueChegou(nome)).not.toContain('"carga"')
    m.agir('Ana', { tipo: 'pesar' })
    expect(m.progresso()).toMatchObject({ resolvido: { por: expect.any(String) } })
    expect(m.vista('Ana')).toMatchObject({ desce: 0, solta: true, carga: 24, ultima: { fez: 'igualou' } })
    for (const nome of NOMES) expect(m.tudoQueChegou(nome)).not.toContain('semente')
  })
})
