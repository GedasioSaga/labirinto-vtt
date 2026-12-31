import type { ChaveDaRegra, LugarDaLoja, PrateleiraDaLoja } from '../../types/mapa/loja'
import type { ComparacaoDaCoisa } from './comparar'
import { completando } from './agir'
import { desenhoDaCategoria, type DesenhoDaCoisa } from './desenhoDaCategoria'
import { chaveDaEncomenda, chegou, encomendasDe } from './encomenda'
import { dividaDe, venceEm } from './livro'
import { atendida, casaDe, comQuemEsta, contaDela, disputada, faixaDela, liga, livres, mercadoria, naBandeja, podeVer, type MundoDaLoja, type NaMochila, type PessoaNaLoja } from './mundo'
import { animoDe, CONTA_ATE, type AnimoDaLoja, type Fala, type FimDaPechincha, type LadoDaPechincha } from './pechincha'
import { porQueNaoTesta } from './pericia'
import { contaDe, fatorDaPessoa, pagaPorUma, precoDaEtiqueta, soDePresente, totalDaCompra, totalDaVenda, type ContaDaBandeja } from './precos'

/**
 * O QUE CADA PESSOA RECEBE DA LOJA. É uma lista do que VAI, campo por campo: o que o mestre guarda (até onde a loja desce, o humor exato, o
 * jeito, a senha, o que está debaixo do balcão, a porcentagem da notícia, o estoque acima de 5) não tem por onde sair. O nome, o texto e a
 * imagem de cada coisa são os que ELA pode ler (`ComoElaLe`), nunca os do mestre.
 */

export interface CoisaNaVitrine {
  id: string
  nome: string
  desenho: DesenhoDaCoisa
  imagem?: string
  expor?: 'pe' | 'moldura'
  prateleira: string
  /** `null` = o mestre ainda confere: não se vende. */
  preco: number | null
  /** Quantas sobram fora das bandejas (a dela também), até `CONTA_ATE`; `CONTA_ATE + 1` = vários. */
  resta: number
  destaque?: true
  novidade?: true
  doBalcao?: true
}

/** A vitrine: igual enquanto ninguém mexe na loja, então só viaja quando muda. */
export interface VitrineParaEla {
  nome: string
  cenario: LugarDaLoja
  fundo?: string
  quem?: { nome?: string; imagem?: string }
  porPagina: number
  prateleiras: PrateleiraDaLoja[]
  itens: CoisaNaVitrine[]
  noticias: { nome: string; sobe: boolean }[]
  /** O que está ligado: botão de coisa desligada não aparece. */
  tem: ChaveNaTela[]
}

/** As regras que mudam a tela dela. "Eu respondo as ofertas" e as contas do mestre não estão aqui. */
export const CHAVES_NA_TELA = ['cena', 'pechincha', 'conversa', 'balanca', 'vender', 'troca', 'recompra', 'balcao', 'amizade', 'fiado', 'encomenda'] as const satisfies readonly ChaveDaRegra[]
export type ChaveNaTela = (typeof CHAVES_NA_TELA)[number]

export interface VagaNaLoja {
  v: string
  nome: string
  desenho: DesenhoDaCoisa
  imagem?: string
  qtd: number
  usa?: true
  /** Quanto a loja dá pela próxima; 0 = não compra. */
  paga: number
  /** A loja não compra, mas aceita de presente. */
  presente?: true
}

export interface LinhaDaBandeja {
  id: string
  nome: string
  desenho: DesenhoDaCoisa
  imagem?: string
  n: number
  valor: number
  combinada?: true
  /** Só vale de presente: com ela na bandeja a conta não fecha. */
  presente?: true
}

export interface NegocioParaEla {
  lado: LadoDaPechincha
  etiqueta: number
  pedido: number
  oferta: number | null
  paciencia: number | null
  pacienciaMax: number | null
  marcas: { de: 'ela' | 'loja'; valor: number }[]
  ultima: boolean
  fim: FimDaPechincha | null
  valor: number | null
  rodada: number
  usou: Fala[]
  quantas: number
  pensando: boolean
  defeito: string | null
  coisas: { nome: string; desenho: DesenhoDaCoisa; imagem?: string }[]
  /** A perícia que ela ainda pode testar nesta conversa. A dificuldade é do mestre. */
  testar?: string
}

/** Uma encomenda dela. `falta`: em quantos dias chega; 0 = já pode levar. */
export interface EncomendaParaEla {
  id: string
  texto: string
  estado: 'pedida' | 'proposta' | 'feita' | 'recusada'
  coisa?: { nome: string; desenho: DesenhoDaCoisa; imagem?: string }
  preco?: number
  sinal?: number
  falta?: number
}

/** O que só ela lê: a bandeja, a conta, a conversa e a coisa que está olhando. */
export interface MesaDela {
  /** O nome da ficha com que ela está na loja. O mestre de antes não o manda. */
  ficha?: string
  bolsa: number
  animo: AnimoDaLoja
  mochila: VagaNaLoja[]
  leva: LinhaDaBandeja[]
  entrega: LinhaDaBandeja[]
  conta: ContaDaBandeja
  /** Espera o mestre dizer se a venda vale. */
  pagando: boolean
  acordo: { lado: LadoDaPechincha; valor: number } | null
  negocio: NegocioParaEla | null
  fila: { atendida: string | null; minhaVez: boolean } | null
  gente: { nome: string; leva: string[] }[]
  /** As coisas que estão com outra pessoa, as que a loja não vende mais a ela hoje e as que já tiveram pechincha hoje. */
  com: { m: string; nome: string }[]
  barrado: string[]
  conversado: string[]
  bilhetes: { texto: string; vez: number }[]
  recompra: { r: string; nome: string; n: number; valor: number }[]
  deperto: CoisaDePerto | null
  /** Só a faixa em que ela está: nem os pontos, nem quanto falta para a outra. */
  amizade?: string
  /** O que ela deve, e em quantos dias vence; negativo = já venceu. */
  fiado?: { deve: number; vence: number }
  encomendas?: EncomendaParaEla[]
  /** As últimas que mais alguém também quer. Sem dizer quem. */
  disputada?: string[]
  /** Dá para disputar por lance, em vez de quem fechar antes. */
  porLance?: true
  /** A loja completa em coisas o que o caixa não alcança: a bandeja aceita as duas. */
  completa?: true
}

export interface CoisaDePerto {
  id: string
  daMochila?: true
  texto: string
  serve: string
  defeito?: string
  compara?: ComparacaoDaCoisa
}

/** O que ela pode ler: as mercadorias do recorte DELA (as que faltam não aparecem) e o nome das vagas dela. */
export interface LidaPorEla {
  nome: string
  imagem?: string
  descricao?: string
  efeitoResumo?: string
  /** Dela sai só o desenho (`desenhoDaCategoria`), e a do que ela não conhece já vem vazia. */
  categoria?: string
}

export interface ComoElaLe {
  /** O nome da loja, se ela o lê: o do pino no recorte dela. */
  nomeDaLoja: string
  mercadorias: ReadonlyMap<string, LidaPorEla>
  vagas: ReadonlyMap<string, LidaPorEla>
  /** O nome de quem está na loja; `null` = ela não vê essa ficha, e lê "alguém". */
  nomeDe: (quem: string) => string | null
  compara: (id: string, daMochila: boolean) => ComparacaoDaCoisa | undefined
}

const ALGUEM = 'Alguém'
const BILHETES_NA_TELA = 14

const cara = ({ nome, imagem, categoria }: LidaPorEla): { nome: string; desenho: DesenhoDaCoisa; imagem?: string } => ({ nome, desenho: desenhoDaCategoria(categoria), ...comImagem(imagem) })
const comPresente = (mundo: MundoDaLoja, quem: string, v: NaMochila): { presente?: true } => (soDePresente(mundo, quem, v) ? { presente: true } : {})
const comImagem = (imagem: string | undefined): { imagem?: string } => (imagem === undefined ? {} : { imagem })

function vistas(mundo: MundoDaLoja, quem: string, le: ComoElaLe): MundoDaLoja['loja']['estoque'] {
  return mundo.loja.estoque.filter((m) => podeVer(mundo, quem, m) && le.mercadorias.has(m.id))
}

export function vitrineDe(mundo: MundoDaLoja, quem: string, le: ComoElaLe): VitrineParaEla {
  const { loja } = mundo
  const visiveis = vistas(mundo, quem, le)
  const fator = fatorDaPessoa(mundo, quem)
  // Prateleira em que tudo está escondido não aparece: o nome dela já contaria o que há embaixo do balcão.
  const comCoisa = new Set(visiveis.map((m) => m.prateleira))
  return {
    nome: le.nomeDaLoja,
    cenario: loja.cenario,
    ...(loja.fundo === undefined ? {} : { fundo: loja.fundo }),
    ...(loja.quem === undefined ? {} : { quem: { ...(loja.quem.nome === undefined ? {} : { nome: loja.quem.nome }), ...comImagem(loja.quem.imagem) } }),
    porPagina: loja.porPagina,
    prateleiras: loja.prateleiras.filter((s) => comCoisa.has(s.id)).map(({ id, nome }) => ({ id, nome })),
    itens: visiveis.flatMap((m) => {
      const lida = le.mercadorias.get(m.id)
      if (lida === undefined) return []
      // O que está na bandeja, dela ou de outra, saiu da prateleira: a última deixa o lugar vazio.
      const resta = Math.min(Math.max(0, livres(mundo, m, quem)), CONTA_ATE + 1)
      return [{
        id: m.id, ...cara(lida), ...(m.expor === undefined ? {} : { expor: m.expor }), prateleira: m.prateleira,
        preco: m.preco === null ? null : precoDaEtiqueta(mundo, m, m.qtd, fator), resta,
        ...(m.destaque ? { destaque: true as const } : {}), ...(m.novidade && liga(mundo, 'novidade') ? { novidade: true as const } : {}), ...(m.escondida ? { doBalcao: true as const } : {}),
      }]
    }),
    noticias: liga(mundo, 'eventos') ? loja.noticias.filter((e) => e.ligada === true).map((e) => ({ nome: e.nome, sobe: e.pct > 0 })) : [],
    tem: CHAVES_NA_TELA.filter((chave) => liga(mundo, chave)),
  }
}

function negocioDe(mundo: MundoDaLoja, quem: string, p: PessoaNaLoja, le: ComoElaLe): NegocioParaEla | null {
  const n = p.negocio
  if (n === null) return null
  const defeito = n.defeito === null ? undefined : mercadoria(mundo, n.defeito)?.coisa.defeito
  return {
    lado: n.lado, etiqueta: n.etiqueta, pedido: n.pedido, oferta: p.esperando?.valor ?? n.oferta, paciencia: n.paciencia, pacienciaMax: n.pacienciaMax, marcas: n.marcas.map(({ de, valor }) => ({ de, valor })),
    ultima: n.ultima, fim: n.fim, valor: n.valor, rodada: n.rodada, usou: (['elogio', 'defeito', 'lote', 'blefe'] as const).filter((fala) => (n.usou[fala] ?? 0) > 0), quantas: n.quantas, pensando: p.esperando !== null, defeito: defeito ?? null,
    coisas: Object.keys(n.itens).flatMap((id) => (n.lado === 'compra' ? daVitrine(id, le) : daMochila(id, le))),
    ...(porQueNaoTesta(mundo, quem) === null ? { testar: casaDe(mundo).pericia.nome } : {}),
  }
}

/** O caderno dela nesta loja: a faixa, a dívida, as encomendas e a disputa. Regra desligada não deixa a chave. */
function doLivro(mundo: MundoDaLoja, quem: string, visiveis: MundoDaLoja['loja']['estoque'], le: ComoElaLe): Pick<MesaDela, 'amizade' | 'fiado' | 'encomendas' | 'disputada' | 'porLance' | 'completa'> {
  const conta = contaDela(mundo, quem)
  const vence = venceEm(conta)
  const faixa = faixaDela(mundo, quem)
  const disputadas = visiveis.filter((m) => disputada(mundo, quem, m)).map((m) => m.id)
  return {
    ...(faixa === null ? {} : { amizade: faixa.nome }),
    // A regra desligada não apaga a dívida: ela continua podendo pagar.
    ...(vence === null ? {} : { fiado: { deve: dividaDe(conta), vence: vence - mundo.dia } }),
    ...(liga(mundo, 'encomenda') || encomendasDe(mundo, conta.de).length > 0 ? { encomendas: encomendasDe(mundo, conta.de).map((e) => encomendaDela(e, mundo.dia, le)) } : {}),
    ...(disputadas.length === 0 ? {} : { disputada: disputadas, ...(casaDe(mundo).disputa.modo === 'lance' ? { porLance: true as const } : {}) }),
    ...(completando(mundo, quem) ? { completa: true as const } : {}),
  }
}

function encomendaDela(e: ReturnType<typeof encomendasDe>[number], dia: number, le: ComoElaLe): EncomendaParaEla {
  const lida = le.mercadorias.get(chaveDaEncomenda(e.id))
  return {
    id: e.id, texto: e.texto, estado: e.estado, ...(lida === undefined ? {} : { coisa: cara(lida) }), ...(e.preco === undefined ? {} : { preco: e.preco }), ...(e.sinal === undefined ? {} : { sinal: e.sinal }),
    ...(e.estado === 'proposta' ? { falta: e.dias ?? 0 } : e.estado === 'feita' ? { falta: chegou(e, dia) ? 0 : (e.chega ?? dia) - dia } : {}),
  }
}

const daVitrine = (id: string, le: ComoElaLe): ReturnType<typeof cara>[] => {
  const lida = le.mercadorias.get(id)
  return lida === undefined ? [] : [cara(lida)]
}

const daMochila = (id: string, le: ComoElaLe): ReturnType<typeof cara>[] => {
  const lida = le.vagas.get(id)
  return lida === undefined ? [] : [cara(lida)]
}

function depertoDe(mundo: MundoDaLoja, quem: string, p: PessoaNaLoja, le: ComoElaLe): CoisaDePerto | null {
  if (p.olhando === null) return null
  const minha = 'v' in p.olhando
  const id = 'v' in p.olhando ? p.olhando.v : p.olhando.m
  const compara = le.compara(id, minha)
  if (minha) {
    const lida = le.vagas.get(id)
    return lida === undefined ? null : { id, daMochila: true, texto: lida.descricao ?? '', serve: lida.efeitoResumo ?? '', ...(compara === undefined ? {} : { compara }) }
  }
  const m = mercadoria(mundo, id)
  const lida = le.mercadorias.get(id)
  if (m === undefined || lida === undefined || !podeVer(mundo, quem, m)) return null
  return { id, texto: lida.descricao ?? '', serve: lida.efeitoResumo ?? '', ...(m.coisa.defeito === undefined ? {} : { defeito: m.coisa.defeito }), ...(compara === undefined ? {} : { compara }) }
}

/** `{i}` vira o nome que ela conhece; o da coisa que ela não vê mais some da frase. */
function textoDoBilhete(b: MundoDaLoja['bilhetes'][number], le: ComoElaLe): string {
  if (!b.texto.includes('{i}')) return b.texto
  const nome = b.coisa === undefined ? undefined : 'm' in b.coisa ? le.mercadorias.get(b.coisa.m)?.nome : le.vagas.get(b.coisa.v)?.nome
  return b.texto.replace('{i}', nome ?? 'Uma coisa')
}

export function mesaDe(mundo: MundoDaLoja, quem: string, le: ComoElaLe): MesaDela {
  const p = mundo.pessoas[quem]
  const n = p.negocio
  const nome = (outra: string): string => le.nomeDe(outra) ?? ALGUEM
  const visiveis = vistas(mundo, quem, le)
  const fator = fatorDaPessoa(mundo, quem)
  // Só o que ela ainda vê: a mercadoria que foi para debaixo do balcão não deixa nem o id.
  const doDia = (dias: Record<string, number>): string[] => Object.keys(dias).filter((id) => dias[id] === mundo.dia && (visiveis.some((m) => m.id === id) || le.vagas.has(id)))
  const primeira = mundo.fila[0]
  return {
    ficha: p.nome,
    bolsa: p.bolsa,
    animo: animoDe(n !== null && n.fim === null ? n.humor : mundo.loja.humor),
    mochila: p.mochila.flatMap((v) => {
      const lida = le.vagas.get(v.id)
      const entregue = p.bandeja.entrega.find((e) => e.v === v.id)?.n ?? 0
      return lida === undefined ? [] : [{ v: v.id, ...cara(lida), qtd: v.qtd, ...(v.usa ? { usa: true as const } : {}), paga: pagaPorUma(mundo, quem, v, entregue + 1).paga, ...comPresente(mundo, quem, v) }]
    }),
    leva: p.bandeja.leva.flatMap((l) => {
      const m = mercadoria(mundo, l.m)
      return m === undefined ? [] : daVitrine(l.m, le).map((coisa) => ({ id: l.m, ...coisa, n: l.n, valor: totalDaCompra(mundo, m, l.n, fator), ...(p.acordo?.lado === 'compra' && p.acordo.itens[l.m] !== undefined ? { combinada: true as const } : {}) }))
    }),
    entrega: p.bandeja.entrega.flatMap((e) => {
      const v = p.mochila.find((x) => x.id === e.v)
      return v === undefined ? [] : daMochila(e.v, le).map((coisa) => ({ id: e.v, ...coisa, n: e.n, valor: totalDaVenda(mundo, quem, v, e.n).paga, ...(p.acordo?.lado === 'venda' && p.acordo.itens[e.v] !== undefined ? { combinada: true as const } : {}), ...comPresente(mundo, quem, v) }))
    }),
    conta: contaDe(mundo, quem),
    pagando: p.pagando !== null,
    acordo: p.acordo === null ? null : { lado: p.acordo.lado, valor: p.acordo.valor },
    negocio: negocioDe(mundo, quem, p, le),
    fila: liga(mundo, 'fila') ? { atendida: primeira === undefined ? null : primeira === quem ? p.nome : nome(primeira), minhaVez: atendida(mundo, quem) } : null,
    gente: Object.entries(mundo.pessoas).filter(([k, x]) => k !== quem && x.dentro).map(([k, x]) => ({ nome: nome(k), leva: x.bandeja.leva.map((l) => l.m).filter((id) => visiveis.some((m) => m.id === id)) })),
    com: visiveis.flatMap((m) => {
      const outra = livres(mundo, m, quem) < 1 && naBandeja(p, m.id) === 0 ? comQuemEsta(mundo, quem, m) : null
      return outra === null ? [] : [{ m: m.id, nome: nome(outra) }]
    }),
    barrado: doDia(p.barrado),
    conversado: doDia(p.conversado),
    bilhetes: mundo.bilhetes.filter((b) => b.para === undefined || b.para === quem).slice(-BILHETES_NA_TELA).map((b) => ({ texto: textoDoBilhete(b, le), vez: b.vez })),
    recompra: liga(mundo, 'recompra') ? mundo.loja.recompra.filter((x) => x.quem === quem && x.dia === mundo.dia).flatMap((x) => daVitrine(x.m, le).map((coisa) => ({ r: x.id, nome: coisa.nome, n: x.n, valor: x.valor }))) : [],
    deperto: depertoDe(mundo, quem, p, le),
    ...doLivro(mundo, quem, visiveis, le),
  }
}
