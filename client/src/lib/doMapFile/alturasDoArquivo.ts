/** A leitura tolerante do RELEVO (`types/mapa/relevo.ts`) do `map.json`: a forma torta sai, e o resto do andar fica. */
import { lerMancha } from '../../regras/relevo/celulas'
import { ANDARES_MAX, BEIRAS, CARA_PADRAO, ESTREITA, FUNDO, FUNDO_DO_PENHASCO, LARGA, MATERIAIS, MONTANHA_PADRAO, RAIO_DA_MONTANHA, TETO } from '../../regras/relevo/medidas'
import type { MapData, Token } from '../../types/map'
import type { AlturasDoPiso, CaraDoRelevo, FaixaDaMuralha, FormaDoRelevo, ManchaDeCelulas, MaterialDoRelevo, PatamarDoRelevo, PontoDoRelevo } from '../../types/mapa/relevo'
import { isRecord } from '../fio/validar'
import { pisoLido } from '../pisoDaEntidade'
import { lerVulcao } from './vulcaoDoArquivo'

const TETO_DE_FORMAS = 4000
const TETO_DE_PATAMARES = 12_000
const TETO_DE_ANDARES = 60
const TETO_DE_PONTOS = 2000
/** O rio mais fino e o mais largo, em quadrados: a casa do mapa pode ter mudado de tamanho depois que o relevo nasceu. */
const LARGURA_DO_LEITO = [0.25, 24] as const
const COR = /^#[0-9a-f]{6}$/i

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const dentroDe = (v: unknown, min: number, max: number, padrao: number): number => (numero(v) ? Math.min(max, Math.max(min, v)) : padrao)
const fracao = (v: unknown, padrao: number): number => dentroDe(v, 0, 1, padrao)
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])
const ponto = (v: unknown): PontoDoRelevo | null => (Array.isArray(v) && numero(v[0]) && numero(v[1]) ? [v[0], v[1]] : null)
const material = (v: unknown): { material?: MaterialDoRelevo } => {
  const achado = MATERIAIS.find((m) => m === v)
  return achado === undefined ? {} : { material: achado }
}

function lerCelulas(v: unknown): ManchaDeCelulas | null {
  if (!isRecord(v) || !numero(v.i) || !numero(v.j) || !numero(v.w) || typeof v.p !== 'string' || v.i < 0 || v.j < 0 || v.w < 1) return null
  const mancha = { i: Math.trunc(v.i), j: Math.trunc(v.j), w: Math.trunc(v.w), p: v.p }
  return lerMancha(mancha) === null ? null : mancha
}

const lerLinha = (v: unknown): PontoDoRelevo[] => lista(v).slice(0, TETO_DE_PONTOS).map(ponto).filter((p): p is PontoDoRelevo => p !== null)

/** O rio e o lago só valem com a água deles no mapa. */
function lerMolhada(v: Record<string, unknown>, id: string, aguas: ReadonlySet<string>): FormaDoRelevo | null {
  if (typeof v.agua !== 'string' || !aguas.has(v.agua)) return null
  if (v.tipo === 'lago') {
    const celulas = lerCelulas(v.celulas)
    const pintado = lerCelulas(v.pintado)
    return celulas === null ? null : { id, tipo: 'lago', agua: v.agua, celulas, ...(pintado === null ? {} : { pintado }) }
  }
  const linha = lerLinha(v.linha)
  return linha.length < 2 ? null : { id, tipo: 'rio', agua: v.agua, linha, largura: dentroDe(v.largura, ...LARGURA_DO_LEITO, 2) }
}

const lerFaixa = (v: unknown): FaixaDaMuralha[] => {
  const [a, b] = isRecord(v) ? [ponto(v.a), ponto(v.b)] : [null, null]
  return !isRecord(v) || a === null || b === null ? [] : [{ a, b, largura: dentroDe(v.largura, ESTREITA, LARGA, 2) }]
}

/** Quantos contornos e quantas escadas uma muralha guarda: a peça mais cheia tem dois. */
const PARTES_DA_MURALHA = 8
function lerMuralha(v: Record<string, unknown>, id: string): FormaDoRelevo | null {
  const altos = lista(v.altos).slice(0, PARTES_DA_MURALHA).map(lerLinha).filter((alto) => alto.length > 2)
  if (altos.length === 0) return null
  const [escadas, [passarela]] = [lista(v.escadas).slice(0, PARTES_DA_MURALHA).flatMap(lerFaixa), lerFaixa(v.passarela)]
  return {
    id, tipo: 'muralha', ...(typeof v.objeto === 'string' ? { objeto: v.objeto } : {}), altos, altura: Math.round(dentroDe(v.altura, 1, TETO, 3)),
    ...(escadas.length === 0 ? {} : { escadas }), ...(passarela === undefined ? {} : { passarela }),
  }
}

function lerForma(v: unknown, id: string, aguas: ReadonlySet<string>): FormaDoRelevo | null {
  if (!isRecord(v)) return null
  if (v.tipo === 'rio' || v.tipo === 'lago') return lerMolhada(v, id, aguas)
  if (v.tipo === 'muralha') return lerMuralha(v, id)
  const beira = BEIRAS.find((b) => b === v.beira) ?? 'rochosa'
  if (v.tipo === 'montanha') {
    if (!numero(v.x) || !numero(v.y)) return null
    return {
      id, tipo: 'montanha', x: v.x, y: v.y, raio: dentroDe(v.raio, ...RAIO_DA_MONTANHA, 12), altura: Math.round(dentroDe(v.altura, 1, TETO, MONTANHA_PADRAO.altura)),
      andares: Math.round(dentroDe(v.andares, 1, ANDARES_MAX, MONTANHA_PADRAO.andares)), irregular: fracao(v.irregular, MONTANHA_PADRAO.irregular), beira, ...material(v.material), escadas: v.escadas !== false, semente: numero(v.semente) ? Math.trunc(v.semente) : 1, ...lerVulcao(v.vulcao),
    }
  }
  if (v.tipo === 'penhasco') {
    const linha = lerLinha(v.linha)
    if (linha.length < 2) return null
    return { id, tipo: 'penhasco', linha, lado: v.lado === -1 ? -1 : 1, altura: Math.round(dentroDe(v.altura, 1, TETO, 5)), fundo: dentroDe(v.fundo, ...FUNDO_DO_PENHASCO, 14), beira, ...material(v.material) }
  }
  if (v.tipo === 'pincel' || v.tipo === 'tinta') {
    const celulas = lerCelulas(v.celulas)
    if (celulas === null) return null
    if (v.tipo === 'tinta') return { id, tipo: 'tinta', celulas, ...material(v.material) }
    const sobe = Math.round(dentroDe(v.sobe, FUNDO - TETO, TETO - FUNDO, 0))
    return sobe === 0 ? null : { id, tipo: 'pincel', sobe, celulas }
  }
  const [a, b] = [ponto(v.a), ponto(v.b)]
  if (a === null || b === null) return null
  const largura = dentroDe(v.largura, ESTREITA, LARGA, 2)
  if (v.tipo === 'passagem' && (v.que === 'escada' || v.que === 'rampa') && numero(v.de) && numero(v.para)) return { id, tipo: 'passagem', que: v.que, a, b, largura, de: v.de, para: v.para }
  if (v.tipo === 'ponte' && (v.que === 'pedra' || v.que === 'corda')) return { id, tipo: 'ponte', que: v.que, a, b, largura }
  return null
}

function lerCara(v: unknown): CaraDoRelevo {
  const c = isRecord(v) ? v : {}
  return {
    sombra: fracao(c.sombra, CARA_PADRAO.sombra),
    beiraClara: fracao(c.beiraClara, CARA_PADRAO.beiraClara),
    mato: fracao(c.mato, CARA_PADRAO.mato),
    ...(numero(c.arvores) ? { arvores: fracao(c.arvores, CARA_PADRAO.mato) } : {}),
    ...(numero(c.pedras) ? { pedras: fracao(c.pedras, CARA_PADRAO.mato) } : {}),
    nevoa: fracao(c.nevoa, CARA_PADRAO.nevoa),
    ...(numero(c.neveAcimaDe) ? { neveAcimaDe: Math.round(dentroDe(c.neveAcimaDe, FUNDO, TETO, 6)) } : {}),
    veLonge: c.veLonge !== false,
    ...(typeof c.corDaPedra === 'string' && COR.test(c.corDaPedra) ? { corDaPedra: c.corDaPedra } : {}),
  }
}

const SEM_RIO: Pick<PatamarDoRelevo, 'semRio'> = { semRio: true }

function lerAndar(v: unknown, aguas: ReadonlySet<string>): AlturasDoPiso | null {
  if (!isRecord(v)) return null
  const vistos = new Set<string>()
  const formas = lista(v.formas).slice(0, TETO_DE_FORMAS).flatMap((f): FormaDoRelevo[] => {
    const id = isRecord(f) && typeof f.id === 'string' ? f.id : ''
    if (id === '' || vistos.has(id)) return []
    const forma = lerForma(f, id, aguas)
    if (forma === null) return []
    vistos.add(id)
    return [forma]
  })
  const base = MATERIAIS.find((m) => m === v.base)
  if (formas.length === 0 && base === undefined) return null
  const patamares = lista(v.patamares).slice(0, TETO_DE_PATAMARES).flatMap((p): PatamarDoRelevo[] => {
    const celulas = isRecord(p) ? lerCelulas(p.celulas) : null
    if (!isRecord(p) || celulas === null) return []
    const dentro = lista(p.dentro).filter((id): id is string => typeof id === 'string' && vistos.has(id))
    return [{ ...(numero(p.h) ? { h: Math.round(dentroDe(p.h, FUNDO, TETO, 0)) } : {}), ...(p.semRio === true ? SEM_RIO : {}), celulas, ...(typeof p.sala === 'string' ? { sala: p.sala } : {}), ...(dentro.length === 0 ? {} : { dentro }) }]
  })
  const maior = formas.reduce((n, f) => Math.max(n, Number(f.id) || 0), 0)
  return {
    ...pisoLido(v),
    grade: numero(v.grade) && v.grade > 0 ? v.grade : 64,
    proximo: Math.max(maior + 1, numero(v.proximo) ? Math.trunc(v.proximo) : 1),
    formas,
    ...(patamares.length === 0 ? {} : { patamares }),
    ...(base === undefined ? {} : { base }),
    cara: lerCara(v.cara),
  }
}

/** A ponte em que a ficha está: só o número de uma forma. */
export function fichaComPonteDoArquivo(ficha: Token): Token {
  const { naPonte, ...resto } = ficha
  return naPonte === undefined || (typeof naPonte === 'string' && naPonte !== '') ? ficha : resto
}

/** Os campos do relevo do arquivo, prontos para entrar no mapa. Um por andar: o segundo do mesmo andar sai. `aguas` = a lista de águas do arquivo. */
export function alturasDoArquivo(alturas: unknown, aguas?: unknown): Pick<MapData, 'alturas'> {
  const andares = new Set<number>()
  const daAgua = new Set(lista(aguas).flatMap((a) => (isRecord(a) && typeof a.id === 'string' ? [a.id] : [])))
  const lidas = lista(alturas).slice(0, TETO_DE_ANDARES).flatMap((v) => {
    const andar = lerAndar(v, daAgua)
    if (andar === null || andares.has(andar.piso ?? 0)) return []
    andares.add(andar.piso ?? 0)
    return [andar]
  })
  return lidas.length === 0 ? {} : { alturas: lidas }
}
