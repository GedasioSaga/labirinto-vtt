/**
 * A CAMPANHA NA REDE (22/12/2026, itens 42 a 44): a página de PDF mostrada, as mesas de cartas e a data, do mestre à jogadora,
 * e o pedido de carta dela. Tudo já recortado para ela no mestre. Nunca vai: o nome do arquivo do PDF, o número da página
 * nem o total; a ordem do monte, a mão dos outros nem a do mestre; a agenda. Carta fechada leva só o `n` e `carta: null`.
 *
 * O prefixo `campanha.` é pego na ponte ANTES do `parsePlayerMessage` (como o `som.`), e não entra na `PlayerMessage`.
 */
import { TITULO_DO_DOCUMENTO_MAX } from '../../documentos/tipos'
import { lerFigura, NOME_DO_BARALHO_MAX, TETO_DE_CARTAS_NO_TOTAL, TETO_DE_MAOS, TETO_DE_MESAS_DE_CARTAS, VERSO_PADRAO } from '../../lib/cartas/leitor'
import type { FiguraDaCarta, RegrasDasCartas } from '../../lib/cartas/tipos'
import { lerCorDoAmbiente } from '../../lib/corDoAmbiente'
import { avisarCampoIgnorado } from '../../lib/fio/leitorTolerante'
import { ehTextoAte, isRecord } from '../../lib/fio/validar'
import { ehRefDeMidia } from '../../lib/midia'
import { NOME_NO_CALENDARIO_MAX, TETO_DE_LUAS } from '../../regras/calendario/leitor'
import { isRoomName } from '../protocolo/leitoresDosRecados'

/** Quantas cartas uma compra tira de uma vez. */
export const COMPRA_MAX = 10

// Jogador -> mestre

export type AcaoDaJogadora =
  | { tipo: 'comprar'; /** 1 a 10. */ quantas: number }
  | { tipo: 'jogar'; n: string; aberta: boolean }
  | { tipo: 'descartar'; n: string }
  | { tipo: 'passar'; n: string; /** O `ref` de `outros`, nunca um `playerId`. */ para: string }
  /** Pegar de volta ou virar só a que ELA pôs na mesa. */
  | { tipo: 'recolher'; n: string }
  | { tipo: 'virar'; n: string }

export interface CampanhaPlayerMessage {
  type: 'campanha.cartas.pedir'
  pedido: number
  mesaId: string
  acao: AcaoDaJogadora
}

// Mestre -> jogador

export type MotivoDaRecusaDeCartas = 'mesa-fechada' | 'nao-pode' | 'monte-vazio' | 'mao-cheia' | 'carta-sumiu'

export interface CartaNoFio {
  n: string
  nome: string
  figura: FiguraDaCarta
}

export interface MesaDeCartasNoFio {
  id: string
  nome: string
  verso: string
  noMonte: number
  minhaMao: CartaNoFio[]
  /** `ref` = o endereço para passar uma carta, nunca o `playerId`. `quantas` só com a regra `mostraQuantas`. */
  outros: { ref: string; nome: string; quantas?: number }[]
  mesa: { n: string; de: string | null; minha: boolean; carta: CartaNoFio | null }[]
  descarte: { quantas: number; topo: CartaNoFio | null }
  pode: Pick<RegrasDasCartas, 'jogadorCompra' | 'jogadorJoga' | 'jogadorDescarta' | 'jogadorPassa'>
}

export interface DataNoFio {
  texto: string
  estacao: string | null
  hora: string | null
  luas: { nome: string; fase: string; cor: string }[]
}

export type CampanhaHostMessage =
  /** Uma página de PDF mostrada a ela. `imagem` = `midia:<id>`. */
  | { type: 'campanha.pagina'; id: string; titulo: string; imagem: string }
  /** O mestre recolheu (ou trocou de aventura). */
  | { type: 'campanha.pagina.recolhida'; id: string }
  /** Todas as mesas de cartas abertas, já recortadas para ela; lista vazia = nenhuma. */
  | { type: 'campanha.cartas'; mesas: MesaDeCartasNoFio[] }
  | { type: 'campanha.cartas.recusa'; pedido: number; motivo: MotivoDaRecusaDeCartas }
  /** Texto pronto. `null` = o mestre não mostra a data. */
  | { type: 'campanha.data'; data: DataNoFio | null }

const FORMA_DO_ID = /^[A-Za-z0-9_-]{1,64}$/
const MOTIVOS: readonly MotivoDaRecusaDeCartas[] = ['mesa-fechada', 'nao-pode', 'monte-vazio', 'mao-cheia', 'carta-sumiu']
const TEXTO_DA_DATA_MAX = 160
const HORA_DA_DATA_MAX = 16
const ROTA = 'campanha'

const ehId = (valor: unknown): valor is string => typeof valor === 'string' && FORMA_DO_ID.test(valor)
const ehInteiro = (valor: unknown, minimo: number, maximo: number): valor is number => typeof valor === 'number' && Number.isInteger(valor) && valor >= minimo && valor <= maximo
const lista = (valor: unknown): readonly unknown[] => (Array.isArray(valor) ? valor : [])

function lerCarta(valor: unknown): CartaNoFio | null {
  if (!isRecord(valor) || !ehId(valor.n) || !ehTextoAte(valor.nome, 0, NOME_DO_BARALHO_MAX)) return null
  const figura = lerFigura(valor.figura)
  return figura === null ? null : { n: valor.n, nome: valor.nome, figura }
}

/** Os itens que se leem, até o teto; o torto sai com aviso. */
function lerItens<T>(valor: unknown, campo: string, teto: number, ler: (item: unknown) => T | null): T[] {
  const lidos: T[] = []
  for (const bruto of lista(valor).slice(0, teto)) {
    const lido = ler(bruto)
    if (lido === null) avisarCampoIgnorado(ROTA, campo)
    else lidos.push(lido)
  }
  return lidos
}

function lerOutro(valor: unknown): MesaDeCartasNoFio['outros'][number] | null {
  if (!isRecord(valor) || !ehId(valor.ref) || !isRoomName(valor.nome)) return null
  return { ref: valor.ref, nome: valor.nome, ...(ehInteiro(valor.quantas, 0, TETO_DE_CARTAS_NO_TOTAL) ? { quantas: valor.quantas } : {}) }
}

function lerCartaNaMesa(valor: unknown): MesaDeCartasNoFio['mesa'][number] | null {
  if (!isRecord(valor) || !ehId(valor.n)) return null
  // A carta que não se lê fica fechada: a casa dela na mesa continua lá.
  return { n: valor.n, de: isRoomName(valor.de) ? valor.de : null, minha: valor.minha === true, carta: lerCarta(valor.carta) }
}

function lerMesa(valor: unknown): MesaDeCartasNoFio | null {
  if (!isRecord(valor) || !ehId(valor.id) || !ehTextoAte(valor.nome, 0, NOME_DO_BARALHO_MAX) || !ehInteiro(valor.noMonte, 0, TETO_DE_CARTAS_NO_TOTAL)) return null
  const descarte = isRecord(valor.descarte) ? valor.descarte : {}
  const pode = isRecord(valor.pode) ? valor.pode : {}
  return {
    id: valor.id,
    nome: valor.nome,
    verso: ehRefDeMidia(valor.verso) ? valor.verso : (lerCorDoAmbiente(valor.verso) ?? VERSO_PADRAO),
    noMonte: valor.noMonte,
    minhaMao: lerItens(valor.minhaMao, 'minhaMao[]', TETO_DE_CARTAS_NO_TOTAL, lerCarta),
    outros: lerItens(valor.outros, 'outros[]', TETO_DE_MAOS, lerOutro),
    mesa: lerItens(valor.mesa, 'mesa[]', TETO_DE_CARTAS_NO_TOTAL, lerCartaNaMesa),
    descarte: { quantas: ehInteiro(descarte.quantas, 0, TETO_DE_CARTAS_NO_TOTAL) ? descarte.quantas : 0, topo: lerCarta(descarte.topo) },
    // Sem o `true` escrito o botão não aparece: o mestre recusaria o pedido de qualquer jeito.
    pode: { jogadorCompra: pode.jogadorCompra === true, jogadorJoga: pode.jogadorJoga === true, jogadorDescarta: pode.jogadorDescarta === true, jogadorPassa: pode.jogadorPassa === true },
  }
}

function lerLua(valor: unknown): DataNoFio['luas'][number] | null {
  if (!isRecord(valor) || !ehTextoAte(valor.nome, 1, NOME_NO_CALENDARIO_MAX) || !ehTextoAte(valor.fase, 1, NOME_NO_CALENDARIO_MAX)) return null
  const cor = lerCorDoAmbiente(valor.cor)
  return cor === undefined ? null : { nome: valor.nome, fase: valor.fase, cor }
}

function lerData(valor: unknown): DataNoFio | null {
  if (!isRecord(valor) || !ehTextoAte(valor.texto, 1, TEXTO_DA_DATA_MAX)) return null
  return {
    texto: valor.texto,
    estacao: ehTextoAte(valor.estacao, 1, NOME_NO_CALENDARIO_MAX) ? valor.estacao : null,
    hora: ehTextoAte(valor.hora, 1, HORA_DA_DATA_MAX) ? valor.hora : null,
    luas: lerItens(valor.luas, 'luas[]', TETO_DE_LUAS, lerLua),
  }
}

/** O que a página aceita. Carta, mesa ou lua torta sai sozinha; `type` desconhecido, ou obrigatório torto, é `null`. */
export function parseCampanhaHostMessage(valor: unknown): CampanhaHostMessage | null {
  if (!isRecord(valor)) return null
  switch (valor.type) {
    case 'campanha.pagina':
      if (!ehId(valor.id) || !ehTextoAte(valor.titulo, 0, TITULO_DO_DOCUMENTO_MAX) || !ehRefDeMidia(valor.imagem)) return null
      return { type: 'campanha.pagina', id: valor.id, titulo: valor.titulo, imagem: valor.imagem }
    case 'campanha.pagina.recolhida':
      return ehId(valor.id) ? { type: 'campanha.pagina.recolhida', id: valor.id } : null
    case 'campanha.cartas':
      return Array.isArray(valor.mesas) ? { type: 'campanha.cartas', mesas: lerItens(valor.mesas, 'mesas[]', TETO_DE_MESAS_DE_CARTAS, lerMesa) } : null
    case 'campanha.cartas.recusa': {
      if (!ehInteiro(valor.pedido, 0, Number.MAX_SAFE_INTEGER)) return null
      // Motivo que esta página não conhece (mestre mais novo) vira a recusa comum: o pedido não fica no ar.
      return { type: 'campanha.cartas.recusa', pedido: valor.pedido, motivo: MOTIVOS.find((motivo) => motivo === valor.motivo) ?? 'nao-pode' }
    }
    case 'campanha.data': {
      if (valor.data === null) return { type: 'campanha.data', data: null }
      const data = lerData(valor.data)
      return data === null ? null : { type: 'campanha.data', data }
    }
    default:
      return null
  }
}

function lerAcao(valor: unknown): AcaoDaJogadora | null {
  if (!isRecord(valor)) return null
  if (valor.tipo === 'comprar') return ehInteiro(valor.quantas, 1, COMPRA_MAX) ? { tipo: 'comprar', quantas: valor.quantas } : null
  const { n } = valor
  if (!ehId(n)) return null
  switch (valor.tipo) {
    case 'jogar':
      return typeof valor.aberta === 'boolean' ? { tipo: 'jogar', n, aberta: valor.aberta } : null
    case 'passar':
      return ehId(valor.para) ? { tipo: 'passar', n, para: valor.para } : null
    case 'descartar':
    case 'recolher':
    case 'virar':
      return { tipo: valor.tipo, n }
    default:
      return null
  }
}

/** O pedido dela, hostil: qualquer campo torto recusa tudo. */
export function parseCampanhaPlayerMessage(valor: unknown): CampanhaPlayerMessage | null {
  if (!isRecord(valor) || valor.type !== 'campanha.cartas.pedir') return null
  const acao = lerAcao(valor.acao)
  if (!ehInteiro(valor.pedido, 0, Number.MAX_SAFE_INTEGER) || !ehId(valor.mesaId) || acao === null) return null
  return { type: 'campanha.cartas.pedir', pedido: valor.pedido, mesaId: valor.mesaId, acao }
}
