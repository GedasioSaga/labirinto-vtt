/**
 * O SEGREDO DO TRUCO (24/12/2026), com o mestre e as páginas de verdade: cada carta é um texto único, então ela mesma é a
 * isca. Em toda mensagem que sai do mestre só pode haver carta da mão de quem recebe ou carta que já foi à mesa de cara
 * para cima. Na mão de onze a dupla que decide vê também a mão do parceiro, só até decidir; na de ferro ninguém recebe
 * a própria; e a carta coberta não sai nunca.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BARALHO_DO_TRUCO, duplaDe, truco, type EstadoTruco, type LanceTruco, type VisaoTruco } from '../../lib/jogosDeMesa/truco'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import type { Token } from '../../types/map'
import { mesaComQueda } from './mesaComQueda.fixture'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })
const NOMES = ['Ana', 'Bia', 'Caio', 'Davi'] as const
type Nome = (typeof NOMES)[number]
const QUEM = { Ana: 't-ana', Bia: 't-bia', Caio: 't-caio', Davi: 't-davi', Eva: 't-eva' }

function taverna(): HostWorld {
  return {
    open: {
      sceneId: 's-taverna',
      name: 'Taverna',
      map: {
        ...createEmptyMap('m-taverna', 'Taverna', 30, 10, 50),
        floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
        tokens: [ficha('t-ana', 170), ficha('t-bia', 190), ficha('t-caio', 210), ficha('t-davi', 230), ficha('t-eva', 250)],
        props: [{ id: 'mesa-1', src: '', x: 200, y: 240, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' }],
      },
    },
    background: [],
  }
}

const cartasNo = (texto: string): string[] => BARALHO_DO_TRUCO.filter((c) => texto.includes(`"${c}"`))
const donaDa = (clientId: string): number => NOMES.findIndex((nome) => clientId.startsWith(`c-${nome}-`))

/** O estado de verdade só passa por aqui: é a régua do teste, e não o que a mesa manda. */
let deVerdade: EstadoTruco | null = null
/** As cartas que foram à mesa de cara para cima, por mão. */
const abertas = new Map<number, Set<string>>()

beforeEach(() => {
  vi.useFakeTimers()
  deVerdade = null
  abertas.clear()
  const jogar = truco.jogar
  vi.spyOn(truco, 'jogar').mockImplementation((estado, lugar, lance) => {
    const r = jogar(estado, lugar, lance)
    if (r.ok) deVerdade = r.estado
    return r
  })
})
afterEach(() => {
  vi.useRealTimers()
  vi.restoreAllMocks()
})

function abrirMesa(comecarCom?: (e: EstadoTruco) => EstadoTruco) {
  const mundo = taverna()
  const m = mesaComQueda(mundo, QUEM)
  const paginas = { Ana: m.pagina('Ana'), Bia: m.pagina('Bia'), Caio: m.pagina('Caio'), Davi: m.pagina('Davi'), Eva: m.pagina('Eva') }
  const comecar = truco.comecar
  vi.spyOn(truco, 'comecar').mockImplementation((lugares, semente, opcoes) => (deVerdade = comecarCom === undefined ? comecar(lugares, semente, opcoes) : comecarCom(comecar(lugares, semente, opcoes))))
  const refs = (nomes: readonly string[]): string[] => nomes.flatMap((nome) => (m.s.ofertaDaMesa('mesa-1', mundo)?.convidaveis ?? []).filter((c) => c.nome === nome).map((c) => c.ref))
  const visao = (nome: keyof typeof paginas): VisaoTruco | undefined => paginas[nome].estado().jogoDeMesa?.partida?.visao as VisaoTruco | undefined // a única partida aberta aqui é de Truco
  paginas.Ana.conexao.abrirMesaDeJogo('mesa-1')
  m.escoa()
  // Lugares: Ana e Caio contra Bia e Davi.
  expect(paginas.Ana.conexao.desafiarNaMesa('mesa-1', 'truco', refs(['Bia', 'Caio', 'Davi']), { coberta: 1 })).toBe(true)
  m.escoa()
  for (const nome of ['Bia', 'Caio', 'Davi'] as const) {
    paginas[nome].conexao.responderConviteDeMesa(paginas[nome].estado().jogoDeMesa?.convites[0]?.convite ?? '', true)
    m.escoa()
  }
  paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
  m.escoa()
  /** O lance escolhido na tela dela. */
  const faz = (nome: Nome, qual: (l: LanceTruco) => boolean): boolean => {
    const partida = paginas[nome].estado().jogoDeMesa?.partida
    const indice = ((partida?.lances ?? []) as LanceTruco[]).findIndex(qual) // idem
    if (partida === undefined || indice < 0) return false
    paginas[nome].conexao.jogarNaMesa({ partida: partida.partida, versao: partida.versao, indice })
    m.escoa()
    return true
  }
  return { m, paginas, visao, faz }
}

/** Confere as mensagens novas contra o estado de verdade de antes e de depois do lance. */
function conferir(mesa: ReturnType<typeof abrirMesa>, desde: number, antes: EstadoTruco | null): number {
  let conferidas = 0
  const estados = [antes, deVerdade].flatMap((e) => (e === null ? [] : [e]))
  for (const e of estados) {
    const naMao = abertas.get(e.mao) ?? new Set<string>()
    for (const j of [...e.vaza, ...e.vazas.flatMap((v) => v.cartas)]) if (!j.coberta) naMao.add(j.carta)
    abertas.set(e.mao, naMao)
  }
  for (const { outbound } of mesa.m.resultados.slice(desde)) {
    for (const { clientId, msg } of outbound) {
      const texto = JSON.stringify(msg)
      expect(texto).not.toContain('maosAbertas')
      const lugar = donaDa(clientId)
      for (const carta of cartasNo(texto)) {
        conferidas += 1
        const pode = estados.some((e) => {
          const naMesa = [...e.vaza, ...e.vazas.flatMap((v) => v.cartas)].some((j) => j.carta === carta && !j.coberta)
          const minha = lugar >= 0 && !e.ferro && e.maos[lugar]?.includes(carta) === true
          const doParceiro = lugar >= 0 && e.decide === duplaDe(lugar) && e.maos[(lugar + 2) % 4]?.includes(carta) === true
          return naMesa || carta === e.vira || minha || doParceiro
        })
        // Os eventos ainda contam as cartas de cara para cima das mãos que acabaram de fechar.
        const contada = estados.some((e) => [e.mao, e.mao - 1, e.mao - 2].some((mao) => abertas.get(mao)?.has(carta)))
        expect(pode || contada, `${carta} foi para ${clientId}`).toBe(true)
      }
    }
  }
  return conferidas
}

describe('truco: a mão, o monte e a carta coberta não saem do mestre', () => {
  it('quatro em duplas e uma assistindo, com queda, volta e cartas cobertas: nenhuma mensagem leva carta que não devia', () => {
    const mesa = abrirMesa()
    const { m, paginas, visao, faz } = mesa
    expect(visao('Eva')?.minhaMao).toBeNull()
    expect(visao('Caio')?.minhaMao).toEqual(deVerdade?.maos[2])
    let conferidas = 0
    let cobertas = 0
    for (let i = 0; i < 420 && deVerdade?.fim === null; i += 1) {
      const desde = m.resultados.length
      const antes = deVerdade
      if (i === 30) {
        const mao = visao('Bia')?.minhaMao
        paginas.Bia.cai()
        expect(paginas.Ana.estado().jogoDeMesa?.partida?.conectados).toEqual([true, false, true, true])
        paginas.Bia.volta()
        expect(visao('Bia')?.minhaMao).toEqual(mao)
      } else {
        // A cada 5 lances alguém pede; a cada 3, quem pode cobre; o resto joga a primeira.
        const jeitos: ((l: LanceTruco) => boolean)[] = [(l) => l.tipo === 'continuar', (l) => l.tipo === 'aceitar', (l) => i % 5 === 0 && l.tipo === 'pedir', (l) => i % 3 === 0 && l.tipo === 'jogar' && l.coberta === true, (l) => l.tipo === 'jogar']
        expect(jeitos.some((qual) => NOMES.some((nome) => faz(nome, qual)))).toBe(true)
        if (deVerdade?.eventos.some((ev) => ev.tipo === 'cobriu')) cobertas += 1
      }
      conferidas += conferir(mesa, desde, antes)
    }
    expect(deVerdade?.fim).not.toBeNull()
    expect(conferidas).toBeGreaterThan(1000)
    expect(cobertas).toBeGreaterThan(5)
  })

  it('mão de onze: só a dupla que decide recebe a mão do parceiro, e ela some na decisão', () => {
    const { visao, faz } = abrirMesa((e) => ({ ...e, placar: [11, 5], fimDaMao: { venceu: null, ganhou: 0, motivo: 'vazas' } }))
    expect(NOMES.some((nome) => faz(nome, (l) => l.tipo === 'continuar'))).toBe(true)
    expect(deVerdade?.decide).toBe(0)
    expect([visao('Ana')?.maoDoParceiro, visao('Caio')?.maoDoParceiro]).toEqual([deVerdade?.maos[2], deVerdade?.maos[0]])
    for (const nome of ['Bia', 'Davi', 'Eva'] as const) expect(visao(nome)?.maoDoParceiro).toBeNull()
    // Quem responde primeiro é o parceiro de quem a mesa aponta: a dupla inteira pode.
    expect(faz('Caio', (l) => l.tipo === 'aceitar')).toBe(true)
    for (const nome of [...NOMES, 'Eva'] as const) expect(visao(nome)?.maoDoParceiro).toBeNull()
  })

  it('mão de ferro: a página não recebe nem a própria mão', () => {
    const { m, visao, faz } = abrirMesa((e) => ({ ...e, placar: [11, 11], fimDaMao: { venceu: null, ganhou: 0, motivo: 'vazas' } }))
    const desde = m.resultados.length
    expect(NOMES.some((nome) => faz(nome, (l) => l.tipo === 'continuar'))).toBe(true)
    for (const nome of NOMES) expect(visao(nome)?.minhaMao).toEqual([null, null, null])
    const saiu = JSON.stringify(m.resultados.slice(desde))
    expect(deVerdade?.maos.flat().filter((c) => saiu.includes(`"${c}"`))).toEqual([])
    const primeira = deVerdade?.maos[deVerdade.vez]?.[1]
    expect(NOMES.some((nome) => faz(nome, (l) => l.tipo === 'jogar' && l.posicao === 1))).toBe(true)
    expect(visao('Eva')?.vaza[0]?.carta).toBe(primeira)
  })
})
