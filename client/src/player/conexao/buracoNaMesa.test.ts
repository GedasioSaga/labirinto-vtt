/**
 * O SEGREDO E OS ROBÔS DO BURACO (24/12/2026), com o mestre e as páginas de verdade. Segredo é a mão dos outros, o monte
 * e os dois mortos. Cada carta é um texto único, então ela mesma é a isca: em toda mensagem que sai do mestre (e no que
 * a tela dele lê) só pode haver carta da mão de quem recebe ou que já esteve à vista (num jogo ou no lixo).
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BARALHO_DO_BURACO, buraco, type EstadoBuraco, type LanceBuraco, type VisaoBuraco } from '../../lib/jogosDeMesa/buraco'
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

const cartasNo = (texto: string): string[] => [...texto.matchAll(/"([a-z][0-9AJQK]*\.[1-4])"/g)].map((achado) => achado[1] ?? '').filter((c) => BARALHO_DO_BURACO.includes(c))
/** O estado de verdade só passa por aqui: é a régua do teste, e não o que a mesa manda. */
let deVerdade: EstadoBuraco | null = null
const agora = (): EstadoBuraco => {
  if (deVerdade === null) throw new Error('sem partida')
  return deVerdade
}

beforeEach(() => {
  vi.useFakeTimers()
  deVerdade = null
  const { jogar, comecar } = buraco
  vi.spyOn(buraco, 'jogar').mockImplementation((estado, lugar, lance) => {
    const r = jogar(estado, lugar, lance)
    if (r.ok) deVerdade = r.estado
    return r
  })
  vi.spyOn(buraco, 'comecar').mockImplementation((lugares, semente, opcoes) => (deVerdade = comecar(lugares, semente, opcoes)))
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
  const visao = (nome: Nome): VisaoBuraco | undefined => partida(nome)?.visao as VisaoBuraco | undefined // a única partida aberta aqui é de Buraco
  const refs = (nomes: readonly string[]): string[] => (m.s.ofertaDaMesa('mesa-1', mundo)?.convidaveis ?? []).filter((c) => nomes.includes(c.nome)).map((c) => c.ref)
  const comecar = (opcoes: Record<string, number>, robos: number): void => {
    paginas.Ana.conexao.abrirMesaDeJogo('mesa-1')
    m.escoa()
    expect(paginas.Ana.conexao.desafiarNaMesa('mesa-1', 'buraco', refs(['Bia']), opcoes, robos)).toBe(true)
    m.escoa()
    paginas.Bia.conexao.responderConviteDeMesa(paginas.Bia.estado().jogoDeMesa?.convites[0]?.convite ?? '', true)
    m.escoa()
  }
  /** O lance escolhido na tela dela. */
  const faz = (nome: Nome, qual: (l: LanceBuraco) => boolean): boolean => {
    const p = partida(nome)
    const indice = ((p?.lances ?? []) as LanceBuraco[]).findIndex(qual) // idem
    if (p === undefined || indice < 0) return false
    paginas[nome].conexao.jogarNaMesa({ partida: p.partida, versao: p.versao, indice })
    m.escoa()
    return true
  }
  /** A vez dela inteira: leva o lixo quando dá, baixa o que dá e descarta. */
  const joga = (nome: Nome): boolean =>
    faz(nome, (l) => l.tipo === 'continuar') || faz(nome, (l) => l.tipo === 'lixo') || faz(nome, (l) => l.tipo === 'comprar') || faz(nome, (l) => l.tipo === 'baixar' || l.tipo === 'completar') || faz(nome, (l) => l.tipo === 'descartar')
  /** O que a ponte faz: espera o próximo robô e o manda jogar. */
  const roboJoga = (): boolean => {
    const espera = m.s.esperaDosRobosDaMesa()
    if (espera === null) return false
    vi.advanceTimersByTime(espera)
    m.entrega(m.s.passoDosRobosDaMesa())
    m.escoa()
    return true
  }
  return { m, paginas, partida, visao, comecar, faz, joga, roboJoga }
}

describe('buraco: a mão, o monte e os mortos não saem do mestre', () => {
  it('Ana e Bia contra dois robôs, Eva assistindo, com queda e volta: nenhuma mensagem leva carta alheia; quem sai deixa um robô com as cartas dela', () => {
    const { m, paginas, partida, visao, comecar, joga, roboJoga } = abrir()
    comecar({ ate: 0, trinca: 1 }, 2)
    // Duas pessoas e dois robôs jogam em dupla: elas nos lugares 0 e 2.
    expect(partida('Ana')?.nomes).toEqual(['Ana', 'Robô 1', 'Bia', 'Robô 2'])
    expect(partida('Ana')?.robos).toEqual([1, 3])
    paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
    m.escoa()
    expect(visao('Eva')?.minhaMao).toBeNull()

    let conferidas = 0
    const vistas = new Set<string>()
    const conferir = (desde: number): void => {
      const e = agora()
      for (const c of [...e.jogos.flat(2), ...e.lixo]) vistas.add(c)
      const donos: readonly (Nome | null)[] = ['Ana', null, 'Bia', null]
      for (const { outbound } of m.resultados.slice(desde)) {
        for (const { clientId, msg } of outbound) {
          const texto = JSON.stringify(msg)
          expect(texto).not.toContain('maosAbertas')
          for (const carta of cartasNo(texto)) {
            conferidas += 1
            if (vistas.has(carta)) continue
            const lugar = e.maos.findIndex((mao) => mao.includes(carta))
            const dona = donos[lugar] ?? null
            expect(dona, `${carta} estava no monte, num morto ou na mão de um robô e foi para ${clientId}`).not.toBeNull()
            expect(clientId.startsWith(`c-${dona ?? ''}-`), `${carta} é da mão de ${dona ?? ''} e foi para ${clientId}`).toBe(true)
          }
        }
      }
    }

    let levouOLixo = 0
    for (let i = 0; i < 260; i += 1) {
      const desde = m.resultados.length
      const mao = agora().mao
      if (i === 60) {
        const minha = visao('Ana')?.minhaMao
        paginas.Ana.cai()
        expect(partida('Bia')?.conectados).toEqual([false, true, true, true])
        paginas.Ana.volta()
        expect(visao('Ana')?.minhaMao).toEqual(minha)
      } else if (!joga('Ana') && !joga('Bia') && !roboJoga()) throw new Error('a mesa parou')
      levouOLixo += agora().eventos.at(-1)?.tipo === 'lixo' ? 1 : 0
      // Cartas novas para todos: nada do que se viu na mão anterior continua à vista.
      if (agora().mao !== mao) vistas.clear()
      conferir(desde)
    }
    expect(conferidas).toBeGreaterThan(5000)
    expect(levouOLixo).toBeGreaterThan(3)

    // A dupla não fica com um só: o robô senta no lugar da Ana, com a mão dela, e a Bia continua a mesma partida.
    const daAna = agora().maos[0]
    const p = partida('Ana')
    paginas.Ana.conexao.desistirNaMesa(p?.partida ?? '')
    m.escoa()
    expect(partida('Bia')).toMatchObject({ nomes: ['Robô (Ana)', 'Robô 1', 'Bia', 'Robô 2'], robos: [0, 1, 3] })
    expect(agora().maos[0]).toEqual(daAna)
    expect(partida('Bia')?.resultado).toBeUndefined()
    for (let i = 0; i < 40; i += 1) {
      const desde = m.resultados.length
      if (!joga('Bia') && !roboJoga()) throw new Error('a mesa parou depois da saída')
      for (const { outbound } of m.resultados.slice(desde)) for (const { clientId, msg } of outbound) if (clientId.startsWith('c-Ana-')) expect(cartasNo(JSON.stringify(msg))).toEqual([])
    }
  })

  it('com o lixo fechado, a carta de baixo não sai em mensagem nenhuma: nem nos eventos, nem para quem assiste, volta da queda ou chega depois', () => {
    const { m, paginas, visao, comecar, joga, roboJoga } = abrir()
    comecar({ ate: 2, lixo: 1 }, 2)
    paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
    m.escoa()

    const donos: readonly (Nome | null)[] = ['Ana', null, 'Bia', null]
    let debaixo = 0
    let maos = 0
    /** Só vale o que está à vista AGORA: os jogos, a de cima do lixo e a mão de quem recebe. */
    const conferir = (desde: number): void => {
      const e = agora()
      const aVista = new Set([...e.jogos.flat(2), ...e.lixo.slice(-1)])
      debaixo = Math.max(debaixo, e.lixo.length - 1)
      for (const { outbound } of m.resultados.slice(desde)) {
        for (const { clientId, msg } of outbound) {
          const lugar = donos.findIndex((dona) => dona !== null && clientId.startsWith(`c-${dona}-`))
          const escondidas = cartasNo(JSON.stringify(msg)).filter((c) => !aVista.has(c) && e.maos[lugar]?.includes(c) !== true)
          expect(escondidas, `foram para ${clientId} (no lixo: ${e.lixo.join(' ')})`).toEqual([])
        }
      }
    }

    // Até a segunda mão ir longe (a sorte decide quando a primeira acaba): nela, nada da primeira vale mais.
    for (let i = 0, naSegunda = 0; naSegunda < 60; i += 1) {
      if (i > 6000) throw new Error('a primeira mão não acabou')
      naSegunda += maos > 0 ? 1 : 0
      const desde = m.resultados.length
      const mao = agora().mao
      if (i === 30) {
        paginas.Ana.cai()
        paginas.Ana.volta()
        expect(visao('Ana')?.minhaMao).toEqual(agora().maos[0])
      } else if (i === 45) {
        // A Eva fecha a mesa e volta a assistir no meio: a primeira mensagem dela leva o relato inteiro.
        paginas.Eva.recarrega()
        paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
        m.escoa()
        expect(visao('Eva')?.eventos.length).toBeGreaterThan(0)
      } else if (!joga('Ana') && !joga('Bia') && !roboJoga()) throw new Error('a mesa parou')
      maos += agora().mao === mao ? 0 : 1
      conferir(desde)
    }
    // A prova só vale se houve carta coberta no lixo e mão nova no caminho.
    expect(debaixo).toBeGreaterThan(5)
    expect(maos).toBeGreaterThan(0)
    // O relato segue dizendo a carta de cima, que todos veem.
    const e = agora()
    const deCima = visao('Eva')?.eventos.filter((ev) => ev.tipo === 'descartou' && ev.cartas !== undefined) ?? []
    expect(deCima.flatMap((ev) => ev.cartas ?? [])).toEqual(e.lixo.slice(-1))
  })

  it('a dois não há quem assuma: quem sai perde, e a tela já tinha a verdade sobre os robôs', () => {
    const { m, paginas, partida, comecar, joga } = abrir()
    comecar({}, 0)
    expect(partida('Ana')?.nomes).toEqual(['Ana', 'Bia'])
    expect(partida('Ana')?.robos).toBeUndefined()
    for (let i = 0; i < 6; i += 1) if (!joga('Ana')) joga('Bia')
    paginas.Ana.conexao.desistirNaMesa(partida('Ana')?.partida ?? '')
    m.escoa()
    expect(partida('Bia')?.resultado).toMatchObject({ vencedores: [1] })
  })
})
