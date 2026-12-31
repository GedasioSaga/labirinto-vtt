/**
 * O QUE O MESTRE FAZ NA VITRINE: põe, move, muda e arruma. Tudo puro, sobre a loja inteira (`LojaDoMestre`): quem chama grava num passo do
 * Ctrl+Z (`stores/mapa/fatiaDaLoja.ts`). O que está na bandeja de alguém a sessão confere na hora da venda, não aqui.
 */
import { itemParaDar } from '../../lib/itemParaDar'
import type { ItemDoCatalogo } from '../../lib/itens/modelo'
import { cleanItemName } from '../../lib/items'
import { ITEM_PRECO_MAX } from '../../lib/leituraDoItem'
import { LOJA_DEFEITO_MAX, LOJA_ESTOQUE_MAX, LOJA_ITENS_MAX, LOJA_NOME_MAX, novaMercadoria, precoEmMoedas } from '../../lib/loja'
import type { LojaItem, MapData, Pin } from '../../types/map'
import type { LojaDoMestre, PrateleiraDaLoja, RegrasDaCasa, VitrineDaLoja } from '../../types/mapa/loja'
import { casaCompleta } from './casa'
import { prateleiraDe, prateleirasDe } from './doPino'
import { PRATELEIRAS_MAX, PRATELEIRA_NOME_MAX } from './leitura'
import { faixaDos } from './mundo'
import { contaOCostume, mercadoriasParaMexer, vitrineParaMexer } from './regrasDoPino'

export const lojaDoMestre = (map: MapData, pin: Pin): LojaDoMestre => ({ nome: pin.nome ?? '', itens: mercadoriasParaMexer(pin), vitrine: vitrineParaMexer(map, pin) })

/** O mapa com a loja do pino trocada. O nome da loja é o do ponto: mora num lugar só. */
export function comALoja(map: MapData, pinId: string, { nome, itens, vitrine }: LojaDoMestre): MapData {
  return {
    ...map,
    pins: map.pins.map((pin) => {
      if (pin.id !== pinId) return pin
      // O livro é desta loja: usar um modelo por cima dela não apaga dívida nem amizade, e o modelo não traz as de outra.
      const { livro: _outro, ...arrumada } = vitrine
      const novo: Pin = { ...pin, loja: itens, vitrine: { ...arrumada, ...(pin.vitrine?.livro === undefined ? {} : { livro: pin.vitrine.livro }) } }
      if (nome === (pin.nome ?? '')) return novo
      if (nome.trim() === '') delete novo.nome
      else novo.nome = nome.trim()
      return novo
    }),
  }
}

/** A mercadoria de uma coisa do Acervo: sem preço próprio, segue o de lá. Nasce uma. */
export function mercadoriaDoAcervo(coisa: ItemDoCatalogo, acervo: readonly ItemDoCatalogo[], id: string): LojaItem {
  const { nome, ...dados } = itemParaDar(coisa, acervo)
  return { ...novaMercadoria(id), nome: nome.slice(0, LOJA_NOME_MAX), estoque: 1, acervo: { ...dados, itemId: dados.itemId ?? coisa.id } }
}

export interface OndePor {
  prateleira?: string
  antesDe?: string
}

/** Cada coisa com a prateleira escrita: depois de mudar a ordem delas, a que não dizia nada não pode ir atrás da primeira. */
const comPrateleira = ({ itens, vitrine }: LojaDoMestre): LojaItem[] => {
  const prateleiras = prateleirasDe({ vitrine })
  return vitrine.prateleiras === undefined ? [...itens] : itens.map((item) => ({ ...item, prateleira: prateleiraDe(item, prateleiras) }))
}
const naPrateleira = (item: LojaItem, prateleira: string, loja: LojaDoMestre): LojaItem => {
  const { prateleira: _antes, ...resto } = item
  return loja.vitrine.prateleiras === undefined ? resto : { ...resto, prateleira }
}
const comNoMeio = <T,>(lista: readonly T[], onde: number, novos: readonly T[]): T[] => [...lista.slice(0, onde), ...novos, ...lista.slice(onde)]
/** Na frente de `antesDe`; sem isso, no fim da prateleira. */
function encaixar(itens: readonly LojaItem[], linhas: readonly LojaItem[], prateleira: string, antesDe: string | undefined, prateleiras: readonly PrateleiraDaLoja[]): LojaItem[] {
  const alvo = itens.findIndex((item) => item.id === antesDe)
  const fim = itens.map((item) => prateleiraDe(item, prateleiras)).lastIndexOf(prateleira)
  return comNoMeio(itens, alvo >= 0 ? alvo : fim >= 0 ? fim + 1 : itens.length, linhas)
}
const ehA = (loja: LojaDoMestre, id: string | undefined): string => prateleiraDe({ prateleira: id }, prateleirasDe(loja))

/**
 * O que já está na loja ganha mais uma, em vez de aparecer repetido. Vindo várias de uma vez, a que já estava fica como estava (`repetidas`):
 * quem arrasta uma pilha do Acervo quer pôr o que falta, e não somar um em cada. `ids`: onde cada coisa ficou.
 */
export function porNaLoja(loja: LojaDoMestre, vindas: readonly LojaItem[], onde: OndePor = {}): { loja: LojaDoMestre; ids: string[]; novas: number; repetidas: number } {
  const casa = ehA(loja, onde.prateleira)
  const conta = contaOCostume(loja.vitrine)
  const itens = [...loja.itens]
  const novas: LojaItem[] = []
  const ids: string[] = []
  let repetidas = 0
  for (const vinda of vindas) {
    const repetida = (item: LojaItem): boolean => vinda.acervo !== undefined && item.acervo?.itemId === vinda.acervo.itemId
    const lista = itens.some(repetida) ? itens : novas
    const i = lista.findIndex(repetida)
    if (i >= 0) {
      const igual = lista[i]
      if (vindas.length > 1) repetidas++
      else if (igual.estoque !== undefined) {
        const estoque = Math.min(LOJA_ESTOQUE_MAX, igual.estoque + 1)
        lista[i] = { ...igual, estoque, ...(igual.comum !== undefined || conta ? { comum: Math.max(igual.comum ?? 1, estoque) } : {}) }
      }
      ids.push(igual.id)
    } else if (itens.length + novas.length < LOJA_ITENS_MAX) {
      novas.push(naPrateleira(conta && vinda.estoque !== undefined ? { ...vinda, comum: Math.max(1, vinda.estoque) } : vinda, casa, loja))
      ids.push(vinda.id)
    }
  }
  return { loja: { ...loja, itens: encaixar(itens, novas, casa, onde.antesDe, prateleirasDe(loja)) }, ids, novas: novas.length, repetidas }
}

export function moverMercadorias(loja: LojaDoMestre, ids: readonly string[], { prateleira, antesDe }: OndePor): LojaDoMestre {
  const vao = loja.itens.filter((item) => ids.includes(item.id))
  if (vao.length === 0) return loja
  const casa = ehA(loja, prateleira ?? vao[0].prateleira)
  const ficam = loja.itens.filter((item) => !ids.includes(item.id))
  const itens = encaixar(ficam, vao.map((item) => naPrateleira(item, casa, loja)), casa, antesDe, prateleirasDe(loja))
  return itens.every((item, i) => item.id === loja.itens[i]?.id && item.prateleira === loja.itens[i]?.prateleira) ? loja : { ...loja, itens }
}

/** O milhar como se escreve aqui: "1.500" e "1 500" são mil e quinhentos, e não um e meio. */
const COM_MILHAR = /^\d{1,3}(?:[.\s]\d{3})+$/

/** O preço que o campo pede: vazio segue o Acervo; moedas inteiras ficam na faixa; o resto (`undefined`) não é preço e não muda nada. */
export function precoEscrito(texto: string): string | undefined {
  const limpo = texto.trim()
  if (limpo === '') return ''
  const digitos = COM_MILHAR.test(limpo) ? limpo.replace(/[.\s]/g, '') : limpo
  return /^\d+$/.test(digitos) ? String(Math.min(ITEM_PRECO_MAX, Number(digitos))) : undefined
}

export interface MudancaNaCoisa {
  nome?: string
  preco?: string
  /** `null` = não acaba. */
  estoque?: number | null
  escondida?: boolean
  destaque?: boolean
  novidade?: boolean
  /** `null` = como a loja quiser. */
  expor?: 'pe' | 'moldura' | null
  defeito?: string
  /** A partir de que faixa da amizade aparece; `null` = para todo mundo. */
  faixa?: string | null
}
const comSinal = (item: LojaItem, chave: 'escondida' | 'destaque' | 'novidade', ligado: boolean | undefined): LojaItem => {
  if (ligado === undefined) return item
  const novo = { ...item }
  if (ligado) novo[chave] = true
  else delete novo[chave]
  return novo
}
/** `conta`: a loja mede o estoque contra o costume, e o número que o mestre escreve passa a ser o costume. */
function mudada(item: LojaItem, { nome, preco, estoque, escondida, destaque, novidade, expor, defeito, faixa }: MudancaNaCoisa, conta: boolean): LojaItem {
  const novo = comSinal(comSinal(comSinal({ ...item }, 'escondida', escondida), 'destaque', destaque), 'novidade', novidade)
  if (nome !== undefined && cleanItemName(nome) !== '') novo.nome = nome.slice(0, LOJA_NOME_MAX)
  if (preco !== undefined) novo.preco = preco
  if (estoque === null) {
    delete novo.estoque
    delete novo.comum
  } else if (estoque !== undefined && Number.isFinite(estoque)) {
    novo.estoque = Math.min(LOJA_ESTOQUE_MAX, Math.max(0, Math.round(estoque)))
    if (novo.comum !== undefined || conta) novo.comum = Math.max(1, novo.estoque)
  }
  if (expor === null) delete novo.expor
  else if (expor !== undefined) novo.expor = expor
  if (faixa === null) delete novo.faixa
  else if (faixa !== undefined) novo.faixa = faixa
  if (defeito !== undefined) {
    if (defeito.trim() === '') delete novo.defeito
    else novo.defeito = defeito.trim().slice(0, LOJA_DEFEITO_MAX)
  }
  return novo
}

export function mudarMercadorias(loja: LojaDoMestre, ids: readonly string[], muda: MudancaNaCoisa): LojaDoMestre {
  if (!loja.itens.some((item) => ids.includes(item.id))) return loja
  const conta = contaOCostume(loja.vitrine)
  // A novidade é uma por vez; ligá-la numa coisa liga a regra, senão o botão não faria nada.
  const itens = loja.itens.map((item) => (ids.includes(item.id) ? mudada(item, muda, conta) : muda.novidade === true ? comSinal(item, 'novidade', false) : item))
  return muda.novidade === true ? { ...loja, itens, vitrine: { ...loja.vitrine, regras: { ...loja.vitrine.regras, novidade: { ...loja.vitrine.regras?.novidade, liga: true } } } } : { ...loja, itens }
}

export const tirarMercadorias = (loja: LojaDoMestre, ids: readonly string[]): LojaDoMestre => (loja.itens.some((item) => ids.includes(item.id)) ? { ...loja, itens: loja.itens.filter((item) => !ids.includes(item.id)) } : loja)

/** `vezes`: 1,1 sobe dez por cento, 0,5 corta pela metade. O que é de graça continua de graça. */
export const precoEmLote = (loja: LojaDoMestre, ids: readonly string[], vezes: number): LojaDoMestre => ({
  ...loja,
  itens: loja.itens.map((item) => {
    const preco = precoEmMoedas(item)
    return !ids.includes(item.id) || preco === null || preco === 0 ? item : { ...item, preco: String(Math.min(ITEM_PRECO_MAX, Math.max(1, Math.round(preco * vezes)))) }
  }),
})

export type ComoArrumar = 'preco' | 'nome' | 'tipo'
/** Arruma só as da lista, nos lugares em que elas já estavam. */
export function arrumar(loja: LojaDoMestre, ids: readonly string[], por: ComoArrumar): LojaDoMestre {
  const porPreco = (x: LojaItem, y: LojaItem): number => (precoEmMoedas(x) ?? 0) - (precoEmMoedas(y) ?? 0)
  const chave = {
    preco: porPreco,
    nome: (x: LojaItem, y: LojaItem) => x.nome.localeCompare(y.nome, 'pt-BR'),
    tipo: (x: LojaItem, y: LojaItem) => (x.acervo?.categoria ?? '').localeCompare(y.acervo?.categoria ?? '', 'pt-BR') || porPreco(x, y),
  }[por]
  const naVez = loja.itens.filter((item) => ids.includes(item.id)).sort(chave)
  return { ...loja, itens: loja.itens.map((item) => (ids.includes(item.id) ? (naVez.shift() ?? item) : item)) }
}

// ------------------------------------------------------------------ as prateleiras
const nomeDaPrateleira = (nome: string): string => nome.trim().slice(0, PRATELEIRA_NOME_MAX)
const comPrateleiras = (loja: LojaDoMestre, prateleiras: PrateleiraDaLoja[]): LojaDoMestre => {
  const nova = { ...loja, vitrine: { ...loja.vitrine, prateleiras } }
  return { ...nova, itens: comPrateleira({ ...nova, itens: loja.vitrine.prateleiras === undefined ? loja.itens : comPrateleira(loja) }) }
}
export const cabePrateleira = (loja: Pick<LojaDoMestre, 'vitrine'>): boolean => prateleirasDe(loja).length < PRATELEIRAS_MAX

/** A primeira de fábrica, com a loja vazia, dá lugar à nova que já chega com nome. */
export function criarPrateleira(loja: LojaDoMestre, id: string, nome: string): LojaDoMestre {
  if (!cabePrateleira(loja)) return loja
  const antes = loja.vitrine.prateleiras === undefined && loja.itens.length === 0 && nomeDaPrateleira(nome) !== '' ? [] : prateleirasDe(loja)
  return comPrateleiras(loja, [...antes, { id, nome: nomeDaPrateleira(nome) || `Prateleira ${antes.length + 1}` }])
}
export function mudarPrateleira(loja: LojaDoMestre, id: string, nome: string): LojaDoMestre {
  const novo = nomeDaPrateleira(nome)
  return novo === '' || prateleirasDe(loja).every((s) => s.id !== id || s.nome === novo) ? loja : comPrateleiras(loja, prateleirasDe(loja).map((s) => (s.id === id ? { ...s, nome: novo } : s)))
}
export function moverPrateleira(loja: LojaDoMestre, id: string, antesDe: string): LojaDoMestre {
  const lista = prateleirasDe(loja)
  const ela = lista.find((s) => s.id === id)
  if (ela === undefined || id === antesDe) return loja
  const resto = lista.filter((s) => s !== ela)
  const onde = resto.findIndex((s) => s.id === antesDe)
  return comPrateleiras(loja, comNoMeio(resto, onde < 0 ? resto.length : onde, [ela]))
}
/** A prateleira sai; o que havia nela vai para a vizinha. A última não sai. */
export function tirarPrateleira(loja: LojaDoMestre, id: string): LojaDoMestre {
  const lista = prateleirasDe(loja)
  const i = lista.findIndex((s) => s.id === id)
  if (i < 0 || lista.length === 1) return loja
  const vizinha = (lista[i - 1] ?? lista[i + 1]).id
  const itens = comPrateleira(loja).map((item) => (item.prateleira === id ? { ...item, prateleira: vizinha } : item))
  return comPrateleiras({ ...loja, itens }, lista.filter((s) => s.id !== id))
}

/** Muda o lugar, quem vende, o jeito… `undefined` volta ao de fábrica, sem deixar a chave no arquivo. */
export function mudarVitrine(loja: LojaDoMestre, muda: { [K in keyof VitrineDaLoja]?: VitrineDaLoja[K] | undefined }): LojaDoMestre {
  const vitrine: VitrineDaLoja = { ...loja.vitrine, ...muda }
  for (const chave of Object.keys(muda)) if (Reflect.get(vitrine, chave) === undefined) Reflect.deleteProperty(vitrine, chave)
  return { ...loja, vitrine }
}

/**
 * Muda os valores das regras. A coisa guardada para uma faixa da amizade que saiu passa para a faixa logo abaixo, no mesmo passo: quem era dela
 * continua vendo. Se a de baixo é a primeira, a coisa aparece para todo mundo. Sem isto ela sumiria da loja sem ninguém saber.
 */
export function mudarACasa(loja: LojaDoMestre, casa: RegrasDaCasa | undefined): LojaDoMestre {
  const antes = casaCompleta(loja.vitrine.casa).amizade.faixas
  const agora = casaCompleta(casa).amizade.faixas
  const itens = loja.itens.map((item) => {
    const era = antes.find(({ id }) => id === item.faixa)
    if (era === undefined || agora.slice(1).some(({ id }) => id === era.id)) return item
    const { faixa: _saiu, ...resto } = item
    const abaixo = faixaDos(agora, era.de)
    return abaixo === agora[0] ? resto : { ...resto, faixa: abaixo.id }
  })
  return mudarVitrine({ ...loja, itens }, { casa })
}
