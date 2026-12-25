import { describe, expect, it } from 'vitest'
import { novoDesafio } from '../lib/desafios'
import { createEmptyMap } from '../lib/mapFactory'
import { certasDaEtapa, NOME_DA_COR, olharesNoProgresso, olharesPadrao } from '../puzzles/olhares/olhares'
import type { AcaoNoPuzzle, OlharesDoPuzzle, OlharesNaVista, VistaDoPuzzle } from '../puzzles/tipos'
import type { Desafio, MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { mapaComPuzzle } from './puzzleNoHost'
import { lerVistaDoPuzzle } from './protocoloDoPuzzle'

/**
 * CADA UM VÊ UMA PARTE no fio (24/12/2026). O SEGREDO: em todo pacote que sai,
 * a página de cada um recebe só o pedaço dela. Nunca o do outro, a semente, os
 * índices da resposta nem o arranjo do mestre, também depois de resolvido.
 */
const NOMES = ['Ana', 'Bia', 'Caio', 'Davi'] as const
type Nome = (typeof NOMES)[number]

function mesa(muda: Partial<OlharesDoPuzzle> = {}) {
  let n = 0
  let agora = 1000
  const s = createHostSession({ code: 'AB12CD', visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const olhares: OlharesDoPuzzle = { ...olharesPadrao(), ...muda }
  const base = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 200, y: 200 })
  if (base.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const desafio: Desafio = { ...base, minigame: { ...base.minigame, puzzle: { ...base.minigame.puzzle, encaixes: [], troca: null, futuro: olhares } } }
  const fichas = NOMES.map((nome, i): Token => ({ id: `t-${nome}`, characterId: null, name: nome, x: 180 + (i % 2) * 40, y: 180 + Math.floor(i / 2) * 40, size: 1, image: null }))
  let map: MapData = { ...createEmptyMap('mapa', 'Cripta', 1000, 1000, 40), tokens: fichas, desafios: [desafio] }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Cripta', map }, background: [] })
  /** Tudo o que já saiu para cada conexão, em texto. */
  const fio = new Map<string, string[]>()
  const vistas = new Map<string, VistaDoPuzzle>()
  const donos = new Map<Nome, string>()
  const conexoes = new Map<Nome, string>()
  const anotar = (r: HostResult): HostResult => {
    for (const { clientId, msg } of r.outbound) {
      fio.set(clientId, [...(fio.get(clientId) ?? []), JSON.stringify(msg)])
      if (msg.type !== 'puzzle.vista') continue
      // A página lê o que chegou pelo leitor dela: o que ele não entende não vale aqui.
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
  let conexao = 0
  const voltas = new Map<Nome, string>()
  /** Entra pela primeira vez, ou volta da queda com a senha de volta da página. */
  const entrar = (nome: Nome): void => {
    const clientId = `c${(conexao += 1)}`
    const entrou = anotar(s.handleMessage(clientId, { type: 'join', code: 'AB12CD', name: nome, ...(voltas.has(nome) ? { resume: voltas.get(nome) } : {}) }, mundo())).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    donos.set(nome, entrou.playerId)
    voltas.set(nome, entrou.resumeToken)
    conexoes.set(nome, clientId)
    s.assignToken(entrou.playerId, `t-${nome}`)
    anotar(s.broadcast(mundo()))
  }
  const mandar = (nome: Nome, msg: Parameters<typeof s.handleMessage>[1]): HostResult => {
    agora += 2000
    return anotar(s.handleMessage(conexoes.get(nome) ?? '', msg, mundo()))
  }
  const abrir = (nome: Nome): HostResult => mandar(nome, { type: 'puzzle.entrar', desafioId: 'd1' })
  const painel = (nome: Nome): OlharesNaVista => {
    const vista = vistas.get(conexoes.get(nome) ?? '')?.olhares
    if (vista === undefined) throw new Error(`${nome} não recebeu o painel`)
    return vista
  }
  const agir = (nome: Nome, acao: AcaoNoPuzzle, rev?: number): HostResult => mandar(nome, { type: 'puzzle.acao', desafioId: 'd1', rev: rev ?? vistas.get(conexoes.get(nome) ?? '')?.rev ?? 0, acao })
  const progresso = () => map.desafios?.[0]?.progressoDoPuzzle ?? {}
  /** A tecla certa e uma errada, lidas do mapa do MESTRE. */
  const certa = (): number => {
    const jogo = olharesNoProgresso(progresso(), olhares)
    return certasDaEtapa(olhares, jogo, jogo.feitos.indexOf(-1))[0]
  }
  const errada = (): number => olhares.teclas.findIndex((_, lugar) => lugar !== certa() && !olharesNoProgresso(progresso(), olhares).feitos.includes(lugar))
  const cair = (nome: Nome): void => {
    s.disconnect(conexoes.get(nome) ?? '')
    anotar(s.broadcast(mundo()))
  }
  const tudoQueChegou = (nome: Nome): string => (fio.get(conexoes.get(nome) ?? '') ?? []).filter((texto) => texto.includes('puzzle.')).join('\n')
  return { s, olhares, entrar, abrir, painel, agir, mandar, certa, errada, cair, donos, tudoQueChegou, progresso }
}

const temNasTeclas = (vista: OlharesNaVista, campo: 'cor' | 'marcas'): boolean => vista.teclas.some((tecla) => tecla[campo] !== undefined)
const temNaPlaca = (vista: OlharesNaVista, campo: 'cor' | 'marcas'): boolean => vista.placa.some((etapa) => etapa[campo] !== undefined)

describe('Cada um vê uma parte, no fio', () => {
  it('cada uma recebe só o seu pedaço, do primeiro pacote ao desfecho', () => {
    const m = mesa()
    for (const nome of ['Ana', 'Bia', 'Caio'] as const) m.entrar(nome)
    for (const nome of ['Ana', 'Bia', 'Caio'] as const) m.abrir(nome)
    m.agir('Bia', { tipo: 'tecla', tecla: m.errada() })
    for (let i = 0; i < m.olhares.passos.length; i++) m.agir(i % 2 === 0 ? 'Ana' : 'Caio', { tipo: 'tecla', tecla: m.certa() })
    expect(m.progresso()).toMatchObject({ resolvido: { por: expect.any(String) }, erros: 1 })

    // Ana: as cores das teclas. Bia: as marcas das teclas. Caio: a placa.
    const ana = m.tudoQueChegou('Ana')
    expect(ana).toContain('"cor"')
    expect(ana).not.toContain('"marcas"')
    expect(temNaPlaca(m.painel('Ana'), 'cor')).toBe(false)
    const bia = m.tudoQueChegou('Bia')
    expect(bia).toContain('"marcas"')
    expect(bia).not.toContain('"cor"')
    expect(temNaPlaca(m.painel('Bia'), 'marcas')).toBe(false)
    expect(temNasTeclas(m.painel('Caio'), 'cor') || temNasTeclas(m.painel('Caio'), 'marcas')).toBe(false)
    expect(temNaPlaca(m.painel('Caio'), 'cor') && temNaPlaca(m.painel('Caio'), 'marcas')).toBe(true)
    for (const nome of ['Ana', 'Bia', 'Caio'] as const) {
      const tudo = m.tudoQueChegou(nome)
      for (const segredo of ['semente', 'passos', 'arranjo', 'feitos', 'faltaGente', ...Object.values(NOME_DA_COR)]) expect(tudo).not.toContain(segredo)
      expect(tudo).toContain('puzzle.resolvido')
    }
    // Todas leem quem está com o quê, pelo nome da ficha.
    expect(m.painel('Ana').quem).toEqual([['Ana'], ['Bia'], ['Caio']])
    // O mestre lê quem está com qual pedaço.
    expect(m.s.puzzlesAoVivo()[0]?.dentro.map(({ nome, pedaco }) => [nome, pedaco])).toEqual([['Ana', 0], ['Bia', 1], ['Caio', 2]])
  })

  it('quem cai volta com o mesmo pedaço, quem chega cobre o que falta, e só o lado vazio se troca', () => {
    const m = mesa()
    for (const nome of ['Ana', 'Bia'] as const) m.entrar(nome)
    for (const nome of ['Ana', 'Bia'] as const) m.abrir(nome)
    // Falta a placa: as duas podem pegá-la, e quem a pega larga a sua.
    expect(m.painel('Ana').livres).toEqual([2])
    expect(m.agir('Bia', { tipo: 'trocarDeLado', pedaco: 0 }).outbound[0]?.msg).toMatchObject({ type: 'puzzle.recusado', motivo: 'lado_ocupado' })
    m.agir('Bia', { tipo: 'trocarDeLado', pedaco: 2 })
    expect(m.painel('Bia').meu).toBe(2)
    expect(temNasTeclas(m.painel('Bia'), 'marcas')).toBe(false)
    expect(m.painel('Ana').livres).toEqual([1])

    // Caio chega e cobre as marcas; a Ana cai, e o Davi repete o dela.
    m.entrar('Caio')
    m.abrir('Caio')
    expect(m.painel('Caio').meu).toBe(1)
    const daAna = m.donos.get('Ana')
    m.cair('Ana')
    expect(m.painel('Bia').quem).toEqual([[], ['Caio'], ['Bia']])
    m.entrar('Davi')
    m.abrir('Davi')
    expect(m.painel('Davi').meu).toBe(0)
    m.entrar('Ana')
    expect(m.donos.get('Ana')).toBe(daAna)
    expect(m.painel('Ana').meu).toBe(0)
    // Sair e entrar também não muda de lado.
    m.mandar('Bia', { type: 'puzzle.sair', desafioId: 'd1' })
    m.abrir('Bia')
    expect(m.painel('Bia').meu).toBe(2)
  })

  it('a tela velha não castiga, a tecla acesa só é recusada, e "vê tudo" vale enquanto falta gente', () => {
    const m = mesa({ faltaGente: 'tudo', mostraQuem: false })
    m.entrar('Ana')
    m.abrir('Ana')
    expect(m.painel('Ana').vejo).toEqual([0, 1, 2])
    expect(m.painel('Ana').quem).toBeUndefined()
    m.entrar('Bia')
    m.abrir('Bia')
    expect(m.painel('Ana').vejo).toEqual([0, 2])
    const certa = m.certa()
    m.agir('Ana', { tipo: 'tecla', tecla: certa })
    expect(m.agir('Bia', { tipo: 'tecla', tecla: m.errada() }, 0).outbound[0]?.msg).toMatchObject({ type: 'puzzle.recusado', motivo: 'velho' })
    expect(m.agir('Bia', { tipo: 'tecla', tecla: certa }).outbound[0]?.msg).toMatchObject({ type: 'puzzle.recusado', motivo: 'tecla_acesa' })
    expect(m.progresso()).toMatchObject({ erros: 0 })
  })
})
