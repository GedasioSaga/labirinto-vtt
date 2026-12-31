/**
 * A LOJA NA SESSÃO (30/12/2026): todas as situações da vitrine juntas, e duas jogadoras-robô com o mestre mexendo no meio. A cada passo a soma
 * de moedas e de coisas é a mesma, tudo é inteiro e nada fica negativo, e nenhum segredo da loja aparece no texto do que elas recebem.
 */
import { describe, expect, it } from 'vitest'
import { applyItemChange, quantidadeDe } from '../lib/items'
import { createEmptyMap } from '../lib/mapFactory'
import { sala } from '../lib/perigoPlanta.fixture'
import { comVitrineNaTela } from '../regras/loja/naTela'
import { criarRobo } from '../regras/loja/robo.fixture'
import { chance, inteiro, sorteio } from '../regras/loja/sorteio'
import type { LojaItem, MapData, Periodo, Pin, Token, VitrineDaLoja } from '../types/map'
import { createHostSession, type HostResult, type HostWorld } from './hostSession'
import type { HostMessage } from './protocol'
import { parseLojaHostMessage, type AcaoDaLoja } from './protocoloDaLoja'

const CODE = 'LOJA01'
const G = 40
const SEGREDOS = [/corvo-azul/, /Punhal do cofre/, /m-punhal/, /"(estoque|resta)":[1-9][0-9]/, /"senha"/, /"segredo"/, /"humor"/, /"limite"/, /"jeito"/]
const mercadoria = (id: string, nome: string, preco: number, estoque: number, extra: Partial<LojaItem> = {}): LojaItem => ({ id: `m-${id}`, nome, preco: '', estoque, acervo: { itemId: id, categoria: 'ferramenta', preco, empilhavel: true }, ...extra })
const ficha = (id: string, x: number, y: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: `nome-${id}`, x, y, size: 1, image: null, moedas: 100, mochila: [], ...extra })
const ESTOQUE = [mercadoria('corda', 'Corda', 20, 37), mercadoria('lampiao', 'Lampião', 40, 1), mercadoria('machado', 'Machado', 60, 3), mercadoria('punhal', 'Punhal do cofre', 80, 1, { escondida: true })]

function armazem(vitrine: VitrineDaLoja = {}, loja: LojaItem[] = ESTOQUE): MapData {
  const banca: Pin = { id: 'banca', x: 200, y: 200, kind: 'exclamacao', nome: 'Armazém', description: 'Armazém', image: null, loja, vitrine: { senha: 'corvo-azul', humor: 73, jeito: 'orgulhoso', ...vitrine } }
  return {
    ...createEmptyMap('mapa', 'Armazém', 1000, 1000, G),
    externa: true,
    regions: [sala('l', 'Armazém', 40, 40, 600, 600)],
    props: [{ id: 'balcao', x: 200, y: 170, width: 2 * G, height: G, src: '', linkedMapPath: null, mobilia: 'balcao' }, { id: 'cama', x: 500, y: 120, width: G, height: 2 * G, src: '', linkedMapPath: null, mobilia: 'catre' }],
    pins: [banca],
    tokens: [ficha('ana', 200, 230, { mochila: [{ id: 'v-corda', nome: 'Corda', itemId: 'corda', categoria: 'ferramenta', preco: 20, empilhavel: true, quantidade: 3 }] }), ficha('bia', 240, 200)],
    moradia: { casas: [{ id: 'casa-1', lugar: { sala: 'l' }, moradores: 1 }], lojas: [{ id: 'loja-1', lugar: { sala: 'l' }, banca: 'banca' }] },
  }
}

type Recado<T extends HostMessage['type']> = Extract<HostMessage, { type: T }>

function mesa(map: MapData = armazem()) {
  let agora = 0
  let n = 0
  let periodo: Periodo = 'dia'
  let recusa = false
  const s = createHostSession({ code: CODE, visionRadius: 700, now: () => agora, randomId: () => `id-${(n += 1)}`, getPeriodo: () => periodo, tableKey: 'chave-da-tv' })
  let world: HostWorld = { open: { sceneId: 'cena', name: 'Armazém', map }, background: [] }
  const recados: { clientId: string; msg: HostMessage }[] = []
  const difundir = (): void => void recados.push(...s.broadcast(world).outbound)
  /** Como a ponte faz: grava, e só então responde. */
  const aplicar = (r: HostResult): HostResult => {
    if (r.applyItems === undefined) recados.push(...r.outbound)
    else if (recusa) recados.push(...(r.seNaoGravar?.() ?? []))
    else {
      world = { ...world, open: { ...world.open, map: applyItemChange(world.open.map, r.applyItems) } }
      recados.push(...r.outbound, ...(r.depoisDeGravar?.() ?? []))
      difundir()
    }
    return r
  }
  const mandar = (clientId: string, msg: unknown): HostResult => {
    agora += 400
    return aplicar(s.handleMessage(clientId, msg, world))
  }
  const ultimo = <T extends HostMessage['type']>(clientId: string, type: T): Recado<T> | undefined => recados.map((r) => (r.clientId === clientId ? r.msg : undefined)).filter((msg): msg is Recado<T> => msg?.type === type).at(-1)
  const ids: Record<string, string> = {}
  for (const [clientId, tokenId] of [['c1', 'ana'], ['c2', 'bia']]) {
    mandar(clientId, { type: 'join', code: CODE, name: tokenId })
    const playerId = ultimo(clientId, 'welcome')?.playerId
    if (playerId === undefined) throw new Error('esperava welcome')
    ids[clientId] = playerId
    s.assignToken(playerId, tokenId)
  }
  mandar('tv', { type: 'join', code: CODE, name: 'TV', role: 'table', tableKey: 'chave-da-tv' })
  s.setTableScene('cena')
  difundir()
  const ficar = (tokenId: string): Token => {
    const token = world.open.map.tokens.find((t) => t.id === tokenId)
    if (token === undefined) throw new Error('esperava a ficha')
    return token
  }
  return {
    s, ids, recados, ultimo, difundir, mandar, aplicar, mundo: () => world,
    entrar: (c: string) => mandar(c, { type: 'loja.entrar', pinId: 'banca' }),
    fazer: (c: string, acao: AcaoDaLoja, pedido = `p-${(n += 1)}`) => mandar(c, { type: 'loja.fazer', pinId: 'banca', pedido, acao }),
    conta: (c: string) => ultimo(c, 'loja.mesa')?.mesa.conta.saldo ?? Number.NaN,
    ficha: ficar,
    quantos: (tokenId: string, itemId: string) => (ficar(tokenId).mochila ?? []).filter((v) => v.itemId === itemId).reduce((soma, v) => soma + quantidadeDe(v), 0),
    pino: () => world.open.map.pins[0],
    estoque: (id: string) => world.open.map.pins[0].loja?.find((i) => i.id === id)?.estoque ?? 0,
    passar: (ms: number) => void (agora += ms),
    virar: (para: Periodo) => void (periodo = para),
    recusar: (sim: boolean) => void (recusa = sim),
    /** O mestre mexe, e a mesa recebe. */
    mudar: (muda: (m: MapData) => MapData, cena: Partial<HostWorld['open']> = {}) => {
      world = { ...world, open: { ...world.open, ...cena, map: muda(world.open.map) } }
      difundir()
    },
    pin: (muda: Partial<Pin>) => (m: MapData): MapData => ({ ...m, pins: m.pins.map((p) => ({ ...p, ...muda })) }),
    textoDe: (c: string) => recados.filter((r) => r.clientId === c).map((r) => JSON.stringify(r.msg)).join('\n'),
  }
}

const semSegredo = (texto: string): void => {
  for (const segredo of SEGREDOS) {
    const onde = texto.search(segredo)
    expect(onde, `vazou ${segredo.source}: ${texto.slice(Math.max(0, onde - 60), onde + 40)}`).toBe(-1)
  }
}

describe('a loja na sessão', () => {
  it('todas as situações: hora, toque de recolher, longe, escondido, queda, clique dobrado, a última, o mestre mexendo, a ficha recusada, a TV e a página antiga', () => {
    // Entra e pechincha: a vitrine e a mesa dela, sem o que está debaixo do balcão.
    const t = mesa()
    t.entrar('c1')
    expect(t.ultimo('c1', 'loja.fechou')).toBeUndefined()
    expect(t.ultimo('c1', 'loja.vitrine')?.vitrine.itens.map((i) => [i.nome, i.preco, i.resta])).toEqual([['Corda', 20, 6], ['Lampião', 40, 1], ['Machado', 60, 3]])
    t.fazer('c1', { t: 'por', m: 'm-machado' })
    t.fazer('c1', { t: 'pechinchar' })
    t.fazer('c1', { t: 'oferecer', valor: 52 })
    const conversa = t.ultimo('c1', 'loja.mesa')?.mesa.negocio
    expect(conversa?.oferta).toBe(52)

    // Recarregou no meio da pechincha: a página nova recebe a mesma conversa, sem pedir.
    const resume = t.ultimo('c1', 'welcome')?.resumeToken
    t.s.disconnect('c1')
    t.mandar('c1b', { type: 'join', code: CODE, name: 'ana', resume })
    expect(t.ultimo('c1b', 'loja.mesa')?.mesa.negocio).toEqual(conversa)
    expect(t.ultimo('c1b', 'loja.vitrine')?.vitrine).toEqual(t.ultimo('c1', 'loja.vitrine')?.vitrine)

    // As duas querem a última: a da bandeja de uma não é da outra, nem pela página antiga.
    const u = mesa()
    u.entrar('c1')
    u.entrar('c2')
    u.fazer('c1', { t: 'por', m: 'm-lampiao' })
    expect(['c1', 'c2'].map((c) => u.ultimo(c, 'loja.vitrine')?.vitrine.itens.find((i) => i.id === 'm-lampiao')?.resta), 'a última saiu da prateleira, na tela das duas').toEqual([0, 0])
    u.fazer('c2', { t: 'por', m: 'm-lampiao' })
    expect(u.ultimo('c2', 'loja.nao')?.texto).toBe('Está na bandeja de outra pessoa.')
    u.mandar('c2', { type: 'pin.buy', pinId: 'banca', itemId: 'm-lampiao', pedido: 'antiga' })
    expect(u.ultimo('c2', 'pin.buy.rejected')?.reason).toBe('unavailable')

    // O mestre muda o preço no meio: a conta que ela viu já não vale, e nada é cobrado.
    u.mudar((m) => u.pin({ loja: m.pins[0].loja?.map((i) => (i.id === 'm-lampiao' ? { ...i, preco: '45' } : i)) })(m))
    expect(u.conta('c1')).toBe(45)
    u.fazer('c1', { t: 'pagar', saldo: 40 })
    expect([u.ultimo('c1', 'loja.nao')?.texto, u.ficha('ana').moedas]).toEqual(['A conta mudou. Confira antes de pagar.', 100])

    // A ficha não gravou: nada mudou, ela lê isso, e pode pagar de novo. Clique dobrado: o mesmo pedido vale uma vez.
    u.recusar(true)
    u.fazer('c1', { t: 'pagar', saldo: 45 }, 'pago-1')
    u.recusar(false)
    expect([u.ultimo('c1', 'loja.nao')?.fichaRecusada, u.ficha('ana').moedas, u.estoque('m-lampiao')]).toEqual([true, 100, 1])
    u.fazer('c1', { t: 'pagar', saldo: 45 }, 'pago-2')
    u.fazer('c1', { t: 'pagar', saldo: 45 }, 'pago-2')
    expect([u.ficha('ana').moedas, u.estoque('m-lampiao'), u.quantos('ana', 'lampiao')]).toEqual([55, 0, 1])
    expect(u.ultimo('c1', 'loja.selo')).toMatchObject({ saldo: 45, levou: 1, vendeu: 0 })
    expect(u.ultimo('c2', 'loja.vitrine')?.vitrine.itens.find((i) => i.id === 'm-lampiao')?.resta, 'a outra vê que acabou').toBe(0)

    // O mestre acompanha, e desfaz tudo ou nada.
    const diario = u.s.lojasAoVivo(u.mundo())[0].diario
    expect(diario.filter((l) => l.quem !== null).map((l) => l.texto), 'do mais novo ao mais antigo').toEqual([
      'nome-ana levou Lampião, por 45', 'nome-ana pôs lampião na bandeja.', 'nome-bia entrou na loja.', 'nome-ana entrou na loja.',
    ])
    const venda = diario.find((l) => l.venda !== undefined)?.venda ?? ''
    u.aplicar(u.s.desfazerNaLoja(venda, u.mundo()))
    expect([u.ficha('ana').moedas, u.estoque('m-lampiao'), u.quantos('ana', 'lampiao')]).toEqual([100, 1, 0])
    expect(u.s.lojasAoVivo(u.mundo())[0].diario.some((l) => l.venda !== undefined), 'desfeita uma vez, o botão some').toBe(false)

    // Vende da mochila: entra na mercadoria igual, e a bolsa cresce.
    u.fazer('c1', { t: 'entregar', v: 'v-corda' })
    u.fazer('c1', { t: 'pagar', saldo: u.conta('c1') })
    expect([u.ficha('ana').moedas, u.quantos('ana', 'corda'), u.estoque('m-corda')]).toEqual([110, 2, 38])

    // O mestre tira a mercadoria: sai da bandeja, com um bilhete, sem cobrar.
    u.fazer('c2', { t: 'por', m: 'm-machado' })
    u.mudar((m) => u.pin({ loja: m.pins[0].loja?.filter((i) => i.id !== 'm-machado') })(m))
    expect(u.ultimo('c2', 'loja.mesa')?.mesa.leva).toEqual([])
    expect(u.ultimo('c2', 'loja.mesa')?.mesa.bilhetes.length).toBeGreaterThan(0)

    // O escondido responde como o que não existe, dentro da loja e na porta.
    u.fazer('c2', { t: 'por', m: 'm-punhal' })
    const doEscondido = u.ultimo('c2', 'loja.nao')?.texto
    u.fazer('c2', { t: 'por', m: 'nunca-houve' })
    expect(u.ultimo('c2', 'loja.nao')?.texto).toBe(doEscondido)

    // Caiu e não voltou: a bandeja a espera dois minutos, e depois volta à vitrine.
    u.fazer('c1', { t: 'por', m: 'm-lampiao' })
    u.s.disconnect('c1')
    u.difundir()
    u.passar(60_000)
    u.fazer('c2', { t: 'por', m: 'm-lampiao' })
    expect(u.ultimo('c2', 'loja.nao')?.texto).toBe('Está na bandeja de outra pessoa.')
    u.passar(61_000)
    u.fazer('c2', { t: 'por', m: 'm-lampiao' })
    expect(u.ultimo('c2', 'loja.mesa')?.mesa.leva.map((l) => l.id)).toEqual(['m-lampiao'])

    // Fechou no meio, por qualquer motivo: ela sai, sem cobrar nada, e a porta diz o mesmo.
    const fecharNoMeio = (fechar: (m: ReturnType<typeof mesa>) => void): (string | number | undefined)[] => {
      const m = mesa()
      m.entrar('c1')
      m.fazer('c1', { t: 'por', m: 'm-corda' })
      fechar(m)
      m.difundir()
      const { length } = m.recados
      const motivo = m.ultimo('c1', 'loja.fechou')?.motivo
      m.fazer('c1', { t: 'pagar', saldo: 20 })
      m.entrar('c1')
      const naPorta = m.recados.slice(length).map((r) => r.msg).filter((msg) => msg.type === 'loja.fechou').at(-1)
      semSegredo(m.textoDe('c1'))
      return [motivo, naPorta?.type === 'loja.fechou' ? naPorta.motivo : undefined, m.ficha('ana').moedas, m.estoque('m-corda')]
    }
    expect(fecharNoMeio((m) => m.virar('noite')), 'fora da hora').toEqual(['fechada', 'fechada', 100, 37])
    expect(fecharNoMeio((m) => m.mudar((x) => x, { lojasFechadas: true })), 'toque de recolher').toEqual(['fechada', 'fechada', 100, 37])
    expect(fecharNoMeio((m) => m.mudar(m.pin({ hidden: true }))), 'pino escondido').toEqual(['indisponivel', 'indisponivel', 100, 37])
    expect(fecharNoMeio((m) => m.mudar((x) => ({ ...x, tokens: x.tokens.map((f) => (f.id === 'ana' ? { ...f, x: 500, y: 500 } : f)) }))), 'longe').toEqual(['longe', 'longe', 100, 37])
    expect(fecharNoMeio((m) => void m.s.setScenePaused('cena', true, m.mundo())), 'pausa').toEqual(['pausa', 'pausa', 100, 37])

    // A TV da mesa não recebe nada da loja, nem a marca de que ela abre em vitrine.
    for (const sala of [t, u]) {
      expect(sala.textoDe('tv')).toContain('"banca"')
      expect(sala.textoDe('tv')).not.toMatch(/vitrineNaTela|"loja\./)
      for (const c of ['c1', 'c1b', 'c2', 'tv']) semSegredo(sala.textoDe(c))
    }
    expect(t.textoDe('c1')).toContain('"vitrineNaTela":true')
  })

  it('a senha mostra o escondido só a quem a disse; desfazer devolve a coisa que saiu da loja; quem caiu solta a bandeja sozinha; a fila diz quem é', () => {
    const t = mesa(armazem({ regras: { balcao: { liga: true }, fila: { liga: true } } }))
    t.entrar('c1')
    t.entrar('c2')
    expect(t.s.lojasAoVivo(t.mundo())[0].fila).toEqual([t.ids.c1, t.ids.c2])
    t.fazer('c1', { t: 'senha', texto: 'Corvo-Azul' })
    const nomes = (c: string): (string | undefined)[] => t.ultimo(c, 'loja.vitrine')?.vitrine.itens.map((i) => i.nome) ?? []
    expect([nomes('c1').includes('Punhal do cofre'), nomes('c2').includes('Punhal do cofre')]).toEqual([true, false])

    // Vendida a última, o mestre tira a mercadoria da loja e desfaz a venda: a coisa volta à vitrine, não some.
    t.fazer('c1', { t: 'por', m: 'm-lampiao' })
    t.fazer('c1', { t: 'pagar', saldo: 40 })
    t.mudar((m) => t.pin({ loja: m.pins[0].loja?.filter((i) => i.id !== 'm-lampiao') })(m))
    const venda = t.s.lojasAoVivo(t.mundo())[0].diario.find((l) => l.venda !== undefined)?.venda ?? ''
    t.aplicar(t.s.desfazerNaLoja(venda, t.mundo()))
    expect([t.ficha('ana').moedas, t.quantos('ana', 'lampiao'), t.estoque('m-lampiao')]).toEqual([100, 0, 1])

    // Caiu com a última na mão e ninguém mexe em nada: no fim dos dois minutos a outra a vê de volta.
    t.fazer('c1', { t: 'por', m: 'm-lampiao' })
    t.s.disconnect('c1')
    const vence = t.s.vencimentoDasLojas()
    expect(vence).not.toBeNull()
    t.passar(120_000)
    t.aplicar(t.s.soltarQuemCaiu(t.mundo()))
    expect(t.ultimo('c2', 'loja.vitrine')?.vitrine.itens.find((i) => i.id === 'm-lampiao')?.resta).toBe(1)
    expect(t.s.vencimentoDasLojas()).toBeNull()

    // De longe, o ponto que só se lê de perto não promete a vitrine.
    const [banca] = t.mundo().open.map.pins
    const marca = (pin: Pin): true | undefined => comVitrineNaTela([pin], t.mundo().open.map, new Set(['banca']))[0].vitrineNaTela
    expect([marca(banca), marca({ ...banca, longe: true })]).toEqual([true, undefined])
  })

  it('a coisa sem preço é só do mestre: ela não a vê, não a compra e não recebe nem o nome; o 0 escrito é de graça; a mochila leva o nome da ficha', () => {
    const digitada = (id: string, nome: string, preco: string): LojaItem => ({ id: `m-${id}`, nome, preco, estoque: 1 })
    const trazida: LojaItem = { id: 'm-tela', nome: 'Tela trazida', preco: '', estoque: 1, acervo: { itemId: 'tela' } }
    // Com as notícias ligadas o preço de hoje se calcula de novo, e o que falta não pode virar 0.
    for (const regras of [{}, { eventos: { liga: true } }]) {
      const t = mesa(armazem({ regras }, [trazida, digitada('luneta', 'Luneta sem etiqueta', ''), digitada('fita', 'Fita', '0')]))
      t.entrar('c1')
      expect(t.ultimo('c1', 'loja.vitrine')?.vitrine.itens.map((i) => [i.nome, i.preco])).toEqual([['Fita', 0]])
      t.mandar('c1', { type: 'pin.buy', pinId: 'banca', itemId: 'm-tela', pedido: 'direto' })
      t.fazer('c1', { t: 'por', m: 'm-luneta' })
      expect(t.ultimo('c1', 'loja.mesa')?.mesa.leva).toEqual([])
      expect(t.textoDe('c1')).not.toMatch(/Tela trazida|Luneta sem etiqueta/)
      const recado = t.ultimo('c1', 'loja.mesa')
      const lido = parseLojaHostMessage({ ...recado })
      expect(lido?.type === 'loja.mesa' ? lido.mesa.ficha : undefined).toBe('nome-ana')

      t.mudar((m) => t.pin({ loja: m.pins[0].loja?.map((i) => (i.id === 'm-tela' ? { ...i, preco: '30' } : i)) })(m))
      expect(t.ultimo('c1', 'loja.vitrine')?.vitrine.itens.map((i) => i.nome), 'com preço, ela aparece').toEqual(['Tela trazida', 'Fita'])
    }
  })

  it('duas robôs compram, vendem e pechincham com o mestre mexendo e a rede caindo: nada some, nada dobra, nada vaza', () => {
    const r = sorteio(20261230)
    let fechados = 0
    for (let rodada = 1; rodada <= 12; rodada++) {
      const t = mesa(armazem({ regras: { vender: { liga: true, valor: 80 }, troca: { liga: true }, recompra: { liga: true }, escassez: { liga: true }, novidade: { liga: true }, balcao: { liga: true }, fila: { liga: rodada % 4 === 0 } } }))
      const robos = { c1: criarRobo(rodada % 3 === 0 ? 'insulta' : 'calmo', rodada), c2: criarRobo('calmo', rodada + 50) }
      const ITENS = ['corda', 'lampiao', 'machado', 'punhal'] as const
      const total = (id: string): number => t.quantos('ana', id) + t.quantos('bia', id) + t.estoque(`m-${id}`)
      const moedas = (): number => (t.ficha('ana').moedas ?? 0) + (t.ficha('bia').moedas ?? 0)
      let esperado = Object.fromEntries(ITENS.map((id) => [id, total(id)]))
      let bolsas = moedas()
      for (const c of ['c1', 'c2'] as const) t.entrar(c)
      for (let passo = 0; passo < 90; passo++) {
        const c = chance(r, 0.5) ? 'c1' : 'c2'
        const { length } = t.recados
        const vitrine = t.ultimo(c, 'loja.vitrine')?.vitrine
        const mesaDela = t.ultimo(c, 'loja.mesa')?.mesa
        const gesto = vitrine === undefined || mesaDela === undefined ? null : robos[c](vitrine, mesaDela)?.gesto
        if (chance(r, 0.12)) t.recusar(true)
        if (chance(r, 0.15) && mesaDela !== undefined && mesaDela.mochila.length > 0) t.fazer(c, { t: 'entregar', v: mesaDela.mochila[inteiro(r, 0, mesaDela.mochila.length - 1)].v })
        else if (gesto != null && gesto.t !== 'entrar' && gesto.t !== 'sair') {
          t.fazer(c, gesto, `passo-${passo}`)
          if (chance(r, 0.3)) t.fazer(c, gesto, `passo-${passo}`)
        } else t.fazer(c, { t: 'senha', texto: 'abacate' })
        t.recusar(false)
        const selos = t.recados.slice(length).flatMap(({ msg }) => (msg.type === 'loja.selo' ? [msg] : []))
        fechados += selos.length
        bolsas -= selos.reduce((soma, selo) => soma + selo.saldo, 0)
        expect(moedas(), `as moedas no passo ${passo} da rodada ${rodada}`).toBe(bolsas)
        for (const id of ITENS) expect(total(id), `${id} no passo ${passo} da rodada ${rodada}`).toBe(esperado[id])
        for (const f of ['ana', 'bia']) expect(Number.isInteger(t.ficha(f).moedas) && (t.ficha(f).moedas ?? -1) >= 0).toBe(true)
        // O mestre muda um preço ou tira do estoque; ou ela sai de perto e volta.
        if (chance(r, 0.08)) {
          t.mudar((m) => t.pin({ loja: m.pins[0].loja?.map((i) => (i.id === 'm-corda' ? { ...i, preco: String(inteiro(r, 12, 30)) } : i.id === 'm-machado' ? { ...i, estoque: inteiro(r, 0, 4) } : i)) })(m))
          esperado = Object.fromEntries(ITENS.map((id) => [id, total(id)]))
        }
        if (chance(r, 0.04)) {
          t.mudar((m) => ({ ...m, tokens: m.tokens.map((f) => (f.id === 'ana' ? { ...f, x: 500, y: 500 } : f)) }))
          t.mudar((m) => ({ ...m, tokens: m.tokens.map((f) => (f.id === 'ana' ? { ...f, x: 200, y: 230 } : f)) }))
          t.entrar('c1')
        }
      }
      for (const c of ['c1', 'c2']) semSegredo(t.textoDe(c))
    }
    expect(fechados, 'negócios fechados').toBeGreaterThan(60)
  }, 60_000)
})
