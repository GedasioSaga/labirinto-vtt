import { beforeEach, describe, expect, it, vi } from 'vitest'
import { idNoAcervoDoVerbete } from '../regras/idDoVerbeteNoAcervo'
import { criarSorteio } from '../lib/jogosDeMesa/sorteio'
import { NUMEROS, RELAMPAGO, type CartelaDoBingo } from '../regras/cassino/bingo/cartela'
import { CASTIGO, CONFERE_MS, FIM_MS, PRONTOS_MS } from '../regras/cassino/bingo/ritmo'
import { ABERTA_MS } from '../regras/cassino/rodada'
import { cassinoDaPeca } from '../minigames/cassino/tipos'
import type { OpcoesDoBingo } from '../regras/cassino/bingo/opcoes'
import type { MapData, Prop, Token } from '../types/map'
import type { HostResult } from './hostSession'

/**
 * O BINGO DE MUITA GENTE, da cartela ao mapa do mestre (`docs/planos/bingo-2026-12-28.md`), com a store de verdade e o relógio na
 * mão do teste: as mesmas bolas para todos, uma por vez, o grito que vale pelo que saiu, uma gravação só no fim, e nada da outra
 * no fio.
 *
 * O teste escolhe a bola (`bola`) apontando o gerador para ela; as cartelas de Ana saem com os números mais baixos de cada
 * letra (`BAIXA`), e as dos robôs, de uma semente.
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

const PRECO = 10
const SALDO = 1_000
const SALDO_DA_BIA = 424_242
const PREMIO_SECRETO = 'Coroa do Rei Afogado'
const PREMIO_ID = idNoAcervoDoVerbete('v-coroa')
/** 24 cartelas de 10 no Impiedoso: round(24 x 10 x 0,54) = 130; a linha leva um quarto. */
const VALE = { linha: 33, bingo: 97 }
/** Os números de cada letra que Ana tem, e o caminho dela até a cartela cheia: a coluna B fecha na quinta bola. */
const BAIXA: CartelaDoBingo = [1, 2, 3, 4, 5, 16, 17, 18, 19, 20, 31, 32, 0, 34, 35, 46, 47, 48, 49, 50, 61, 62, 63, 64, 65]
const DEPOIS_DO_B = BAIXA.slice(5).filter((numero) => numero !== 0)
/** De ninguém que o teste acompanha: gastam a mesa até depois do relâmpago. */
const OUTRAS = Array.from({ length: NUMEROS }, (_, i) => i + 1).filter((numero) => !BAIXA.includes(numero)).slice(0, RELAMPAGO.ate + 1 - 24)

const ficha = (id: string, x: number, characterId: string | null = null): Token => ({ id, characterId, name: id, x, y: 225, size: 1, image: null })
const objeto = (id: string, x: number, mobilia: Prop['mobilia']): Prop => ({ id, src: '', x, y: 175, width: 50, height: 50, rotation: 0, linkedMapPath: null, mobilia })
const DAS_DUAS = [{ de: 'ana', nome: 'ana', mentira: SALDO }, { de: 'bia', nome: 'bia', mentira: SALDO_DA_BIA }]

function salao(bingo?: OpcoesDoBingo, contas: NonNullable<MapData['cassino']>['contas'] = DAS_DUAS, tokens = [ficha('ana', 225), ficha('bia', 275)]): MapData {
  return {
    ...createEmptyMap('m', 'Salão', 1000, 1000, 50),
    tokens,
    props: [objeto('globo', 225, 'globoDeBingo'), objeto('painel', 275, 'painelDeKeno')],
    desafios: [
      { ...novoDesafio('d1', 'cassino', { tipo: 'objeto', propId: 'globo' }), minigame: { ...cassinoDaPeca('bingo'), nivel: 'impiedoso', apostaMinima: PRECO, premioItemId: PREMIO_ID, ...(bingo === undefined ? {} : { bingo }) } },
      { ...novoDesafio('d2', 'cassino', { tipo: 'objeto', propId: 'painel' }), minigame: cassinoDaPeca('keno') },
    ],
    cassino: { contas },
  }
}

function sala(mapa: MapData) {
  useMapStore.getState().loadMap(mapa)
  let ids = 0
  let relogio = 1_000_000
  let naBatalha = false
  let mapaRecusa = false
  let gravacoes = 0
  const semente = criarSorteio(2812)
  let dado = semente
  const fio: { para: string; texto: string }[] = []
  const s = createHostSession({
    code: 'PR12AB', visionRadius: 900, now: () => relogio, randomId: () => `id-${(ids += 1)}`, sorteioDoCassino: () => dado(), getBatalha: () => naBatalha,
    pecaDoAcervo: () => ({ nome: PREMIO_SECRETO }),
  })
  const mundo = () => ({ open: { sceneId: 's', name: 'Salão', map: useMapStore.getState().map }, background: [] })
  const vale = (r: HostResult) => {
    const gravou = r.applyItems === undefined || (!mapaRecusa && applyItemsInScene(r.applyItems))
    if (r.applyItems !== undefined && gravou) gravacoes += 1
    const outbound = gravou ? r.outbound : (r.seNaoGravar?.() ?? [])
    fio.push(...outbound.map(({ clientId, msg }) => ({ para: clientId, texto: JSON.stringify(msg) })))
    return outbound.map(({ clientId, msg }) => ({ para: clientId, msg }))
  }
  type Saida = ReturnType<typeof vale>[number]
  /** Como os relógios da ponte (`minijogosNaPonte.ts`): acorda na hora que a sessão pede, até `para` ou até passar `ms`. */
  const corre = (ms: number, para: () => boolean = () => false): Saida[] => {
    const fim = relogio + ms
    const saidas: Saida[] = []
    for (let passos = 0; !para(); passos++) {
      expect(passos, 'o relógio não pode rodar em falso').toBeLessThan(400)
      const espera = s.esperaDoBingo()
      if (espera === null || relogio + espera > fim) {
        relogio = fim
        break
      }
      relogio += espera
      saidas.push(...vale(s.passoDoBingo(mundo())))
    }
    return saidas
  }
  /** A mesa como o mestre a vê. */
  const mesa = () => {
    const achada = s.cassino().find(({ bingo }) => bingo !== undefined)?.bingo?.mesa
    if (achada === undefined) throw new Error('sem mesa de bingo')
    return achada
  }
  /** Canta estas bolas, nesta ordem. */
  const bolas = (numeros: readonly number[]): Saida[] =>
    numeros.flatMap((numero) => {
      const { sairam } = mesa()
      const noGlobo = Array.from({ length: NUMEROS }, (_, i) => i + 1).filter((um) => !sairam.includes(um))
      dado = () => (noGlobo.indexOf(numero) + 0.5) / noGlobo.length
      const saidas = corre(30_000, () => mesa().sairam.length > sairam.length)
      dado = semente
      expect(mesa().sairam.at(-1)).toBe(numero)
      return saidas
    })
  const entra = (quem: string, conexao = quem) => {
    const saidas = vale(s.joinWithAccount(conexao, { code: 'PR12AB', conta: { id: `conta-${quem}`, nome: quem } }, mundo()))
    const [welcome] = saidas
    if (welcome?.msg.type !== 'welcome') throw new Error('esperava welcome')
    vale(s.assignToken(welcome.msg.playerId, quem))
    return saidas
  }
  const manda = (conexao: string, msg: Record<string, unknown>) => vale(s.handleMessage(conexao, JSON.stringify(msg), mundo()))
  const daMesa = (saidas: readonly Saida[], quem: string) => saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'bingo.mesa' ? [msg] : []))
  const abre = (quem: string, pinId = 'd1') => {
    const saidas = manda(quem, { type: 'cassino.pedir', pinId })
    const maquina = saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'cassino.maquina' ? [msg] : [])).at(-1)
    if (maquina === undefined) throw new Error('a peça não abriu')
    return { sessao: maquina.sessao, rodada: daMesa(saidas, quem).at(-1)?.mesa.rodada ?? '', maquina }
  }
  type Onde = Pick<ReturnType<typeof abre>, 'sessao' | 'rodada'>
  const compra = (quem: string, { sessao, rodada }: Onde, quantas: number, { sorte = 1, baixa = true, preco = PRECO } = {}) => {
    dado = baixa ? () => 0 : semente
    const saidas = manda(quem, { type: 'bingo.cartelas', sessao, rodada, pinId: 'd1', tokenId: quem, quantas, sorte, preco })
    dado = semente
    return saidas
  }
  for (const { id } of mapa.tokens) entra(id)
  vale(s.broadcast(mundo()))
  return {
    s, fio, corre, bolas, mesa, entra, manda, abre, compra, daMesa,
    grita: (quem: string, { sessao, rodada }: Onde, premio = 'linha') => manda(quem, { type: 'bingo.gritar', sessao, rodada, premio }),
    recusaDe: (saidas: readonly Saida[], quem: string) => saidas.flatMap(({ para, msg }) => (para === quem && msg.type === 'cassino.recusado' ? [msg.motivo] : [])).at(-1),
    mestre: (comando: Parameters<typeof s.comandoNoBingo>[1]) => vale(s.comandoNoBingo('d1', comando, mundo())),
    difunde: () => vale(s.broadcast(mundo())),
    cai: (conexao: string) => vale(s.disconnect(conexao)),
    pausar: (pausada: boolean) => vale(s.setScenePaused('s', pausada, mundo())),
    batalha: (vale_: boolean) => (naBatalha = vale_),
    recusarNoMapa: (recusa: boolean) => (mapaRecusa = recusa),
    gravacoes: () => gravacoes,
    fase: (qual: string) => () => mesa().fase === qual,
  }
}

const saldoDe = (de: string): number | undefined => useMapStore.getState().map.cassino?.contas?.find((conta) => conta.de === de)?.mentira
const mochilaDe = (id: string) => (useMapStore.getState().map.tokens.find((token) => token.id === id)?.mochila ?? []).map(({ nome }) => nome)

beforeEach(() => useAdventureStore.getState().reset())

describe('a rodada do bingo no fio e no mapa', () => {
  it('Ana, Bia e o mestre ouvem as mesmas bolas, uma por vez; o empate reparte, e tudo se paga numa gravação só, no fim', () => {
    const m = sala(salao())
    const [ana, bia] = [m.abre('ana'), m.abre('bia')]
    expect(bia.rodada, 'a mesma rodada').toBe(ana.rodada)
    expect(m.s.esperaDoBingo(), 'sem cartela, nada corre').toBeNull()
    m.mestre({ tipo: 'jogar' })
    m.compra('bia', bia, 2)
    const [comprou] = m.daMesa(m.compra('ana', ana, 1), 'ana')
    expect(comprou.mesa).toMatchObject({ fase: 'aberta', naMesa: 3, prontos: 2, preco: PRECO, vale: VALE, minhas: [BAIXA], sairam: [] })
    expect(m.compra('ana', ana, 1), 'o pedido repetido não troca a cartela nem avisa ninguém').toEqual([])
    m.mestre({ tipo: 'cartelas', rodada: ana.rodada, quantas: 1, sorte: 1, preco: PRECO })
    expect(m.corre(PRONTOS_MS - 1), 'com todos prontos ainda dá tempo de trocar').toEqual([])

    m.corre(1, m.fase('cantando'))
    const saidas = m.bolas([1, 2, 3, 4, 5])
    for (const quem of ['ana', 'bia']) {
      const vistas = m.daMesa(saidas, quem).map(({ mesa }) => mesa.sairam)
      expect(vistas.at(-1), quem).toEqual([1, 2, 3, 4, 5])
      expect(vistas.every((sairam, i) => sairam.length <= (vistas[i - 1]?.length ?? 0) + 1), `${quem}: uma bola por mensagem`).toBe(true)
    }
    expect(m.mesa().sairam, 'o mestre também').toEqual([1, 2, 3, 4, 5])
    const [soubeDaAna] = m.daMesa(m.grita('ana', ana), 'bia')
    expect(soubeDaAna.mesa.ganhou.linha, 'a linha ainda não é da Bia').toEqual({ nomes: ['ana'], bola: 5 })
    const [ouviu] = m.daMesa(m.grita('bia', bia), 'ana')
    expect(ouviu.mesa).toMatchObject({ fase: 'conferindo', grito: { quem: 'bia', deu: 'certo' }, ganhou: { linha: { nomes: ['ana', 'bia'], bola: 5, seu: true } }, meu: { custo: PRECO } })
    expect(ouviu.mesa.meu?.linha, 'o prêmio só depois da conferência').toBeUndefined()
    const linha = m.daMesa(m.corre(CONFERE_MS), 'ana').at(-1)
    expect(linha?.mesa, 'três cartelas repartem, uma é dela').toMatchObject({ fase: 'cantando', premio: 'bingo', meu: { custo: PRECO, linha: 11 } })

    m.bolas([...OUTRAS, ...DEPOIS_DO_B])
    expect([saldoDe('ana'), saldoDe('bia'), m.gravacoes()], 'nada se cobra antes do fim').toEqual([SALDO, SALDO_DA_BIA, 0])
    m.grita('ana', ana, 'bingo')
    const fim = m.daMesa(m.corre(CONFERE_MS, m.fase('fim')), 'ana').at(-1)
    const pago = [SALDO - PRECO + 11 + VALE.bingo, SALDO_DA_BIA - 2 * PRECO + 22]
    expect(fim).toMatchObject({ mesa: { fase: 'fim', ganhou: { bingo: { nomes: ['ana'] } }, meu: { custo: PRECO, linha: 11, bingo: VALE.bingo } }, conta: { saldo: pago[0] } })
    expect([saldoDe('ana'), saldoDe('bia'), m.gravacoes()]).toEqual([...pago, 1])
    expect(m.difunde().filter(({ msg }) => msg.type === 'cassino.conta'), 'o saldo novo só vai com a rodada').toEqual([])
    useMapStore.getState().undo()
    expect([saldoDe('ana'), saldoDe('bia')], 'Ctrl+Z do mestre').toEqual(pago)

    const abriu = m.daMesa(m.corre(FIM_MS), 'ana').at(-1)?.mesa
    expect(abriu).toMatchObject({ fase: 'aberta', prontos: 0, sairam: [] })
    expect(abriu?.rodada).not.toBe(ana.rodada)
    expect(m.corre(60_000), 'sem cartela não há rodada').toEqual([])
  })

  it('gritar à toa cala três bolas e a sala fica sabendo; quem cai com a cartela volta com a mesma mesa, e a casa grita por ela', () => {
    const m = sala(salao())
    const [ana, bia] = [m.abre('ana'), m.abre('bia')]
    m.compra('ana', ana, 1, { baixa: false })
    m.compra('bia', bia, 1)
    m.corre(ABERTA_MS, m.fase('cantando'))
    m.bolas([1, 2])
    const toa = m.grita('ana', ana)
    expect(m.daMesa(toa, 'ana')[0].mesa).toMatchObject({ fase: 'cantando', calada: CASTIGO, grito: { n: 1, quem: 'ana', deu: 'toa', seu: true } })
    expect(m.daMesa(toa, 'bia')[0].mesa).toMatchObject({ grito: { n: 1, quem: 'ana', deu: 'toa' } })
    expect(m.daMesa(toa, 'bia')[0].mesa.calada).toBeUndefined()
    m.bolas([3])
    expect(m.grita('ana', ana), 'calada, nem o grito sai').toEqual([])
    m.cai('bia')
    m.bolas([4, 5])
    expect(m.daMesa(m.grita('ana', ana), 'ana')[0].mesa.grito, 'três bolas depois ela já pode').toMatchObject({ n: 2, deu: 'toa' })

    const conferiu = m.daMesa(m.corre(3_000, m.fase('conferindo')), 'ana').at(-1)
    expect(conferiu?.mesa).toMatchObject({ grito: { quem: 'bia', deu: 'certo' }, ganhou: { linha: { nomes: ['bia'], bola: 5 } } })
    m.corre(CONFERE_MS)
    const volta = m.daMesa(m.entra('bia', 'bia-2'), 'bia-2').at(-1)
    expect(volta?.mesa).toMatchObject({ rodada: bia.rodada, fase: 'cantando', premio: 'bingo', minhas: [BAIXA], meu: { custo: PRECO, linha: VALE.linha }, sairam: [1, 2, 3, 4, 5] })
    expect(volta?.desdeMs).toBeGreaterThan(0)
    expect(m.daMesa(m.grita('bia-2', bia, 'linha'), 'bia-2')[0].mesa.grito, 'o grito de um prêmio que já saiu não é alarme falso').toMatchObject({ deu: 'tarde', seu: true })
  })

  it('a pausa segura o globo; a batalha devolve as cartelas e paga a linha já ganha; o mapa que recusa não cobra ninguém; e a ficha da rodada não se gasta em outra peça', () => {
    const ateALinha = () => {
      const m = sala(salao())
      const ana = m.abre('ana')
      m.compra('ana', ana, 1)
      m.corre(ABERTA_MS, m.fase('cantando'))
      m.bolas([1, 2, 3, 4, 5])
      m.grita('ana', ana)
      m.corre(CONFERE_MS)
      return { m, ana }
    }
    const pausa = ateALinha()
    pausa.m.pausar(true)
    const parada = pausa.m.daMesa(pausa.m.corre(60_000), 'ana').at(-1)
    expect(pausa.m.mesa(), 'nenhuma bola em um minuto').toMatchObject({ parada: true, sairam: [1, 2, 3, 4, 5] })
    expect(parada?.faltaMs).toBeUndefined()
    pausa.m.pausar(false)
    pausa.m.bolas([16])

    const luta = ateALinha()
    luta.m.batalha(true)
    luta.m.difunde()
    const acabou = luta.m.daMesa(luta.m.corre(0, luta.m.fase('fim')), 'ana').at(-1)
    expect(acabou).toMatchObject({ mesa: { encerrada: true, meu: { custo: 0, linha: VALE.linha } }, conta: { saldo: SALDO + VALE.linha } })
    expect(saldoDe('ana')).toBe(SALDO + VALE.linha)

    // No meio da conferência o grito já foi julgado certo: o prêmio anunciado é pago, e a casa ainda grita por quem ia repartir.
    const grito = sala(salao())
    const [ela, bia] = [grito.abre('ana'), grito.abre('bia')]
    grito.compra('ana', ela, 1)
    grito.compra('bia', bia, 1)
    grito.corre(ABERTA_MS, grito.fase('cantando'))
    grito.bolas([1, 2, 3, 4])
    grito.cai('bia')
    grito.bolas([5])
    grito.grita('ana', ela)
    grito.batalha(true)
    grito.difunde()
    const naLinha = grito.daMesa(grito.corre(0, grito.fase('fim')), 'ana').at(-1)
    expect(naLinha).toMatchObject({ mesa: { encerrada: true, ganhou: { linha: { nomes: ['ana', 'bia'] } }, meu: { custo: 0, linha: 16 } }, conta: { saldo: SALDO + 16 } })
    expect([saldoDe('ana'), saldoDe('bia')]).toEqual([SALDO + 16, SALDO_DA_BIA + 16])

    // O bingo que se conferia acaba a rodada de verdade, até com a cena em pausa: cobra as cartelas e paga tudo, com o relâmpago.
    const cheio = ateALinha()
    cheio.m.bolas(DEPOIS_DO_B)
    cheio.m.grita('ana', cheio.ana, 'bingo')
    cheio.m.pausar(true)
    cheio.m.mestre({ tipo: 'encerrar' })
    const noBingo = cheio.m.daMesa(cheio.m.corre(0, cheio.m.fase('fim')), 'ana').at(-1)
    expect(noBingo?.mesa.encerrada).toBeUndefined()
    expect(noBingo?.mesa.meu).toEqual({ custo: PRECO, linha: VALE.linha, bingo: VALE.bingo, relampago: RELAMPAGO.paga * PRECO, levouOPremio: true })
    expect(saldoDe('ana')).toBe(SALDO - PRECO + VALE.linha + VALE.bingo + RELAMPAGO.paga * PRECO)

    const recusa = ateALinha()
    recusa.m.recusarNoMapa(true)
    recusa.m.mestre({ tipo: 'encerrar' })
    const saidas = recusa.m.corre(0, recusa.m.fase('aberta'))
    expect(recusa.m.recusaDe(saidas, 'ana')).toBe('indisponivel')
    expect(recusa.m.daMesa(saidas, 'ana').at(-1)?.mesa.rodada, 'outra rodada').not.toBe(recusa.ana.rodada)
    expect(saldoDe('ana')).toBe(SALDO)

    const duas = sala(salao(undefined, [{ de: 'p_ana', nome: 'ana', mentira: SALDO }], [ficha('ana', 225, 'p_ana'), ficha('bia', 275, 'p_ana')]))
    const [uma, outra] = [duas.abre('ana'), duas.abre('bia', 'd2')]
    const keno = duas.fio.flatMap(({ para, texto }) => (para === 'bia' && texto.includes('"keno.mesa"') ? [/"rodada":"([^"]+)"/.exec(texto)?.[1]] : [])).at(-1)
    duas.compra('ana', uma, 1)
    duas.corre(ABERTA_MS, duas.fase('cantando'))
    expect(duas.recusaDe(duas.manda('bia', { type: 'keno.apostar', sessao: outra.sessao, rodada: keno, pinId: 'd2', tokenId: 'bia', numeros: [1], valor: 1 }), 'bia'), 'o mesmo personagem, na outra tela').toBe('rodada')
    expect(duas.recusaDe(duas.manda('ana', { type: 'cassino.pedir', pinId: 'd2' }), 'ana')).toBe('rodada')
    expect(duas.recusaDe(duas.manda('ana', { type: 'cassino.pedir', pinId: 'd1' }), 'ana'), 'o mesmo globo, sim').toBeUndefined()
  })

  it('o bingo até a bola 55 paga o relâmpago e dá o item; de graça ninguém paga nem ganha ficha, e o mestre canta', () => {
    const m = sala(salao())
    const ana = m.abre('ana')
    m.compra('ana', ana, 1)
    expect(m.daMesa(m.corre(ABERTA_MS, m.fase('cantando')), 'ana').at(-1)?.mesa.mestreCanta, 'a máquina canta').toBeUndefined()
    m.bolas(BAIXA.slice(0, 5))
    m.grita('ana', ana)
    m.bolas(DEPOIS_DO_B)
    m.grita('ana', ana, 'bingo')
    const fim = m.daMesa(m.corre(CONFERE_MS, m.fase('fim')), 'ana').at(-1)
    expect(fim?.mesa.meu).toEqual({ custo: PRECO, linha: VALE.linha, bingo: VALE.bingo, relampago: RELAMPAGO.paga * PRECO, levouOPremio: true })
    expect(saldoDe('ana')).toBe(SALDO - PRECO + VALE.linha + VALE.bingo + RELAMPAGO.paga * PRECO)
    expect(mochilaDe('ana'), 'o prêmio que ela não conhece entra com o nome fechado').toEqual(['Item desconhecido'])

    const festa = sala(salao({ deGraca: true, sala: 0, cantador: 'mestre' }, [{ de: 'ana', nome: 'ana', mentira: 0 }]))
    const pobre = festa.abre('ana')
    expect(pobre.maquina).toMatchObject({ peca: 'bingo', deGraca: true })
    festa.compra('ana', pobre, 4)
    expect(festa.daMesa(festa.corre(ABERTA_MS, festa.fase('cantando')), 'ana').at(-1), 'ela sabe por quem espera').toMatchObject({ mesa: { fase: 'cantando', mestreCanta: true } })
    expect(festa.corre(60_000), 'sem o mestre apertar, nenhuma bola sai').toEqual([])
    festa.mestre({ tipo: 'cantar' })
    expect(festa.mesa().sairam).toHaveLength(1)
    festa.mestre({ tipo: 'cantar' })
    expect(festa.mesa().sairam, 'dois toques seguidos cantam uma bola só').toHaveLength(1)
    while (festa.mesa().fase !== 'fim') {
      festa.corre(CONFERE_MS)
      festa.mestre({ tipo: 'cantar' })
      festa.grita('ana', pobre, festa.mesa().premio)
    }
    expect(festa.mesa()).toMatchObject({ deGraca: true, vale: { linha: 0, bingo: 0 }, ganhou: { bingo: { nomes: ['ana'] } } })
    expect([saldoDe('ana'), mochilaDe('ana'), festa.gravacoes()]).toEqual([0, [], 0])
  })

  it('da cartela, do saldo e do prêmio da outra não sai nada, nem do nível, da chance e do tamanho da sala, em fase nenhuma', () => {
    const m = sala(salao())
    const [ana, bia] = [m.abre('ana'), m.abre('bia')]
    m.compra('ana', ana, 1, { baixa: false })
    m.compra('bia', bia, 3)
    m.corre(ABERTA_MS, m.fase('cantando'))
    m.bolas([1, 2, 3, 4, 5])
    m.grita('bia', bia)
    m.corre(CONFERE_MS)
    m.difunde()
    m.cai('ana')
    m.entra('ana', 'ana-2')
    // De trás para a frente: a coluna da cartela nunca aparece inteira na lista do que saiu.
    m.bolas([...OUTRAS, ...DEPOIS_DO_B].reverse())
    m.grita('bia', bia, 'bingo')
    m.corre(CONFERE_MS + FIM_MS)
    const daAna = m.fio.filter(({ para }) => para.startsWith('ana')).map(({ texto }) => texto).join('\n')
    const daBia = SALDO_DA_BIA - 3 * PRECO + VALE.linha + VALE.bingo
    expect(saldoDe('bia'), 'a isca valeu').toBe(daBia)
    for (const segredo of [String(SALDO_DA_BIA), String(daBia), JSON.stringify(BAIXA), '16,17,18,19,20', '"contas"', `"custo":${3 * PRECO}`, bia.sessao, '"faltas"']) expect(daAna, segredo).not.toContain(segredo)
    const tudo = m.fio.map(({ texto }) => texto).join('\n')
    for (const segredo of ['nivel', 'impiedoso', PREMIO_SECRETO, PREMIO_ID, 'premioItemId', 'devolucao', 'chance', '"sala"', '"robos"', '"@']) expect(tudo, segredo).not.toContain(segredo)
  })
})
