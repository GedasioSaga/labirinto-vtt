import { beforeEach, describe, expect, it, vi } from 'vitest'
import { idNoAcervoDoVerbete } from '../regras/idDoVerbeteNoAcervo'
import { ABERTA_MS, DE_VOLTA_MS, DURACAO_DO_SORTEIO_MS, TODOS_PRONTOS_MS } from '../regras/cassino/keno/ritmo'
import { cassinoDaPeca } from '../minigames/cassino/tipos'
import type { MapData, Prop, Token } from '../types/map'
import type { HostResult } from './hostSession'

/**
 * O KENO DE MUITA GENTE, da cartela ao mapa do mestre (`docs/planos/keno-2026-12-27.md`), com a store de verdade e o relógio na
 * mão do teste: as mesmas bolas para todos, uma cobrança só, e nada do que é do mestre ou da outra no fio.
 *
 * O sorteio daqui é viciado de propósito: caem o 1, o 2, até o 20, nesta ordem. Quem marcou de 1 a 7 acerta tudo.
 */
vi.mock('../regras/cassino/chave', () => ({ CASSINO_COM_JOGO: true }))
vi.mock('@tauri-apps/plugin-fs', () => ({ writeTextFile: vi.fn(), rename: vi.fn(), mkdir: vi.fn(), exists: vi.fn(async () => false), readTextFile: vi.fn(async () => Promise.reject(new Error('sem disco'))), readDir: vi.fn(async () => []), stat: vi.fn(async () => ({ mtime: null })), remove: vi.fn(), copyFile: vi.fn() }))
vi.mock('@tauri-apps/plugin-dialog', () => ({ save: vi.fn(async () => null), open: vi.fn(async () => null) }))
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }))
vi.mock('@tauri-apps/api/path', () => ({ appDataDir: vi.fn(async () => 'C:/appdata'), join: vi.fn(async (...partes: string[]) => partes.join('/')), dirname: vi.fn(async (p: string) => p.slice(0, p.lastIndexOf('/'))) }))

const { applyItemsInScene, useAdventureStore } = await import('../stores/adventureStore')
const { useMapStore } = await import('../stores/mapStore')
const { createEmptyMap } = await import('../lib/mapFactory')
const { novoDesafio } = await import('../lib/desafios')
const { createHostSession } = await import('./hostSession')

const BOLAS = Array.from({ length: 20 }, (_, i) => i + 1)
const SETE = [1, 2, 3, 4, 5, 6, 7]
/** A cartela e o saldo da Bia: números que não se confundem com nenhum outro do fio. */
const DA_BIA = [71, 72, 73, 74, 75, 76, 77, 78, 79, 80]
const SALDO_DA_BIA = 424_242
const PREMIO_SECRETO = 'Coroa do Rei Afogado'
const PREMIO_ID = idNoAcervoDoVerbete('v-coroa')

const ficha = (id: string, x: number, characterId: string | null = null): Token => ({ id, characterId, name: id, x, y: 225, size: 1, image: null })
const PAINEL: Prop = { id: 'painel', src: '', x: 225, y: 175, width: 150, height: 50, rotation: 0, linkedMapPath: null, mobilia: 'painelDeKeno' }
const SALDO = 100

function salao(contas: NonNullable<MapData['cassino']>['contas'], tokens = [ficha('ana', 225), ficha('bia', 275)]): MapData {
  return {
    ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
    tokens,
    props: [PAINEL],
    desafios: [{ ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'painel' }), minigame: { ...cassinoDaPeca('keno'), nivel: 'impiedoso', premioItemId: PREMIO_ID } }],
    cassino: { contas },
  }
}
const DAS_DUAS = [{ de: 'ana', nome: 'ana', mentira: SALDO }, { de: 'bia', nome: 'bia', mentira: SALDO_DA_BIA }]

function sala(mapa: MapData) {
  useMapStore.getState().loadMap(mapa)
  let ids = 0
  let relogio = 1_000_000
  let naBatalha = false
  let mapaRecusa = false
  const fio: { para: string; texto: string }[] = []
  const s = createHostSession({
    code: 'PR12AB', visionRadius: 900, now: () => relogio, randomId: () => `id-${(ids += 1)}`, sorteioDoCassino: () => 0, getBatalha: () => naBatalha,
    pecaDoAcervo: () => ({ nome: PREMIO_SECRETO }),
  })
  const mundo = () => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] })
  /** Como `completeItems` da ponte: grava antes de mandar, e o mapa que não aceita troca a resposta. */
  const vale = (r: HostResult) => {
    const gravou = r.applyItems === undefined || (!mapaRecusa && applyItemsInScene(r.applyItems))
    const outbound = gravou ? r.outbound : (r.seNaoGravar?.() ?? [])
    fio.push(...outbound.map(({ clientId, msg }) => ({ para: clientId, texto: JSON.stringify(msg) })))
    return outbound.map(({ clientId, msg }) => ({ para: clientId, msg }))
  }
  type Saida = ReturnType<typeof vale>[number]
  /** Como o relógio da ponte (`minijogosNaPonte.ts`): acorda na hora que a sessão pede. */
  const corre = (ms: number): Saida[] => {
    const fim = relogio + ms
    const saidas: Saida[] = []
    for (let passos = 0; ; passos++) {
      expect(passos, 'o relógio não pode rodar em falso').toBeLessThan(50)
      const espera = s.esperaDoKeno()
      if (espera === null || relogio + espera > fim) break
      relogio += espera
      saidas.push(...vale(s.passoDoKeno(mundo())))
    }
    relogio = fim
    return saidas
  }
  const entra = (quem: string, conexao = quem) => {
    const saidas = vale(s.joinWithAccount(conexao, { code: 'PR12AB', conta: { id: `conta-${quem}`, nome: quem } }, mundo()))
    const [welcome] = saidas
    if (welcome?.msg.type !== 'welcome') throw new Error('esperava welcome')
    vale(s.assignToken(welcome.msg.playerId, quem))
    return saidas
  }
  const manda = (conexao: string, msg: Record<string, unknown>) => vale(s.handleMessage(conexao, JSON.stringify(msg), mundo()))
  const mesaDe = (saidas: readonly Saida[], quem: string) => saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'keno.mesa' ? [msg] : [])).at(-1)
  const sorteioDe = (saidas: readonly Saida[], quem: string) => saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'keno.sorteio' ? [msg] : [])).at(-1)
  const recusaDe = (saidas: readonly Saida[], quem: string) => saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'cassino.recusado' ? [msg.motivo] : [])).at(-1)
  const abre = (quem: string) => {
    const saidas = manda(quem, { type: 'cassino.pedir', pinId: 'd1' })
    const maquina = saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'cassino.maquina' ? [msg] : [])).at(-1)
    const mesa = mesaDe(saidas, quem)
    if (maquina === undefined || mesa === undefined) throw new Error('o painel não abriu')
    return { sessao: maquina.sessao, rodada: mesa.rodada, maquina }
  }
  const aposta = (quem: string, onde: { sessao: string; rodada: string }, numeros: number[], valor = 1, tokenId = quem) =>
    manda(quem, { type: 'keno.apostar', sessao: onde.sessao, rodada: onde.rodada, pinId: 'd1', tokenId, numeros, valor })
  for (const { id } of mapa.tokens) entra(id)
  vale(s.broadcast(mundo()))
  return {
    s, fio, corre, entra, manda, abre, aposta, mesaDe, sorteioDe, recusaDe,
    difunde: () => vale(s.broadcast(mundo())),
    cai: (conexao: string) => vale(s.disconnect(conexao)),
    pausar: (pausada: boolean) => vale(s.setScenePaused('s', pausada, mundo())),
    batalha: (vale_: boolean) => (naBatalha = vale_),
    recusarNoMapa: (recusa: boolean) => (mapaRecusa = recusa),
    espera: () => s.esperaDoKeno(),
  }
}

const saldoDe = (de: string): number | undefined => useMapStore.getState().map.cassino?.contas?.find((conta) => conta.de === de)?.mentira
const mochilaDe = (id: string) => useMapStore.getState().map.tokens.find((token) => token.id === id)?.mochila ?? []

beforeEach(() => useAdventureStore.getState().reset())

describe('a rodada do keno no fio e no mapa', () => {
  it('Ana e Bia veem as mesmas 20 bolas; cada uma paga e recebe uma vez só, com dois cliques, cartela trocada e Ctrl+Z', () => {
    const m = sala(salao(DAS_DUAS))
    useMapStore.getState().moveToken('bia', 275, 275)
    const ana = m.abre('ana')
    const bia = m.abre('bia')
    expect(bia.rodada, 'a mesma rodada').toBe(ana.rodada)
    expect(m.espera(), 'sem cartela, nada corre').toBeNull()

    expect(m.mesaDe(m.aposta('bia', bia, [3, 40]), 'ana'), 'Ana só vê as contagens').toEqual({ type: 'keno.mesa', sessao: ana.sessao, rodada: ana.rodada, naMesa: 2, prontos: 1, faltaMs: ABERTA_MS })
    expect(m.aposta('bia', bia, DA_BIA, 10).map(({ para }) => para), 'a segunda cartela troca a primeira, e Ana nem fica sabendo').toEqual(['bia'])
    expect(m.corre(ABERTA_MS - 1_000), 'ninguém confirma por ninguém: a rodada espera a Ana').toEqual([])
    m.aposta('ana', ana, SETE)
    m.aposta('ana', ana, SETE)
    expect(m.espera(), 'o relógio não recomeça, e com 1 segundo no relógio os prontos não o esticam').toBe(1_000)
    expect([saldoDe('ana'), saldoDe('bia')], 'confirmar não cobra').toEqual([SALDO, SALDO_DA_BIA])

    const saidas = m.corre(1_000)
    const [daAna, daBia] = [m.sorteioDe(saidas, 'ana'), m.sorteioDe(saidas, 'bia')]
    expect([daAna?.bolas, daBia?.bolas]).toEqual([BOLAS, BOLAS])
    expect(daAna).toMatchObject({ dourada: 1, passaramMs: 0, minha: { numeros: SETE, valor: 1, acertos: 7, premio: 1000, grande: true, levouOPremio: true }, conta: { saldo: SALDO - 1 + 1000 } })
    expect(daBia).toMatchObject({ minha: { numeros: DA_BIA, acertos: 0, premio: 0 }, conta: { saldo: SALDO_DA_BIA - 10 } })
    const pago = [SALDO - 1 + 1000, SALDO_DA_BIA - 10]
    expect([saldoDe('ana'), saldoDe('bia')]).toEqual(pago)
    expect(mochilaDe('ana').map(({ nome }) => nome), 'o prêmio que ela não conhece entra com o nome fechado').toEqual(['Item desconhecido'])
    expect(m.difunde().filter(({ msg }) => msg.type === 'cassino.conta'), 'o saldo novo só vai com as bolas').toEqual([])

    expect(m.aposta('ana', ana, SETE).flatMap(({ para, msg }) => (para === 'ana' ? [msg.type] : [])), 'a rodada fechou: volta o sorteio, e nada se cobra').toEqual(['keno.sorteio'])
    useMapStore.getState().undo()
    expect([saldoDe('ana'), saldoDe('bia')], 'Ctrl+Z do mestre').toEqual(pago)
    useMapStore.getState().redo()
    expect([saldoDe('ana'), saldoDe('bia')], 'e o refazer').toEqual(pago)

    // As duas já viram: a próxima rodada abre sem esperar o fim.
    m.corre(3_000)
    m.manda('ana', { type: 'keno.vi', sessao: ana.sessao, rodada: ana.rodada })
    const abriu = m.manda('bia', { type: 'keno.vi', sessao: bia.sessao, rodada: bia.rodada })
    expect(m.mesaDe(abriu, 'ana')).toMatchObject({ naMesa: 2, prontos: 0 })
    expect(m.mesaDe(abriu, 'ana')?.rodada).not.toBe(ana.rodada)
    expect(m.corre(60_000), 'sem cartela não há sorteio').toEqual([])
    expect([saldoDe('ana'), saldoDe('bia')]).toEqual(pago)
  })

  it('a pausa, a batalha, sair da peça e o mapa que não aceita não cobram ninguém; e o mesmo personagem em duas telas não gasta a mesma ficha', () => {
    for (const [nome, estraga, motivo] of [
      ['pausa', (m: ReturnType<typeof sala>) => m.pausar(true), 'pausa'],
      ['batalha', (m: ReturnType<typeof sala>) => m.batalha(true), 'batalha'],
      ['o mapa recusa', (m: ReturnType<typeof sala>) => m.recusarNoMapa(true), 'indisponivel'],
    ] as const) {
      const m = sala(salao(DAS_DUAS))
      const ana = m.abre('ana')
      m.aposta('ana', ana, SETE)
      estraga(m)
      const saidas = m.corre(ABERTA_MS)
      expect(m.recusaDe(saidas, 'ana'), nome).toBe(motivo)
      expect(m.sorteioDe(saidas, 'ana'), `${nome}: bola nenhuma cai`).toBeUndefined()
      expect(m.mesaDe(saidas, 'ana')?.rodada, `${nome}: outra rodada`).not.toBe(ana.rodada)
      expect([saldoDe('ana'), mochilaDe('ana').length], nome).toEqual([SALDO, 0])
    }

    const saiu = sala(salao(DAS_DUAS))
    const ana = saiu.abre('ana')
    saiu.aposta('ana', ana, SETE)
    saiu.manda('ana', { type: 'cassino.sair', sessao: ana.sessao })
    expect(saiu.corre(ABERTA_MS)).toEqual([])
    expect(saldoDe('ana')).toBe(SALDO)

    const duas = sala(salao([{ de: 'p_ana', nome: 'ana', mentira: 1 }], [ficha('ana', 225, 'p_ana'), ficha('bia', 275, 'p_ana')]))
    const [uma, outra] = [duas.abre('ana'), duas.abre('bia')]
    duas.aposta('ana', uma, [50])
    duas.aposta('bia', outra, SETE)
    const saidas = duas.corre(TODOS_PRONTOS_MS)
    expect(duas.recusaDe(saidas, 'bia'), 'a ficha já era da primeira cartela').toBe('fichas')
    expect(duas.sorteioDe(saidas, 'bia')?.minha, 'ela assiste').toBeUndefined()
    expect(saldoDe('p_ana')).toBe(0)
  })

  it('quem cai com a cartela na mesa volta com o resultado; e se todos os donos caem, o relógio espera a volta', () => {
    const m = sala(salao(DAS_DUAS))
    const [ana, bia] = [m.abre('ana'), m.abre('bia')]
    m.aposta('bia', bia, SETE)
    m.corre(ABERTA_MS - 2_000)
    m.cai('bia')
    expect(m.corre(60_000).some(({ msg }) => msg.type === 'keno.sorteio'), 'o único dono de cartela caiu').toBe(false)
    const volta = m.entra('bia', 'bia-2')
    expect(m.mesaDe(volta, 'bia-2')).toMatchObject({ rodada: bia.rodada, faltaMs: DE_VOLTA_MS, minha: { numeros: SETE, valor: 1 } })

    m.aposta('ana', ana, [80])
    m.cai('bia-2')
    const sorteio = m.sorteioDe(m.corre(DE_VOLTA_MS), 'ana')
    expect(sorteio?.minha).toMatchObject({ acertos: 0 })
    expect(saldoDe('bia'), 'a cartela dela jogou').toBe(SALDO_DA_BIA - 1 + 1000)
    m.corre(DURACAO_DO_SORTEIO_MS * 2)
    const tarde = m.entra('bia', 'bia-3')
    const doFim = m.sorteioDe(tarde, 'bia-3')
    expect(doFim).toMatchObject({ rodada: bia.rodada, bolas: BOLAS, minha: { premio: 1000 } })
    expect(doFim?.passaramMs).toBeGreaterThanOrEqual(DURACAO_DO_SORTEIO_MS)
    expect(doFim?.conta, 'as fichas já vieram na peça').toBeUndefined()
    expect(tarde.flatMap(({ para, msg }) => (para === 'bia-3' && msg.type.startsWith('keno.') ? [msg.type] : [])), 'o resultado antes da rodada nova').toEqual(['keno.sorteio', 'keno.mesa'])
    m.manda('bia-3', { type: 'keno.vi', sessao: bia.sessao, rodada: bia.rodada })
    m.cai('bia-3')
    expect(m.sorteioDe(m.entra('bia', 'bia-4'), 'bia-4'), 'já viu: não repete').toBeUndefined()
  })

  it('nenhuma bola sai antes de a rodada fechar; e do nível, da chance, do prêmio secreto e da outra não sai nada, em fase nenhuma', () => {
    const m = sala(salao(DAS_DUAS))
    const ana = m.abre('ana')
    const bia = m.abre('bia')
    m.aposta('bia', bia, DA_BIA, 10)
    m.aposta('ana', ana, SETE)
    m.difunde()
    expect(m.fio.map(({ texto }) => texto).join('\n'), 'antes do fechamento').not.toContain('"bolas"')
    m.corre(TODOS_PRONTOS_MS + DURACAO_DO_SORTEIO_MS)
    m.difunde()
    m.cai('ana')
    m.entra('ana', 'ana-2')
    const daAna = m.fio.filter(({ para }) => para.startsWith('ana')).map(({ texto }) => texto).join('\n')
    for (const segredo of [String(SALDO_DA_BIA), String(SALDO_DA_BIA - 10), JSON.stringify(DA_BIA), '71,72', '"contas"', '"valor":10', bia.sessao]) expect(daAna, segredo).not.toContain(segredo)
    const tudo = m.fio.map(({ texto }) => texto).join('\n')
    for (const segredo of ['nivel', 'impiedoso', PREMIO_SECRETO, PREMIO_ID, 'premioItemId', 'devolucao', 'chance', '"viram"']) expect(tudo, segredo).not.toContain(segredo)
    expect(ana.maquina, 'da dourada ela sabe quanto vale').toMatchObject({ peca: 'keno', dourada: 1 })
  })
})
