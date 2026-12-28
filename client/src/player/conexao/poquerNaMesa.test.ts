/**
 * O SEGREDO, O RELÓGIO E OS ROBÔS DO PÔQUER (27/12/2026), com o mestre e as páginas de verdade. Cada carta é um texto
 * único, então ela mesma é a isca: em toda mensagem, e no que a tela do mestre que joga lê, só pode haver carta que
 * aquele lugar já pode ver. E trocar as cartas que ninguém vê não pode mudar uma letra do que a página recebe.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { baralhoFrances } from '../../lib/jogosDeMesa/frances'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import type { EstadoPoquer, LancePoquer } from '../../regras/cassino/poquer/estado'
import { NOMES_DOS_ROBOS_DO_POQUER } from '../../regras/cassino/poquer/jeitos'
import { poquer } from '../../regras/cassino/poquer/partida'
import { acasoDe } from '../../regras/cassino/poquer/torneios.fixture'
import type { VisaoPoquer } from '../../regras/cassino/poquer/visao'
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

const BARALHO = new Set(baralhoFrances())
/** O estado de verdade só passa por aqui: é a régua do teste, e não o que a mesa manda. */
let deVerdade: EstadoPoquer | null = null
const agora = (): EstadoPoquer => {
  if (deVerdade === null) throw new Error('sem partida')
  return deVerdade
}

beforeEach(() => {
  vi.useFakeTimers()
  deVerdade = null
  const { jogar, comecar, desistir, relogio, fecharSemPessoas } = poquer
  if (relogio === undefined || fecharSemPessoas === undefined) throw new Error('o pôquer precisa do relógio')
  const { acabou } = relogio
  vi.spyOn(poquer, 'jogar').mockImplementation((estado, lugar, lance) => {
    const r = jogar(estado, lugar, lance)
    if (r.ok) deVerdade = r.estado
    return r
  })
  vi.spyOn(poquer, 'comecar').mockImplementation((lugares, semente, opcoes) => (deVerdade = comecar(lugares, semente, opcoes)))
  vi.spyOn(poquer, 'desistir').mockImplementation((estado, lugar) => (deVerdade = desistir(estado, lugar)))
  vi.spyOn(poquer, 'fecharSemPessoas').mockImplementation((estado) => (deVerdade = fecharSemPessoas(estado)))
  vi.spyOn(relogio, 'acabou').mockImplementation((estado) => (deVerdade = acabou(estado)))
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function abrir() {
  const mundo = taverna()
  const batalha = { ligada: false }
  const m = mesaComQueda(mundo, QUEM, { getBatalha: () => batalha.ligada })
  const paginas = { Ana: m.pagina('Ana'), Bia: m.pagina('Bia'), Eva: m.pagina('Eva') }
  const partida = (nome: Nome) => paginas[nome].estado().jogoDeMesa?.partida
  const doMestre = () => m.s.jogosDeMesa().partidas[0]
  const refs = (nomes: readonly string[]): string[] => (m.s.ofertaDaMesa('mesa-1', mundo)?.convidaveis ?? []).filter((c) => nomes.includes(c.nome)).map((c) => c.ref)
  const aceitar = (nome: Nome): void => {
    paginas[nome].conexao.responderConviteDeMesa(paginas[nome].estado().jogoDeMesa?.convites[0]?.convite ?? '', true)
    m.escoa()
  }
  /** Joga o lance `qual` da lista que está na tela dela, ou na do mestre. */
  const joga = (quem: Nome | 'Mestre', qual: (lances: readonly LancePoquer[]) => number): void => {
    const p = quem === 'Mestre' ? doMestre() : partida(quem)
    if (p === undefined) throw new Error(`${quem} sem partida`)
    const jogada = { partida: p.partida, versao: p.versao, indice: qual((p.lances ?? []) as LancePoquer[]) } // a única partida aberta aqui é de pôquer
    if (quem === 'Mestre') m.entrega(m.s.jogarNaMesa(jogada.partida, jogada.versao, jogada.indice))
    else paginas[quem].conexao.jogarNaMesa(jogada)
    m.escoa()
  }
  /** O que a ponte faz: espera o que vem primeiro (robô, tempo que acaba) e manda a mesa andar. */
  const anda = (): void => {
    const espera = m.s.esperaDosRobosDaMesa(() => mundo)
    if (espera === null) throw new Error('a mesa parou de andar')
    // Fração de milissegundo acordaria a ponte antes da hora, e de novo.
    expect(Number.isInteger(espera)).toBe(true)
    vi.advanceTimersByTime(espera)
    m.entrega(m.s.passoDosRobosDaMesa(() => mundo))
    m.escoa()
  }
  const andaAte = (chegou: () => boolean): void => {
    for (let i = 0; !chegou(); i += 1) {
      if (i > 500) throw new Error('não chegou')
      anda()
    }
  }
  return { mundo, m, batalha, paginas, partida, doMestre, refs, aceitar, joga, anda, andaAte }
}

/** As cartas que o lugar pode ver neste estado; `null` = quem assiste. */
const visiveis = (e: EstadoPoquer, lugar: number | null): string[] => [...e.mesa, ...e.jogadores.flatMap((j, l) => (j.aberta || l === lugar ? j.cartas : []))]
const cartasNoTexto = (texto: string): string[] => [...texto.matchAll(/"([^"]{2,5}\.1)"/g)].map(([, carta]) => carta).filter((carta) => BARALHO.has(carta))

/** Troca de dono, no estado de verdade, todas as cartas que o lugar não vê. */
function trocarEscondidas(e: EstadoPoquer, lugar: number, acaso: () => number): void {
  const pilhas = [e.monte, e.queimadas, ...e.jogadores.flatMap((j, l) => (l === lugar || j.aberta ? [] : [j.cartas]))]
  const soltas = pilhas.flat()
  for (const pilha of pilhas) for (let i = 0; i < pilha.length; i += 1) pilha[i] = soltas.splice(Math.floor(acaso() * soltas.length), 1)[0]
}

describe('pôquer: a mão de cada um e o baralho não saem do mestre', () => {
  it('mestre, Ana, Bia e dois robôs jogam, Eva assiste, com queda, página recarregada, tempo esgotado e tudo ou nada: cada um só recebe o que pode ver', () => {
    const { m, paginas, partida, doMestre, refs, aceitar, joga, anda, mundo } = abrir()
    if (poquer.robo === undefined) throw new Error('o pôquer precisa de robô')
    const escolher = vi.spyOn(poquer.robo, 'escolher')
    m.entrega(m.s.desafiarNaMesa('mesa-1', 'poquer', refs(['Ana', 'Bia']), mundo, { ritmo: 0, pilha: 0 }, 2))
    m.escoa()
    aceitar('Ana')
    aceitar('Bia')
    paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
    m.escoa()
    expect(partida('Eva')?.nomes.slice(0, 3)).toEqual(['Mestre', 'Ana', 'Bia'])
    expect(partida('Eva')?.robos).toEqual([3, 4])
    const osRobos = partida('Eva')?.nomes.slice(3) ?? []
    for (const nome of osRobos) expect(NOMES_DOS_ROBOS_DO_POQUER).toContain(nome)

    const acaso = acasoDe(15)
    const LUGAR: Readonly<Record<string, number | null>> = { Mestre: 0, Ana: 1, Bia: 2, Eva: null }
    const NO_LUGAR = ['Mestre', 'Ana', 'Bia'] as const
    const viu = { trocas: 0, virando: 0, tempo: 0, cartas: 0, biaDeVolta: 0 }
    let foraDoAr = false
    for (let i = 0; i < 4000 && agora().fim === null; i += 1) {
      const desde = m.resultados.length
      const antes = agora()
      if (i === 60) {
        paginas.Bia.cai()
        foraDoAr = true
        expect(partida('Ana')?.conectados).toEqual([true, true, false, true, true])
      } else if (i === 200) {
        paginas.Bia.recarrega()
        foraDoAr = false
        expect(partida('Ana')?.conectados).toEqual([true, true, true, true, true])
      } else if (antes.fase === 'apostando' && antes.vezDe < 3 && !(foraDoAr && antes.vezDe === 2) && acaso() < 0.95) {
        joga(NO_LUGAR[antes.vezDe], (lances) => {
          const sorte = acaso()
          if (sorte < 0.04) return lances.length - 1
          return sorte < 0.15 ? Math.floor(acaso() * lances.length) : Math.max(0, lances.findIndex((l) => l.tipo === 'passar' || l.tipo === 'pagar'))
        })
      } else anda()
      if (agora().fase === 'virando') viu.virando += 1
      const ultimoVisto = antes.eventos.at(-1)?.n ?? 0
      const novos = agora().eventos.filter((e) => e.n > ultimoVisto)
      const oTempoAcabou = novos.some((e) => e.tipo === 'tempo')
      if (oTempoAcabou) viu.tempo += 1
      if (i > 200 && antes.vezDe === 2 && novos.length > 0 && !oTempoAcabou) viu.biaDeVolta += 1

      const permitidas = (nome: string): Set<string> => new Set([...visiveis(antes, LUGAR[nome]), ...visiveis(agora(), LUGAR[nome])])
      const textos = m.resultados.slice(desde).flatMap((r) => r.outbound.map(({ clientId, msg }) => ({ nome: clientId.split('-')[1], texto: JSON.stringify(msg) })))
      for (const { nome, texto } of [...textos, { nome: 'Mestre', texto: JSON.stringify(doMestre()) }]) {
        const pode = permitidas(nome)
        for (const carta of cartasNoTexto(texto)) {
          viu.cartas += 1
          expect(pode.has(carta), `${carta} chegou a ${nome}`).toBe(true)
        }
        expect(texto).not.toMatch(/monte|queimadas|sorteio|agiuCom|retiradas/)
      }

      // A Ana pede a mesa de novo com outro baralho por baixo: nem uma letra muda, nem o tempo que falta.
      if (i % 9 === 0 && agora().fim === null) {
        const recebe = (): string => {
          paginas.Ana.conexao.assistirMesaDeJogo('mesa-1')
          m.escoa()
          return JSON.stringify(m.resultados.at(-1)?.outbound)
        }
        const uma = recebe()
        expect(uma).toContain('jogoDeMesa.estado')
        trocarEscondidas(agora(), 1, acaso)
        expect(recebe()).toBe(uma)
        viu.trocas += 1
      }
    }
    expect(agora().fim).not.toBeNull()
    expect(viu.trocas).toBeGreaterThan(20)
    expect(viu.virando).toBeGreaterThan(3)
    expect(viu.tempo).toBeGreaterThan(2)
    expect(viu.biaDeVolta).toBeGreaterThan(2)
    expect(viu.cartas).toBeGreaterThan(2000)
    // O jeito de jogar vem do nome sentado: sem ele, todo robô joga igual.
    expect(new Set(escolher.mock.calls.map(([visao, , , nome]) => `${visao.meuLugar} ${nome}`))).toEqual(new Set(osRobos.map((nome, i) => `${i + 3} ${nome}`)))
  }, 20_000)

  it('o tempo é de quem está na vez: em batalha não se começa, a cena em pausa o congela, quem caiu não segura a mesa duas vezes, e sem gente viva o jogo acaba', () => {
    const { m, batalha, paginas, partida, doMestre, refs, aceitar, joga, anda, andaAte, mundo } = abrir()
    paginas.Ana.conexao.abrirMesaDeJogo('mesa-1')
    m.escoa()
    const aAnaDesafia = (): void => {
      paginas.Ana.conexao.desafiarNaMesa('mesa-1', 'poquer', refs(['Bia']), {}, 1)
      m.escoa()
    }
    batalha.ligada = true
    aAnaDesafia()
    expect(paginas.Ana.estado().jogoDeMesaRecusada?.motivo).toBe('batalha')
    expect(m.s.desafiarNaMesa('mesa-1', 'poquer', refs(['Bia']), mundo).desafio).toEqual({ ok: false, motivo: 'batalha' })
    expect(m.s.jogosDeMesa().convites).toEqual([])
    // Só o jogo com relógio espera a batalha: os outros seguem como sempre.
    const damas = m.s.desafiarNaMesa('mesa-1', 'damas', refs(['Bia']), mundo).desafio
    expect(damas.ok).toBe(true)
    if (damas.ok) m.entrega(m.s.encerrarPartidaDeMesa(damas.convite))
    batalha.ligada = false
    aAnaDesafia()
    aceitar('Bia')
    // O mestre assiste e liga "Ver as mãos": as cartas ficam na tela dele, e a mesa sabe.
    m.entrega(m.s.verAsMaosNaMesa(doMestre()?.partida ?? '', true))
    m.escoa()
    expect(doMestre()?.maosAbertas).toEqual(agora().jogadores.map((j) => j.cartas))
    expect(partida('Ana')?.mestreVe).toBe(true)
    expect(cartasNoTexto(JSON.stringify(partida('Ana')))).toEqual(agora().jogadores[0].cartas)

    const daAna = (): boolean => agora().fase === 'apostando' && agora().vezDe === 0
    const seguir = (lances: readonly LancePoquer[]): number => lances.findIndex((l) => l.tipo === 'passar' || l.tipo === 'pagar')
    andaAte(() => daAna() || agora().vezDe === 1)
    if (!daAna()) joga('Bia', seguir)
    andaAte(daAna)
    expect(partida('Ana')?.restaMs).toBe(30_000)

    m.passa(12_000)
    m.entrega(m.s.setScenePaused('s-taverna', true, mundo))
    anda()
    expect(partida('Ana')).toMatchObject({ restaMs: 18_000, parada: true })
    const parada = agora()
    m.passa(300_000)
    anda()
    expect(agora()).toBe(parada)
    m.entrega(m.s.setScenePaused('s-taverna', false, mundo))
    anda()
    expect(partida('Ana')?.parada).toBeUndefined()
    expect(partida('Ana')?.restaMs).toBeGreaterThan(16_000)

    // Ela cai: o tempo dela acaba uma vez inteiro, e na próxima a mesa espera só dois segundos.
    paginas.Ana.cai()
    const espera = (): number => {
      const desde = Date.now()
      const jogada = agora().jogada
      andaAte(() => agora().jogada !== jogada)
      return Date.now() - desde
    }
    expect(espera()).toBeGreaterThan(16_000)
    const biaSegue = (): void => {
      if (agora().fase === 'apostando' && agora().vezDe === 1) joga('Bia', seguir)
      else anda()
    }
    while (!daAna()) biaSegue()
    expect(espera()).toBeLessThan(3000)
    paginas.Ana.volta()
    while (!daAna()) biaSegue()
    expect((partida('Ana')?.visao as VisaoPoquer).minhaMao).toEqual(agora().jogadores[0].cartas) // idem
    expect(partida('Ana')?.restaMs).toBe(30_000)

    // As duas vão embora: a primeira leva a pilha, e com a segunda a mesa fecha.
    paginas.Ana.conexao.desistirNaMesa(partida('Ana')?.partida ?? '')
    m.escoa()
    expect(agora().fim).toBeNull()
    expect(agora().jogadores[0]).toMatchObject({ fichas: 0, saiu: true, colocacao: 3 })
    paginas.Bia.conexao.desistirNaMesa(partida('Bia')?.partida ?? '')
    m.escoa()
    expect(doMestre()?.acabou).toBe(true)
    expect(m.s.esperaDosRobosDaMesa(() => mundo)).toBeNull()
  })
})
