/**
 * AS REGRAS DA CASA NA SESSÃO (31/12/2026): o leilão e o livro da loja com duas jogadoras ao mesmo tempo. Recarregar no meio, cair na frente, a
 * mesa parada, a cena de fundo, a gravação recusada e a loja antiga. Os segredos têm números que não aparecem em mais nada: 613 no caixa, 137 no
 * teto de quem o mestre pôs, 89 de limite, 71 de amizade. Nenhum pode estar em nada do que elas, ou a TV, receberam.
 */
import { describe, expect, it } from 'vitest'
import { applyItemChange } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import { sala } from '../lib/perigoPlanta.fixture'
import { escritaDoMestre, type EscritaDoMestre } from '../regras/loja/doMestreNoLivro'
import type { LojaItem, MapData, Token } from '../types/map'
import type { ChaveDaRegra, RegraEscolhida, VitrineDaLoja } from '../types/mapa/loja'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'
import type { AcaoDaLoja } from './protocoloDaLoja'

const CODE = 'LOJA02'
const SEGREDOS = [/(?<![0-9.])(613|137|89|71)(?![0-9.])/, /"teto"/, /"npcs"/, /"livro"/, /"casa"/, /"limite"/, /"caixa"/, /Coroa dos amigos/, /"faixa"/, /Colecionador secreto/]
const coisa = (id: string, nome: string, preco: number, estoque: number, extra: Partial<LojaItem> = {}): LojaItem => ({ id: `m-${id}`, nome, preco: '', estoque, acervo: { itemId: id, categoria: 'ferramenta', preco, empilhavel: true }, ...extra })
const ficha = (id: string, x: number): Token => ({ id, characterId: null, name: `nome-${id}`, x, y: 220, size: 1, image: null, moedas: 200, mochila: [] })
const LIGA = (...chaves: ChaveDaRegra[]): Partial<Record<ChaveDaRegra, RegraEscolhida>> => Object.fromEntries(chaves.map((chave) => [chave, { liga: true }]))

function mapaDa(vitrine: VitrineDaLoja): MapData {
  return {
    ...createEmptyMap('mapa', 'Cais', 1000, 1000, 40), externa: true, regions: [sala('l', 'Cais', 40, 40, 600, 600)],
    pins: [{ id: 'banca', x: 200, y: 200, kind: 'exclamacao', nome: 'Cais', description: 'Cais', image: null, vitrine, loja: [coisa('corda', 'Corda', 20, 5), coisa('lampiao', 'Lampião', 40, 2), coisa('elmo', 'Elmo antigo', 100, 1), coisa('coroa', 'Coroa dos amigos', 300, 1, { faixa: 'f3' }), { id: 'm-broche', nome: 'Broche', preco: '', estoque: 1 }] }],
    tokens: [ficha('ana', 200), ficha('bia', 240)],
  }
}

function mesa(vitrine: VitrineDaLoja) {
  let [agora, dia, n] = [0, 10, 0]
  let recusa = false
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}`, tableKey: 'chave-da-tv', getDiaDoMapa: () => dia })
  let world: HostWorld = { open: { sceneId: 'cena', name: 'Cais', map: mapaDa(vitrine) }, background: [] }
  const recados: { clientId: string; msg: HostMessage }[] = []
  const difundir = (): void => void recados.push(...s.broadcast(world).outbound)
  const cenaDaLoja = (): MapData => [world.open, ...world.background].find(({ map }) => map.pins.length > 0)?.map ?? world.open.map
  const gravarNaCena = (muda: (m: MapData) => MapData): void => {
    const trocar = <T extends { map: MapData }>(cena: T): T => (cena.map.pins.length > 0 ? { ...cena, map: muda(cena.map) } : cena)
    world = { open: trocar(world.open), background: world.background.map(trocar) }
    difundir()
  }
  const aplicar = (r: HostResult): HostResult => {
    const { applyItems } = r
    if (applyItems === undefined) recados.push(...r.outbound)
    else if (recusa) recados.push(...(r.seNaoGravar?.() ?? []))
    else {
      gravarNaCena((m) => applyItemChange(m, applyItems))
      recados.push(...r.outbound, ...(r.depoisDeGravar?.() ?? []))
    }
    return r
  }
  const mandar = (clientId: string, msg: unknown): HostResult => {
    agora += 400
    return aplicar(s.handleMessage(clientId, msg, world))
  }
  const ultimo = <T extends HostMessage['type']>(clientId: string, type: T): Extract<HostMessage, { type: T }> | undefined =>
    recados.map((r) => (r.clientId === clientId ? r.msg : undefined)).filter((msg): msg is Extract<HostMessage, { type: T }> => msg?.type === type).at(-1)
  for (const [clientId, tokenId] of [['c1', 'ana'], ['c2', 'bia']]) {
    mandar(clientId, { type: 'join', code: CODE, name: tokenId })
    s.assignToken(ultimo(clientId, 'welcome')?.playerId ?? '', tokenId)
  }
  mandar('tv', { type: 'join', code: CODE, name: 'TV', role: 'table', tableKey: 'chave-da-tv' })
  s.setTableScene('cena')
  difundir()
  return {
    s, mandar, ultimo, aplicar, difundir, mundo: () => world, mapa: cenaDaLoja, recados,
    entrar: (c: string) => mandar(c, { type: 'loja.entrar', pinId: 'banca' }),
    fazer: (c: string, acao: AcaoDaLoja) => mandar(c, { type: 'loja.fazer', pinId: 'banca', pedido: `p-${(n += 1)}`, acao }),
    leilao: (c: string) => ultimo(c, 'loja.leilao')?.leilao,
    dela: (c: string) => ultimo(c, 'loja.mesa')?.mesa,
    conta: (c: string) => ultimo(c, 'loja.mesa')?.mesa.conta.saldo ?? Number.NaN,
    moedas: (id: string) => cenaDaLoja().tokens.find((t) => t.id === id)?.moedas,
    mochila: (id: string) => cenaDaLoja().tokens.find((t) => t.id === id)?.mochila?.map((v) => v.nome) ?? [],
    livro: () => cenaDaLoja().pins[0].vitrine?.livro,
    estoque: (id: string) => cenaDaLoja().pins[0].loja?.find((i) => i.id === id)?.estoque,
    mestre: (gesto: EscritaDoMestre): void => {
      const feito = escritaDoMestre(cenaDaLoja(), 'banca', dia, gesto)
      if (typeof feito === 'string') throw new Error(feito)
      gravarNaCena((m) => applyItemChange(m, feito))
    },
    /** O relógio da ponte: anda até a próxima hora marcada, e grava o que ela trouxer. */
    andar: (ms: number): void => {
      const ate = agora + ms
      for (let voltas = 0; voltas < 50; voltas++) {
        const hora = s.vencimentoDasLojas()
        if (hora === null || hora > ate) break
        agora = Math.max(agora, hora)
        aplicar(s.soltarQuemCaiu(world))
      }
      agora = ate
    },
    virarODia: (dias: number): void => {
      dia += dias
      difundir()
    },
    recusar: (sim: boolean) => void (recusa = sim),
    trocarMundo: (muda: (w: HostWorld) => HostWorld): void => {
      world = muda(world)
      difundir()
    },
    textoDe: (c: string) => recados.filter((r) => r.clientId === c).map((r) => JSON.stringify(r.msg)).join('\n'),
  }
}
const semSegredo = (t: ReturnType<typeof mesa>, ...quem: string[]): void => {
  for (const c of quem) {
    for (const segredo of SEGREDOS) {
      const texto = t.textoDe(c)
      const onde = texto.search(segredo)
      expect(onde, `${c} recebeu ${segredo.source}: ${texto.slice(Math.max(0, onde - 70), onde + 50)}`).toBe(-1)
    }
  }
}

const NPC = { nome: 'O colecionador', teto: 137 }
const PECA = { t: 'abrir', m: 'm-elmo', minimo: 100, passo: 10, segundos: 20, npcs: [NPC] } as const // as const: 'abrir' é o gesto, não um texto qualquer

describe('as regras da casa na sessão', () => {
  it('o leilão: as duas veem a mesma peça, e recarregar, cair, parar a mesa e mudar de cena não criam nem perdem moeda', () => {
    const t = mesa({ regras: { ...LIGA('leilao', 'amizade'), caixa: { liga: true, valor: 613 } } })
    t.entrar('c1')
    // A outra está longe do balcão, só com o mapa: vê a peça igual.
    t.aplicar(t.s.leilaoNaLoja('banca', PECA, t.mundo()))
    const semNome = (c: string): unknown => ({ ...t.leilao(c), lances: undefined, meu: undefined })
    expect([t.leilao('c1')?.peca.nome, t.leilao('c1')?.minimo, t.leilao('tv')]).toEqual(['Elmo antigo', 100, undefined])
    expect(semNome('c2')).toEqual(semNome('c1'))
    t.andar(1000)
    t.fazer('c1', { t: 'lance', valor: 105 })
    t.fazer('c2', { t: 'lance', valor: 104 })
    expect([t.ultimo('c2', 'loja.nao')?.texto, t.leilao('c2')?.lances.map((l) => l.valor)]).toEqual(['O lance precisa ser de 115 ou mais.', [105]])
    // Quem o mestre pôs cobre com o mínimo, e a peça não se vende por fora enquanto está no martelo.
    t.andar(15_000)
    expect([t.leilao('c1')?.lances.map((l) => l.valor), t.leilao('c1')?.meu]).toEqual([[105, 115], false])
    t.fazer('c1', { t: 'por', m: 'm-elmo' })
    expect(t.dela('c1')?.leva).toEqual([])
    t.fazer('c2', { t: 'lance', valor: 140 })
    // Recarregou no meio: a página nova recebe a mesma peça, com o preço de agora.
    const resume = t.ultimo('c1', 'welcome')?.resumeToken
    t.s.disconnect('c1')
    t.mandar('c1b', { type: 'join', code: CODE, name: 'ana', resume })
    expect([t.leilao('c1b')?.minimo, t.leilao('c1b')?.lances.at(-1)?.valor]).toEqual([150, 140])
    // A mesa para: o martelo espera. O mestre abre outra cena: o leilão segue na de fundo.
    t.s.setScenePaused('cena', true, t.mundo())
    t.difundir()
    t.andar(60_000)
    expect([t.leilao('c2')?.pausa, t.leilao('c2')?.fim]).toEqual([true, undefined])
    t.s.setScenePaused('cena', false, t.mundo())
    t.trocarMundo((w) => ({ open: { sceneId: 'outra', name: 'Outra', map: createEmptyMap('outro', 'Outra', 400, 400, 40) }, background: [w.open] }))
    // A que lidera cai: o lance dela vale, e a bolsa é conferida de novo no martelo.
    t.s.disconnect('c2')
    t.andar(25_000)
    expect([t.leilao('c1b')?.fim, t.moedas('bia'), t.mochila('bia'), t.estoque('m-elmo'), t.livro()?.caixa?.tem]).toEqual(['outro', 60, ['Elmo antigo'], 0, 753])
    semSegredo(t, 'c1', 'c1b', 'c2', 'tv')

    // A gravação recusada: ninguém paga, e a peça volta à vitrine.
    const u = mesa({ regras: { ...LIGA('leilao'), caixa: { liga: true, valor: 613 } } })
    u.entrar('c1')
    u.aplicar(u.s.leilaoNaLoja('banca', { ...PECA, npcs: [] }, u.mundo()))
    u.fazer('c1', { t: 'lance', valor: 100 })
    u.recusar(true)
    u.andar(30_000)
    u.recusar(false)
    expect([u.leilao('c1')?.fim, u.moedas('ana'), u.estoque('m-elmo'), u.livro()]).toEqual(['ninguem', 200, 1, undefined])
    const naVitrine = (): number | undefined => u.ultimo('c1', 'loja.vitrine')?.vitrine.itens.find((i) => i.id === 'm-elmo')?.resta
    expect(naVitrine(), 'quem está na loja vê a peça de volta').toBe(1)
    u.aplicar(u.s.leilaoNaLoja('banca', { ...PECA, npcs: [] }, u.mundo()))
    expect(naVitrine()).toBe(0)
    u.andar(30_000)
    expect([u.leilao('c1')?.fim, naVitrine()], 'ninguém deu lance: a peça volta para quem está na loja').toEqual(['ninguem', 1])
    // Quem gastou a bolsa no meio perde a peça para a seguinte; e o desfazer do mestre devolve tudo.
    u.aplicar(u.s.leilaoNaLoja('banca', { ...PECA, npcs: [] }, u.mundo()))
    u.fazer('c2', { t: 'lance', valor: 100 })
    u.fazer('c1', { t: 'lance', valor: 150 })
    u.trocarMundo((w) => ({ ...w, open: { ...w.open, map: { ...w.open.map, tokens: w.open.map.tokens.map((x) => (x.id === 'ana' ? { ...x, moedas: 30 } : x)) } } }))
    u.andar(30_000)
    expect([u.leilao('c1')?.fim, u.leilao('c2')?.fim, u.moedas('ana'), u.moedas('bia')]).toEqual(['outro', 'voce', 30, 100])
    const venda = u.s.lojasAoVivo(u.mundo())[0].diario.find((l) => l.venda !== undefined)?.venda ?? ''
    u.aplicar(u.s.desfazerNaLoja(venda, u.mundo()))
    expect([u.moedas('bia'), u.mochila('bia'), u.estoque('m-elmo'), u.livro()?.caixa?.tem]).toEqual([200, [], 1, 613])
    // A peça sem preço ("vale o que derem") não está na vitrine, mas vai a leilão: as duas a veem, e quem dá o maior lance leva.
    expect(u.aplicar(u.s.leilaoNaLoja('banca', { ...PECA, m: 'm-broche', minimo: 30, npcs: [] }, u.mundo())).applyItems).toBeUndefined()
    expect([u.leilao('c1')?.peca.nome, u.leilao('c2')?.peca.nome, u.leilao('c2')?.minimo]).toEqual(['Broche', 'Broche', 30])
    u.fazer('c2', { t: 'lance', valor: 35, leilao: 'outro' })
    expect(u.ultimo('c2', 'loja.nao')?.texto, 'o lance é da peça que ela via').toBe('O martelo já bateu.')
    u.fazer('c2', { t: 'lance', valor: 35, leilao: u.leilao('c2')?.id })
    u.andar(30_000)
    expect([u.leilao('c2')?.fim, u.moedas('bia'), u.mochila('bia'), u.estoque('m-broche'), u.livro()?.caixa?.tem]).toEqual(['voce', 165, ['Broche'], 0, 648])
  })

  it('o livro: fiado, encomenda, amizade e a disputa pela última, cada uma lendo só o que é dela; a loja antiga não muda', () => {
    const t = mesa({ regras: { ...LIGA('encomenda', 'amizade', 'disputa'), caixa: { liga: true, valor: 613 }, fiado: { liga: true, valor: 89 }, pericia: { liga: true, valor: 13 } } })
    t.mestre({ t: 'amizade', de: 'bia', nome: 'nome-bia', pontos: 71 })
    t.entrar('c1')
    t.entrar('c2')
    expect([t.dela('c1')?.amizade, t.dela('c2')?.amizade]).toEqual(['Estranho', 'Amigo'])
    // As duas querem a última: as duas ficam sabendo, sem nome, e vale quem fechar antes.
    for (const c of ['c1', 'c2']) t.fazer(c, { t: 'por', m: 'm-elmo' })
    expect([t.dela('c1')?.disputada, t.dela('c2')?.disputada]).toEqual([['m-elmo'], ['m-elmo']])
    t.fazer('c2', { t: 'pagar', saldo: t.conta('c2') })
    expect([t.mochila('bia'), t.dela('c1')?.leva]).toEqual([['Elmo antigo'], []])
    // Pendura: leva hoje, a bolsa fica. O limite não se diz.
    t.fazer('c1', { t: 'por', m: 'm-corda' })
    t.fazer('c1', { t: 'pagar', saldo: t.conta('c1'), fiado: true })
    expect([t.moedas('ana'), t.mochila('ana'), t.dela('c1')?.fiado, t.dela('c2')?.fiado]).toEqual([200, ['Corda'], { deve: 20, vence: 7 }, undefined])
    for (let i = 0; i < 4; i++) t.fazer('c1', { t: 'por', m: 'm-corda' })
    t.fazer('c1', { t: 'pagar', saldo: t.conta('c1'), fiado: true })
    expect(t.ultimo('c1', 'loja.nao')?.texto).toBe('A loja não pendura tanto. Pague uma parte antes.')
    // A encomenda: pede, o mestre responde, paga o sinal e o dia chega.
    t.fazer('c1', { t: 'encomendar', texto: 'Uma flecha de prata' })
    const id = t.livro()?.encomendas?.[0].id ?? ''
    t.mestre({ t: 'propor', id, item: { id: 'x', nome: 'Flecha de prata', preco: '' }, preco: 120, sinal: 60, dias: 3 })
    expect(t.dela('c1')?.encomendas?.[0].coisa?.nome, 'ela lê o que o mestre propôs').toBe('Flecha de prata')
    t.fazer('c1', { t: 'sinal', id })
    expect([t.moedas('ana'), t.dela('c1')?.encomendas?.[0].falta, t.dela('c2')?.encomendas]).toEqual([140, 3, []])
    expect(t.s.novidadesDasLojas(t.mundo())).toEqual([])
    // A ficha dela está em outra cena quando a encomenda chega: o aviso acha a dona mesmo assim.
    const [ana] = t.mapa().tokens
    const semAna = (m: MapData): MapData => ({ ...m, tokens: m.tokens.filter((x) => x.id !== 'ana') })
    t.trocarMundo((w) => ({ open: { ...w.open, map: semAna(w.open.map) }, background: [{ sceneId: 'outra', name: 'Outra', map: { ...createEmptyMap('outro', 'Outra', 400, 400, 40), tokens: [ana] } }] }))
    t.virarODia(3)
    expect(t.s.novidadesDasLojas(t.mundo()).map((x) => x.para.length)).toEqual([1])
    expect(t.s.novidadesDasLojas(t.mundo()), 'cada novidade se conta uma vez').toEqual([])
    t.trocarMundo((w) => ({ open: { ...w.open, map: { ...w.open.map, tokens: [ana, ...w.open.map.tokens] } }, background: [] }))
    t.entrar('c1')
    t.fazer('c1', { t: 'retirar', id })
    expect([t.moedas('ana'), t.mochila('ana')]).toEqual([80, ['Corda', 'Flecha de prata']])
    // O teste de perícia: quem rola é a mesa, à vista, e ela não lê a dificuldade.
    t.fazer('c2', { t: 'por', m: 'm-lampiao' })
    t.fazer('c2', { t: 'pechinchar' })
    expect(t.dela('c2')?.negocio?.testar).toBe('Persuasão')
    t.fazer('c2', { t: 'testar' })
    expect([t.dela('c2')?.negocio?.testar, t.recados.some(({ msg }) => msg.type.startsWith('dice'))]).toEqual([undefined, true])
    semSegredo(t, 'c1', 'c2', 'tv')

    // "Quem der mais": com outra querendo a última, a etiqueta não fecha a conta nem pendura. Só o lance decide.
    const q = mesa({ regras: LIGA('disputa', 'fiado'), casa: { disputa: { modo: 'lance' } } })
    for (const c of ['c1', 'c2']) q.entrar(c)
    q.fazer('c1', { t: 'por', m: 'm-elmo' })
    q.fazer('c2', { t: 'olhar', m: 'm-elmo' })
    expect([q.dela('c1')?.disputada, q.dela('c1')?.porLance]).toEqual([['m-elmo'], true])
    for (const fiado of [undefined, true] as const) { // as const: `fiado` na mensagem é só `true` ou ausente
      q.fazer('c1', { t: 'pagar', saldo: q.conta('c1'), ...(fiado === undefined ? {} : { fiado }) })
      expect([q.ultimo('c1', 'loja.nao')?.texto, q.moedas('ana'), q.mochila('ana'), q.livro()]).toEqual(['Alguém mais quer esta peça. Dispute no lance.', 200, [], undefined])
    }
    q.fazer('c1', { t: 'disputar', m: 'm-elmo' })
    q.fazer('c1', { t: 'lance', valor: 100 })
    q.fazer('c2', { t: 'lance', valor: q.leilao('c2')?.minimo ?? 0 })
    q.andar(120_000)
    expect([q.leilao('c1')?.fim, q.leilao('c2')?.fim, q.moedas('ana'), q.mochila('bia'), q.estoque('m-elmo')]).toEqual(['outro', 'voce', 200, ['Elmo antigo'], 0])

    // Quem não liga nada: a mesa dela e o arquivo são os de sempre, sem uma chave a mais.
    const velha = mesa({})
    velha.entrar('c1')
    velha.fazer('c1', { t: 'por', m: 'm-corda' })
    velha.fazer('c1', { t: 'pagar', saldo: 20 })
    expect(Object.keys(velha.dela('c1') ?? {}).filter((chave) => ['amizade', 'fiado', 'encomendas', 'disputada', 'porLance', 'completa'].includes(chave))).toEqual([])
    expect([velha.livro(), Object.keys(velha.mapa().pins[0].vitrine ?? {}), velha.moedas('ana')]).toEqual([undefined, [], 180])
    velha.fazer('c1', { t: 'pagar', saldo: 0, fiado: true })
    velha.fazer('c1', { t: 'encomendar', texto: 'algo' })
    expect([velha.livro(), velha.moedas('ana')]).toEqual([undefined, 180])
  })
})
