/**
 * O SEGREDO DO UNO (24/12/2026), com o mestre e as páginas de verdade: cada carta é um texto único, então ela mesma é a
 * isca. Em toda mensagem que sai do mestre só pode haver carta da mão de quem recebe ou carta que já foi à mesa. Vale
 * na partida inteira, na queda e na volta, para quem assiste e com "Ver as mãos" ligado.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { BARALHO_DO_UNO, type LanceUno, type VisaoUno } from '../../lib/jogosDeMesa/uno'
import { createEmptyMap } from '../../lib/mapFactory'
import type { HostWorld } from '../../net/hostSession'
import type { Token } from '../../types/map'
import { mesaComQueda } from './mesaComQueda.fixture'

const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 200, size: 1, image: null })
const QUEM = { Ana: 't-ana', Bia: 't-bia', Eva: 't-eva' }

function taverna(): HostWorld {
  return {
    open: {
      sceneId: 's-taverna',
      name: 'Taverna',
      map: {
        ...createEmptyMap('m-taverna', 'Taverna', 30, 10, 50),
        floor: [{ id: 'chao', shape: { kind: 'rect', cx: 750, cy: 250, w: 1500, h: 500 }, op: 'add', modifiers: {} }],
        tokens: [ficha('t-ana', 180), ficha('t-bia', 220), ficha('t-eva', 260)],
        props: [{ id: 'mesa-1', src: '', x: 200, y: 240, width: 60, height: 60, linkedMapPath: null, mobilia: 'mesaDeJogo' }],
      },
    },
    background: [],
  }
}

const cartasNo = (texto: string): string[] => BARALHO_DO_UNO.filter((c) => texto.includes(`"${c}"`))

beforeEach(() => vi.useFakeTimers())
afterEach(() => vi.useRealTimers())

function abrirMesa() {
  const mundo = taverna()
  const m = mesaComQueda(mundo, QUEM)
  const paginas = { Ana: m.pagina('Ana'), Bia: m.pagina('Bia'), Eva: m.pagina('Eva') }
  const refs = (nomes: readonly string[]): string[] => (m.s.ofertaDaMesa('mesa-1', mundo)?.convidaveis ?? []).filter((c) => nomes.includes(c.nome)).map((c) => c.ref)
  const visao = (nome: keyof typeof paginas): VisaoUno | undefined => paginas[nome].estado().jogoDeMesa?.partida?.visao as VisaoUno | undefined // a única partida aberta aqui é de Uno
  return { mundo, m, paginas, refs, visao }
}

/** O lance de quem estiver na vez, pela tela dela; devolve quantas cartas alheias foram procuradas. */
function jogarUmLance(mesa: ReturnType<typeof abrirMesa>, sentados: readonly ('Ana' | 'Bia')[]): void {
  for (const nome of sentados) {
    const partida = mesa.paginas[nome].estado().jogoDeMesa?.partida
    const lances = (partida?.lances ?? []) as LanceUno[] // idem
    if (partida === undefined || (partida.vez !== partida.lugar && !lances.some((l) => l.tipo === 'continuar'))) continue
    // A primeira que joga uma carta, se houver: a partida anda e as mãos mudam.
    const joga = lances.findIndex((l) => l.tipo === 'jogar')
    mesa.paginas[nome].conexao.jogarNaMesa({ partida: partida.partida, versao: partida.versao, indice: Math.max(0, joga) })
    mesa.m.escoa()
    return
  }
}

describe('uno: a mão e o monte não saem do mestre', () => {
  it('duas jogam e uma assiste, com queda, volta e "Ver as mãos": nenhuma mensagem leva carta alheia nem do monte', () => {
    const mesa = abrirMesa()
    const { m, mundo, paginas, refs, visao } = mesa
    const { Ana, Bia, Eva } = paginas
    expect(Ana.conexao.abrirMesaDeJogo('mesa-1')).toBe(true)
    m.escoa()
    expect(Ana.conexao.desafiarNaMesa('mesa-1', 'uno', refs(['Bia']), { empilhar: 1 })).toBe(true)
    m.escoa()
    const convite = Bia.estado().jogoDeMesa?.convites[0]
    expect(convite?.opcoes).toMatchObject({ empilhar: 1, ate: 0 })
    Bia.conexao.responderConviteDeMesa(convite?.convite ?? '', true)
    m.escoa()
    Eva.conexao.assistirMesaDeJogo('mesa-1')
    m.escoa()
    const partida = convite?.convite ?? ''
    expect(visao('Eva')?.minhaMao).toBeNull()

    // Quem é dono de cada conexão muda na queda: o nome está no id do socket da fixture.
    let conferidas = 0
    const jaNaMesa = new Set<string>()
    const conferir = (desde: number): void => {
      const maos = { Ana: visao('Ana')?.minhaMao ?? [], Bia: visao('Bia')?.minhaMao ?? [] }
      for (const c of visao('Eva')?.pilha ?? []) jaNaMesa.add(c)
      for (const { outbound } of m.resultados.slice(desde)) {
        for (const { clientId, msg } of outbound) {
          const texto = JSON.stringify(msg)
          expect(texto).not.toContain('maosAbertas')
          for (const carta of cartasNo(texto)) {
            conferidas += 1
            const dona = (['Ana', 'Bia'] as const).find((nome) => maos[nome].includes(carta))
            if (dona === undefined) expect(jaNaMesa.has(carta), `${carta} não está em mão nenhuma nem foi à mesa (${clientId})`).toBe(true)
            else expect(clientId.startsWith(`c-${dona}-`), `${carta} é da mão de ${dona} e foi para ${clientId}`).toBe(true)
          }
        }
      }
    }

    for (let i = 0; i < 160; i += 1) {
      const desde = m.resultados.length
      const rodada = visao('Eva')?.rodada
      if (i === 40) m.entrega(m.s.verAsMaosNaMesa(partida, true))
      if (i === 60) {
        const mao = visao('Ana')?.minhaMao
        Ana.cai()
        expect(Bia.estado().jogoDeMesa?.partida?.conectados).toEqual([false, true])
        Ana.volta()
        expect(visao('Ana')?.minhaMao).toEqual(mao)
      } else jogarUmLance(mesa, ['Ana', 'Bia'])
      if (visao('Eva')?.rodada !== rodada) jaNaMesa.clear()
      conferir(desde)
    }
    expect(conferidas).toBeGreaterThan(2000)

    // Com a chave ligada só a tela do mestre tem as mãos, e todas as páginas têm o aviso.
    const doMestre = m.s.jogosDeMesa().partidas[0]
    expect(doMestre?.maosAbertas).toEqual([visao('Ana')?.minhaMao, visao('Bia')?.minhaMao])
    for (const pagina of [Ana, Bia, Eva]) expect(pagina.estado().jogoDeMesa?.partida?.mestreVe).toBe(true)
    m.entrega(m.s.verAsMaosNaMesa(partida, false))
    expect(m.s.jogosDeMesa().partidas[0]).toMatchObject({ verAsMaos: false })
    expect(m.s.jogosDeMesa().partidas[0]?.maosAbertas).toBeUndefined()
    for (const pagina of [Ana, Bia, Eva]) expect(pagina.estado().jogoDeMesa?.partida?.mestreVe).toBeUndefined()
    expect(mundo.open.map.id).toBe('m-taverna')
  })

  it('o mestre que joga não tem a chave, e a tela dele só recebe a própria mão', () => {
    const { m, mundo, paginas, refs, visao } = abrirMesa()
    const { desafio, ...saida } = m.s.desafiarNaMesa('mesa-1', 'uno', refs(['Ana', 'Bia']), mundo)
    m.entrega(saida)
    if (!desafio.ok) throw new Error(desafio.motivo)
    for (const nome of ['Ana', 'Bia'] as const) paginas[nome].conexao.responderConviteDeMesa(desafio.convite, true)
    m.escoa()
    expect(m.s.verAsMaosNaMesa(desafio.convite, true).outbound).toEqual([])
    const doMestre = m.s.jogosDeMesa().partidas[0]
    expect(doMestre?.verAsMaos).toBeUndefined()
    const naTelaDele = cartasNo(JSON.stringify(doMestre))
    const alheias = [...(visao('Ana')?.minhaMao ?? []), ...(visao('Bia')?.minhaMao ?? [])]
    expect(alheias).toHaveLength(14)
    expect(naTelaDele.length).toBeGreaterThanOrEqual(7)
    expect(naTelaDele.filter((c) => alheias.includes(c))).toEqual([])
  })
})
