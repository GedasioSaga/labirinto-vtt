/**
 * O SEGREDO E OS ROBÔS DO BLACKJACK (24/12/2026), com o mestre e as páginas de verdade. As mãos são abertas; segredo é a
 * carta virada da banca e o monte. Cada carta é um texto único, então ela mesma é a isca: em toda mensagem que sai do
 * mestre (e no que a tela dele lê) só pode haver carta que já está aberta na mesa.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { blackjack, type EstadoBlackjack, type LanceBlackjack, type VisaoBlackjack } from '../../lib/jogosDeMesa/blackjack'
import { baralhoFrances } from '../../lib/jogosDeMesa/frances'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import type { Token } from '../../types/map'
import { mesaComQueda } from './mesaComQueda.fixture'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })
const QUEM = { Ana: 't-ana', Bia: 't-bia', Eva: 't-eva' }
type Nome = keyof typeof QUEM

function taverna(): HostWorld {
  return {
    open: {
      sceneId: 's-taverna',
      name: 'Taverna',
      map: {
        ...createEmptyMap('m-taverna', 'Taverna', 30, 10, 50),
        floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
        tokens: [ficha('t-ana', 170), ficha('t-bia', 190), ficha('t-eva', 210)],
        props: [{ id: 'mesa-1', src: '', x: 200, y: 240, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' }],
      },
    },
    background: [],
  }
}

const BARALHO = baralhoFrances({ copias: 6 })
/** O estado de verdade só passa por aqui: é a régua do teste, e não o que a mesa manda. */
let deVerdade: EstadoBlackjack | null = null
const agora = (): EstadoBlackjack => {
  if (deVerdade === null) throw new Error('sem partida')
  return deVerdade
}

beforeEach(() => {
  vi.useFakeTimers()
  deVerdade = null
  const { jogar, comecar, desistir } = blackjack
  vi.spyOn(blackjack, 'jogar').mockImplementation((estado, lugar, lance) => {
    const r = jogar(estado, lugar, lance)
    if (r.ok) deVerdade = r.estado
    return r
  })
  vi.spyOn(blackjack, 'comecar').mockImplementation((lugares, semente, opcoes) => (deVerdade = comecar(lugares, semente, opcoes)))
  vi.spyOn(blackjack, 'desistir').mockImplementation((estado, lugar) => (deVerdade = desistir(estado, lugar)))
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function abrir() {
  const mundo = taverna()
  const m = mesaComQueda(mundo, QUEM)
  const paginas = { Ana: m.pagina('Ana'), Bia: m.pagina('Bia'), Eva: m.pagina('Eva') }
  const partida = (nome: Nome) => paginas[nome].estado().jogoDeMesa?.partida
  const visao = (nome: Nome): VisaoBlackjack | undefined => partida(nome)?.visao as VisaoBlackjack | undefined // a única partida aberta aqui é de Blackjack
  const refs = (nomes: readonly string[]): string[] => (m.s.ofertaDaMesa('mesa-1', mundo)?.convidaveis ?? []).filter((c) => nomes.includes(c.nome)).map((c) => c.ref)
  const desafiar = (nomes: readonly string[], opcoes: Record<string, number>, robos: number): void => {
    paginas.Ana.conexao.abrirMesaDeJogo('mesa-1')
    m.escoa()
    expect(paginas.Ana.conexao.desafiarNaMesa('mesa-1', 'blackjack', refs(nomes), opcoes, robos)).toBe(true)
    m.escoa()
  }
  const responder = (nome: Nome, aceito: boolean): void => {
    paginas[nome].conexao.responderConviteDeMesa(paginas[nome].estado().jogoDeMesa?.convites[0]?.convite ?? '', aceito)
    m.escoa()
  }
  /** O lance escolhido na tela dela. */
  const faz = (nome: Nome, qual: (l: LanceBlackjack) => boolean): boolean => {
    const p = partida(nome)
    const indice = ((p?.lances ?? []) as LanceBlackjack[]).findIndex(qual) // idem
    if (p === undefined || indice < 0) return false
    paginas[nome].conexao.jogarNaMesa({ partida: p.partida, versao: p.versao, indice })
    m.escoa()
    return true
  }
  /** O que a ponte faz: espera o próximo robô e o manda jogar. Devolve quanto esperou. */
  const roboJoga = (): number | null => {
    const espera = m.s.esperaDosRobosDaMesa()
    if (espera === null) return null
    vi.advanceTimersByTime(espera)
    m.entrega(m.s.passoDosRobosDaMesa())
    m.escoa()
    return espera
  }
  return { m, paginas, partida, visao, desafiar, responder, faz, roboJoga }
}

const abertasEm = (e: EstadoBlackjack): Set<string> => new Set([...e.jogadores.flatMap((j) => j.maos.flatMap((mao) => mao.cartas)), ...(e.virou ? e.banca : e.banca.slice(0, 1))])

describe('blackjack: a carta virada e o monte não saem do mestre', () => {
  it('Ana, Bia, dois robôs e Eva assistindo, com queda e volta: nenhuma mensagem leva carta fechada, e cada robô pensa antes', () => {
    const { m, paginas, visao, desafiar, responder, faz, roboJoga } = abrir()
    desafiar(['Bia'], { rodadas: 1 }, 2)
    expect(paginas.Bia.estado().jogoDeMesa?.convites[0]).toMatchObject({ robos: 2, nomes: ['Ana', 'Bia'] })
    responder('Bia', true)
    paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
    m.escoa()
    expect(paginas.Eva.estado().jogoDeMesa?.partida?.nomes).toEqual(['Ana', 'Bia', 'Robô 1', 'Robô 2'])
    // Quem sai precisa saber se sobra gente: o nome não diz quem é robô, o host diz.
    expect(paginas.Ana.estado().jogoDeMesa?.partida?.robos).toEqual([2, 3])
    const jeitos: ((l: LanceBlackjack) => boolean)[] = [(l) => l.tipo === 'apostar' && l.valor === 50, (l) => l.tipo === 'seguro' && l.faz, (l) => l.tipo === 'dividir', (l) => l.tipo === 'pedir' && l.cartas < 3, (l) => l.tipo === 'parar']
    const esperas: number[] = []
    let conferidas = 0
    let fechadas = 0
    for (let i = 0; i < 900 && agora().fim === null; i += 1) {
      const desde = m.resultados.length
      const antes = agora()
      if (i === 40) {
        paginas.Bia.cai()
        expect(paginas.Ana.estado().jogoDeMesa?.partida?.conectados).toEqual([true, false, true, true])
        paginas.Bia.volta()
        expect(visao('Bia')?.jogadores).toEqual(agora().jogadores)
      } else if (!jeitos.some((qual) => faz('Ana', qual) || faz('Bia', qual))) {
        const espera = roboJoga()
        if (espera === null) throw new Error('ninguém tem o que fazer e a partida não acabou')
        esperas.push(espera)
      }
      const abertas = new Set([...abertasEm(antes), ...abertasEm(agora())])
      if (!agora().virou && agora().banca.length === 2) fechadas += 1
      const textos = m.resultados.slice(desde).flatMap((r) => r.outbound.map(({ msg }) => JSON.stringify(msg)))
      for (const texto of [...textos, JSON.stringify(m.s.jogosDeMesa())]) {
        for (const [, carta] of texto.matchAll(/"([^"]{2,5}\.\d)"/g)) {
          if (!BARALHO.includes(carta)) continue
          conferidas += 1
          expect(abertas.has(carta), `${carta} saiu do mestre`).toBe(true)
        }
      }
    }
    expect(agora().fim).not.toBeNull()
    expect(conferidas).toBeGreaterThan(2500)
    expect(fechadas).toBeGreaterThan(25)
    // Pensa pelo menos os 250 ms de reação de gente; a conta inclui o que outro robô já esperou.
    expect(Math.max(...esperas)).toBeGreaterThan(900)
    expect(esperas.filter((e) => e >= 250).length / esperas.length).toBeGreaterThan(0.6)
  }, 20_000)

  it('o mestre faz a banca no último lugar, e a carta dele também vem virada; ele sai, e o programa assume', () => {
    const { m, visao, responder, faz } = abrir()
    const mestre = m.s.ofertaDaMesa('mesa-1', m.mundo)
    expect(mestre?.mestre).toBe(false)
    const r = m.s.desafiarNaMesa('mesa-1', 'blackjack', (mestre?.convidaveis ?? []).filter((c) => c.nome !== 'Eva').map((c) => c.ref), m.mundo, { banca: 1, no17: 2 }, 0)
    m.entrega(r)
    m.escoa()
    responder('Ana', true)
    responder('Bia', true)
    const partida = () => m.s.jogosDeMesa().partidas[0]
    expect(partida()).toMatchObject({ nomes: ['Ana', 'Bia', 'Mestre'], lugarDoMestre: 2 })
    for (const nome of ['Ana', 'Bia'] as const) expect(faz(nome, (l) => l.tipo === 'apostar' && l.valor === 20)).toBe(true)
    const doMestre = partida()?.visao as VisaoBlackjack // idem
    expect(doMestre.banca).toEqual([agora().banca[0], null])
    m.entrega(m.s.desistirNaMesa(partida()?.partida ?? ''))
    m.escoa()
    expect(visao('Ana')?.lugarDaBanca).toBeNull()
    expect(partida()?.nomes).toEqual(['Ana', 'Bia', 'Mestre'])
  })

  it('sem quem chamar ela joga contra a banca; recusada, começa sozinha; e quando só sobram robôs a mesa fica livre', () => {
    const { m, paginas, partida, desafiar, responder } = abrir()
    desafiar(['Bia'], { banca: 1 }, 0)
    responder('Bia', false)
    // Um clique dela, e a banca que era do mestre volta ao programa: ele não está na partida.
    const convite = paginas.Ana.estado().jogoDeMesa?.convites[0]
    expect(convite).toMatchObject({ podeComecar: true, respostas: ['aceitou', 'recusou'] })
    paginas.Ana.conexao.responderConviteDeMesa(convite?.convite ?? '', true)
    m.escoa()
    expect(partida('Ana')?.nomes).toEqual(['Ana'])
    expect(agora().lugarDaBanca).toBeNull()
    paginas.Ana.conexao.desistirNaMesa(partida('Ana')?.partida ?? '')
    m.escoa()
    expect(agora().fim).toMatchObject({ vencedores: [], motivo: 'desistência' })

    desafiar([], {}, 2)
    expect(partida('Ana')?.nomes).toEqual(['Ana', 'Robô 1', 'Robô 2'])
    paginas.Ana.conexao.desistirNaMesa(partida('Ana')?.partida ?? '')
    m.escoa()
    expect(m.s.esperaDosRobosDaMesa()).toBeNull()
    expect(m.s.jogosDeMesa().partidas[0]?.acabou).toBe(true)
  })
})
