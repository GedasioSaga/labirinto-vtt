import type { LojaItem, MapData, Pin } from '../types/map'
import type { ItemParaDar } from './items'
import { dadosDoItemLidos, ehIdDeItemDoAcervo, ITEM_PRECO_MAX } from './leituraDoItem'

/**
 * LOJA COM PREÇOS — a banca de um pino: mercadorias com nome, preço e estoque.
 * O jogador toca "Quero" no cartão e o pedido chega ao mestre, que vende (o
 * estoque cai um e a mercadoria vai para a mochila de quem comprou) ou não.
 * Aqui mora a parte pura: ler do disco (ou da rede), o que o jogador pode
 * receber e o efeito de vender. Sem DOM, sem store.
 */

/** Quantas mercadorias uma loja guarda no disco e na tela do mestre: 12 prateleiras cheias. */
export const LOJA_ITENS_MAX = 240
/** Quantas vão no recorte, para o cartão de antes da vitrine. A vitrine recebe as dela por mensagem própria (`regras/loja/vista.ts`). */
export const LOJA_ITENS_NO_RECORTE = 30
/** Teto do defeito que se acha olhando de perto. */
export const LOJA_DEFEITO_MAX = 200
/** Teto do id de uma prateleira ou de uma faixa da amizade. */
const LOJA_PRATELEIRA_MAX = 60
/**
 * Teto do nome da mercadoria: o mesmo `ITEM_NAME_MAX_LENGTH` do item da
 * mochila (`lib/items.ts`), para onde ela vai quando vendida. Repetido e não
 * importado: `lib/items.ts` importa este arquivo, e a constante lida na carga
 * de um ciclo de imports chegaria antes de existir. `loja.test.ts` confere.
 */
export const LOJA_NOME_MAX = 60
/** Teto do texto do preço antigo que não virou número ("uma vela"), guardado para o mestre conferir. */
export const LOJA_PRECO_MAX = 40
/** Maior estoque que o painel aceita. */
export const LOJA_ESTOQUE_MAX = 999

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/**
 * Fase 5: a coisa do Acervo que a mercadoria vende, como veio de fora. Só
 * entra com o id do Acervo; o resto passa pela MESMA leitura do item no chão,
 * no baú e na mochila (`dadosDoItemLidos`, 18/11/2026): a luz da tocha e as
 * munições da arma voltam do disco, e a mercadoria não é pilha (sem
 * `quantidade`: a venda é de um). `undefined` = mercadoria digitada.
 */
function coisaDaMercadoria(value: unknown): LojaItem['acervo'] {
  if (!isRecord(value) || !ehIdDeItemDoAcervo(value.itemId)) return undefined
  const { quantidade: _umPorVenda, ...dados } = dadosDoItemLidos(value)
  return { ...dados, itemId: value.itemId }
}

/*
 * O PREÇO DA BANCA NUMA FONTE SÓ (levantamento de 25/11/2026, nº 2): antes o
 * jogador lia um texto livre e a venda cobrava o número do Acervo copiado na
 * escolha. Agora a fonte é o número, e `LojaItem.preco` guarda só uma de três
 * formas (o disco antigo é convertido por `precoLido`, na leitura):
 *
 *   ''          sem preço próprio: segue o Acervo de agora. Sem preço lá também: na loja com vitrine espera o mestre
 *               (`esperaPreco`), e na de antes sai grátis
 *   só dígitos  o preço próprio desta banca, em berries (0 = grátis)
 *   outro texto o preço antigo que não virou número ("uma vela"): o mestre
 *               confere e, até lá, a coisa do Acervo com preço vende por
 *               ele, e a outra não se vende (nada sai de graça em silêncio)
 */

/** O preço próprio da banca, como `precoLido` e o painel gravam. */
const SO_DIGITOS = /^\d+$/
/**
 * O preço antigo que vira número: "5", "3 moedas", "1.500 berries" (o
 * separador de milhar do Brasil, como o Acervo escrevia), "฿ 50". Número com
 * outra palavra ("2 velas") não é moeda: fica para o mestre conferir.
 */
const PRECO_ANTIGO = /^(?:฿\s*)?(\d{1,3}(?:\.\d{3})+|\d+)\s*(?:moedas?|berry|berries|beli|฿)?$/i
/** O preço antigo que já dizia grátis. */
const GRATIS_ANTIGO = /^(?:gr[aá]tis|de gra[cç]a)$/i

/** O número do preço antigo em berries; `null` = não é um preço que se leia (o mestre confere). */
function numeroDoPrecoAntigo(texto: string): number | null {
  if (GRATIS_ANTIGO.test(texto)) return 0
  const achado = PRECO_ANTIGO.exec(texto)
  if (achado === null) return null
  const numero = Number(achado[1].replaceAll('.', ''))
  return Number.isSafeInteger(numero) && numero <= ITEM_PRECO_MAX ? numero : null
}

/**
 * O preço como veio do disco (ou da rede), já numa das três formas de hoje.
 * O texto que a escolha da coisa copiava do Acervo ("50 berries" com a coisa
 * de 50) volta a ser vazio: era a cópia, não um preço do mestre, e assim a
 * banca passa a seguir o Acervo. Só dígitos é sempre preço próprio, mesmo
 * igual ao do Acervo.
 */
function precoLido(texto: string, acervo: LojaItem['acervo']): string {
  const limpo = texto.trim()
  if (limpo === '') return ''
  const numero = numeroDoPrecoAntigo(limpo)
  if (numero === null) return limpo.slice(0, LOJA_PRECO_MAX)
  const copiaDoAcervo = acervo !== undefined && numero === acervo.preco && !SO_DIGITOS.test(limpo)
  return copiaDoAcervo ? '' : String(numero)
}

/*
 * As leituras abaixo passam pelo `precoLido` de novo: a loja que chegou sem
 * passar pelo disco (ainda com "3 moedas") dá o mesmo número que a lida.
 */

/** O preço próprio da banca, em berries; `null` = não tem (segue o Acervo) ou o texto antigo espera o mestre. */
export function precoProprio(item: Pick<LojaItem, 'preco' | 'acervo'>): number | null {
  const lido = precoLido(item.preco, item.acervo)
  return SO_DIGITOS.test(lido) ? Number(lido) : null
}

/** O texto antigo que não virou número, para o mestre conferir; `null` = nada a conferir. */
export function precoAConferir(item: Pick<LojaItem, 'preco' | 'acervo'>): string | null {
  const lido = precoLido(item.preco, item.acervo)
  return lido === '' || SO_DIGITOS.test(lido) ? null : lido
}

/**
 * A COISA DO ACERVO DE AGORA (o preço em 25/11/2026; a coisa inteira em 28/12/2026, B17): a
 * mercadoria mostra, cobra e entrega o que o Acervo diz hoje, e não a cópia da
 * escolha, que é a reserva da coisa apagada. O Acervo mora no disco do app do
 * MESTRE: o store do Acervo (`stores/acervoDeItensStore.ts`) põe a consulta
 * aqui a cada mudança, junto das munições (`lib/batalha/municoesDoAcervo.ts`).
 * No app do jogador fica vazio: ele recebe a banca já resolvida no recorte
 * (`lojaParaJogador`), que a sala reenvia quando o Acervo muda.
 */
type CoisaParaDar = (itemId: string) => ItemParaDar | undefined
let paraDar: CoisaParaDar = () => undefined
/** O que o Acervo já respondeu desde a última mudança: cada coisa é montada uma vez, e só a que alguma banca vende. */
let lidas = new Map<string, ItemParaDar | undefined>()

/** Troca a consulta pela do Acervo de agora (`acervoDaMochila`). */
export function definirAcervoDaBanca(deAgora: CoisaParaDar): void {
  paraDar = deAgora
  lidas = new Map()
}

/** A coisa como o Acervo a dá agora; `undefined` = ela não está nele (ou ele ainda não foi lido). */
function coisaDeAgora(itemId: string): ItemParaDar | undefined {
  if (!lidas.has(itemId)) lidas.set(itemId, paraDar(itemId))
  return lidas.get(itemId)
}

/** O preço que o Acervo dá agora a esta coisa: `null` = sem preço; `undefined` = ela não está nele (ou ele ainda não foi lido). */
export function precoDoAcervoDeAgora(itemId: string): number | null | undefined {
  const coisa = coisaDeAgora(itemId)
  return coisa === undefined ? undefined : (coisa.preco ?? null)
}

/**
 * A mercadoria com a coisa do Acervo de agora no lugar da cópia: foto, descrição, efeito e o resto. O nome, o preço próprio, o
 * estoque e o "debaixo do balcão" são do mestre e ficam. Digitada, ou de coisa que saiu do Acervo: a mesma mercadoria.
 */
export function mercadoriaDeAgora(item: LojaItem): LojaItem {
  if (item.acervo === undefined) return item
  const { itemId } = item.acervo
  const coisa = coisaDeAgora(itemId)
  if (coisa === undefined) return item
  const { nome: _doAcervo, ...dados } = coisa
  // O preço se lê ANTES de a cópia sair: "50 berries" era a cópia do preço dela, e sem ela viraria um preço que o mestre nunca pôs.
  return { ...item, preco: precoLido(item.preco, item.acervo), acervo: { ...dados, itemId } }
}

/** O preço da coisa: o do Acervo de agora; a coisa que saiu do Acervo (ou o Acervo ainda não lido) fica com a cópia. `null` = sem preço. */
function precoDaCoisa(coisa: NonNullable<LojaItem['acervo']>): number | null {
  const agora = precoDoAcervoDeAgora(coisa.itemId)
  if (agora !== undefined) return agora
  return coisa.preco ?? null
}

/** O que a mercadoria cobra sem preço próprio: o da coisa do Acervo; a digitada (ou a coisa sem preço) sai grátis. */
export function precoSemOProprio(item: Pick<LojaItem, 'acervo'>): number {
  return item.acervo === undefined ? 0 : (precoDaCoisa(item.acervo) ?? 0)
}

/**
 * O que a venda cobra da bolsa, em berries, e o que o jogador lê: o preço
 * próprio da banca; sem ele, o da coisa do Acervo; sem nenhum, 0 (grátis).
 * Com o preço antigo esperando o mestre (`precoAConferir`, a marca dele fica),
 * a coisa do Acervo com preço segue vendendo por ele, como vendia antes do
 * preço da banca virar número; `null` = a digitada ou a coisa sem preço: não
 * se vende até ele conferir (nada sai de graça em silêncio).
 */
export function precoEmMoedas(item: Pick<LojaItem, 'preco' | 'acervo'>): number | null {
  if (precoAConferir(item) !== null) return item.acervo === undefined ? null : precoDaCoisa(item.acervo)
  return precoProprio(item) ?? precoSemOProprio(item)
}

/** Falta o preço: nem o mestre escreveu um, nem o Acervo tem. O 0 escrito é um preço: grátis. */
export function semPreco(item: Pick<LojaItem, 'preco' | 'acervo'>): boolean {
  return precoLido(item.preco, item.acervo) === '' && (item.acervo === undefined || precoDaCoisa(item.acervo) === null)
}

/**
 * A mercadoria ainda é só do mestre, porque falta o preço dela: nenhuma jogadora a vê nem a compra. Só na loja que já tem vitrine; na de
 * antes, a sem preço continua saindo grátis.
 */
export function esperaPreco(pin: Pick<Pin, 'vitrine'>, item: Pick<LojaItem, 'preco' | 'acervo'>): boolean {
  return pin.vitrine !== undefined && semPreco(item)
}

/** "120 berries" com o separador de milhar do Brasil. */
export function precoEmBerries(preco: number): string {
  return `${preco.toLocaleString('pt-BR')} ${preco === 1 ? 'berry' : 'berries'}`
}

/** O preço da mercadoria em texto, como o jogador lê e a Caixa do mestre mostra; `null` = o mestre ainda confere o preço antigo. */
export function textoDoPrecoDaBanca(preco: number | null): string {
  if (preco === null) return 'Preço a conferir'
  return preco === 0 ? 'Grátis' : precoEmBerries(preco)
}

/** Estoque de verdade: inteiro de 0 ao teto. Qualquer outra coisa não é estoque. */
export function isEstoque(value: unknown): value is number {
  return typeof value === 'number' && Number.isInteger(value) && value >= 0 && value <= LOJA_ESTOQUE_MAX
}

/**
 * A loja como veio de fora (disco, ou o mapa que chega pela rede). Item sem
 * `id` ou sem `nome` em texto cai (os bons ficam); id repetido fica só o
 * primeiro — o "Quero" acharia o item errado; preço que não é texto vira
 * vazio, o texto livre antigo vira número quando dá (`precoLido`); estoque
 * fora da forma volta ausente. Nome e preço são cortados no
 * teto, a lista no máximo de itens. LISTA DO QUE VAI: campo que o item trouxer
 * e o app não conhece nunca é copiado. Nada que preste = ausente: mapa antigo
 * não ganha o campo.
 */
export function lerLojaDoArquivo(value: unknown): LojaItem[] | undefined {
  if (!Array.isArray(value)) return undefined
  const itens: LojaItem[] = []
  for (const bruto of value) {
    if (itens.length >= LOJA_ITENS_MAX) break
    if (!isRecord(bruto)) continue
    const { id, nome, preco, estoque } = bruto
    if (typeof id !== 'string' || id === '' || typeof nome !== 'string') continue
    if (itens.some((item) => item.id === id)) continue
    const acervo = coisaDaMercadoria(bruto.acervo)
    const item: LojaItem = { id, nome: nome.slice(0, LOJA_NOME_MAX), preco: typeof preco === 'string' ? precoLido(preco, acervo) : '' }
    if (isEstoque(estoque)) item.estoque = estoque
    if (acervo !== undefined) item.acervo = acervo
    if (bruto.escondida === true) item.escondida = true
    if (typeof bruto.prateleira === 'string' && bruto.prateleira !== '') item.prateleira = bruto.prateleira.slice(0, LOJA_PRATELEIRA_MAX)
    if (bruto.destaque === true) item.destaque = true
    if (bruto.expor === 'pe' || bruto.expor === 'moldura') item.expor = bruto.expor
    if (bruto.novidade === true) item.novidade = true
    if (typeof bruto.defeito === 'string' && bruto.defeito.trim() !== '') item.defeito = bruto.defeito.slice(0, LOJA_DEFEITO_MAX)
    if (isEstoque(bruto.comum)) item.comum = bruto.comum
    if (typeof bruto.faixa === 'string' && bruto.faixa !== '') item.faixa = bruto.faixa.slice(0, LOJA_PRATELEIRA_MAX)
    itens.push(item)
  }
  return itens.length === 0 ? undefined : itens
}

/**
 * O que o JOGADOR recebe da banca: cada mercadoria com nome escrito, só com
 * id, nome, preço, estoque e o que o cartão mostra da coisa do Acervo. Mercadoria sem nome (o mestre ainda escrevendo)
 * nem preço (`esperaPreco`), debaixo do balcão (`escondida`) ou só para amigos (`faixa`), não sai; pino de viagem, alavanca e minigame não são banca. `null` = nada a mostrar.
 *
 * Quem chama responde por o jogador PODER ver o pino: o recorte da névoa
 * (`lib/fogFilter.ts`) só chama isto para pino que já passou. O cartão do
 * jogador chama de novo sobre o que chegou pela rede: o mapa do snapshot não
 * é conferido campo a campo, e item torto não pode quebrar a tela.
 *
 * Não consulta o Acervo de agora: a coisa já vem trocada por `mercadoriaDeAgora` em `regras/reveladoNoPino.ts`, ANTES
 * de o Prelúdio tirar o que ela não pode ler. Trocada aqui, depois dele, voltaria inteira.
 */
export function lojaParaJogador(pin: Pick<Pin, 'kind' | 'loja' | 'vitrine'>): LojaItem[] | null {
  if (pin.kind === 'viagem' || pin.kind === 'alavanca' || pin.kind === 'minigame') return null
  const itens = (lerLojaDoArquivo(pin.loja) ?? []).filter((item) => item.nome.trim() !== '' && item.escondida !== true && item.faixa === undefined && !esperaPreco(pin, item)).slice(0, LOJA_ITENS_NO_RECORTE)
  return itens.length === 0 ? null : itens.map(mercadoriaParaJogador)
}

/**
 * Uma mercadoria como o jogador a recebe. O preço vai já resolvido, como preço
 * próprio: o app do jogador não tem o Acervo, e assim o que ele lê é o que a
 * venda cobra (lido de novo lá, dá o mesmo número). O texto a conferir vai
 * como está. Da coisa do Acervo vai só o que está na LISTA: a foto, a descrição
 * e a frase do efeito (decisão C8); sem nenhum dos três, a coisa não vai.
 */
function mercadoriaParaJogador(item: LojaItem): LojaItem {
  const { acervo, id, nome, estoque } = item
  const preco = precoEmMoedas(item)
  // LISTA DO QUE VAI: o defeito, o costume do estoque e a prateleira são do mestre.
  const daBanca: LojaItem = { id, nome, preco: item.preco, ...(estoque === undefined ? {} : { estoque }) }
  const resolvida: LojaItem = preco === null ? daBanca : { ...daBanca, preco: String(preco) }
  const { itemId, imagem, descricao, efeitoResumo } = acervo ?? {}
  if (itemId === undefined || (imagem === undefined && descricao === undefined && efeitoResumo === undefined)) return resolvida
  const coisa: NonNullable<LojaItem['acervo']> = { itemId }
  if (imagem !== undefined) coisa.imagem = imagem
  if (descricao !== undefined) coisa.descricao = descricao
  if (efeitoResumo !== undefined) coisa.efeitoResumo = efeitoResumo
  return { ...resolvida, acervo: coisa }
}

/** A mercadoria `itemId` que se pode pedir agora: existe no que o jogador recebe, não acabou e tem preço em número (a do preço a conferir espera o mestre). */
export function itemAVenda(pin: Pin, itemId: string): LojaItem | null {
  const item = (lojaParaJogador(pin) ?? []).find((i) => i.id === itemId)
  return item === undefined || item.estoque === 0 || precoEmMoedas(item) === null ? null : item
}

/**
 * A mercadoria como a VENDA a entrega, pelo pino do MESTRE: a que se pode pedir agora, com a coisa do Acervo inteira. A do
 * jogador (`itemAVenda`) é só o que ele lê: posta na mochila, a poção chegaria sem o efeito.
 */
export function mercadoriaParaEntregar(pin: Pin, itemId: string): LojaItem | null {
  if (itemAVenda(pin, itemId) === null) return null
  const item = lerLojaDoArquivo(pin.loja)?.find((mercadoria) => mercadoria.id === itemId)
  return item === undefined ? null : mercadoriaDeAgora(item)
}

/** O estoque dito ao jogador; `null` = sem conta (não se diz nada). */
export function textoDoEstoque(item: LojaItem): string | null {
  if (item.estoque === undefined) return null
  if (item.estoque === 0) return 'Acabou'
  return `${item.estoque} em estoque`
}

/**
 * "Vender": tira um do estoque da mercadoria `itemId` do pino `pinId`. Item
 * sem conta de estoque, já esgotado, pino ou item que sumiu: o mesmo `map`
 * (nada a mudar). Pura e reaplicável — entra também nos passos do desfazer
 * (`applyItemChange`, `lib/items.ts`).
 */
export function venderItem(map: MapData, pinId: string, itemId: string): MapData {
  const pin = map.pins.find((p) => p.id === pinId)
  const item = pin?.loja?.find((i) => i.id === itemId)
  if (pin === undefined || item === undefined || item.estoque === undefined || item.estoque === 0) return map
  const restante = item.estoque - 1
  const loja = (pin.loja ?? []).map((i) => (i.id === itemId ? { ...i, estoque: restante } : i))
  return { ...map, pins: map.pins.map((p) => (p.id === pinId ? { ...p, loja } : p)) }
}

/** O item que o lojista comprou volta à prateleira: um a mais no estoque. Sem conta de estoque, no teto ou sumido: o mesmo `map`. */
export function reporItem(map: MapData, pinId: string, itemId: string): MapData {
  const item = map.pins.find((p) => p.id === pinId)?.loja?.find((i) => i.id === itemId)
  if (item?.estoque === undefined || item.estoque >= LOJA_ESTOQUE_MAX) return map
  const estoque = item.estoque + 1
  return { ...map, pins: map.pins.map((p) => (p.id === pinId && p.loja !== undefined ? { ...p, loja: p.loja.map((i) => (i.id === itemId ? { ...i, estoque } : i)) } : p)) }
}

/** As duas lojas são a mesma? `undefined` só é igual a `undefined`. */
export function sameLoja(a: readonly LojaItem[] | undefined, b: readonly LojaItem[] | undefined): boolean {
  if (a === undefined || b === undefined) return a === b
  return (
    a.length === b.length &&
    a.every((item, i) => {
      const outro = b[i]
      return (
        outro !== undefined &&
        item.id === outro.id &&
        item.nome === outro.nome &&
        item.preco === outro.preco &&
        item.estoque === outro.estoque &&
        item.escondida === outro.escondida &&
        item.prateleira === outro.prateleira &&
        item.destaque === outro.destaque &&
        item.expor === outro.expor &&
        item.novidade === outro.novidade &&
        item.defeito === outro.defeito &&
        item.comum === outro.comum &&
        item.faixa === outro.faixa &&
        // Fase 5: trocar a coisa do Acervo da mercadoria também é mudança (objeto pequeno e já limpo pela leitura).
        JSON.stringify(item.acervo) === JSON.stringify(outro.acervo)
      )
    })
  )
}

/** A mercadoria em branco que o painel acrescenta, ainda sem nome e sem preço. */
export function novaMercadoria(id: string): LojaItem {
  return { id, nome: '', preco: '' }
}
