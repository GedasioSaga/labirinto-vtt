import { bilhete, type QualBilhete } from './bilhetes'
import { atendida, casaDe, completaEmTroca, comQuemEsta, disputada, faixaDela, liga, livreNaBolsa, livres, mercadoria, naBandeja, noCaixa, paraTodos, podeVer, valorDe, type CoisaNaLoja, type Mercadoria, type MundoDaLoja, type Negocio, type PessoaNaLoja } from './mundo'
import { abrirPechincha, aceitarPedido, dizer, largar, oferecer, type Fala, type Sentiu } from './pechincha'
import { contaDe, CORTE_MAX, corteDaLoja, fatorDaPessoa, mesmaCoisa, pagaPorUma, soDePresente, totalDaCompra, totalDaVenda } from './precos'
import { semAcento } from './desenhoDaCategoria'
import { desistir, encomendar, pagarSinal, retirar } from './encomenda'
import { escrever, subida } from './escrita'
import { naoVendeAEla, novoFiado, pagarFiado, porQueNaoPendura } from './fiado'
import type { MudancaNoLivro } from './livro'
import { aplicarOTeste, type RolagemDaPericia } from './pericia'
import { limitar, misturar, sorteio, type Sorte } from './sorteio'
import type { LojaItem } from '../../types/map'

/**
 * O QUE CADA UM FAZ NA LOJA. `agir` e `agirDoMestre` devolvem um mundo novo e o que aconteceu; o mundo antigo fica como estava, e é por isso
 * que a gravação recusada é só voltar a ele. Quem chama grava o que saiu e entrou (`fechou`) na ficha e no estoque de verdade.
 */

/** Quantas coisas diferentes cabem na bandeja. */
export const BANDEJA_MAX = 8
/** Por menos que isto não há conversa que ande. */
const PECHINCHA_MIN = 4
/** Os que ficam para o diário do mestre; na tela dela vão menos (`BILHETES_NA_TELA`, `vista.ts`). */
const BILHETES_GUARDADOS = 40
/** Os tetos do arquivo (`LOJA_ITENS_MAX` e `LOJA_ESTOQUE_MAX`, `lib/loja.ts`), repetidos para a conta não puxar o leitor do disco. */
export const VITRINE_MAX = 240
export const UNIDADES_MAX = 999
export const BILHETE_MAX = 90

export type GestoDela =
  | { t: 'entrar' }
  | { t: 'sair' }
  | { t: 'olhar'; m?: string; v?: string }
  | { t: 'por'; m: string }
  | { t: 'tirar'; m: string }
  | { t: 'entregar'; v: string }
  | { t: 'desentregar'; v: string }
  | { t: 'pechinchar' }
  | { t: 'oferecer'; valor: number }
  | { t: 'dizer'; fala: Fala }
  | { t: 'aceitar' }
  | { t: 'largar' }
  /** `saldo`: a conta que ela está vendo. Outra conta agora, e nada se cobra. `fiado`: pendura em vez de pagar. */
  | { t: 'pagar'; saldo: number; fiado?: true }
  | { t: 'pagarFiado'; valor: number }
  /** Só com coisas dela na bandeja: a loja fica com elas, sem moeda. */
  | { t: 'presentear' }
  | { t: 'encomendar'; texto: string }
  | { t: 'sinal'; id: string }
  | { t: 'desistir'; id: string }
  | { t: 'retirar'; id: string }
  | { t: 'pegarDeVolta'; r: string }
  | { t: 'senha'; texto: string }
  | { t: 'passarAVez' }

export type GestoDoMestre =
  | { t: 'aceita' }
  | { t: 'recusa' }
  | { t: 'contra'; valor: number }
  | { t: 'escrever'; texto: string }
  | { t: 'chamar' }
  | { t: 'humor'; valor: number }
  | { t: 'esquecerABriga' }

/** O que não é a compra e a venda de sempre. `leu`: ela tirou da frente o pedido recusado. */
export type MotivoDoNegocio = 'pagouFiado' | 'presente' | 'encomendou' | 'sinal' | 'desistiu' | 'leu' | 'retirou' | 'leilao'

export interface NegocioFechado {
  t: 'fechou'
  quem: string
  /** O que saiu da bolsa dela; negativo = o que entrou. */
  saldo: number
  levou: { m: string; n: number }[]
  /** O que a loja comprou, quanto deu por cada um e a mercadoria que cresceu (`nova` = a que nasceu disto, e a prateleira dela). */
  vendeu: { v: string; n: number; valor: number; m: string; nova?: { prateleira: string } }[]
  poupou: number
  /** O que voltou da loja para ela: a recompra de hoje. */
  devolveu?: true
  /** O que se escreve no livro, na mesma gravação. Ausente = nada. */
  livro?: MudancaNoLivro
  motivo?: MotivoDoNegocio
  /** Quanto ficou para pagar depois. */
  pendurou?: number
  /** A coisa encomendada, que não estava na vitrine. */
  trouxe?: LojaItem
  /** Do que se trata, para o diário do mestre. */
  sobre?: string
}

export type AcontecimentoDaLoja = NegocioFechado | { t: 'bilhete'; qual: QualBilhete } | { t: 'ofereceu'; quem: string; valor: number } | { t: 'querPagar'; quem: string; saldo: number }

export interface Passo {
  mundo: MundoDaLoja
  eventos: AcontecimentoDaLoja[]
  /** Por que não valeu; `null` = valeu. */
  erro: string | null
}

/** O que cada gesto recebe: o rascunho do mundo, a pessoa, o acaso e o que dizer. */
export interface Vez {
  mundo: MundoDaLoja
  p: PessoaNaLoja
  quem: string
  r: Sorte
  eventos: AcontecimentoDaLoja[]
  diz: (qual: QualBilhete, mais?: { preco?: number; coisa?: { m: string } | { v: string }; chance?: number; para?: string }) => void
}

const somaDe = (linhas: readonly { n: number }[]): number => linhas.reduce((s, l) => s + l.n, 0)
const emConversa = (p: PessoaNaLoja): Negocio | null => (p.negocio !== null && p.negocio.fim === null ? p.negocio : null)
/** Mexeu na bandeja: o combinado que contava com ela acaba, e a compra que esperava o mestre também. */
function mexeuNaBandeja(p: PessoaNaLoja, id: string): void {
  if (p.acordo?.itens[id] !== undefined) p.acordo = null
  p.pagando = null
}

/** A loja responde: o bilhete, o fim da conversa e o que ficou combinado. */
function responder({ mundo, p, diz }: Vez, n: Negocio, sentiu: Sentiu): void {
  diz(sentiu === 'contra' && n.lado === 'venda' ? 'sobe' : sentiu, { preco: n.fim === 'aceito' && n.valor !== null ? n.valor : n.pedido })
  mundo.loja.humor = Math.round(mundo.loja.humor * 0.6 + n.humor * 0.4)
  if (n.fim === null) return
  for (const id of Object.keys(n.itens)) p.conversado[id] = mundo.dia
  if (n.fim === 'aceito' && n.valor !== null) p.acordo = { lado: n.lado, itens: { ...n.itens }, base: { ...n.base }, valor: n.valor }
  if (n.fim !== 'perdeu') return
  if (n.lado === 'compra') {
    for (const id of Object.keys(n.itens)) p.barrado[id] = mundo.dia
    p.bandeja.leva = p.bandeja.leva.filter((l) => n.itens[l.m] === undefined)
  } else p.bandeja.entrega = p.bandeja.entrega.filter((e) => n.itens[e.v] === undefined)
}

function abrirConversa({ mundo, p, quem }: Vez): string | undefined {
  if (!liga(mundo, 'pechincha')) return 'Aqui o preço é o da etiqueta.'
  if (!atendida(mundo, quem)) return 'Espere a sua vez.'
  if (emConversa(p) !== null) return 'A conversa já começou.'
  const comprando = p.bandeja.leva.length > 0
  const itens: Record<string, number> = {}
  const base: Record<string, number> = {}
  let etiqueta = 0
  let segredo = 0
  let defeito: string | null = null
  if (comprando) {
    if (naoVendeAEla(mundo, quem)) return ACERTE_ANTES
    const fator = fatorDaPessoa(mundo, quem)
    for (const { m: id, n } of p.bandeja.leva) {
      const m = mercadoria(mundo, id)
      if (m === undefined || m.preco === null || p.conversado[id] === mundo.dia) continue
      etiqueta += totalDaCompra(mundo, m, n, fator)
      itens[id] = n
      base[id] = m.preco
      if (defeito === null && p.viu[id] === true && m.coisa.defeito !== undefined) defeito = id
    }
    segredo = Math.max(etiqueta === 0 ? 0 : 1, Math.ceil(etiqueta * (1 - corteDaLoja(mundo, faixaDela(mundo, quem)?.folga))))
  } else {
    if (temPresente(mundo, quem)) return SO_DE_PRESENTE
    for (const { v: id, n } of p.bandeja.entrega) {
      const v = p.mochila.find((x) => x.id === id)
      if (v === undefined || p.conversado[id] === mundo.dia) continue
      const total = totalDaVenda(mundo, quem, v, n)
      etiqueta += total.paga
      segredo += total.teto
      itens[id] = n
      base[id] = total.paga
    }
  }
  const quantas = Object.values(itens).reduce((s, n) => s + n, 0)
  if (quantas === 0) return p.bandeja.leva.length + p.bandeja.entrega.length > 0 ? 'Hoje já se pechinchou por isso.' : 'Ponha algo na bandeja primeiro.'
  if (etiqueta < PECHINCHA_MIN) return 'Por tão pouco, não vale a conversa.'
  const vela = liga(mundo, 'paciencia') ? valorDe(mundo, 'paciencia') : null
  p.pagando = null
  p.negocio = {
    ...abrirPechincha({ lado: comprando ? 'compra' : 'venda', etiqueta, segredo, jeito: mundo.loja.jeito, humor: mundo.loja.humor, vela, quantas, defeito }),
    limite: comprando ? Math.max(1, Math.ceil(etiqueta * (1 - CORTE_MAX))) : segredo,
    itens,
    base,
  }
  return undefined
}

/** A coisa entra na mochila, junto da igual. Só na conta: na ficha de verdade quem põe é a regra de sempre da mochila. */
function guardar(mundo: MundoDaLoja, p: PessoaNaLoja, m: Mercadoria, n: number): void {
  const igual = p.mochila.find((x) => mesmaCoisa(x.coisa, m.coisa) && !x.usa)
  if (igual !== undefined) igual.qtd += n
  else p.mochila.push({ id: `c${mundo.vez}-${m.id}`, coisa: m.coisa, qtd: n, usa: false, valor: m.preco })
}

/** A coisa vendida volta à vitrine, na mercadoria igual à vista ou numa nova. A escondida não recebe: mudaria debaixo do balcão. */
function receber(mundo: MundoDaLoja, coisa: CoisaNaLoja, valor: number | null, n: number): { m: string; nova?: { prateleira: string } } {
  const { estoque } = mundo.loja
  const igual = estoque.find((m) => mesmaCoisa(m.coisa, coisa) && paraTodos(m))
  if (igual !== undefined) {
    igual.qtd += n
    return { m: igual.id }
  }
  const vizinha = estoque.find((m) => m.coisa.tipo === coisa.tipo && paraTodos(m))
  const prateleira = vizinha?.prateleira ?? mundo.loja.prateleiras[0]?.id ?? ''
  // O id vai para o arquivo e para a tela dela: um só no mapa, sem contar a semente da loja.
  const id = `vendida-${misturar(mundo.semente, mundo.vez, estoque.length).toString(36)}`
  estoque.push({ id, coisa, preco: valor, qtd: n, comum: 1, escondida: false, destaque: false, novidade: false, prateleira })
  return { m: id, nova: { prateleira } }
}

const ACERTE_ANTES = 'A loja só volta a vender depois que você pagar o que deve.'
const DISPUTE = 'Alguém mais quer esta peça. Dispute no lance.'
const SO_DE_PRESENTE = 'A loja não compra isso. Dê de presente ou tire da bandeja.'

/** Na bandeja dela há algo que a loja só aceita de presente: a conta não fecha com isso. */
const temPresente = (mundo: MundoDaLoja, quem: string): boolean => {
  const { bandeja, mochila } = mundo.pessoas[quem]
  return bandeja.entrega.some(({ v: id }) => mochila.some((v) => v.id === id && soDePresente(mundo, quem, v)))
}
/** A última que outra também quer, com "Quem der mais": pagar a etiqueta passaria por cima do lance. */
const vaiNoLance = (mundo: MundoDaLoja, quem: string): boolean =>
  casaDe(mundo).disputa.modo === 'lance' && mundo.pessoas[quem].bandeja.leva.some(({ m: id }) => mundo.loja.estoque.some((m) => m.id === id && disputada(mundo, quem, m)))

/** O que impede a conta de fechar agora; `null` = nada. A frase não conta quanto há no caixa. */
function porQueNaoFecha({ mundo, p, quem, diz }: Vez, saldo: number, fiado: boolean): string | null {
  if (p.bandeja.leva.length > 0 && naoVendeAEla(mundo, quem)) return ACERTE_ANTES
  if (vaiNoLance(mundo, quem)) return DISPUTE
  if (temPresente(mundo, quem)) return SO_DE_PRESENTE
  if (fiado) return porQueNaoPendura(mundo, quem, saldo)
  if (saldo > livreNaBolsa(p)) {
    diz('semBolsa')
    return saldo > p.bolsa ? 'A bolsa não cobre a conta.' : 'Parte da bolsa está presa no seu lance.'
  }
  const caixa = noCaixa(mundo)
  if (caixa === null || -saldo <= caixa) return null
  return completaEmTroca(mundo) ? 'O caixa não alcança. Escolha algo da vitrine para completar.' : 'O caixa da loja não alcança isso hoje.'
}

/** A conta fechada: o dinheiro, o que ela leva e o que a loja compra, tudo de uma vez. */
function fecharAConta(vez: Vez, fiado: boolean): string | undefined {
  const { mundo, p, quem, diz, eventos } = vez
  const conta = contaDe(mundo, quem)
  const porque = porQueNaoFecha(vez, conta.saldo, fiado)
  if (porque !== null) return porque
  const saldo = fiado ? 0 : conta.saldo
  const escrito = escrever(mundo, quem, { caixa: saldo, ...(p.bandeja.leva.length > 0 ? subida(mundo, quem, 'compra') : {}), ...(fiado ? { fiados: [{ antes: null, depois: novoFiado(mundo, conta.saldo) }] } : {}) })
  if (typeof escrito === 'string') return escrito
  const levou = p.bandeja.leva.flatMap(({ m: id, n }) => {
    const m = mercadoria(mundo, id)
    if (m === undefined) return []
    m.qtd -= n
    guardar(mundo, p, m, n)
    return [{ m: id, n }]
  })
  // O que cada coisa rendeu, para pegar de volta pelo mesmo valor: a soma das partes é o que a loja pagou, moeda por moeda.
  const vendas = p.bandeja.entrega.flatMap(({ v: id, n }) => {
    const vaga = p.mochila.find((x) => x.id === id)
    return vaga === undefined ? [] : [{ vaga, n, paga: totalDaVenda(mundo, quem, vaga, n).paga }]
  })
  const soma = vendas.reduce((s, x) => s + x.paga, 0)
  let resto = conta.entrega
  const vendeu = vendas.map(({ vaga, n, paga }, i) => {
    const valor = i === vendas.length - 1 ? resto : Math.floor((conta.entrega * paga) / Math.max(1, soma))
    resto -= valor
    const onde = receber(mundo, vaga.coisa, vaga.valor, n)
    vaga.qtd -= n
    mundo.loja.recompra.push({ id: `r${mundo.vez}-${i}`, quem, m: onde.m, n, valor, dia: mundo.dia })
    return { v: vaga.id, n, valor, ...onde }
  })
  p.mochila = p.mochila.filter((x) => x.qtd > 0)
  p.bolsa -= saldo
  p.bandeja = { leva: [], entrega: [] }
  p.negocio = null
  p.acordo = null
  p.pagando = null
  diz(levou.length > 0 && vendeu.length > 0 ? 'trocou' : vendeu.length > 0 ? 'comprou' : 'pagou')
  eventos.push({ t: 'fechou', quem, saldo, levou, vendeu, poupou: conta.poupou, ...(fiado ? { pendurou: conta.saldo } : {}), ...escrito })
  return undefined
}

function pagar(vez: Vez, saldo: number, fiado: boolean): string | undefined {
  const { mundo, p, quem, diz, eventos } = vez
  if (!atendida(mundo, quem)) return 'Espere a sua vez.'
  if (emConversa(p) !== null) return 'Termine a conversa antes.'
  if (p.bandeja.leva.length + p.bandeja.entrega.length === 0) return 'A bandeja está vazia.'
  const conta = contaDe(mundo, quem)
  if (conta.saldo !== saldo) {
    diz('mudou')
    return 'A conta mudou. Confira antes de pagar.'
  }
  if (!liga(mundo, 'esperaVoce')) return fecharAConta(vez, fiado)
  const porque = porQueNaoFecha(vez, conta.saldo, fiado)
  if (porque !== null) return porque
  p.pagando = { saldo, ...(fiado ? { fiado: true } : {}) }
  eventos.push({ t: 'querPagar', quem, saldo })
  return undefined
}

/** O que está na bandeja dela vai para a vitrine da loja sem nenhuma moeda, e não volta por "Pegar de volta". */
function presentear({ mundo, p, quem, diz, eventos }: Vez): string | undefined {
  if (!liga(mundo, 'amizade')) return 'Esta loja não guarda presentes.'
  if (emConversa(p) !== null) return 'Termine a conversa antes.'
  if (p.bandeja.leva.length > 0) return 'Para dar um presente, deixe na bandeja só o que é seu.'
  if (p.bandeja.entrega.length === 0) return 'Ponha na bandeja o que você quer dar.'
  const escrito = escrever(mundo, quem, subida(mundo, quem, 'presente'))
  if (typeof escrito === 'string') return escrito
  const vendeu = p.bandeja.entrega.flatMap(({ v: id, n }) => {
    const vaga = p.mochila.find((x) => x.id === id)
    if (vaga === undefined) return []
    vaga.qtd -= n
    return [{ v: id, n, valor: 0, ...receber(mundo, vaga.coisa, vaga.valor, n) }]
  })
  p.mochila = p.mochila.filter((x) => x.qtd > 0)
  p.bandeja = { leva: [], entrega: [] }
  p.acordo = null
  diz('presente')
  eventos.push({ t: 'fechou', quem, saldo: 0, levou: [], vendeu, poupou: 0, motivo: 'presente', ...escrito })
  return undefined
}

function pegarDeVolta({ mundo, p, quem, diz, eventos }: Vez, id: string): string | undefined {
  if (!liga(mundo, 'recompra')) return 'Aqui não se desfaz venda.'
  const venda = mundo.loja.recompra.find((x) => x.id === id && x.quem === quem)
  const m = venda === undefined ? undefined : mercadoria(mundo, venda.m)
  if (venda === undefined || m === undefined || venda.dia !== mundo.dia) return 'Isso já não está guardado.'
  if (livres(mundo, m, quem) < venda.n) return 'Alguém está com isso na bandeja.'
  if (livreNaBolsa(p) < venda.valor) return 'A bolsa não cobre.'
  const escrito = escrever(mundo, quem, { caixa: venda.valor })
  if (typeof escrito === 'string') return escrito
  p.bolsa -= venda.valor
  m.qtd -= venda.n
  guardar(mundo, p, m, venda.n)
  mundo.loja.recompra = mundo.loja.recompra.filter((x) => x !== venda)
  diz('devolve')
  eventos.push({ t: 'fechou', quem, saldo: venda.valor, levou: [{ m: m.id, n: venda.n }], vendeu: [], poupou: 0, devolveu: true, ...escrito })
  return undefined
}

function por({ mundo, p, quem }: Vez, id: string): string | undefined {
  const m = mercadoria(mundo, id)
  if (m === undefined || !podeVer(mundo, quem, m)) return 'Isso não está à venda.'
  if (m.preco === null) return 'O preço disto ainda está sendo conferido.'
  if (p.barrado[id] === mundo.dia) return 'Hoje isso não está à venda para você.'
  if (livres(mundo, m, quem) < 1) return mundo.loja.noMartelo === id ? 'Essa peça está no martelo agora.' : comQuemEsta(mundo, quem, m) === null ? 'Acabou.' : 'Está na bandeja de outra pessoa.'
  if (emConversa(p) !== null) return 'Termine a conversa antes.'
  if (temPresente(mundo, quem)) return 'O que está na bandeja é só de presente. Dê ou tire antes de comprar.'
  if (!liga(mundo, 'troca') && p.bandeja.entrega.length > 0 && !completando(mundo, quem)) return 'Esvazie a bandeja para comprar. Trocar está desligado.'
  if (p.bandeja.leva.length + p.bandeja.entrega.length >= BANDEJA_MAX && naBandeja(p, id) === 0) return 'A bandeja está cheia.'
  const linha = p.bandeja.leva.find((l) => l.m === id)
  if (linha === undefined) p.bandeja.leva.push({ m: id, n: 1 })
  else linha.n++
  mexeuNaBandeja(p, id)
  return undefined
}

/** O que ela entrega vale mais do que há no caixa, e a loja completa em coisas. */
export function completando(mundo: MundoDaLoja, quem: string): boolean {
  const caixa = noCaixa(mundo)
  return caixa !== null && completaEmTroca(mundo) && contaDe(mundo, quem).entrega > caixa
}

/** Cheia, a loja não compra: a coisa sumiria ao entrar no estoque. */
function cabeNaLoja(mundo: MundoDaLoja, coisa: CoisaNaLoja, n: number): boolean {
  const igual = mundo.loja.estoque.find((m) => mesmaCoisa(m.coisa, coisa) && paraTodos(m))
  return igual === undefined ? mundo.loja.estoque.length < VITRINE_MAX : !Number.isFinite(igual.qtd) || igual.qtd + n <= UNIDADES_MAX
}

function entregar({ mundo, p, quem, diz }: Vez, id: string): string | undefined {
  const v = p.mochila.find((x) => x.id === id)
  const presente = v !== undefined && soDePresente(mundo, quem, v)
  if (!liga(mundo, 'vender') && !presente) return 'Esta loja não compra.'
  if (v === undefined) return 'Isso não está na mochila.'
  if (v.usa) return 'Guarde antes de vender.'
  if (emConversa(p) !== null) return 'Termine a conversa antes.'
  if (presente && p.bandeja.leva.length > 0) return 'Isso a loja só aceita de presente. Esvazie a bandeja antes.'
  if (!liga(mundo, 'troca') && p.bandeja.leva.length > 0 && !completando(mundo, quem)) return 'Esvazie a bandeja para vender. Trocar está desligado.'
  const linha = p.bandeja.entrega.find((e) => e.v === id)
  if (p.bandeja.leva.length + p.bandeja.entrega.length >= BANDEJA_MAX && linha === undefined) return 'A bandeja está cheia.'
  const n = (linha?.n ?? 0) + 1
  if (n > v.qtd) return 'Não há mais disso na mochila.'
  if (!cabeNaLoja(mundo, v.coisa, n)) return 'A loja não tem mais lugar para isso.'
  if (!presente && pagaPorUma(mundo, quem, v, n).paga === 0) {
    diz('naoQuero', { coisa: { v: id } })
    return 'A loja não compra isso.'
  }
  if (linha === undefined) p.bandeja.entrega.push({ v: id, n: 1 })
  else linha.n = n
  p.acordo = null
  p.pagando = null
  return undefined
}

function tirarUma<L extends { n: number }>(linhas: L[], linha: L): L[] {
  linha.n--
  return linha.n === 0 ? linhas.filter((l) => l !== linha) : linhas
}

/** Larga tudo o que tem na mão, sem cobrar nada. */
export function soltarTudo(p: PessoaNaLoja): void {
  p.dentro = false
  p.bandeja = { leva: [], entrega: [] }
  p.negocio = null
  p.acordo = null
  p.olhando = null
  p.esperando = null
  p.pagando = null
}

function fazer(vez: Vez, gesto: GestoDela): string | undefined {
  const { mundo, p, quem, r, diz, eventos } = vez
  const n = emConversa(p)
  switch (gesto.t) {
    case 'entrar':
      if (p.dentro) return undefined
      p.dentro = true
      if (!mundo.fila.includes(quem)) mundo.fila.push(quem)
      diz(liga(mundo, 'fila') && mundo.fila[0] !== quem ? 'espere' : 'ola')
      return undefined
    case 'sair':
      soltarTudo(p)
      mundo.fila = mundo.fila.filter((x) => x !== quem)
      return undefined
    case 'olhar': {
      const m = gesto.m === undefined ? undefined : mercadoria(mundo, gesto.m)
      if (m !== undefined && podeVer(mundo, quem, m)) {
        const outra = p.olhando === null || !('m' in p.olhando) || p.olhando.m !== m.id
        p.olhando = { m: m.id }
        p.viu[m.id] = true
        if (outra) diz('olhar', { coisa: { m: m.id }, chance: 0.6 })
        return undefined
      }
      p.olhando = gesto.v !== undefined && p.mochila.some((x) => x.id === gesto.v) ? { v: gesto.v } : null
      return undefined
    }
    case 'por':
      return por(vez, gesto.m)
    case 'tirar': {
      const linha = p.bandeja.leva.find((l) => l.m === gesto.m)
      if (linha === undefined) return 'Isso não está na bandeja.'
      if (n !== null) return 'Termine a conversa antes.'
      p.bandeja.leva = tirarUma(p.bandeja.leva, linha)
      mexeuNaBandeja(p, gesto.m)
      return undefined
    }
    case 'entregar':
      return entregar(vez, gesto.v)
    case 'desentregar': {
      const linha = p.bandeja.entrega.find((e) => e.v === gesto.v)
      if (linha === undefined) return 'Isso não está na bandeja.'
      if (n !== null) return 'Termine a conversa antes.'
      p.bandeja.entrega = tirarUma(p.bandeja.entrega, linha)
      p.acordo = null
      p.pagando = null
      return undefined
    }
    case 'pechinchar':
      return abrirConversa(vez)
    case 'oferecer': {
      if (n === null) return 'Não há conversa aberta.'
      if (!Number.isSafeInteger(gesto.valor) || gesto.valor < 0) return 'Ofereça moedas inteiras.'
      if (p.esperando !== null) return 'A loja ainda está pensando.'
      if (n.lado === 'compra' && gesto.valor > livreNaBolsa(p) && !liga(mundo, 'fiado')) return 'A bolsa não cobre essa oferta.'
      if (!liga(mundo, 'mestreResponde')) {
        responder(vez, n, oferecer(n, gesto.valor, r))
        return undefined
      }
      // A sugestão sai da mesma conta, numa cópia: o mestre vê o que a loja responderia e decide.
      const copia = structuredClone(n)
      const seria = oferecer(copia, gesto.valor, r)
      p.esperando = { valor: gesto.valor, seria, pedido: copia.pedido }
      eventos.push({ t: 'ofereceu', quem, valor: gesto.valor })
      return undefined
    }
    case 'dizer':
      if (n === null) return 'Não há conversa aberta.'
      if (!liga(mundo, 'conversa')) return 'As falas estão desligadas.'
      if (p.esperando !== null) return 'A loja ainda está pensando.'
      responder(vez, n, dizer(n, gesto.fala, n.limite, r))
      return undefined
    case 'aceitar':
      if (n === null) return 'Não há conversa aberta.'
      if (n.lado === 'compra' && n.pedido > livreNaBolsa(p) && !liga(mundo, 'fiado')) {
        diz('semBolsa')
        return 'A bolsa não cobre esse preço.'
      }
      p.esperando = null
      aceitarPedido(n)
      responder(vez, n, 'aceita')
      return undefined
    case 'largar':
      if (p.negocio === null) return undefined
      if (n !== null) {
        largar(n)
        if (n.rodada > 0) for (const id of Object.keys(n.itens)) p.conversado[id] = mundo.dia
      }
      p.negocio = null
      p.esperando = null
      return undefined
    case 'pagar':
      return pagar(vez, gesto.saldo, gesto.fiado === true)
    case 'pagarFiado':
      return pagarFiado(vez, gesto.valor)
    case 'presentear':
      return presentear(vez)
    case 'encomendar':
      return encomendar(vez, gesto.texto)
    case 'sinal':
      return pagarSinal(vez, gesto.id)
    case 'desistir':
      return desistir(vez, gesto.id)
    case 'retirar':
      return retirar(vez, gesto.id)
    case 'pegarDeVolta':
      return pegarDeVolta(vez, gesto.r)
    case 'senha':
      if (!liga(mundo, 'balcao') || mundo.loja.senha.trim() === '' || semAcento(gesto.texto) !== semAcento(mundo.loja.senha)) {
        diz('senhaErrada')
        return undefined
      }
      p.sabeSenha = true
      diz('senha')
      return undefined
    case 'passarAVez': {
      if (mundo.fila[0] !== quem) return 'Não é a sua vez.'
      const [primeira, ...resto] = mundo.fila
      mundo.fila = [...resto, primeira]
      if (mundo.fila[0] !== quem) diz('suaVez', { para: mundo.fila[0] })
      return undefined
    }
  }
}

/** Oferta que esperava: entra na conversa antes da resposta do mestre. */
function assentarAOferta(p: PessoaNaLoja, n: Negocio): number | null {
  if (p.esperando === null) return n.oferta
  n.marcas.push({ de: 'ela', valor: p.esperando.valor })
  n.oferta = p.esperando.valor
  n.rodada++
  p.esperando = null
  return n.oferta
}

function fazerDoMestre(vez: Vez, gesto: GestoDoMestre): string | undefined {
  const { mundo, p, quem, diz } = vez
  const n = emConversa(p)
  switch (gesto.t) {
    case 'aceita': {
      if (p.pagando !== null) {
        const { saldo, fiado } = p.pagando
        if (contaDe(mundo, quem).saldo !== saldo) {
          p.pagando = null
          return 'A conta dela mudou enquanto esperava.'
        }
        return fecharAConta(vez, fiado === true)
      }
      if (n === null) return 'Não há conversa aberta.'
      const oferta = assentarAOferta(p, n)
      if (oferta === null) return 'Ela ainda não ofereceu nada.'
      n.fim = 'aceito'
      n.valor = oferta
      responder(vez, n, 'aceita')
      return undefined
    }
    case 'recusa':
      if (p.pagando !== null) {
        p.pagando = null
        diz('mestreRecusou')
        return undefined
      }
      if (n === null) return 'Não há conversa aberta.'
      assentarAOferta(p, n)
      n.fim = 'perdeu'
      responder(vez, n, 'perdeu')
      return undefined
    case 'contra': {
      if (n === null) return 'Não há conversa aberta.'
      const valor = Math.round(gesto.valor)
      if (!Number.isSafeInteger(valor) || valor < 1) return 'Diga um valor em moedas inteiras.'
      assentarAOferta(p, n)
      // O preço que o mestre pede fica dentro do que a loja pode: acima da etiqueta não se pede, e pagar além do limite faria dinheiro do nada.
      n.pedido = n.lado === 'compra' ? Math.min(valor, n.etiqueta) : Math.min(valor, n.limite)
      n.segredo = n.lado === 'compra' ? Math.min(n.segredo, n.pedido) : Math.max(n.segredo, n.pedido)
      n.marcas.push({ de: 'loja', valor: n.pedido })
      responder(vez, n, 'contra')
      return undefined
    }
    case 'escrever': {
      const texto = gesto.texto.trim().slice(0, BILHETE_MAX)
      if (texto === '') return 'Escreva o bilhete.'
      mundo.bilhetes.push({ texto, para: quem, vez: mundo.vez })
      return undefined
    }
    case 'chamar':
      mundo.fila = [quem, ...mundo.fila.filter((x) => x !== quem)]
      diz('suaVez')
      return undefined
    case 'humor':
      mundo.loja.humor = limitar(Math.round(gesto.valor), 0, 100)
      for (const outra of Object.values(mundo.pessoas)) if (outra.negocio !== null) outra.negocio.humor = mundo.loja.humor
      return undefined
    case 'esquecerABriga':
      p.barrado = {}
      p.conversado = {}
      return undefined
  }
}

function dar(antes: MundoDaLoja, quem: string, qual: string, faz: (vez: Vez) => string | undefined): Passo {
  const mundo = structuredClone(antes)
  const p = mundo.pessoas[quem]
  if (p === undefined || (!p.dentro && qual !== 'entrar')) return { mundo: antes, eventos: [], erro: 'Você não está na loja.' }
  mundo.vez++
  const r = sorteio(misturar(mundo.semente, mundo.vez, qual))
  const eventos: AcontecimentoDaLoja[] = []
  const diz: Vez['diz'] = (qualBilhete, { preco, coisa, chance = 1, para = quem } = {}) => {
    // Comentário solto não sai toda vez. Resposta de verdade sai sempre.
    if (chance < 1 && r() > chance) return
    mundo.bilhetes.push({ texto: bilhete(r, mundo.loja.jeito, qualBilhete, preco), para, vez: mundo.vez, ...(coisa === undefined ? {} : { coisa }) })
    eventos.push({ t: 'bilhete', qual: qualBilhete })
  }
  const erro = faz({ mundo, p, quem, r, eventos, diz })
  mundo.bilhetes = mundo.bilhetes.slice(-BILHETES_GUARDADOS)
  if (erro === undefined) return { mundo, eventos, erro: null }
  // A recusa não muda nada, mas o bilhete dela ("faltam moedas") ainda aparece.
  const disse = eventos.filter((e) => e.t === 'bilhete')
  return { mundo: disse.length === 0 ? antes : { ...antes, vez: mundo.vez, bilhetes: mundo.bilhetes }, eventos: disse, erro }
}

export const agir = (mundo: MundoDaLoja, quem: string, gesto: GestoDela): Passo => dar(mundo, quem, gesto.t, (vez) => fazer(vez, gesto))
export const agirDoMestre = (mundo: MundoDaLoja, quem: string, gesto: GestoDoMestre): Passo => dar(mundo, quem, `mestre-${gesto.t}`, (vez) => fazerDoMestre(vez, gesto))
/** O teste de perícia, com o dado que a mesa já rolou. */
export const agirComODado = (mundo: MundoDaLoja, quem: string, rolagem: RolagemDaPericia): Passo => dar(mundo, quem, 'testar', (vez) => aplicarOTeste(vez, rolagem))

/** O martelo bateu para ela, que pode nem estar na loja: a peça sai, o valor do lance entra no caixa. Ou a frase de por que não dá. */
export function negocioDoMartelo(antes: MundoDaLoja, quem: string, m: string, valor: number): NegocioFechado | string {
  const mundo = structuredClone(antes)
  if ((mercadoria(mundo, m)?.qtd ?? 0) < 1) return 'A peça já não está na loja.'
  if (valor > (mundo.pessoas[quem]?.bolsa ?? 0)) return 'A bolsa não cobre esse lance.'
  const escrito = escrever(mundo, quem, { caixa: valor })
  return typeof escrito === 'string' ? escrito : { t: 'fechou', quem, saldo: valor, levou: [{ m, n: 1 }], vendeu: [], poupou: 0, motivo: 'leilao', ...escrito }
}

/** O que ficou combinado (ou em conversa) ainda vale pelo preço de agora? O mestre mudou uma etiqueta, e não vale mais. */
function aindaVale(mundo: MundoDaLoja, quem: string, p: PessoaNaLoja, combinado: { lado: 'compra' | 'venda'; itens: Record<string, number>; base: Record<string, number> }): boolean {
  return Object.entries(combinado.itens).every(([id, n]) => {
    if (combinado.lado === 'compra') return naBandeja(p, id) >= n && mercadoria(mundo, id)?.preco === combinado.base[id]
    const v = p.mochila.find((x) => x.id === id)
    return v !== undefined && totalDaVenda(mundo, quem, v, n).paga === combinado.base[id]
  })
}

/**
 * A LOJA MUDOU DEBAIXO DELAS: o mestre mexeu no preço, no estoque ou nas regras, a mochila mudou por outro caminho. A bandeja larga o que
 * não há mais, o combinado que contava com o preço de antes acaba, e quem perdeu algo lê por quê. Nada é cobrado. O MESMO mundo = nada mudou.
 */
export function acertar(antes: MundoDaLoja): MundoDaLoja {
  const mundo = structuredClone(antes)
  const sobra = new Map(mundo.loja.estoque.map((m) => [m.id, m.preco === null ? 0 : m.qtd - (mundo.loja.noMartelo === m.id ? 1 : 0)]))
  // A última que vale para quem fechar antes fica na bandeja das duas.
  const paraAsDuas = (m: Mercadoria): boolean => liga(mundo, 'disputa') && casaDe(mundo).disputa.modo === 'antes' && m.qtd === 1
  let mudou = false
  const avisar = (para: string, qual: 'mudou' | 'acabou', coisa?: string): void => {
    mudou = true
    const r = sorteio(misturar(mundo.semente, mundo.vez, qual, para))
    mundo.bilhetes.push({ texto: bilhete(r, mundo.loja.jeito, qual), para, vez: mundo.vez, ...(coisa === undefined ? {} : { coisa: { m: coisa } }) })
  }
  for (const [quem, p] of Object.entries(mundo.pessoas)) {
    if (!p.dentro) continue
    const levava = somaDe(p.bandeja.leva)
    p.bandeja.leva = p.bandeja.leva.flatMap(({ m: id, n }) => {
      const m = mercadoria(mundo, id)
      const cabe = m === undefined || !podeVer(mundo, quem, m) ? 0 : Math.min(n, Math.max(0, sobra.get(id) ?? 0))
      if (m === undefined || !paraAsDuas(m)) sobra.set(id, (sobra.get(id) ?? 0) - cabe)
      // O nome só se diz da que ela ainda vê; da escondida, o bilhete fica sem a coisa.
      if (cabe < n) avisar(quem, m !== undefined && podeVer(mundo, quem, m) ? 'acabou' : 'mudou', m !== undefined && podeVer(mundo, quem, m) ? id : undefined)
      return cabe === 0 ? [] : [{ m: id, n: cabe }]
    })
    const entregava = somaDe(p.bandeja.entrega)
    p.bandeja.entrega = p.bandeja.entrega.flatMap(({ v: id, n }) => {
      const v = p.mochila.find((x) => x.id === id)
      const compra = v !== undefined && !v.usa && liga(mundo, 'vender') && (liga(mundo, 'troca') || completaEmTroca(mundo) || p.bandeja.leva.length === 0) && pagaPorUma(mundo, quem, v, 1).paga > 0
      const vale = compra || (v !== undefined && p.bandeja.leva.length === 0 && soDePresente(mundo, quem, v))
      return vale && v.qtd > 0 ? [{ v: id, n: Math.min(n, v.qtd) }] : []
    })
    const perdeuAlgo = levava !== somaDe(p.bandeja.leva) || entregava !== somaDe(p.bandeja.entrega)
    const n = emConversa(p)
    if (n !== null && (!liga(mundo, 'pechincha') || !aindaVale(mundo, quem, p, n))) {
      p.negocio = null
      p.esperando = null
      avisar(quem, 'mudou')
    }
    if (p.acordo !== null && !aindaVale(mundo, quem, p, p.acordo)) {
      p.acordo = null
      avisar(quem, 'mudou')
    }
    if (p.esperando !== null && !liga(mundo, 'mestreResponde')) {
      p.esperando = null
      mudou = true
    }
    if (p.pagando !== null && (perdeuAlgo || contaDe(mundo, quem).saldo !== p.pagando.saldo)) {
      p.pagando = null
      avisar(quem, 'mudou')
    }
    if (p.olhando !== null) {
      const { olhando } = p
      const some = 'm' in olhando ? !mundo.loja.estoque.some((m) => m.id === olhando.m && podeVer(mundo, quem, m)) : !p.mochila.some((v) => v.id === olhando.v)
      if (some) {
        p.olhando = null
        mudou = true
      }
    }
    if (perdeuAlgo) mudou = true
  }
  mundo.bilhetes = mundo.bilhetes.slice(-BILHETES_GUARDADOS)
  return mudou ? mundo : antes
}
