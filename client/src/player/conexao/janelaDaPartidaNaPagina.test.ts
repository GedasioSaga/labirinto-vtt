/**
 * A JANELA DA PARTIDA NA PÁGINA (24/12/2026): ela não troca o jogo de quem está sentado pela mesa que ele assistia, não
 * reabre por um estado que ainda vinha a caminho, e diz o motivo com um ponto só. Mestre e páginas de verdade.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { LanceUno } from '../../lib/jogosDeMesa/uno'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import type { Token } from '../../types/map'
import { receberJogoDeMesa } from '../estadoDoJogoDeMesa'
import { mesaComQueda } from './mesaComQueda.fixture'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })
const mesa = (id: string, x: number) => ({ id, src: '', x, y: 240, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' as const })

function taverna(): HostWorld {
  return {
    open: {
      sceneId: 's-taverna',
      name: 'Taverna',
      map: {
        ...createEmptyMap('m-taverna', 'Taverna', 30, 10, 50),
        floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
        tokens: [ficha('t-ana', 180), ficha('t-bia', 220), ficha('t-eva', 260)],
        props: [mesa('mesa-1', 200), mesa('mesa-2', 280)],
      },
    },
    background: [],
  }
}

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function abrir() {
  const mundo = taverna()
  const m = mesaComQueda(mundo, { Ana: 't-ana', Bia: 't-bia', Eva: 't-eva' })
  const paginas = { Ana: m.pagina('Ana'), Bia: m.pagina('Bia'), Eva: m.pagina('Eva') }
  const refs = (mesaDeJogo: string, nomes: readonly string[]): string[] => (m.s.ofertaDaMesa(mesaDeJogo, mundo)?.convidaveis ?? []).filter((c) => nomes.includes(c.nome)).map((c) => c.ref)
  const partidaDe = (nome: keyof typeof paginas) => paginas[nome].estado().jogoDeMesa?.partida
  /** O mestre desafia; as chamadas aceitam pela tela delas. */
  const comecar = (mesaDeJogo: string, jogo: 'damas' | 'uno', nomes: (keyof typeof paginas)[]): string => {
    const { desafio, ...saida } = m.s.desafiarNaMesa(mesaDeJogo, jogo, refs(mesaDeJogo, nomes), mundo)
    if (!desafio.ok) throw new Error(desafio.motivo)
    m.entrega(saida)
    for (const nome of nomes) paginas[nome].conexao.responderConviteDeMesa(desafio.convite, true)
    m.escoa()
    return desafio.convite
  }
  return { m, mundo, paginas, partidaDe, comecar }
}

describe('a janela da partida na página', () => {
  it('Eva assiste às damas, senta no Uno e o lance das damas não toma a janela dela', () => {
    const { m, paginas, partidaDe, comecar } = abrir()
    const damas = comecar('mesa-1', 'damas', ['Ana'])
    paginas.Eva.conexao.assistirMesaDeJogo('mesa-1')
    m.escoa()
    expect(partidaDe('Eva')).toMatchObject({ partida: damas, lugar: null })
    const dela = comecar('mesa-2', 'uno', ['Eva'])
    m.entrega(m.s.jogarNaMesa(damas, 0, 0))
    expect(partidaDe('Eva')).toMatchObject({ partida: dela, lugar: 1 })
    // Um mestre antigo ainda mandaria o estado: a página também não troca a partida dela por uma que só olha.
    const j = paginas.Eva.estado().jogoDeMesa
    const olhada = paginas.Ana.estado().jogoDeMesa?.partida
    if (j === undefined || olhada === undefined) throw new Error('as duas jogam')
    expect(receberJogoDeMesa(j, { ...olhada, lugar: null }).partida?.partida).toBe(dela)
  })

  it('Ana sai com o lance da mesa a caminho: a janela não reabre; se a saída se perde na queda, a volta traz o lugar', () => {
    const { m, paginas, partidaDe, comecar } = abrir()
    const partida = comecar('mesa-1', 'uno', ['Ana', 'Bia'])
    const sai = (): void => {
      paginas.Ana.conexao.desistirNaMesa(partida)
      paginas.Ana.conexao.fecharPartidaDeMesa()
    }
    // Fio lento: o estado do lance já saiu do mestre quando ela clica em sair.
    m.fio.msPorMensagem = 50
    const [daVez] = (['Ana', 'Bia'] as const).filter((n) => partidaDe(n)?.vez === partidaDe(n)?.lugar)
    if (daVez === undefined) {
      const { versao, lances } = m.s.jogosDeMesa().partidas[0] ?? {}
      m.entrega(m.s.jogarNaMesa(partida, versao ?? 0, Math.max(0, ((lances ?? []) as LanceUno[]).findIndex((l) => l.tipo !== 'gritar'))))
    } else {
      const vista = partidaDe(daVez)
      paginas[daVez].conexao.jogarNaMesa({ partida, versao: vista?.versao ?? 0, indice: 0 })
      m.escoa()
    }
    sai()
    vi.advanceTimersByTime(60)
    expect(partidaDe('Ana')).toBeUndefined()
    m.escoa()
    vi.advanceTimersByTime(500)
    expect(partidaDe('Ana')).toBeUndefined()
    expect(paginas.Ana.estado().jogoDeMesa?.aviso).toBeUndefined()
  })

  it('a queda no instante de sair perde o pedido: na volta ela ainda tem o lugar, e a janela abre', () => {
    const { paginas, partidaDe, comecar } = abrir()
    const partida = comecar('mesa-1', 'uno', ['Ana', 'Bia'])
    paginas.Ana.cai()
    paginas.Ana.conexao.fecharPartidaDeMesa()
    expect(partidaDe('Ana')).toBeUndefined()
    paginas.Ana.volta()
    expect(partidaDe('Ana')).toMatchObject({ partida, lugar: 1 })
  })

  it('a mesa apagada diz o motivo com um ponto só', () => {
    const { m, mundo, paginas, comecar } = abrir()
    comecar('mesa-1', 'damas', ['Ana'])
    mundo.open.map = { ...mundo.open.map, props: [] }
    m.entrega(m.s.broadcast(mundo))
    expect(paginas.Ana.estado().jogoDeMesa).toMatchObject({ aviso: 'A mesa saiu do mapa.', partida: { vez: null } })
  })
})
