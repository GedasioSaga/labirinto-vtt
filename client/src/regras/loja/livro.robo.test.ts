import { describe, expect, it } from 'vitest'
import { applyItemChange, quantidadeDe, type ItemChange } from '../../lib/items'
import { createEmptyMap } from '../../lib/mapFactory'
import { moedasDe } from '../../lib/troca'
import type { LojaItem, MapData, Pin, Token } from '../../types/map'
import type { ContaNaLoja, LivroDaLoja, VitrineDaLoja } from '../../types/mapa/loja'
import { acertar, agir, agirComODado, agirDoMestre, negocioDoMartelo, type GestoDela, type NegocioFechado, type Passo } from './agir'
import { levadaParaFora } from './caixaDoBalcao'
import { escritaDoMestre, type EscritaDoMestre } from './doMestreNoLivro'
import { comoEscrever, memoriaDe, memoriaNova, mundoDoPino, vagaNaLoja, type MemoriaDaLoja } from './doPino'
import { abrirLeilao, bateu, darLance, lanceMinimo, passarTempo, proximaHora, quemLeva, type LeilaoDaLoja } from './leilao'
import { caixaDeHoje, contaDaFichaNaLoja, dividaDe } from './livro'
import type { MundoDaLoja } from './mundo'
import { desfazerNaFicha, negocioNaFicha, type ComoGravar, type VendaFeita } from './naFicha'
import { contaDe, totalDaCompra, fatorDaPessoa } from './precos'
import { chance, escolher, inteiro, sorteio, type Sorte } from './sorteio'

/**
 * O DINHEIRO DAS REGRAS DA CASA: os exemplos escritos antes do código, e robôs de semente fixa que compram, vendem, penduram, encomendam, dão
 * lance, veem o dia passar e têm vendas desfeitas. A cada passo toda moeda está numa bolsa ou no caixa, e toda coisa numa mochila ou na loja.
 */

const LIGADO = { liga: true }
const coisa = (id: string, preco: number, estoque: number, extra: Partial<LojaItem> = {}): LojaItem => ({ id: `m-${id}`, nome: id, preco: String(preco), estoque, comum: estoque, acervo: { itemId: id, categoria: 'ferramenta', preco, empilhavel: true }, ...extra })
const ficha = (id: string, moedas: number, extra: Partial<Token> = {}): Token => ({ id, characterId: null, name: id, x: 0, y: 0, size: 1, image: null, moedas, mochila: [], ...extra })

function lojaCom(vitrine: VitrineDaLoja, loja: LojaItem[], tokens: Token[]) {
  let map: MapData = { ...createEmptyMap('m', 'Vila', 1000, 1000, 50), pins: [{ id: 'banca', x: 0, y: 0, kind: 'exclamacao', description: '', image: null, loja, vitrine } satisfies Pin], tokens }
  let memoria: MemoriaDaLoja = memoriaNova(7)
  let dia = 10
  let ids = 0
  const vendas: VendaFeita[] = []
  const pino = (): Pin => map.pins[0]
  const token = (id: string): Token => map.tokens.find((t) => t.id === id) ?? ficha(id, 0)
  const como = (): ComoGravar => ({ paraElas: (item) => item, acervo: { paraDar: () => undefined }, novoId: () => `id-${(ids += 1)}`, livro: comoEscrever(map, pino(), dia) })
  const mundo = (martelo?: string): MundoDaLoja => acertar(mundoDoPino(map, pino(), dia, memoria, Object.fromEntries(map.tokens.map((t) => [t.id, { nome: t.name, bolsa: moedasDe(t), mochila: (t.mochila ?? []).map(vagaNaLoja), de: contaDaFichaNaLoja(pino().vitrine?.livro, t).de }])), martelo))
  /** Grava como a sessão grava. A frase = nada mudou. */
  const gravar = (negocio: NegocioFechado, depois?: MundoDaLoja): string | null => {
    const feito = negocioNaFicha(token(negocio.quem), pino(), negocio, `venda-${(ids += 1)}`, como())
    if (typeof feito === 'string') return feito
    map = applyItemChange(map, feito.change)
    if (depois !== undefined) memoria = memoriaDe(depois, memoria)
    vendas.push(feito.venda)
    return null
  }
  const assentar = (quem: string, passo: Passo): string | null => {
    const negocio = passo.eventos.find((e): e is NegocioFechado => e.t === 'fechou')
    if (negocio !== undefined) return gravar(negocio, passo.mundo)
    memoria = memoriaDe(passo.mundo, memoria)
    return passo.erro
  }
  return {
    vendas, pino, token, mundo, gravar,
    livro: (): LivroDaLoja => pino().vitrine?.livro ?? {},
    conta: (id: string): ContaNaLoja => contaDaFichaNaLoja(pino().vitrine?.livro, token(id)),
    caixa: (): number => caixaDeHoje(pino().vitrine?.livro, dia, comoEscrever(map, pino(), dia).caixa),
    hoje: () => dia,
    mapa: () => map,
    faz: (quem: string, gesto: GestoDela) => assentar(quem, agir(mundo(), quem, gesto)),
    aceita: (quem: string) => assentar(quem, agirDoMestre(mundo(), quem, { t: 'aceita' })),
    testa: (quem: string, dado: number) => assentar(quem, agirComODado(mundo(), quem, { dado, bonus: 0 })),
    passar: (dias: number) => void (dia += dias),
    mudar: (change: ItemChange) => void (map = applyItemChange(map, change)),
    mestre: (gesto: EscritaDoMestre): string | null => {
      const feito = escritaDoMestre(map, 'banca', dia, gesto)
      if (typeof feito === 'string') return feito
      map = applyItemChange(map, feito)
      return null
    },
    desfazer: (venda: VendaFeita): string | null => {
      const feito = desfazerNaFicha(token(venda.tokenId), pino(), venda, como())
      if (typeof feito === 'string') return feito
      map = applyItemChange(map, feito)
      vendas.splice(vendas.indexOf(venda), 1)
      return null
    },
    /** Põe na bandeja e fecha a conta que ela está vendo. */
    compra: (quem: string, m: string, fiado?: true): string | null => {
      const erro = assentar(quem, agir(mundo(), quem, { t: 'por', m }))
      return erro ?? assentar(quem, agir(mundo(), quem, { t: 'pagar', saldo: contaDe(mundo(), quem).saldo, ...(fiado === undefined ? {} : { fiado }) }))
    },
  }
}
type Loja = ReturnType<typeof lojaCom>

const bater = (l: Loja, leilao: LeilaoDaLoja): string | null => {
  const leva = quemLeva(leilao, (quem) => moedasDe(l.token(quem)))
  if (leva?.quem == null) return leva === null ? 'Ninguém quis.' : 'npc'
  const negocio = negocioDoMartelo(l.mundo(leilao.m), leva.quem, leilao.m, leva.valor)
  return typeof negocio === 'string' ? negocio : l.gravar(negocio)
}

describe('as regras da casa', () => {
  it('os exemplos combinados: fiado, leilão, amizade, caixa e encomenda', () => {
    const fiado = lojaCom({ regras: { fiado: { liga: true, valor: 80 }, caixa: LIGADO, pechincha: { liga: false } } }, [coisa('corda', 45, 3), coisa('lona', 40, 3), coisa('sino', 30, 3), coisa('giz', 15, 3)], [ficha('ana', 10), ficha('bia', 100)])
    for (const quem of ['ana', 'bia']) fiado.faz(quem, { t: 'entrar' })
    expect(fiado.compra('ana', 'm-corda', true)).toBeNull()
    expect([moedasDe(fiado.token('ana')), fiado.caixa(), fiado.conta('ana').fiados?.map(({ valor, vence }) => [valor, vence])]).toEqual([10, 600, [[45, 17]]])
    expect(fiado.compra('ana', 'm-lona', true), 'deve 45 e quer mais 40: passa de 80').toMatch(/não pendura tanto/)
    expect(dividaDe(fiado.conta('ana'))).toBe(45)
    fiado.compra('bia', 'm-sino', true)
    fiado.passar(2)
    fiado.compra('bia', 'm-giz', true)
    expect(fiado.faz('bia', { t: 'pagarFiado', valor: 35 })).toBeNull()
    expect([moedasDe(fiado.token('bia')), fiado.caixa(), fiado.conta('bia').fiados?.map(({ valor, vence }) => [valor, vence])]).toEqual([65, 635, [[10, 19]]])

    const lote = lojaCom({ regras: { leilao: LIGADO, caixa: LIGADO } }, [coisa('coroa', 300, 1)], [ficha('ana', 500), ficha('bia', 105)])
    let leilao = abrirLeilao({ id: 'l', m: 'm-coroa', minimo: 100, passo: 10, silencioMs: 20_000, npcs: [{ nome: 'O colecionador', teto: 130 }] }, 0, 3)
    let agora = 0
    const lanca = (quem: string, valor: number, bolsa: number): string | null => {
      const r = darLance(leilao, quem, quem, valor, (agora += 1), bolsa)
      leilao = r.leilao
      return r.erro
    }
    const cobre = (): number => {
      leilao = passarTempo(leilao, (agora = proximaHora(leilao) ?? agora))
      return leilao.lances.at(-1)?.valor ?? 0
    }
    expect([lanca('ana', 100, 500), lanca('bia', 105, 105), cobre(), lanca('ana', 120, 500), cobre(), lanca('ana', 140, 500), leilao.npcEm]).toEqual([null, 'O lance precisa ser de 110 ou mais.', 110, null, 130, null, null])
    expect(bateu(leilao, (proximaHora(leilao) ?? 0) - 1)).toBe(false)
    expect(bateu(leilao, proximaHora(leilao) ?? 0)).toBe(true)
    expect(bater(lote, leilao)).toBeNull()
    expect([moedasDe(lote.token('ana')), lote.caixa(), lote.pino().loja?.[0].estoque, lote.token('ana').mochila?.length]).toEqual([360, 740, 0, 1])
    const vazio = abrirLeilao({ id: 'l', m: 'm-coroa', minimo: 100, passo: 10, silencioMs: 20_000, npcs: [{ nome: 'O colecionador', teto: 90 }] }, 0, 3)
    expect([vazio.npcEm, bater(lote, vazio)]).toEqual([null, 'Ninguém quis.'])

    const amiga = lojaCom({ regras: { amizade: LIGADO, pechincha: { liga: false } } }, [coisa('corda', 100, 3), coisa('lona', 75, 3), coisa('sino', 45, 3)], [ficha('ana', 500, { mochila: [{ id: 'v', nome: 'Flor', itemId: 'flor', categoria: 'planta', preco: 4 }] })])
    amiga.faz('ana', { t: 'entrar' })
    const custa = (m: string): number => {
      const mundo = amiga.mundo()
      const alvo = mundo.loja.estoque.find((x) => x.id === m)
      return alvo === undefined ? -1 : totalDaCompra(mundo, alvo, 1, fatorDaPessoa(mundo, 'ana'))
    }
    amiga.mestre({ t: 'amizade', de: 'ana', nome: 'ana', pontos: 18 })
    amiga.compra('ana', 'm-corda')
    expect([amiga.conta('ana').amizade, custa('m-corda')], '18 e uma compra: 21, Conhecido, e a etiqueta de 100 vira 97').toEqual([21, 97])
    amiga.mestre({ t: 'amizade', de: 'ana', nome: 'ana', pontos: 50 })
    expect(custa('m-lona'), '75 com 6% são 70,5: cobra 71').toBe(71)
    amiga.mestre({ t: 'amizade', de: 'ana', nome: 'ana', pontos: 98 })
    const bolsa = moedasDe(amiga.token('ana'))
    // A loja não compra flor: ela vale só de presente, e não fecha conta nenhuma.
    expect(amiga.faz('ana', { t: 'entregar', v: 'v' })).toBeNull()
    expect([amiga.faz('ana', { t: 'pagar', saldo: 0 }), amiga.faz('ana', { t: 'por', m: 'm-corda' })]).toEqual(['A loja não compra isso. Dê de presente ou tire da bandeja.', 'O que está na bandeja é só de presente. Dê ou tire antes de comprar.'])
    expect(amiga.faz('ana', { t: 'presentear' })).toBeNull()
    expect([amiga.conta('ana').amizade, custa('m-sino'), moedasDe(amiga.token('ana'))]).toEqual([100, 41, bolsa])
    expect(amiga.pino().loja?.find((x) => x.acervo?.itemId === 'flor')?.estoque, 'a flor ficou com a loja').toBe(1)
    // Comprou ontem e hoje; o mestre desfaz a de ontem: os pontos dela saem, e o dia de hoje continua contado.
    amiga.mestre({ t: 'amizade', de: 'ana', nome: 'ana', pontos: 0 })
    for (const m of ['m-corda', 'm-sino']) {
      amiga.passar(1)
      expect(amiga.compra('ana', m)).toBeNull()
    }
    const [deOntem, deHoje] = amiga.vendas.slice(-2)
    expect(amiga.conta('ana').amizade).toBe(6)
    expect([amiga.desfazer(deOntem), amiga.conta('ana').amizade, amiga.conta('ana').subiuEm?.compra]).toEqual([null, 3, 12])
    expect([amiga.desfazer(deHoje), amiga.conta('ana').amizade ?? 0, amiga.token('ana').mochila?.length]).toEqual([null, 0, 1])

    const cofre = lojaCom({ regras: { caixa: LIGADO, encomenda: LIGADO } }, [coisa('corda', 45, 3)], [ficha('ana', 200)])
    cofre.faz('ana', { t: 'entrar' })
    cofre.mestre({ t: 'caixa', tem: 40 })
    cofre.passar(1)
    expect(cofre.caixa()).toBe(340)
    cofre.faz('ana', { t: 'encomendar', texto: 'Uma flecha de prata' })
    const { id = '' } = cofre.livro().encomendas?.[0] ?? {}
    cofre.mestre({ t: 'propor', id, item: { id: 'x', nome: 'Flecha de prata', preco: '' }, preco: 120, sinal: 60, dias: 3 })
    expect([cofre.faz('ana', { t: 'sinal', id }), moedasDe(cofre.token('ana')), cofre.faz('ana', { t: 'retirar', id })]).toEqual([null, 140, 'A encomenda ainda não chegou.'])
    cofre.passar(3)
    expect([cofre.faz('ana', { t: 'retirar', id }), moedasDe(cofre.token('ana')), cofre.token('ana').mochila?.map((v) => v.nome), cofre.livro().encomendas]).toEqual([null, 80, ['Flecha de prata'], undefined])
  })

  it('500 sequências sorteadas: nenhuma moeda e nenhuma coisa nasce ou some, nem quando o mestre desfaz', () => {
    const CHAVES = ['caixa', 'amizade', 'fiado', 'encomenda', 'pericia', 'disputa', 'leilao', 'vender', 'compraTudo', 'recompra', 'troca'] as const
    const aconteceu: Record<string, number> = {}
    for (let semente = 1; semente <= 500; semente++) {
      const r: Sorte = sorteio(semente * 7919)
      const regras = Object.fromEntries(CHAVES.map((chave) => [chave, { liga: chave === 'vender' || chave === 'fiado' || chance(r, 0.8), ...(chave === 'caixa' ? { valor: 150 } : {}) }]))
      const l = lojaCom(
        { regras, casa: { caixa: { quandoAcaba: chance(r, 0.5) ? 'troca' : 'espera' }, fiado: { prazo: 2, quemNaoPaga: escolher(r, ['nada', 'sobe', 'naoVende']) }, disputa: { modo: 'antes' } } },
        [coisa('corda', 20, 4), coisa('lampiao', 45, 1), coisa('machado', 60, 2), coisa('sino', 7, 9), coisa('manto', 90, 1, { faixa: 'f1' }), coisa('punhal', 80, 1, { escondida: true })],
        [ficha('ana', 120, { mochila: [{ id: 'v-a', nome: 'corda', itemId: 'corda', categoria: 'ferramenta', preco: 20, empilhavel: true, quantidade: 3 }] }), ficha('bia', 60, { mochila: [{ id: 'v-b', nome: 'joia', itemId: 'joia', categoria: 'joia', preco: 240, empilhavel: true }] })],
      )
      // O que entra e sai de verdade: o caixa que volta com o dia, o que os de fora pagaram, e a coisa encomendada.
      let deFora = 0
      let coisasDeFora = 0
      let deve = 0
      const moedas = (): number => l.mapa().tokens.reduce((s, t) => s + moedasDe(t), 0) + (regras.caixa.liga ? l.caixa() : 0)
      const coisas = (): number => l.mapa().tokens.flatMap((t) => t.mochila ?? []).reduce((s, v) => s + quantidadeDe(v), 0) + (l.pino().loja ?? []).reduce((s, i) => s + (i.estoque ?? 0), 0)
      const dividas = (): number => (l.livro().contas ?? []).reduce((s, conta) => s + dividaDe(conta), 0)
      // Sem conta de caixa, a loja paga do nada e guarda no nada: aí o que se confere é a venda desfeita e o que cada bolsa pagou.
      let semCaixa = 0
      const comecou = moedas()
      const tinha = coisas()
      const conta = (venda: VendaFeita, sinal: 1 | -1): void => {
        if (!regras.caixa.liga) semCaixa += sinal * venda.saldo
        deve += sinal * ((venda.pendurou ?? 0) - (venda.motivo === 'pagouFiado' ? venda.saldo : 0))
        if (venda.trouxe !== undefined) coisasDeFora += sinal
      }
      for (const quem of ['ana', 'bia']) l.faz(quem, { t: 'entrar' })
      for (let i = 0; i < 28; i++) {
        const quem = escolher(r, ['ana', 'bia'])
        const antes = l.vendas.length
        const mundo = l.mundo()
        const ela = mundo.pessoas[quem]
        const valor = contaDe(mundo, quem).saldo
        const pedidos = (l.livro().encomendas ?? []).filter((e) => e.de === quem)
        const naVez = inteiro(r, 0, 16)
        const pedido = pedidos.length === 0 ? undefined : escolher(r, pedidos)
        const id = pedido?.id ?? ''
        let fez = ''
        if (naVez <= 2) l.faz(quem, { t: 'por', m: escolher(r, mundo.loja.estoque).id })
        else if (naVez === 3 && ela.mochila.length > 0) l.faz(quem, { t: 'entregar', v: escolher(r, ela.mochila).id })
        else if (naVez === 4) fez = l.faz(quem, { t: 'pagar', saldo: valor, fiado: true }) === null ? 'pendurou' : ''
        else if (naVez === 5 || naVez === 6) fez = l.faz(quem, { t: 'pagar', saldo: valor }) === null ? 'pagou' : ''
        else if (naVez === 7) {
          l.faz(quem, { t: 'pechinchar' })
          l.testa(quem, inteiro(r, 1, 20))
          l.faz(quem, { t: 'oferecer', valor: Math.max(1, Math.round(Math.abs(valor) * 0.85)) })
          l.faz(quem, chance(r, 0.6) ? { t: 'aceitar' } : { t: 'largar' })
        } else if (naVez === 8) fez = l.faz(quem, { t: 'pagarFiado', valor: inteiro(r, 1, Math.max(1, dividaDe(l.conta(quem)))) }) === null ? 'pagouFiado' : ''
        else if (naVez === 9 || naVez > 13) {
          if (pedido === undefined) l.faz(quem, { t: 'encomendar', texto: 'algo raro' })
          else if (pedido.estado === 'pedida' || chance(r, 0.15)) l.mestre({ t: 'propor', id, item: { id: 'x', nome: 'Raro', preco: '' }, preco: inteiro(r, 1, 60), sinal: inteiro(r, 0, 30), dias: inteiro(r, 0, 2) })
          else fez = l.faz(quem, { t: (pedido.estado === 'proposta') === chance(r, 0.9) ? 'sinal' : 'retirar', id }) === null ? 'encomenda' : ''
          if (id !== '' && chance(r, 0.1)) {
            // Cancelar devolve o sinal; sem conta de caixa ele volta do nada, como entrou.
            const agora = l.livro().encomendas?.find((e) => e.id === id)
            if (agora?.estado === 'feita' && l.mestre({ t: 'cancelar', id }) === null && !regras.caixa.liga) semCaixa -= agora.sinal ?? 0
          }
        } else if (naVez === 10) fez = l.faz(quem, chance(r, 0.5) ? { t: 'presentear' } : { t: 'pegarDeVolta', r: escolher(r, [...mundo.loja.recompra.map((x) => x.id), 'nada']) }) === null ? 'presente' : ''
        else if (naVez === 11) {
          const havia = regras.caixa.liga ? l.caixa() : 0
          l.passar(inteiro(r, 1, 2))
          deFora += (regras.caixa.liga ? l.caixa() : 0) - havia
        } else if (naVez === 12 && l.vendas.length > 0) {
          const venda = escolher(r, l.vendas)
          if (l.desfazer(venda) === null) {
            conta(venda, -1)
            aconteceu.desfez = (aconteceu.desfez ?? 0) + 1
          }
        } else if (naVez === 13) {
          const alvo = mundo.loja.estoque.find((m) => m.qtd > 0)
          let leilao = abrirLeilao({ id: 'l', m: alvo?.id ?? '', minimo: inteiro(r, 1, 40), passo: 5, silencioMs: 1000, npcs: chance(r, 0.6) ? [{ nome: 'De fora', teto: inteiro(r, 1, 90) }] : [] }, 0, semente)
          for (let agora = 1; alvo !== undefined && !bateu(leilao, agora) && agora < 60_000; agora += 90) {
            const lanca = escolher(r, ['ana', 'bia'])
            if (chance(r, 0.1)) leilao = darLance(leilao, lanca, lanca, lanceMinimo(leilao) + inteiro(r, 0, 9), agora, moedasDe(l.token(lanca))).leilao
            leilao = passarTempo(leilao, agora)
          }
          if (alvo !== undefined && bater(l, leilao) === 'npc') {
            const pagou = leilao.lances.at(-1)?.valor ?? 0
            expect(pagou).toBeLessThanOrEqual(leilao.npcs[0].teto)
            l.mudar(levadaParaFora(l.mapa(), l.pino(), l.hoje(), alvo.id, pagou))
            deFora += regras.caixa.liga ? pagou : 0
            coisasDeFora -= 1
            fez = 'npc'
          }
        }
        for (const venda of l.vendas.slice(antes)) conta(venda, 1)
        if (fez !== '') aconteceu[fez] = (aconteceu[fez] ?? 0) + 1
        const onde = `semente ${semente}, passo ${i}, gesto ${naVez}`
        expect(moedas(), `moedas: ${onde}`).toBe(comecou + deFora - semCaixa)
        expect(coisas(), `coisas: ${onde}`).toBe(tinha + coisasDeFora)
        expect(dividas(), `dívida: ${onde}`).toBe(deve)
        const numeros = [...l.mapa().tokens.map(moedasDe), l.caixa(), ...(l.pino().loja ?? []).map((x) => x.estoque ?? 0), ...(l.livro().contas ?? []).flatMap((c) => [c.amizade ?? 0, ...(c.fiados ?? []).map((f) => f.valor)])]
        expect(numeros.every((n) => Number.isSafeInteger(n) && n >= 0), onde).toBe(true)
      }
    }
    // Cada caminho aconteceu de verdade: um robô que só leva não prova nada.
    for (const fez of ['pendurou', 'pagou', 'pagouFiado', 'encomenda', 'presente', 'desfez', 'npc']) expect(aconteceu[fez] ?? 0, fez).toBeGreaterThan(40)
  }, 60_000)
})
