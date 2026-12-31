import { carriedItemsOf, cleanItemName, mochilaComItemDoAcervo, quantidadeDe, type ItemChange, type ItemParaDar } from '../../lib/items'
import { dadosDoItemLidos } from '../../lib/leituraDoItem'
import { LOJA_ESTOQUE_MAX, LOJA_ITENS_MAX, LOJA_NOME_MAX, mercadoriaDeAgora } from '../../lib/loja'
import { mochilaComOPenteDevolvido, type AcervoDaMochila } from '../../lib/mochila/armaNaMochila'
import { MOEDAS_MAX, moedasDe } from '../../lib/troca'
import type { CarriedItem, LojaItem, Pin, Token } from '../../types/map'
import type { MotivoDoNegocio, NegocioFechado } from './agir'
import { comMudanca, inversa, SEM_CAIXA, type MudancaNoLivro, type RegraDoCaixa } from './livro'

/**
 * O NEGÓCIO NA FICHA DE VERDADE: a conta fechada (`agir.ts`) vira UMA mudança só, com a mochila, a bolsa e o estoque. Quem mexe nas vagas são as
 * regras de sempre da mochila (a pilha que soma, o pente que volta). Também aqui, o desfazer do mestre: tudo ou nada.
 */

export interface ComoGravar {
  paraElas: (item: ItemParaDar) => ItemParaDar
  acervo: Pick<AcervoDaMochila, 'paraDar'>
  novoId: () => string
  /** O dia e o caixa da loja, para escrever no livro. Ausente = a loja sem regra da casa. */
  livro?: { dia: number; caixa: RegraDoCaixa }
}

/** A venda que passou, para o mestre ler e desfazer. */
export interface VendaFeita {
  id: string
  quem: string
  tokenId: string
  nome: string
  saldo: number
  /** `item`: a mercadoria como estava na loja, para voltar mesmo que o mestre a tenha tirado de lá. */
  levou: { m: string; nome: string; itemId?: string; vagas: string[]; item: LojaItem }[]
  vendeu: { m: string; n: number; vaga: CarriedItem }[]
  livro?: MudancaNoLivro
  motivo?: MotivoDoNegocio
  pendurou?: number
  sobre?: string
  /** A encomenda que ela levou: não volta à vitrine, volta a esperar por ela. */
  trouxe?: { nome: string; itemId?: string; vaga: string }
}

const escreverNoLivro = (pin: Pin, mudanca: MudancaNoLivro, { livro = { dia: 1, caixa: SEM_CAIXA } }: ComoGravar): ReturnType<typeof comMudanca> => comMudanca(pin.vitrine?.livro, mudanca, livro.dia, livro.caixa)

type Mochila = readonly CarriedItem[]

/** A mochila sem uma unidade da vaga; o pente da arma volta antes. */
function semUma(mochila: Mochila, vaga: CarriedItem, como: ComoGravar): CarriedItem[] {
  const semPente = mochilaComOPenteDevolvido(mochila, vaga.id, como.acervo, como.novoId()).mochila
  return semPente.flatMap((item): CarriedItem[] => {
    if (item.id !== vaga.id) return [item]
    const { quantidade: _antes, ...uma } = item
    const resta = quantidadeDe(item) - 1
    return resta < 1 ? [] : [resta === 1 ? uma : { ...uma, quantidade: resta }]
  })
}

function comUma(mochila: Mochila, item: LojaItem, como: ComoGravar): { mochila: CarriedItem[]; vagaId: string } | null {
  const nome = cleanItemName(item.nome)
  const id = como.novoId()
  if (item.acervo === undefined) return { mochila: [...mochila, { id, nome }], vagaId: id }
  const recebeu = mochilaComItemDoAcervo(mochila, como.paraElas({ ...item.acervo, nome }), 1, id)
  return recebeu === null || recebeu.entraram === 0 ? null : recebeu
}

/** O que ela vendeu, como mercadoria: segue o preço do Acervo. */
function mercadoriaDaVaga(vaga: CarriedItem, m: string, n: number, prateleira: string | null): LojaItem | null {
  if (vaga.itemId === undefined) return null
  const { quantidade: _uma, ...dados } = dadosDoItemLidos({ ...vaga })
  return { id: m, nome: cleanItemName(vaga.nome).slice(0, LOJA_NOME_MAX), preco: '', estoque: n, acervo: { ...dados, itemId: vaga.itemId }, ...(prateleira === null ? {} : { comum: 1, prateleira }) }
}

/** A mudança que grava o negócio, ou a frase de por que não dá. `pin`: o do mestre, de agora. */
export function negocioNaFicha(token: Token, pin: Pin, negocio: NegocioFechado, id: string, como: ComoGravar): { change: ItemChange; venda: VendaFeita } | string {
  const moedas = moedasDe(token) - negocio.saldo
  if (moedas < 0) return 'A bolsa não cobre a conta.'
  if (moedas > MOEDAS_MAX) return 'A bolsa não aguenta tantas moedas.'
  let mochila = carriedItemsOf(token)
  const { livro: escrita, motivo, pendurou, sobre } = negocio
  const venda: VendaFeita = {
    id, quem: negocio.quem, tokenId: token.id, nome: token.name, saldo: negocio.saldo, levou: [], vendeu: [], ...(escrita === undefined ? {} : { livro: escrita }), ...(motivo === undefined ? {} : { motivo }),
    ...(pendurou === undefined ? {} : { pendurou }), ...(sobre === undefined ? {} : { sobre }),
  }
  // Sobre o livro de agora: a conta que mudou no meio recusa tudo.
  const livro = escrita === undefined ? undefined : escreverNoLivro(pin, escrita, como)
  if (typeof livro === 'string') return livro
  const estoque: { itemId: string; delta: number }[] = []
  const novas: LojaItem[] = []
  for (const { v, n, m, nova } of negocio.vendeu) {
    const vaga = mochila.find((item) => item.id === v)
    if (vaga === undefined || vaga.equipado === true || quantidadeDe(vaga) < n) return 'A mochila mudou. Confira antes de fechar.'
    for (let k = 0; k < n; k++) mochila = semUma(mochila, vaga, como)
    venda.vendeu.push({ m, n, vaga })
    if (nova === undefined) {
      estoque.push({ itemId: m, delta: n })
      continue
    }
    const mercadoria = mercadoriaDaVaga(vaga, m, n, pin.vitrine === undefined ? null : nova.prateleira)
    if (mercadoria === null) return 'A loja não compra isso.'
    novas.push(mercadoria)
  }
  for (const { m, n } of negocio.levou) {
    const guardada = pin.loja?.find((item) => item.id === m)
    if (guardada === undefined || (guardada.estoque !== undefined && guardada.estoque < n)) return 'A vitrine mudou. Confira antes de fechar.'
    const item = mercadoriaDeAgora(guardada)
    const vagas: string[] = []
    for (let k = 0; k < n; k++) {
      const entrou = comUma(mochila, item, como)
      if (entrou === null) return 'A mochila não aguenta mais disso.'
      mochila = entrou.mochila
      vagas.push(entrou.vagaId)
    }
    venda.levou.push({ m, nome: cleanItemName(guardada.nome), vagas, item: guardada, ...(item.acervo === undefined ? {} : { itemId: item.acervo.itemId }) })
    estoque.push({ itemId: m, delta: -n })
  }
  if (negocio.trouxe !== undefined) {
    const item = mercadoriaDeAgora(negocio.trouxe)
    const entrou = comUma(mochila, item, como)
    if (entrou === null) return 'A mochila não aguenta mais disso.'
    mochila = entrou.mochila
    venda.trouxe = { nome: cleanItemName(item.nome), vaga: entrou.vagaId, ...(item.acervo === undefined ? {} : { itemId: item.acervo.itemId }) }
  }
  return {
    venda,
    change: {
      mochilas: [{ tokenId: token.id, mochila }],
      ...(negocio.saldo === 0 ? {} : { bolsas: [{ tokenId: token.id, moedas }] }),
      loja: { pinId: pin.id, estoque, ...(novas.length === 0 ? {} : { novas }), ...(livro === undefined ? {} : { livro }) },
    },
  }
}

/** Uma unidade sai da mochila: a vaga de antes ou outra igual que não esteja em uso. Ou a frase de por que não dá. */
function devolver(mochila: Mochila, dela: string, { nome, itemId, vaga: vagaId }: { nome: string; itemId?: string; vaga: string }, como: ComoGravar): CarriedItem[] | string {
  const vaga = mochila.find((item) => item.id === vagaId) ?? mochila.find((item) => itemId !== undefined && item.itemId === itemId && item.equipado !== true)
  if (vaga === undefined) return `${dela} já não tem ${nome}.`
  return vaga.equipado === true ? `${dela} está usando ${nome}.` : semUma(mochila, vaga, como)
}

/** DESFAZER, sobre a ficha e a loja de AGORA: volta tudo, ou nada e a frase de por que não dá. */
export function desfazerNaFicha(token: Token | undefined, pin: Pin | undefined, venda: VendaFeita, como: ComoGravar): ItemChange | string {
  if (token === undefined || pin === undefined) return 'A ficha ou a loja já não está nesta cena.'
  const moedas = moedasDe(token) + venda.saldo
  if (moedas < 0) return `${venda.nome} já gastou as moedas desta venda.`
  if (moedas > MOEDAS_MAX) return 'A bolsa não aguenta tantas moedas.'
  const livro = venda.livro === undefined ? undefined : escreverNoLivro(pin, inversa(venda.livro), como)
  if (typeof livro === 'string') return livro
  let mochila = carriedItemsOf(token)
  const estoque: { itemId: string; delta: number }[] = []
  const novas: LojaItem[] = []
  if (venda.trouxe !== undefined) {
    const sem = devolver(mochila, venda.nome, venda.trouxe, como)
    if (typeof sem === 'string') return sem
    mochila = sem
  }
  for (const { m, nome, itemId, vagas, item } of venda.levou) {
    for (const vaga of vagas) {
      const sem = devolver(mochila, venda.nome, { nome, vaga, ...(itemId === undefined ? {} : { itemId }) }, como)
      if (typeof sem === 'string') return sem
      mochila = sem
    }
    const naLoja = pin.loja?.find((x) => x.id === m)
    if (naLoja === undefined) novas.push(item.estoque === undefined ? item : { ...item, estoque: vagas.length })
    else if (naLoja.estoque !== undefined && naLoja.estoque + vagas.length > LOJA_ESTOQUE_MAX) return `A loja já tem ${nome} demais para receber de volta.`
    else estoque.push({ itemId: m, delta: vagas.length })
  }
  if ((pin.loja?.length ?? 0) + novas.length > LOJA_ITENS_MAX) return 'A loja está cheia. Tire uma coisa dela e desfaça de novo.'
  for (const { m, n, vaga } of venda.vendeu) {
    const naLoja = pin.loja?.find((item) => item.id === m)
    if (naLoja === undefined || (naLoja.estoque !== undefined && naLoja.estoque < n)) return `A loja já não tem ${cleanItemName(vaga.nome)} para devolver.`
    const { quantidade: _antes, pente: _devolvido, ...uma } = vaga
    const ainda = mochila.find((item) => item.id === vaga.id)
    const quantas = n + (ainda === undefined ? 0 : quantidadeDe(ainda))
    const volta: CarriedItem = { ...(ainda ?? uma), ...(quantas > 1 ? { quantidade: quantas } : {}) }
    mochila = ainda === undefined ? [...mochila, volta] : mochila.map((item) => (item === ainda ? volta : item))
    estoque.push({ itemId: m, delta: -n })
  }
  return { mochilas: [{ tokenId: token.id, mochila }], ...(venda.saldo === 0 ? {} : { bolsas: [{ tokenId: token.id, moedas }] }), loja: { pinId: pin.id, estoque, ...(novas.length === 0 ? {} : { novas }), ...(livro === undefined ? {} : { livro }) } }
}

const emMoedas = (valor: number): string => Math.abs(valor).toLocaleString('pt-BR')

/** O que não é compra nem venda, em uma linha; `null` = é a venda de sempre. */
function textoDoMotivo({ nome, saldo, motivo, sobre = '', levou, vendeu, trouxe }: VendaFeita): string | null {
  switch (motivo) {
    case 'pagouFiado': return `${nome} pagou ${emMoedas(saldo)} do fiado`
    case 'presente': return `${nome} deu de presente ${vendeu.map((x) => cleanItemName(x.vaga.nome)).join(', ')}`
    case 'encomendou': return `${nome} quer encomendar: ${sobre}`
    case 'sinal': return `${nome} pagou ${emMoedas(saldo)} de sinal por ${sobre}`
    case 'desistiu': return `${nome} desistiu da encomenda: ${sobre}`
    case 'leu': return `${nome} leu que a encomenda não vai dar: ${sobre}`
    case 'retirou': return `${nome} retirou a encomenda, ${trouxe?.nome ?? ''}, por mais ${emMoedas(saldo)}`
    case 'leilao': return `${nome} levou ${levou.map((l) => l.nome).join(', ')} no martelo por ${emMoedas(saldo)}`
    case undefined: return null
  }
}

/** "Poção x2 e Corda por 30": o que o mestre lê de uma venda. */
export function textoDaVenda(venda: VendaFeita): string {
  const { nome, levou, vendeu, saldo, pendurou } = venda
  const doMotivo = textoDoMotivo(venda)
  if (doMotivo !== null) return doMotivo
  const coisas = (lista: { nome: string; n: number }[]): string => lista.map((c) => (c.n > 1 ? `${c.nome} x${c.n}` : c.nome)).join(', ')
  const comprou = levou.length === 0 ? '' : `levou ${coisas(levou.map((l) => ({ nome: l.nome, n: l.vagas.length })))}`
  const deu = vendeu.length === 0 ? '' : `${levou.length === 0 ? 'vendeu' : 'deu'} ${coisas(vendeu.map((x) => ({ nome: cleanItemName(x.vaga.nome), n: x.n })))}`
  const valor = pendurou !== undefined ? `fiado de ${emMoedas(pendurou)}` : saldo === 0 ? 'sem dinheiro' : `${saldo > 0 ? 'por' : 'e recebeu'} ${emMoedas(saldo)}`
  return `${nome} ${[comprou, deu].filter((t) => t !== '').join(' e ')}, ${valor}`
}
