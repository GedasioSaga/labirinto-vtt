import { ehTextoAte, isRecord } from '../lib/fio/validar'
import { ehImagemDaMesa, ehRefDeMidia } from '../lib/midia'
import type { GestoDela } from '../regras/loja/agir'
import { LUGARES_DA_LOJA } from '../regras/loja/cenarios'
import type { ComparacaoDaCoisa } from '../regras/loja/comparar'
import { ehDesenhoDaCoisa } from '../regras/loja/desenhoDaCategoria'
import type { AnimoDaLoja, Fala, FimDaPechincha } from '../regras/loja/pechincha'
import { CHAVES_NA_TELA, type CoisaDePerto, type CoisaNaVitrine, type EncomendaParaEla, type LinhaDaBandeja, type MesaDela, type NegocioParaEla, type VagaNaLoja, type VitrineParaEla } from '../regras/loja/vista'
import { lerFichaRecusada, type ComFichaRecusada } from './protocolo/fichaRecusada'

/**
 * A LOJA (30/12/2026): a vitrine, a bandeja e a pechincha no fio. Ela manda só a INTENÇÃO; o mestre conta tudo (`sessao/lojaNaSessao.ts`) e
 * manda de volta o que ela pode ler (`regras/loja/vista.ts`): a vitrine quando muda, e a mesa dela. Aditivo: a página antiga segue pelo
 * cartão com `pin.buy` e `balcao.*`; o mestre antigo não manda `vitrineNaTela`, e a página nova não oferece a vitrine.
 */

/** O que se faz dentro da loja, em lista fechada. `sineta` chama o mestre e, na loja com lojista, é o falar com ele. */
export type AcaoDaLoja =
  | Exclude<GestoDela, { t: 'entrar' } | { t: 'sair' }>
  | { t: 'sineta' }
  /** O teste de perícia: quem rola é o mestre. */
  | { t: 'testar' }
  /** Vale também para quem está longe do balcão. `leilao`: o que ela via; se a peça já é outra, o lance não vale. A página antiga não o manda. */
  | { t: 'lance'; valor: number; leilao?: string }
  /** Chama ao martelo a última que outra também quer. */
  | { t: 'disputar'; m: string }

/** O leilão na tela dela. `falta`: quanto para o martelo bater, se ninguém der outro lance. O teto de ninguém vem aqui. */
export interface LeilaoParaEla {
  id: string
  loja: string
  peca: { nome: string; desenho: CoisaNaVitrine['desenho']; imagem?: string }
  /** O menor lance que vale agora. */
  minimo: number
  passo: number
  /** O maior lance é dela. */
  meu: boolean
  /** Quanto da bolsa ela pode oferecer. */
  bolsa: number
  /** Os últimos, do mais baixo ao mais alto. */
  lances: { nome: string; valor: number }[]
  falta: number
  silencio: number
  disputa?: true
  pausa?: true
  /** O martelo bateu: quem levou. */
  fim?: 'voce' | 'outro' | 'ninguem'
}

export type LojaPlayerMessage =
  | { type: 'loja.entrar'; pinId: string }
  | { type: 'loja.sair'; pinId: string }
  /** `pedido` é o id do gesto: o mesmo chegando de novo não vale duas vezes. */
  | { type: 'loja.fazer'; pinId: string; pedido: string; acao: AcaoDaLoja }

/** Por que a loja se fechou para ela. `indisponivel` serve para tudo que não se diz: o ponto que sumiu, o escondido, o que nunca houve. */
export const MOTIVOS_DE_SAIR = ['saiu', 'longe', 'fechada', 'pausa', 'indisponivel'] as const
export type MotivoDeSair = (typeof MOTIVOS_DE_SAIR)[number]

export type LojaHostMessage =
  | { type: 'loja.vitrine'; pinId: string; vitrine: VitrineParaEla }
  /** `pedido`: o gesto que esta mesa responde. */
  | { type: 'loja.mesa'; pinId: string; mesa: MesaDela; pedido?: string }
  /** O negócio fechou e está gravado: o carimbo. */
  | { type: 'loja.selo'; pinId: string; saldo: number; poupou: number; levou: number; vendeu: number; pedido?: string }
  | { type: 'loja.fechou'; pinId: string; motivo: MotivoDeSair }
  /** `null` = acabou para ela, sem o que contar. */
  | { type: 'loja.leilao'; pinId: string; leilao: LeilaoParaEla | null }
  | ({ type: 'loja.nao'; pinId: string; texto: string; pedido?: string } & ComFichaRecusada)

const ID_MAX = 64
const TEXTO_MAX = 4000
const FRASE_MAX = 200
const LISTA_MAX = 400
const FALAS: readonly Fala[] = ['elogio', 'defeito', 'lote', 'blefe']

const id = (v: unknown): v is string => ehTextoAte(v, 1, ID_MAX)
const moeda = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v) && v >= 0
const saldo = (v: unknown): v is number => typeof v === 'number' && Number.isSafeInteger(v)
const frase = (v: unknown): v is string => ehTextoAte(v, 0, FRASE_MAX)

function lerAcao(v: unknown): AcaoDaLoja | null {
  if (!isRecord(v)) return null
  switch (v.t) {
    case 'pechinchar':
    case 'aceitar':
    case 'largar':
    case 'passarAVez':
    case 'sineta':
    case 'testar':
    case 'presentear':
      return { t: v.t }
    case 'olhar':
      if (id(v.m)) return { t: 'olhar', m: v.m }
      return id(v.v) ? { t: 'olhar', v: v.v } : { t: 'olhar' }
    case 'por':
    case 'tirar':
    case 'disputar':
      return id(v.m) ? { t: v.t, m: v.m } : null
    case 'sinal':
    case 'desistir':
    case 'retirar':
      return id(v.id) ? { t: v.t, id: v.id } : null
    case 'lance':
      return moeda(v.valor) ? { t: 'lance', valor: v.valor, ...(id(v.leilao) ? { leilao: v.leilao } : {}) } : null
    case 'pagarFiado':
      return moeda(v.valor) ? { t: 'pagarFiado', valor: v.valor } : null
    case 'encomendar':
      return ehTextoAte(v.texto, 1, FRASE_MAX) ? { t: 'encomendar', texto: v.texto } : null
    case 'entregar':
    case 'desentregar':
      return id(v.v) ? { t: v.t, v: v.v } : null
    case 'oferecer':
      return moeda(v.valor) ? { t: 'oferecer', valor: v.valor } : null
    case 'dizer': {
      const fala = FALAS.find((f) => f === v.fala)
      return fala === undefined ? null : { t: 'dizer', fala }
    }
    case 'pagar':
      return saldo(v.saldo) ? { t: 'pagar', saldo: v.saldo, ...(v.fiado === true ? { fiado: true } : {}) } : null
    case 'pegarDeVolta':
      return id(v.r) ? { t: 'pegarDeVolta', r: v.r } : null
    case 'senha':
      return ehTextoAte(v.texto, 1, FRASE_MAX) ? { t: 'senha', texto: v.texto } : null
    default:
      return null
  }
}

export function parseLojaPlayerMessage(value: Record<string, unknown>): LojaPlayerMessage | null {
  if (!id(value.pinId)) return null
  if (value.type === 'loja.entrar' || value.type === 'loja.sair') return { type: value.type, pinId: value.pinId }
  if (value.type !== 'loja.fazer' || !id(value.pedido)) return null
  const acao = lerAcao(value.acao)
  return acao === null ? null : { type: 'loja.fazer', pinId: value.pinId, pedido: value.pedido, acao }
}

/** Tudo ou nada: uma linha torta derruba a mensagem inteira, senão a conta da tela não bateria com a do mestre. */
function lista<T>(v: unknown, ler: (item: unknown) => T | null, max = LISTA_MAX): T[] | null {
  if (!Array.isArray(v) || v.length > max) return null
  const lidos = v.flatMap((item: unknown) => {
    const lido = ler(item)
    return lido === null ? [] : [lido]
  })
  return lidos.length === v.length ? lidos : null
}
const textos = (v: unknown): string[] | null => lista(v, (t) => (frase(t) ? t : null))
const imagem = (v: Record<string, unknown>): { imagem?: string } => (ehImagemDaMesa(v.imagem) ? { imagem: v.imagem } : {})

function coisa(v: unknown): { nome: string; desenho: CoisaNaVitrine['desenho']; imagem?: string } | null {
  return isRecord(v) && frase(v.nome) && ehDesenhoDaCoisa(v.desenho) ? { nome: v.nome, desenho: v.desenho, ...imagem(v) } : null
}

function coisaNaVitrine(v: unknown): CoisaNaVitrine | null {
  const cara = coisa(v)
  if (cara === null || !isRecord(v) || !id(v.id) || typeof v.prateleira !== 'string' || !(v.preco === null || moeda(v.preco)) || !moeda(v.resta)) return null
  return {
    id: v.id, ...cara, prateleira: v.prateleira, preco: v.preco, resta: v.resta, ...(v.expor === 'pe' || v.expor === 'moldura' ? { expor: v.expor } : {}),
    ...(v.destaque === true ? { destaque: true } : {}), ...(v.novidade === true ? { novidade: true } : {}), ...(v.doBalcao === true ? { doBalcao: true } : {}),
  }
}

function lerVitrine(v: unknown): VitrineParaEla | null {
  if (!isRecord(v) || !frase(v.nome) || !moeda(v.porPagina) || v.porPagina < 1) return null
  // O lugar que esta página ainda não conhece vira o balcão liso.
  const cenario = LUGARES_DA_LOJA.find((l) => l === v.cenario) ?? 'liso'
  const prateleiras = lista(v.prateleiras, (s) => (isRecord(s) && id(s.id) && frase(s.nome) ? { id: s.id, nome: s.nome } : null))
  const itens = lista(v.itens, coisaNaVitrine)
  const noticias = lista(v.noticias, (n) => (isRecord(n) && frase(n.nome) && typeof n.sobe === 'boolean' ? { nome: n.nome, sobe: n.sobe } : null))
  if (prateleiras === null || itens === null || noticias === null) return null
  const { quem, tem } = v
  return {
    nome: v.nome, cenario, porPagina: v.porPagina, prateleiras, itens, noticias,
    ...(ehRefDeMidia(v.fundo) ? { fundo: v.fundo } : {}),
    ...(isRecord(quem) ? { quem: { ...(ehTextoAte(quem.nome, 1, FRASE_MAX) ? { nome: quem.nome } : {}), ...imagem(quem) } } : {}),
    tem: Array.isArray(tem) ? CHAVES_NA_TELA.filter((chave) => tem.includes(chave)) : [],
  }
}

function vaga(v: unknown): VagaNaLoja | null {
  const cara = coisa(v)
  return cara !== null && isRecord(v) && id(v.v) && moeda(v.qtd) && moeda(v.paga) ? { v: v.v, ...cara, qtd: v.qtd, paga: v.paga, ...(v.usa === true ? { usa: true } : {}), ...(v.presente === true ? { presente: true } : {}) } : null
}

function linha(v: unknown): LinhaDaBandeja | null {
  const cara = coisa(v)
  return cara !== null && isRecord(v) && id(v.id) && moeda(v.n) && moeda(v.valor) ? { id: v.id, ...cara, n: v.n, valor: v.valor, ...(v.combinada === true ? { combinada: true } : {}), ...(v.presente === true ? { presente: true } : {}) } : null
}

const FINS: readonly FimDaPechincha[] = ['aceito', 'perdeu', 'largou']
const ANIMOS: readonly AnimoDaLoja[] = ['boa', 'calma', 'fria', 'azeda']
const ouNulo = (v: unknown): v is number | null => v === null || moeda(v)

function lerNegocio(v: unknown): NegocioParaEla | null {
  if (!isRecord(v) || (v.lado !== 'compra' && v.lado !== 'venda') || !moeda(v.etiqueta) || !moeda(v.pedido) || !ouNulo(v.oferta) || !ouNulo(v.paciencia) || !ouNulo(v.pacienciaMax) || !ouNulo(v.valor)) return null
  if (!moeda(v.rodada) || !moeda(v.quantas) || typeof v.ultima !== 'boolean' || typeof v.pensando !== 'boolean' || !(v.defeito === null || frase(v.defeito))) return null
  const fim = v.fim === null ? null : FINS.find((f) => f === v.fim)
  const marcas = lista(v.marcas, (m): NegocioParaEla['marcas'][number] | null => (isRecord(m) && (m.de === 'ela' || m.de === 'loja') && moeda(m.valor) ? { de: m.de, valor: m.valor } : null))
  const usou = lista(v.usou, (f) => FALAS.find((fala) => fala === f) ?? null)
  const coisas = lista(v.coisas, coisa)
  if (fim === undefined || marcas === null || usou === null || coisas === null) return null
  return { lado: v.lado, etiqueta: v.etiqueta, pedido: v.pedido, oferta: v.oferta, paciencia: v.paciencia, pacienciaMax: v.pacienciaMax, valor: v.valor, rodada: v.rodada, quantas: v.quantas, ultima: v.ultima, pensando: v.pensando, defeito: v.defeito, fim, marcas, usou, coisas, ...(ehTextoAte(v.testar, 1, FRASE_MAX) ? { testar: v.testar } : {}) }
}

function lerComparacao(v: unknown): ComparacaoDaCoisa | null {
  if (!isRecord(v) || !(v.com === null || frase(v.com))) return null
  const linhas = lista(v.linhas, (l) => (isRecord(l) && frase(l.nome) && saldo(l.valor) && saldo(l.antes) ? { nome: l.nome, valor: l.valor, antes: l.antes } : null))
  return linhas === null ? null : { com: v.com, linhas }
}

function lerDePerto(v: unknown): CoisaDePerto | null {
  if (!isRecord(v) || !id(v.id) || !ehTextoAte(v.texto, 0, TEXTO_MAX) || !ehTextoAte(v.serve, 0, TEXTO_MAX)) return null
  const compara = v.compara === undefined ? null : lerComparacao(v.compara)
  return { id: v.id, texto: v.texto, serve: v.serve, ...(v.daMochila === true ? { daMochila: true } : {}), ...(ehTextoAte(v.defeito, 1, FRASE_MAX) ? { defeito: v.defeito } : {}), ...(compara === null ? {} : { compara }) }
}

function lerConta(v: unknown): MesaDela['conta'] | null {
  return isRecord(v) && moeda(v.etiqueta) && moeda(v.leva) && moeda(v.entrega) && saldo(v.saldo) && saldo(v.sobra) && moeda(v.poupou) ? { etiqueta: v.etiqueta, leva: v.leva, entrega: v.entrega, saldo: v.saldo, sobra: v.sobra, poupou: v.poupou } : null
}

const ESTADOS: readonly EncomendaParaEla['estado'][] = ['pedida', 'proposta', 'feita', 'recusada']

function lerEncomenda(v: unknown): EncomendaParaEla | null {
  if (!isRecord(v) || !id(v.id) || !frase(v.texto)) return null
  const estado = ESTADOS.find((e) => e === v.estado)
  const dela = coisa(v.coisa)
  return estado === undefined ? null : {
    id: v.id, texto: v.texto, estado, ...(dela === null ? {} : { coisa: dela }), ...(moeda(v.preco) ? { preco: v.preco } : {}), ...(moeda(v.sinal) ? { sinal: v.sinal } : {}), ...(moeda(v.falta) ? { falta: v.falta } : {}),
  }
}

/** As regras da casa na mesa dela: o que veio torto só não aparece. */
function lerDoLivro(v: Record<string, unknown>): Pick<MesaDela, 'amizade' | 'fiado' | 'encomendas' | 'disputada' | 'porLance' | 'completa'> {
  const encomendas = lista(v.encomendas, lerEncomenda)
  const disputada = textos(v.disputada)
  return {
    ...(ehTextoAte(v.amizade, 1, FRASE_MAX) ? { amizade: v.amizade } : {}),
    ...(isRecord(v.fiado) && moeda(v.fiado.deve) && saldo(v.fiado.vence) ? { fiado: { deve: v.fiado.deve, vence: v.fiado.vence } } : {}),
    ...(encomendas === null ? {} : { encomendas }), ...(disputada === null ? {} : { disputada }), ...(v.porLance === true ? { porLance: true } : {}), ...(v.completa === true ? { completa: true } : {}),
  }
}

function lerLeilao(v: unknown): LeilaoParaEla | null {
  if (!isRecord(v) || !id(v.id) || !frase(v.loja) || !moeda(v.minimo) || !moeda(v.passo) || typeof v.meu !== 'boolean' || !moeda(v.bolsa) || !moeda(v.falta) || !moeda(v.silencio)) return null
  const peca = coisa(v.peca)
  const lances = lista(v.lances, (l) => (isRecord(l) && frase(l.nome) && moeda(l.valor) ? { nome: l.nome, valor: l.valor } : null))
  if (peca === null || lances === null) return null
  const fim = (['voce', 'outro', 'ninguem'] as const).find((f) => f === v.fim)
  return {
    id: v.id, loja: v.loja, peca, minimo: v.minimo, passo: v.passo, meu: v.meu, bolsa: v.bolsa, lances, falta: v.falta, silencio: v.silencio,
    ...(v.disputa === true ? { disputa: true } : {}), ...(v.pausa === true ? { pausa: true } : {}), ...(fim === undefined ? {} : { fim }),
  }
}

function lerMesa(v: unknown): MesaDela | null {
  if (!isRecord(v) || !moeda(v.bolsa) || typeof v.pagando !== 'boolean') return null
  const animo = ANIMOS.find((a) => a === v.animo)
  const conta = lerConta(v.conta)
  const mochila = lista(v.mochila, vaga, 1000)
  const leva = lista(v.leva, linha)
  const entrega = lista(v.entrega, linha)
  const gente = lista(v.gente, (g) => {
    const levando = isRecord(g) ? textos(g.leva) : null
    return isRecord(g) && frase(g.nome) && levando !== null ? { nome: g.nome, leva: levando } : null
  })
  const com = lista(v.com, (c) => (isRecord(c) && id(c.m) && frase(c.nome) ? { m: c.m, nome: c.nome } : null))
  const bilhetes = lista(v.bilhetes, (b) => (isRecord(b) && ehTextoAte(b.texto, 0, TEXTO_MAX) && moeda(b.vez) ? { texto: b.texto, vez: b.vez } : null))
  const recompra = lista(v.recompra, (r) => (isRecord(r) && id(r.r) && frase(r.nome) && moeda(r.n) && moeda(r.valor) ? { r: r.r, nome: r.nome, n: r.n, valor: r.valor } : null))
  const barrado = textos(v.barrado)
  const conversado = textos(v.conversado)
  const negocio = v.negocio === null ? null : lerNegocio(v.negocio)
  const deperto = v.deperto === null ? null : lerDePerto(v.deperto)
  if (animo === undefined || conta === null || mochila === null || leva === null || entrega === null || gente === null || com === null || bilhetes === null || recompra === null || barrado === null || conversado === null) return null
  if ((negocio === null && v.negocio !== null) || (deperto === null && v.deperto !== null)) return null
  const { acordo, fila } = v
  return {
    ...(frase(v.ficha) ? { ficha: v.ficha } : {}),
    bolsa: v.bolsa, animo, mochila, leva, entrega, conta, pagando: v.pagando, negocio, gente, com, barrado, conversado, bilhetes, recompra, deperto,
    acordo: isRecord(acordo) && (acordo.lado === 'compra' || acordo.lado === 'venda') && moeda(acordo.valor) ? { lado: acordo.lado, valor: acordo.valor } : null,
    fila: isRecord(fila) && typeof fila.minhaVez === 'boolean' ? { minhaVez: fila.minhaVez, atendida: frase(fila.atendida) ? fila.atendida : null } : null,
    ...lerDoLivro(v),
  }
}

export function parseLojaHostMessage(value: Record<string, unknown>): LojaHostMessage | null {
  if (!id(value.pinId)) return null
  const { pinId } = value
  const pedido = id(value.pedido) ? { pedido: value.pedido } : {}
  switch (value.type) {
    case 'loja.vitrine': {
      const vitrine = lerVitrine(value.vitrine)
      return vitrine === null ? null : { type: 'loja.vitrine', pinId, vitrine }
    }
    case 'loja.mesa': {
      const mesa = lerMesa(value.mesa)
      return mesa === null ? null : { type: 'loja.mesa', pinId, mesa, ...pedido }
    }
    case 'loja.selo':
      return saldo(value.saldo) && moeda(value.poupou) && moeda(value.levou) && moeda(value.vendeu) ? { type: 'loja.selo', pinId, saldo: value.saldo, poupou: value.poupou, levou: value.levou, vendeu: value.vendeu, ...pedido } : null
    case 'loja.fechou': {
      const motivo = MOTIVOS_DE_SAIR.find((m) => m === value.motivo)
      return motivo === undefined ? null : { type: 'loja.fechou', pinId, motivo }
    }
    case 'loja.leilao': {
      const leilao = value.leilao === null ? null : lerLeilao(value.leilao)
      return leilao === null && value.leilao !== null ? null : { type: 'loja.leilao', pinId, leilao }
    }
    case 'loja.nao':
      return frase(value.texto) ? { type: 'loja.nao', pinId, texto: value.texto, ...pedido, ...lerFichaRecusada(value) } : null
    default:
      return null
  }
}
