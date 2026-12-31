import { cleanItemName, quantidadeDe } from '../../lib/items'
import { esperaPreco, mercadoriaDeAgora, precoDoAcervoDeAgora, precoEmMoedas } from '../../lib/loja'
import type { CarriedItem, LojaItem, MapData, Pin } from '../../types/map'
import type { PrateleiraDaLoja } from '../../types/mapa/loja'
import { LUGAR_DE_FABRICA } from './cenarios'
import { HUMOR_DE_SEMPRE, JEITO_DE_FABRICA } from './jeitos'
import type { MundoDaLoja, Mercadoria, NaMochila, PessoaNaLoja } from './mundo'
import { regrasDaLoja } from './regrasDoPino'

/**
 * DO PINO PARA A CONTA: o estoque da loja É `Pin.loja`, e a mochila e a bolsa são as da ficha. O mundo se monta de novo a cada gesto, com o
 * mapa de agora; da memória da sala vêm só as mãos de cada uma, a fila, o humor de hoje e os bilhetes.
 */

export const POR_PAGINA = 24
export const PRATELEIRA_UNICA: PrateleiraDaLoja = { id: 's0', nome: 'Vitrine' }

/** As prateleiras da loja, sempre ao menos uma. */
export const prateleirasDe = (pin: Pick<Pin, 'vitrine'>): PrateleiraDaLoja[] => (pin.vitrine?.prateleiras === undefined || pin.vitrine.prateleiras.length === 0 ? [PRATELEIRA_UNICA] : pin.vitrine.prateleiras)

/** Em que prateleira a mercadoria está: a dela, ou a primeira quando a dela não existe mais. */
export const prateleiraDe = (item: Pick<LojaItem, 'prateleira'>, prateleiras: readonly PrateleiraDaLoja[]): string => (prateleiras.some((s) => s.id === item.prateleira) ? (item.prateleira ?? '') : (prateleiras[0]?.id ?? ''))

function mercadoriaDoPino(item: LojaItem, prateleiras: readonly PrateleiraDaLoja[]): Mercadoria {
  const { acervo } = mercadoriaDeAgora(item)
  return {
    id: item.id,
    coisa: { id: acervo?.itemId ?? `digitada:${item.id}`, nome: cleanItemName(item.nome), tipo: acervo?.categoria ?? '', ...(item.defeito === undefined ? {} : { defeito: item.defeito }) },
    preco: precoEmMoedas(item),
    qtd: item.estoque ?? Number.POSITIVE_INFINITY,
    comum: item.comum ?? item.estoque ?? 1,
    escondida: item.escondida === true,
    destaque: item.destaque === true,
    novidade: item.novidade === true,
    prateleira: prateleiraDe(item, prateleiras),
    ...(item.expor === undefined ? {} : { expor: item.expor }),
  }
}

/** A mercadoria ainda sem nome ou sem preço é do mestre, que está escrevendo: ninguém a vê nem a compra. */
export function estoqueDoPino(pin: Pick<Pin, 'loja' | 'vitrine'>): Mercadoria[] {
  const prateleiras = prateleirasDe(pin)
  return (pin.loja ?? []).filter((item) => cleanItemName(item.nome) !== '' && !esperaPreco(pin, item)).map((item) => mercadoriaDoPino(item, prateleiras))
}

/** A vaga da mochila como a loja a vê. */
export function vagaNaLoja(vaga: CarriedItem): NaMochila {
  const { itemId } = vaga
  const oculta = vaga.doVerbete?.guardado !== undefined || vaga.doVerbete?.aindaOculto !== undefined || vaga.doVerbete?.solto !== undefined
  return {
    id: vaga.id,
    coisa: { id: itemId ?? `solta:${vaga.id}`, nome: vaga.nome, tipo: vaga.categoria ?? '', ...(oculta ? { oculta: true as const } : {}) },
    qtd: quantidadeDe(vaga),
    usa: vaga.equipado === true,
    // Sem o id do Acervo não há como pôr a coisa na vitrine e devolvê-la inteira: a loja não a compra.
    valor: itemId === undefined ? null : ((precoDoAcervoDeAgora(itemId) === undefined ? vaga.preco : precoDoAcervoDeAgora(itemId)) ?? null),
  }
}

export type MaosDaPessoa = Omit<PessoaNaLoja, 'nome' | 'bolsa' | 'mochila'>

/** O que a sala lembra de uma loja, e que não vai para o arquivo. */
export interface MemoriaDaLoja extends Pick<MundoDaLoja, 'semente' | 'vez' | 'fila' | 'bilhetes'> {
  humor: number | null
  recompra: MundoDaLoja['loja']['recompra']
  maos: Record<string, MaosDaPessoa>
}

export const memoriaNova = (semente: number): MemoriaDaLoja => ({ semente, vez: 0, fila: [], bilhetes: [], humor: null, recompra: [], maos: {} })
export const maosVazias = (): MaosDaPessoa => ({ dentro: false, bandeja: { leva: [], entrega: [] }, olhando: null, viu: {}, sabeSenha: false, negocio: null, acordo: null, barrado: {}, conversado: {}, esperando: null, pagando: null })

export function mundoDoPino(map: MapData, pin: Pin, dia: number, memoria: MemoriaDaLoja, fichas: Record<string, Pick<PessoaNaLoja, 'nome' | 'bolsa' | 'mochila'>>): MundoDaLoja {
  const { vitrine = {} } = pin
  return {
    semente: memoria.semente, vez: memoria.vez, dia, regras: regrasDaLoja(map, pin),
    loja: {
      nome: pin.nome ?? '', cenario: vitrine.cenario ?? LUGAR_DE_FABRICA, ...(vitrine.fundo === undefined ? {} : { fundo: vitrine.fundo }), ...(vitrine.quem === undefined ? {} : { quem: vitrine.quem }),
      porPagina: vitrine.porPagina ?? POR_PAGINA, jeito: vitrine.jeito ?? JEITO_DE_FABRICA, humor: memoria.humor ?? vitrine.humor ?? HUMOR_DE_SEMPRE,
      prateleiras: prateleirasDe(pin), estoque: estoqueDoPino(pin), noticias: vitrine.noticias ?? [], senha: vitrine.senha ?? '', recompra: memoria.recompra.filter((x) => x.dia === dia),
    },
    pessoas: Object.fromEntries(Object.entries(fichas).map(([quem, ficha]) => [quem, { ...maosVazias(), ...memoria.maos[quem], ...ficha }])),
    fila: memoria.fila.filter((quem) => fichas[quem] !== undefined),
    bilhetes: memoria.bilhetes,
  }
}

/** O que a sala guarda depois do gesto: tudo menos o que é do mapa e da ficha. */
export function memoriaDe(mundo: MundoDaLoja, antes: MemoriaDaLoja): MemoriaDaLoja {
  const maos = Object.fromEntries(Object.entries(mundo.pessoas).map(([quem, { nome: _nome, bolsa: _bolsa, mochila: _mochila, ...dela }]) => [quem, dela]))
  return { semente: mundo.semente, vez: mundo.vez, fila: mundo.fila, bilhetes: mundo.bilhetes, humor: mundo.loja.humor, recompra: mundo.loja.recompra, maos: { ...antes.maos, ...maos } }
}
