import { describe, expect, it } from 'vitest'
import { novoDesafio } from '../lib/desafios'
import { createEmptyMap } from '../lib/mapFactory'
import { barcoPadrao, itemDoMaterial, materialPronto } from '../puzzles/barco/barco'
import { lerProgressoDoPuzzle } from '../puzzles/leitor'
import type { AcaoNoPuzzle, BarcoDoPuzzle, BarcoNaVista, VistaDoPuzzle } from '../puzzles/tipos'
import type { CarriedItem, Desafio, MapData, Token } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import { lerVistaDoPuzzle, parsePuzzleHostMessage } from './protocoloDoPuzzle'
import { mapaComPuzzle } from './puzzleNoHost'

/**
 * O BARCO no fio (25/12/2026). O SEGREDO: a avaria que ninguém achou não existe para a jogadora, nem pelo nome do material
 * dela, nem por uma conta que não fecha; o material escondido vem como "?"; o desfecho e a nota do mestre não vão antes da hora.
 */
const NOMES = ['Ana', 'Bia'] as const
type Nome = (typeof NOMES)[number]
const ISCA = 'Dobradiça de bronze'
/** A imagem que o mestre pôs no item: some e aparece junto com o nome. */
const IMAGEM_DA_ISCA = `midia:${'a'.repeat(64)}.png`
const FIM = 'O barco cheira a sal'
const NOTA = 'nota-que-é-só-do-mestre'

const material = (nome: Nome, qual: Parameters<typeof itemDoMaterial>[0], quantidade: number): CarriedItem => ({ id: `${qual}-${nome}`, nome: qual, itemId: itemDoMaterial(qual), quantidade })

function mesa(muda: Partial<BarcoDoPuzzle>) {
  let n = 0
  let agora = 1000
  const s = createHostSession({ code: 'AB12CD', visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}` })
  const barco: BarcoDoPuzzle = {
    ...barcoPadrao(),
    avarias: [
      { id: 'vela', materiais: [materialPronto('lona', 2)], escondida: false },
      { id: 'leme', materiais: [{ itemId: 'bronze', nome: ISCA, quantidade: 1, imagem: IMAGEM_DA_ISCA }], escondida: true },
    ],
    ...muda,
  }
  const base = novoDesafio('d1', 'puzzle', { tipo: 'ponto', x: 200, y: 200 })
  if (base.minigame.jogo !== 'puzzle') throw new Error('esperava puzzle')
  const desafio: Desafio = { ...base, nome: NOTA, nomeProprio: true, minigame: { ...base.minigame, puzzle: { ...base.minigame.puzzle, encaixes: [], troca: null, futuro: barco, desfecho: { ...base.minigame.puzzle.desfecho, texto: FIM } } } }
  const fichas = NOMES.map((nome, i): Token => ({
    id: `t-${nome}`, characterId: null, name: nome, x: 180 + i * 40, y: 200, size: 1, image: null,
    mochila: [material(nome, 'lona', 2), { id: `bronze-${nome}`, nome: 'Bronze', itemId: 'bronze', quantidade: 1 }, material(nome, 'corda', 1)],
  }))
  let map: MapData = { ...createEmptyMap('mapa', 'Cais', 1000, 1000, 40), tokens: fichas, desafios: [desafio] }
  const mundo = (): HostWorld => ({ open: { sceneId: 'cena', name: 'Cais', map }, background: [] })
  const fio = new Map<Nome, string[]>()
  const vistas = new Map<Nome, VistaDoPuzzle>()
  /** O que cada uma leu sobre material que voltou: no cartão do fim (como a página o lê) ou no sussurro do mestre. */
  const voltou: string[] = []
  /** O Lobby recusa a ficha na próxima gravação: a ponte lê `seNaoGravar`, e nem o mapa nem as páginas recebem o desfecho. */
  let recusar = false
  const anotar = (resultado: HostResult): HostResult => {
    const recusou = recusar && resultado.applyPuzzle !== undefined
    if (recusou) recusar = false
    const r: HostResult = recusou ? { outbound: resultado.seNaoGravar?.() ?? [] } : resultado
    for (const { clientId, msg } of r.outbound) {
      const nome = NOMES.find((qual) => clientId.startsWith(qual))
      if (nome === undefined) continue
      if (msg.type === 'sussurro.msg') voltou.push(`${nome}, recado: ${msg.msg.text}`)
      if (msg.type === 'puzzle.resolvido') {
        const lida = parsePuzzleHostMessage(JSON.parse(JSON.stringify(msg)))
        if (lida?.type === 'puzzle.resolvido') for (const { nome: qual, quantidade } of lida.voltou ?? []) voltou.push(`${nome}, cartão: ${qual} ${quantidade}`)
      }
      // A mochila é dela: o que ela carrega não conta como vazamento.
      if (msg.type.startsWith('puzzle.')) fio.set(nome, [...(fio.get(nome) ?? []), JSON.stringify(msg.type === 'puzzle.vista' ? { ...msg.vista, mochila: [] } : msg)])
      if (msg.type !== 'puzzle.vista') continue
      const lida = lerVistaDoPuzzle(JSON.parse(JSON.stringify(msg.vista)))
      if (lida === null) throw new Error('a página não leu a vista')
      vistas.set(nome, lida)
    }
    if (r.applyPuzzle !== undefined) {
      map = mapaComPuzzle(map, r.applyPuzzle)
      anotar(s.broadcast(mundo()))
    }
    return r
  }
  const conexao = new Map<Nome, string>()
  const assento = new Map<Nome, string>()
  const mandar = (nome: Nome, msg: Parameters<typeof s.handleMessage>[1]): HostResult => {
    agora += 2000
    return anotar(s.handleMessage(conexao.get(nome) ?? nome, msg, mundo()))
  }
  const entrar = (nome: Nome, id: string): void => {
    conexao.set(nome, id)
    const resume = assento.get(nome)
    const entrou = mandar(nome, { type: 'join', code: 'AB12CD', name: nome, ...(resume === undefined ? {} : { resume }) }).outbound[0]?.msg
    if (entrou?.type !== 'welcome') throw new Error('esperava welcome')
    assento.set(nome, entrou.resumeToken)
    s.assignToken(entrou.playerId, `t-${nome}`)
    anotar(s.broadcast(mundo()))
    mandar(nome, { type: 'puzzle.entrar', desafioId: 'd1' })
  }
  for (const nome of NOMES) entrar(nome, nome)
  const vista = (nome: Nome): BarcoNaVista => {
    const daPagina = vistas.get(nome)?.barco
    if (daPagina === undefined) throw new Error(`${nome} não recebeu o barco`)
    return daPagina
  }
  const quantas = (nome: Nome, itemId: string): number => (map.tokens.find((t) => t.id === `t-${nome}`)?.mochila ?? []).reduce((soma, vaga) => soma + (vaga.itemId === itemId ? (vaga.quantidade ?? 1) : 0), 0)
  return {
    vista,
    quantas,
    agir: (nome: Nome, acao: AcaoNoPuzzle) => mandar(nome, { type: 'puzzle.acao', desafioId: 'd1', rev: 0, acao }).outbound.map(({ msg }) => (msg.type === 'puzzle.recusado' ? msg.motivo : msg.type)),
    cairEVoltar: (nome: Nome, noMeio?: () => void): void => {
      anotar(s.disconnect(conexao.get(nome) ?? nome))
      noMeio?.()
      entrar(nome, `${nome}-2`)
    },
    sair: (nome: Nome) => mandar(nome, { type: 'puzzle.sair', desafioId: 'd1' }),
    voltou,
    recusarAProxima: (): void => {
      recusar = true
    },
    /** O que ficou guardado na conversa: é o que ela lê quando volta à mesa. */
    recados: (): string[] => (s.masterChat(mundo()).sussurros ?? []).map(({ para, text }) => `${para}, recado: ${text}`),
    contagem: (nome: Nome) => vistas.get(nome)?.contagem,
    progresso: () => map.desafios?.[0]?.progressoDoPuzzle,
    fio: (nome: Nome): string => (fio.get(nome) ?? []).join(' '),
  }
}

describe('Barco no estaleiro, no fio', () => {
  it('a avaria que ninguém achou não chega por lado nenhum; as duas consertam juntas, uma cai e volta ao mesmo ponto', () => {
    const m = mesa({})
    // As duas põem lona na mesma hora: entra só o que a vela pede.
    m.agir('Ana', { tipo: 'material', obra: 'vela', vagaId: 'lona-Ana' })
    expect(m.agir('Bia', { tipo: 'material', obra: 'vela', vagaId: 'lona-Bia' })).toContain('material_completo')
    expect([m.quantas('Ana', itemDoMaterial('lona')), m.quantas('Bia', itemDoMaterial('lona'))]).toEqual([0, 2])
    m.agir('Bia', { tipo: 'trabalhar', obra: 'vela', ate: 3 })
    m.cairEVoltar('Bia')
    expect(m.vista('Bia').obras).toMatchObject([{ id: 'vela', passos: 3 }])
    m.agir('Bia', { tipo: 'trabalhar', obra: 'vela', ate: 6 })
    expect(m.vista('Ana')).toMatchObject({ obras: [{ id: 'vela', por: 'Bia' }], aindaFalta: true })
    expect(m.vista('Ana').porOlhar).toEqual(['casco', 'conves', 'mastro', 'leme', 'amarras'])
    expect(m.contagem('Ana')).toEqual({ postos: 1, total: 1 })
    // O palpite num lugar escondido responde como num lugar sem nada.
    expect(m.agir('Ana', { tipo: 'material', obra: 'leme', vagaId: 'bronze-Ana' })).toEqual(m.agir('Ana', { tipo: 'material', obra: 'casco', vagaId: 'bronze-Ana' }))
    m.agir('Ana', { tipo: 'examinar', obra: 'casco' })
    for (const nome of NOMES) for (const segredo of [ISCA, IMAGEM_DA_ISCA, FIM, NOTA, 'escondida', '"id":"leme"', itemDoMaterial('lona')]) expect(m.fio(nome), `${nome}: ${segredo}`).not.toContain(segredo)

    m.agir('Bia', { tipo: 'examinar', obra: 'leme' })
    expect(m.vista('Ana')).toMatchObject({ ultima: { fez: 'achou', obra: 'leme' }, obras: [{ id: 'vela' }, { id: 'leme', materiais: [{ nome: ISCA, quantidade: 1, posto: 0, imagem: IMAGEM_DA_ISCA }] }] })
    m.agir('Ana', { tipo: 'material', obra: 'leme', vagaId: 'bronze-Ana' })
    // Dias depois: o progresso volta do disco como estava.
    expect(lerProgressoDoPuzzle(JSON.parse(JSON.stringify(m.progresso())))).toEqual(m.progresso())
    m.agir('Ana', { tipo: 'trabalhar', obra: 'leme', ate: 3 })
    expect(m.progresso()?.resolvido).not.toBeNull()
    for (const nome of NOMES) expect(m.fio(nome)).toContain(FIM)
  })

  it('no "Escolham uma de duas", o material da obra que ninguém terminou volta a quem o pôs, com um recado só: dentro, fora e caída', () => {
    for (const onde of ['dentro', 'saiu', 'caiu'] as const) { // as const: só lista os três casos
      const m = mesa({ modo: 'melhorar', quantas: 1, melhorias: [{ id: 'velaMaior', materiais: [materialPronto('lona', 2)], efeito: false, valor: 0 }, { id: 'remos', materiais: [materialPronto('corda', 3)], efeito: false, valor: 0 }] })
      for (const nome of NOMES) m.agir(nome, { tipo: 'material', obra: 'remos', vagaId: `corda-${nome}` })
      m.agir('Bia', { tipo: 'material', obra: 'velaMaior', vagaId: 'lona-Bia' })
      const terminar = (): void => {
        m.agir('Bia', { tipo: 'trabalhar', obra: 'velaMaior', ate: 7 })
      }
      if (onde === 'saiu') {
        m.sair('Ana')
        m.recusarAProxima()
        expect(m.agir('Bia', { tipo: 'trabalhar', obra: 'velaMaior', ate: 7 }), 'a ficha recusada').toEqual(['ficha_recusada'])
        expect([m.progresso()?.resolvido ?? null, m.recados()], 'nada voltou para ninguém, nem no chat').toEqual([null, []])
      }
      if (onde === 'caiu') m.cairEVoltar('Ana', terminar)
      else terminar()
      expect(m.progresso()?.resolvido, onde).not.toBeNull()
      expect([m.quantas('Ana', itemDoMaterial('corda')), m.quantas('Bia', itemDoMaterial('corda')), m.quantas('Bia', itemDoMaterial('lona'))], onde).toEqual([1, 1, 0])
      expect(m.progresso()?.barco?.obras.find(({ id }) => id === 'remos')?.postos, 'zerar depois não devolve de novo').toEqual([])
      const daAna = onde === 'dentro' ? 'Ana, cartão: corda 1' : 'Ana, recado: Do barco, voltou para a sua mochila o que não foi usado: corda.'
      expect([...m.voltou].sort(), onde).toEqual([daAna, 'Bia, cartão: corda 1'])
    }
  })

  it('com a lista escondida, o que falta vem como "?", e o material errado castiga sem dizer o certo', () => {
    const m = mesa({ mostraMateriais: false, avarias: [{ id: 'vela', materiais: [materialPronto('lona', 2), { itemId: 'bronze', nome: ISCA, quantidade: 1, imagem: IMAGEM_DA_ISCA }], escondida: false }] })
    m.agir('Ana', { tipo: 'material', obra: 'vela', vagaId: 'corda-Ana' })
    expect(m.progresso()).toMatchObject({ erros: 1 })
    m.agir('Ana', { tipo: 'material', obra: 'vela', vagaId: 'lona-Ana' })
    expect(m.vista('Bia').obras[0].materiais).toEqual([{ nome: 'Lona', arte: 'lona', quantidade: 2, posto: 2 }, { nome: null, arte: null, quantidade: null, posto: 0 }])
    for (const nome of NOMES) for (const segredo of [ISCA, IMAGEM_DA_ISCA]) expect(m.fio(nome)).not.toContain(segredo)
  })
})
