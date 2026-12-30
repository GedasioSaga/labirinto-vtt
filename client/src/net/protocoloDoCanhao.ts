/**
 * CANHÃO QUE ATIRA (ideia 18): o fio do tiro, do mestre à página. Uma mensagem por tiro e por jogadora, já cortada pela
 * luz DELA (`net/canhaoNoHost.ts`): o canhão no escuro não manda a boca, a faixa sai só nos pedaços que ela vê e a queda
 * fora da luz nem viaja. O tremor vai como força e duração, sem ponto. Quem não vê NADA do tiro não recebe a mensagem dele:
 * na hora da queda chega só o `canhao.tremor`, sem dizer que canhão foi. Jogador antigo ignora o tipo.
 *
 * A JOGADORA USA (25/12/2026): ela pede para pegar, atirar e largar; o mestre confere tudo (`sessao/canhaoNaSessao.ts`)
 * e responde só a ela. Nenhuma resposta fala do alvo: atirar no escuro, no vazio ou em cima de um segredo lê igual.
 */
import { lerEfeitos, MODELOS_DO_CANHAO, type FormaDoTiro, type Ponto } from '../regras/canhao'
import type { CanhaoDoObjeto, ModeloDoCanhao } from '../types/mapa/objetos'
import { LADOS_DO_CASCO, type LadoDoCasco } from '../regras/veiculo/canhoesDeBordo'
import { ehNumeroFinito, ehTextoAte, isRecord } from '../lib/fio/validar'
import { lerFichaRecusada, type ComFichaRecusada } from './protocolo/fichaRecusada'

const FORMAS: readonly FormaDoTiro[] = ['reta', 'arco', 'leque', 'rajada', 'jato']
/** Teto do que a página aceita: 9 balas do órgão com folga, e a faixa em até 16 pedaços. */
const QUEDAS_MAX = 12
export const PEDACOS_MAX = 16
const ID_MAX = 64
/** Ninguém voa mais que isto, nem treme mais que isto (px, s). */
const VOO_MAX_S = 5
const TREMOR_MAX_PX = 24
const TREMOR_MAX_S = 3

export interface TiroDeCanhaoNoFio {
  readonly id: string
  readonly modelo: ModeloDoCanhao
  readonly forma: FormaDoTiro
  /** O voo até a queda, em s (a página anima a partir de quando recebeu). */
  readonly voo: number
  /** O raio da área da queda, em casas. */
  readonly area: number
  /** As quedas que caem na luz dela (pode ser nenhuma). */
  readonly quedas: readonly Ponto[]
  /** A boca do canhão, só se ela vê o canhão. */
  readonly origem?: Ponto
  /** A ponta do cano no desenho dela, só junto da `origem` e só quando a peça está em 3/4. Ausente = a `origem`. */
  readonly boca?: Ponto
  /**
   * Só junto da `origem`: até onde ela acompanha cada bala que cai fora da luz dela, na linha da mira. Nunca é a queda: a
   * página desenha a bala saindo e sumindo ali.
   */
  readonly saidas?: readonly Ponto[]
  /** O tiro é dela e nenhuma queda está à vista: na hora da queda (`voo`) ela lê que a bala caiu fora. */
  readonly foraDaVista?: true
  /** Corra: a tela mostra o círculo de onde cai. Ausente = o canhão é do grupo, ou nada do tiro está à vista. */
  readonly aviso?: true
  /** Os pedaços do caminho da bala do tiro que avisa que caem na luz dela. */
  readonly faixa?: ReadonlyArray<readonly [Ponto, Ponto]>
  /** O tremor que ela sente: força em px e duração em s. */
  readonly tremor?: { readonly px: number; readonly s: number }
  /** A força que o mestre deu ao som, ao aviso e à fumaça; só a que não é 1. */
  readonly efeitos?: CanhaoDoObjeto['efeitos']
}

/** Por que o mestre não deixou. O texto de cada um é `components/canhao/rotulosDoCanhao.ts` (`PORQUE_NAO`). */
export const RECUSAS_DO_CANHAO = [
  'indisponivel', 'soMestre', 'longe', 'trancado', 'emUso', 'pausa', 'congelada', 'longeDemais', 'pertoDemais', 'naoVira', 'recarga', 'municao',
  'naoESuaVez', 'foraDaBatalha', 'semAcao', 'semAgir',
] as const
export type RecusaDoCanhao = (typeof RECUSAS_DO_CANHAO)[number]
/** Por que o canhão se soltou da mão dela. */
export const PORQUES_DE_LARGAR = ['andou', 'cena', 'mestre', 'mudou', 'moveu', 'soMestre'] as const
export type PorqueLargou = (typeof PORQUES_DE_LARGAR)[number]
/** O que o mestre decidiu do tiro dela, na carta. */
export const DECISOES_DO_TIRO = ['valeu', 'naoVale', 'desfeito'] as const
/** Teto dos nomes no resultado, e das letras de cada um. */
const PEGOS_MAX = 40
const NOME_MAX = 200

/**
 * O resultado do tiro dela, só depois da decisão do mestre. `pegos`: os nomes que a tela dela mostrava na queda e ainda
 * mostra. Ninguém à vista foi pego = a mensagem não existe: não pegar nada e pegar um segredo leem igual.
 */
export interface ResultadoDoTiro {
  readonly decisao: (typeof DECISOES_DO_TIRO)[number]
  readonly pegos: readonly string[]
}

/** A bordo do dirigível de guerra ela pede um lado, e não uma peça (30/12/2026): qual canhão é, quem escolhe é o mestre. */
export const pedidoDoLado = (lado: LadoDoCasco): string => `bordo:${lado}`
export const ladoPedido = (propId: string): LadoDoCasco | null => LADOS_DO_CASCO.find((lado) => pedidoDoLado(lado) === propId) ?? null

/** Jogador -> mestre. A firmeza é a da mira dela agora, de 0 a 1; o mestre corta pelo relógio dele. */
export type CanhaoPlayerMessage =
  | { readonly type: 'canhao.pegar'; readonly propId: string }
  | { readonly type: 'canhao.atirar'; readonly propId: string; readonly x: number; readonly y: number; readonly firmeza: number }
  | { readonly type: 'canhao.largar' }

/** O canhão está na mão dela: o que a página precisa para rodar a mesma mira (`regras/canhao.ts`). Sem o dano. */
export interface CanhaoNaMaoNoFio {
  readonly peca: string
  readonly modelo: ModeloDoCanhao
  readonly alcance: number
  /** Quanto falta para este canhão atirar, em s (0 = pronto). A recarga é da peça: quem pega depois espera o que falta. */
  readonly esperaS?: number
  /** A munição que cada tiro gasta e quantas a ficha DELA tem. Ausente = o canhão não gasta. */
  readonly municao?: MunicaoNaMao
  /** A força do som, do coice e da vista que abre, do canhão na mão dela. Ausente = 1. */
  readonly som?: number
  readonly coice?: number
  readonly vista?: number
  /** O mestre desligou o "Para na parede": a mira dela passa reto. Ausente = a mira para na parede que ela conhece. */
  readonly atravessa?: true
  /** De quantas casas acima do chão ele atira, já somadas no `alcance`: a mira dela passa por cima dos muros. Ausente = do chão. */
  readonly altura?: number
}

/** O que sente quem não vê nada do tiro: a força em px, a duração em s e a força do som, só a que não é 1. */
export interface TremorNoFio {
  readonly px: number
  readonly s: number
  readonly som?: number
}

export interface MunicaoNaMao {
  readonly nome: string
  readonly tem: number
}

export type CanhaoHostMessage =
  | { readonly type: 'canhao.tiro'; readonly tiro: TiroDeCanhaoNoFio }
  | ({ readonly type: 'canhao.tremor' } & TremorNoFio)
  | ({ readonly type: 'canhao.naMao' } & CanhaoNaMaoNoFio)
  /** `faltaS`: quanto falta para atirar, só na recarga. */
  | ({ readonly type: 'canhao.nao'; readonly peca: string; readonly porque: RecusaDoCanhao; readonly faltaS?: number } & ComFichaRecusada)
  /** O tiro dela saiu. Igual para qualquer alvo. */
  | { readonly type: 'canhao.foi'; readonly peca: string; readonly esperaS: number; readonly ultimaQuedaS: number }
  | { readonly type: 'canhao.largou'; readonly peca: string; readonly porque: PorqueLargou }
  | ({ readonly type: 'canhao.resultado' } & ResultadoDoTiro)

const ehModelo = (v: unknown): v is ModeloDoCanhao => MODELOS_DO_CANHAO.some((m) => m === v)
const ehForma = (v: unknown): v is FormaDoTiro => FORMAS.some((f) => f === v)

function lerPonto(v: unknown): Ponto | null {
  return isRecord(v) && ehNumeroFinito(v.x) && ehNumeroFinito(v.y) ? { x: v.x, y: v.y } : null
}

/** O pedido dela, tudo ou nada: ponto ou firmeza que não é número, nada feito. */
export function parseCanhaoPlayerMessage(value: Record<string, unknown>): CanhaoPlayerMessage | null {
  if (value.type === 'canhao.largar') return { type: 'canhao.largar' }
  if (!ehTextoAte(value.propId, 1, ID_MAX)) return null
  if (value.type === 'canhao.pegar') return { type: 'canhao.pegar', propId: value.propId }
  if (value.type !== 'canhao.atirar' || !ehNumeroFinito(value.x) || !ehNumeroFinito(value.y) || !ehNumeroFinito(value.firmeza)) return null
  return { type: 'canhao.atirar', propId: value.propId, x: value.x, y: value.y, firmeza: value.firmeza }
}

/** Leitor tudo ou nada: forma torta, a página não mostra nada. */
export function parseCanhaoHostMessage(data: unknown): CanhaoHostMessage | null {
  if (!isRecord(data)) return null
  if (data.type === 'canhao.tiro') return lerTiro(data.tiro)
  if (data.type === 'canhao.tremor') {
    const tremor = lerTremor(data)
    const som = lerEfeitos({ som: data.som })?.som
    return tremor === null ? null : { type: 'canhao.tremor', ...tremor, ...(som === undefined ? {} : { som }) }
  }
  if (data.type === 'canhao.resultado') {
    const decisao = DECISOES_DO_TIRO.find((d) => d === data.decisao)
    if (decisao === undefined || !Array.isArray(data.pegos)) return null
    return { type: 'canhao.resultado', decisao, pegos: data.pegos.filter((nome) => ehTextoAte(nome, 1, NOME_MAX)).slice(0, PEGOS_MAX) }
  }
  if (!ehTextoAte(data.peca, 1, ID_MAX)) return null
  const peca = data.peca
  if (data.type === 'canhao.naMao') {
    if (!ehModelo(data.modelo) || !ehNumeroFinito(data.alcance) || data.alcance <= 0) return null
    const { som, coice, vista } = lerEfeitos({ som: data.som, coice: data.coice, vista: data.vista }) ?? {}
    const esperaS = ehNumeroFinito(data.esperaS) && data.esperaS >= 0 ? { esperaS: data.esperaS } : {}
    return { type: 'canhao.naMao', peca, modelo: data.modelo, alcance: data.alcance, ...esperaS, ...lerMunicao(data.municao), ...(som === undefined ? {} : { som }), ...(coice === undefined ? {} : { coice }), ...(vista === undefined ? {} : { vista }), ...(data.atravessa === true ? { atravessa: true } : {}), ...(ehNumeroFinito(data.altura) && data.altura > 0 ? { altura: data.altura } : {}) }
  }
  if (data.type === 'canhao.foi') {
    return ehNumeroFinito(data.esperaS) && data.esperaS >= 0 && ehNumeroFinito(data.ultimaQuedaS) && data.ultimaQuedaS >= 0
      ? { type: 'canhao.foi', peca, esperaS: data.esperaS, ultimaQuedaS: data.ultimaQuedaS }
      : null
  }
  if (data.type === 'canhao.nao') {
    const porque = RECUSAS_DO_CANHAO.find((r) => r === data.porque)
    return porque === undefined ? null : { type: 'canhao.nao', peca, porque, ...(ehNumeroFinito(data.faltaS) && data.faltaS > 0 ? { faltaS: data.faltaS } : {}), ...lerFichaRecusada(data) }
  }
  if (data.type === 'canhao.largou') {
    const porque = PORQUES_DE_LARGAR.find((p) => p === data.porque)
    return porque === undefined ? null : { type: 'canhao.largou', peca, porque }
  }
  return null
}

function lerMunicao(m: unknown): Pick<CanhaoNaMaoNoFio, 'municao'> {
  return isRecord(m) && ehTextoAte(m.nome, 1, NOME_MAX) && ehNumeroFinito(m.tem) && m.tem >= 0 ? { municao: { nome: m.nome, tem: m.tem } } : {}
}

function lerTremor(t: unknown): { px: number; s: number } | null {
  if (!isRecord(t) || !ehNumeroFinito(t.px) || !ehNumeroFinito(t.s)) return null
  return { px: Math.min(Math.max(t.px, 0), TREMOR_MAX_PX), s: Math.min(Math.max(t.s, 0), TREMOR_MAX_S) }
}

/** Os pontos de uma lista do tiro, tudo ou nada. */
function lerPontos(v: unknown): Ponto[] | null {
  if (!Array.isArray(v) || v.length > QUEDAS_MAX) return null
  const pontos = v.map(lerPonto).filter((p) => p !== null)
  return pontos.length === v.length ? pontos : null
}

function lerTiro(t: unknown): CanhaoHostMessage | null {
  if (!isRecord(t) || !ehTextoAte(t.id, 1, ID_MAX) || !ehModelo(t.modelo) || !ehForma(t.forma)) return null
  if (!ehNumeroFinito(t.voo) || t.voo < 0 || t.voo > VOO_MAX_S || !ehNumeroFinito(t.area) || t.area < 0) return null
  const quedas = lerPontos(t.quedas)
  if (quedas === null) return null
  const tiro: { -readonly [K in keyof TiroDeCanhaoNoFio]: TiroDeCanhaoNoFio[K] } = { id: t.id, modelo: t.modelo, forma: t.forma, voo: t.voo, area: t.area, quedas }
  if (t.origem !== undefined) {
    const origem = lerPonto(t.origem)
    if (origem === null) return null
    tiro.origem = origem
    const boca = t.boca === undefined ? undefined : lerPonto(t.boca)
    if (boca === null) return null
    if (boca !== undefined) tiro.boca = boca
    const saidas = t.saidas === undefined ? undefined : lerPontos(t.saidas)
    if (saidas === null) return null
    if (saidas !== undefined) tiro.saidas = saidas
  }
  if (t.foraDaVista === true) tiro.foraDaVista = true
  if (t.aviso === true) tiro.aviso = true
  if (t.faixa !== undefined) {
    if (!Array.isArray(t.faixa) || t.faixa.length > PEDACOS_MAX) return null
    const faixa: Array<readonly [Ponto, Ponto]> = []
    for (const pedaco of t.faixa) {
      const a = Array.isArray(pedaco) ? lerPonto(pedaco[0]) : null
      const b = Array.isArray(pedaco) ? lerPonto(pedaco[1]) : null
      if (a === null || b === null) return null
      faixa.push([a, b])
    }
    tiro.faixa = faixa
  }
  if (t.tremor !== undefined) {
    const tremor = lerTremor(t.tremor)
    if (tremor === null) return null
    tiro.tremor = tremor
  }
  const efeitos = lerEfeitos(t.efeitos)
  if (efeitos !== undefined) tiro.efeitos = efeitos
  return { type: 'canhao.tiro', tiro }
}
