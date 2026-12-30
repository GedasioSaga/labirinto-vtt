import type { JeitoDaLoja } from '../../types/mapa/loja'
import { mercadoria, type MundoDaLoja, type PessoaNaLoja } from './mundo'
import type { LadoDaPechincha, Sentiu } from './pechincha'
import { contaDe } from './precos'
import type { MesaDela, VitrineParaEla } from './vista'

/** A LOJA AO VIVO, na tela do mestre: quem está nela, o que cada uma olha e oferece, e até onde a loja iria. Nada disto vai a jogadora nenhuma. */

export interface NegocioAoVivo {
  lado: LadoDaPechincha
  etiqueta: number
  pedido: number
  oferta: number | null
  /** Até onde a loja iria sozinha. */
  segredo: number
  humor: number
  paciencia: number | null
  /** A oferta espera o mestre, e isto é o que a loja responderia. */
  espera: { valor: number; seria: Sentiu } | null
}

export interface PessoaAoVivo {
  playerId: string
  nome: string
  bolsa: number
  olhando: string | null
  leva: { nome: string; n: number }[]
  entrega: { nome: string; n: number }[]
  saldo: number
  negocio: NegocioAoVivo | null
  /** A compra que espera o mestre. */
  pagando: { saldo: number } | null
  /** A loja não vende alguma coisa a ela hoje. */
  brigou: boolean
  caiu: boolean
  /** A tela dela, para o mestre espiar. */
  tela: { vitrine: VitrineParaEla; mesa: MesaDela } | null
}

export interface LojaAoVivo {
  mapId: string
  pinId: string
  nome: string
  jeito: JeitoDaLoja
  humor: number
  /** A vez de cada uma, com "Um de cada vez" ligado. */
  fila: string[] | null
  pessoas: PessoaAoVivo[]
  diario: { texto: string; para: string | null; vez: number }[]
  vendas: { id: string; texto: string }[]
}

function olhandoO(mundo: MundoDaLoja, p: PessoaNaLoja): string | null {
  const { olhando } = p
  if (olhando === null) return null
  return ('m' in olhando ? mercadoria(mundo, olhando.m)?.coisa.nome : p.mochila.find((v) => v.id === olhando.v)?.coisa.nome) ?? null
}

export function pessoaAoVivo(mundo: MundoDaLoja, playerId: string, resto: Pick<PessoaAoVivo, 'caiu' | 'tela'>): PessoaAoVivo {
  const p = mundo.pessoas[playerId]
  const n = p.negocio
  return {
    playerId, nome: p.nome, bolsa: p.bolsa, olhando: olhandoO(mundo, p),
    leva: p.bandeja.leva.map((l) => ({ nome: mercadoria(mundo, l.m)?.coisa.nome ?? '', n: l.n })),
    entrega: p.bandeja.entrega.map((e) => ({ nome: p.mochila.find((v) => v.id === e.v)?.coisa.nome ?? '', n: e.n })),
    saldo: contaDe(mundo, playerId).saldo,
    negocio: n === null || n.fim !== null ? null : { lado: n.lado, etiqueta: n.etiqueta, pedido: n.pedido, oferta: p.esperando?.valor ?? n.oferta, segredo: n.segredo, humor: n.humor, paciencia: n.paciencia, espera: p.esperando === null ? null : { valor: p.esperando.valor, seria: p.esperando.seria } },
    pagando: p.pagando, brigou: Object.values(p.barrado).includes(mundo.dia) || Object.values(p.conversado).includes(mundo.dia), ...resto,
  }
}

/** Os bilhetes de todas, do mais novo ao mais antigo, com o nome de verdade da coisa. */
export function diarioDe(mundo: MundoDaLoja): LojaAoVivo['diario'] {
  return mundo.bilhetes.map(({ texto, coisa, para, vez }) => {
    const nome = coisa === undefined ? '' : 'm' in coisa ? (mercadoria(mundo, coisa.m)?.coisa.nome ?? '') : (Object.values(mundo.pessoas).flatMap((p) => p.mochila).find((v) => v.id === coisa.v)?.coisa.nome ?? '')
    return { texto: texto.replace('{i}', nome), para: para === undefined ? null : (mundo.pessoas[para]?.nome ?? null), vez }
  }).reverse()
}
