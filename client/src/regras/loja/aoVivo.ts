import type { JeitoDaLoja, LivroDaLoja } from '../../types/mapa/loja'
import type { LinhaDoDiario } from './diario'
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
  /** A oferta espera o mestre, e isto é o que a loja responderia; `pedido`: o preço que ela diria. */
  espera: { valor: number; seria: Sentiu; pedido: number } | null
}

export interface PessoaAoVivo {
  playerId: string
  /** De quem é a conta dela no livro da loja (`ContaNaLoja.de`). */
  de?: string
  nome: string
  bolsa: number
  olhando: string | null
  leva: { nome: string; n: number }[]
  entrega: { nome: string; n: number }[]
  saldo: number
  negocio: NegocioAoVivo | null
  /** A compra que espera o mestre. */
  pagando: { saldo: number; fiado?: true } | null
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
  /** A vez de cada uma (`playerId`), com "Um de cada vez" ligado. */
  fila: string[] | null
  pessoas: PessoaAoVivo[]
  /** O que aconteceu, do mais novo ao mais antigo. */
  diario: LinhaDoDiario[]
  /** O leilão que corre agora, com o teto de cada um que o mestre pôs. */
  leilao?: LeilaoAoVivo
  /** O livro desta sala. Com a Visão de jogador aberta é o do teste, e não o do mapa. */
  livro?: LivroDaLoja
}

export interface LeilaoAoVivo {
  coisa: string
  /** O lance que está na frente; `null` = ninguém ofereceu ainda. */
  naFrente: { nome: string; valor: number } | null
  minimo: number
  lances: { nome: string; valor: number }[]
  npcs: { nome: string; teto: number }[]
  /** É a disputa pela última, e não o leilão que o mestre abriu. */
  disputa: boolean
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
    playerId, ...(p.de === undefined ? {} : { de: p.de }), nome: p.nome, bolsa: p.bolsa, olhando: olhandoO(mundo, p),
    leva: p.bandeja.leva.map((l) => ({ nome: mercadoria(mundo, l.m)?.coisa.nome ?? '', n: l.n })),
    entrega: p.bandeja.entrega.map((e) => ({ nome: p.mochila.find((v) => v.id === e.v)?.coisa.nome ?? '', n: e.n })),
    saldo: contaDe(mundo, playerId).saldo,
    negocio: n === null || n.fim !== null ? null : { lado: n.lado, etiqueta: n.etiqueta, pedido: n.pedido, oferta: p.esperando?.valor ?? n.oferta, segredo: n.segredo, humor: n.humor, paciencia: n.paciencia, espera: p.esperando },
    pagando: p.pagando, brigou: Object.values(p.barrado).includes(mundo.dia) || Object.values(p.conversado).includes(mundo.dia), ...resto,
  }
}
