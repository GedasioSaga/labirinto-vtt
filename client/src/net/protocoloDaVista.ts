/**
 * A VISTA DO JOGADOR (ideias 3, 4 e 5): o fio do mestre à página, já cortado por jogadora
 * (`net/vistaDoPredioNoHost.ts`). Sai só quando muda. Nunca leva: o nome do prédio, o nome de verdade de um andar
 * (com "Sem número" o nome com dígito vai vazio), andar secreto que ela não achou, a imagem do mestre inteira (só os
 * pedaços dos andares que ela conhece, montados pelo mestre) nem quem está no andar de baixo na "Imagem parada".
 * Jogador antigo ignora o tipo.
 */
import type { AlturaDoPiso, FundoDaAbertura, Periodo, RegionPoint } from '../types/map'
import { COR_DO_FUNDO, VIDA_MAX, VIDA_MIN } from '../regras/fundoDaCena'
import { ehNumeroFinito, isRecord } from '../lib/fio/validar'

/** Teto do que a página aceita: 20 andares, as 16 aberturas do mapa mais as que ela lembra, e as formas de cada uma. */
const ANDARES_MAX = 20
const ABERTURAS_MAX = 64
const FORMAS_MAX = 200
const PONTOS_MAX = 64
const IMAGEM_MAX = 9 * 1024 * 1024

export interface PedacoNoFio {
  /** O que ela lê ('' com "Sem número"). */
  readonly nome: string
  readonly d0: number
  readonly d1: number
  readonly aqui?: true
}

/** RETRATO DO PRÉDIO: a imagem montada pelo mestre (só os andares que ela conhece) e onde cai cada pedaço. */
export interface RetratoNoFio {
  readonly imagem: string
  readonly andares: readonly PedacoNoFio[]
  readonly fumacas: ReadonlyArray<{ readonly d0: number; readonly d1: number }>
}

/** O FUNDO DA CENA: qual é, a cor e a hora escolhidas (ausentes = as de fábrica) e o efeito da altura. */
export interface ForaNoFio {
  readonly paisagem: string
  readonly cor?: string
  readonly hora?: Periodo
  readonly tamanho: number
  readonly desfoque: number
  readonly escuro: number
  readonly mexe: number
  readonly beirada: boolean
  /** "O fundo se mexe", de 10 a 100. Ausente = parado. */
  readonly vida?: number
  /** FUNDO NO LUGAR DO ESCURO: o que ela não vê nem lembra mostra o fundo, por igual. Ausente = o preto. */
  readonly noEscuro?: true
}

/** O andar de baixo já levado para a tela de cima (px do mapa dela), só o que cai na abertura. */
export interface BaixoNoFio {
  readonly pontos: readonly RegionPoint[]
  readonly fundo: FundoDaAbertura
  readonly altura: AlturaDoPiso
  /** Ela alcança a abertura ("Só na beira": encostada). Sem alcançar, só o fundo escuro, ou o que ela lembra (`lembrada`). */
  readonly alcanca: boolean
  /** À vista, mas longe da beira: é a última vista que ela teve dali, apagada. A que está na névoa vai sem a marca. */
  readonly lembrada?: true
  readonly salas?: ReadonlyArray<{ readonly pontos: readonly RegionPoint[]; readonly cor: string }>
  readonly paredes?: ReadonlyArray<readonly [number, number, number, number]>
  /** Só no "Ao vivo": quem anda lá embaixo e cai na abertura. */
  readonly fichas?: ReadonlyArray<{ readonly x: number; readonly y: number; readonly r: number; readonly cor: string; readonly letra: string }>
}

export interface VistaDoPredioHostMessage {
  readonly type: 'vista.predio'
  readonly retrato?: RetratoNoFio
  readonly fora?: ForaNoFio
  readonly baixo?: readonly BaixoNoFio[]
}

const ehTexto = (v: unknown, max: number): v is string => typeof v === 'string' && v.length <= max
const ehFracao = (v: unknown): v is number => ehNumeroFinito(v) && v >= -0.01 && v <= 1.01
const ehAltura = (v: unknown): v is AlturaDoPiso => v === 'baixa' || v === 'media' || v === 'alta'
const ehFundo = (v: unknown): v is FundoDaAbertura => v === 'nada' || v === 'brasa' || v === 'verde' || v === 'andar'
const ehCor = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(v)

function lerPontos(v: unknown): RegionPoint[] | null {
  if (!Array.isArray(v) || v.length > PONTOS_MAX) return null
  const pontos: RegionPoint[] = []
  for (const p of v) {
    if (!isRecord(p) || !ehNumeroFinito(p.x) || !ehNumeroFinito(p.y)) return null
    pontos.push({ x: p.x, y: p.y })
  }
  return pontos
}

function lerRetratoNoFio(v: unknown): RetratoNoFio | null {
  if (!isRecord(v) || !ehTexto(v.imagem, IMAGEM_MAX) || !v.imagem.startsWith('data:image/') || !Array.isArray(v.andares) || !Array.isArray(v.fumacas)) return null
  const andares: PedacoNoFio[] = []
  for (const a of v.andares.slice(0, ANDARES_MAX)) {
    if (!isRecord(a) || !ehTexto(a.nome, 4) || !ehFracao(a.d0) || !ehFracao(a.d1)) return null
    andares.push({ nome: a.nome, d0: a.d0, d1: a.d1, ...(a.aqui === true ? { aqui: true as const } : {}) })
  }
  const fumacas: { d0: number; d1: number }[] = []
  for (const f of v.fumacas.slice(0, ANDARES_MAX)) {
    if (!isRecord(f) || !ehFracao(f.d0) || !ehFracao(f.d1)) return null
    fumacas.push({ d0: f.d0, d1: f.d1 })
  }
  return { imagem: v.imagem, andares, fumacas }
}

function lerForaNoFio(v: unknown): ForaNoFio | null {
  if (!isRecord(v) || !ehTexto(v.paisagem, IMAGEM_MAX)) return null
  const { tamanho, desfoque, escuro, mexe } = v
  if (!ehNumeroFinito(tamanho) || !ehNumeroFinito(desfoque) || !ehNumeroFinito(escuro) || !ehNumeroFinito(mexe)) return null
  const cor = typeof v.cor === 'string' && COR_DO_FUNDO.test(v.cor) ? v.cor : undefined
  const hora = v.hora === 'dia' || v.hora === 'tarde' || v.hora === 'noite' ? v.hora : undefined
  const vida = ehNumeroFinito(v.vida) && v.vida >= VIDA_MIN && v.vida <= VIDA_MAX ? v.vida : undefined
  return { paisagem: v.paisagem, ...(cor === undefined ? {} : { cor }), ...(hora === undefined ? {} : { hora }), tamanho, desfoque, escuro, mexe, beirada: v.beirada !== false, ...(vida === undefined ? {} : { vida }), ...(v.noEscuro === true ? { noEscuro: true as const } : {}) }
}

function lerBaixoNoFio(v: unknown): BaixoNoFio | null {
  if (!isRecord(v) || !ehFundo(v.fundo) || !ehAltura(v.altura)) return null
  const pontos = lerPontos(v.pontos)
  if (pontos === null || pontos.length < 3) return null
  const salas: { pontos: RegionPoint[]; cor: string }[] = []
  for (const s of Array.isArray(v.salas) ? v.salas.slice(0, FORMAS_MAX) : []) {
    const ps = isRecord(s) ? lerPontos(s.pontos) : null
    if (ps !== null && isRecord(s) && ehCor(s.cor)) salas.push({ pontos: ps, cor: s.cor })
  }
  const paredes: [number, number, number, number][] = []
  for (const p of Array.isArray(v.paredes) ? v.paredes.slice(0, FORMAS_MAX) : []) {
    if (Array.isArray(p) && p.length === 4 && p.every(ehNumeroFinito)) paredes.push([p[0], p[1], p[2], p[3]])
  }
  const fichas: { x: number; y: number; r: number; cor: string; letra: string }[] = []
  for (const f of Array.isArray(v.fichas) ? v.fichas.slice(0, FORMAS_MAX) : []) {
    if (isRecord(f) && ehNumeroFinito(f.x) && ehNumeroFinito(f.y) && ehNumeroFinito(f.r) && ehCor(f.cor) && ehTexto(f.letra, 2)) fichas.push({ x: f.x, y: f.y, r: f.r, cor: f.cor, letra: f.letra })
  }
  return {
    pontos,
    fundo: v.fundo,
    altura: v.altura,
    alcanca: v.alcanca === true,
    ...(v.lembrada === true ? { lembrada: true as const } : {}),
    ...(salas.length > 0 ? { salas } : {}),
    ...(paredes.length > 0 ? { paredes } : {}),
    ...(fichas.length > 0 ? { fichas } : {}),
  }
}

/** A leitura da página: campo torto sai só ele; tipo errado, `null`. */
export function parseVistaDoPredio(data: Record<string, unknown>): VistaDoPredioHostMessage | null {
  if (data.type !== 'vista.predio') return null
  const retrato = data.retrato === undefined ? null : lerRetratoNoFio(data.retrato)
  const fora = data.fora === undefined ? null : lerForaNoFio(data.fora)
  const baixo = Array.isArray(data.baixo) ? data.baixo.slice(0, ABERTURAS_MAX).map(lerBaixoNoFio).filter((b): b is BaixoNoFio => b !== null) : []
  return { type: 'vista.predio', ...(retrato === null ? {} : { retrato }), ...(fora === null ? {} : { fora }), ...(baixo.length > 0 ? { baixo } : {}) }
}
