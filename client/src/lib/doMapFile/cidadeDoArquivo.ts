/** A leitura tolerante da CIDADE (`types/mapa/cidade.ts`) do `map.json`: a casa ou o bairro torto sai, e o resto fica. */
import { lugarDoBloco } from '../../regras/cidade/blocoDoQuintal'
import { TETO_DE_CASAS } from '../../regras/cidade/encher'
import { ESCOLHAS_PADRAO, TETO_DO_NOME } from '../../regras/cidade/gestos'
import { MODELOS, PALETAS, PINTURAS, TONS } from '../../regras/cidade/modelos'
import type { MapData } from '../../types/map'
import type { BairroDoMapa, BlocoDoQuintal, CasaAberta, CasaLeve, EscolhasDoBairro, LoteVazio, RuaDoBairro } from '../../types/mapa/cidade'
import { isRecord } from '../fio/validar'

const TETO_DE_PONTOS = 2000
const TETO_DE_BLOCOS = 20_000
/** Cabem umas 600 peças: num quadrado de 16 x 16 casas o quintal cheio não passa de 160. */
const TETO_DO_BLOCO = 8192
/** O que cabe em cima de um telhado não chega perto disto. */
const TETO_DO_QUE_JA_ESTAVA = 1000

const numero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const inteiro = (v: unknown, teto = Number.MAX_SAFE_INTEGER): v is number => typeof v === 'number' && Number.isInteger(v) && v >= 0 && v < teto
const numeros = (v: unknown, quantos: number): v is number[] => Array.isArray(v) && v.length === quantos && v.every(numero)
const fracao = (v: unknown, padrao: number): number => (numero(v) ? Math.min(1, Math.max(0, v)) : padrao)
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : [])

function lerCasa(v: unknown): CasaLeve | null {
  if (!numeros(v, 9)) return null
  const [n, x, y, giro, modelo, pintura, cor, bairro, marcas] = v
  if (!inteiro(n) || !inteiro(modelo, MODELOS.length) || !inteiro(pintura, PINTURAS) || !inteiro(cor, TONS) || !inteiro(bairro) || !inteiro(marcas)) return null
  return [n, x, y, giro, modelo, pintura, cor, bairro, marcas]
}

function lerEscolhas(v: unknown): EscolhasDoBairro {
  const e = isRecord(v) ? v : {}
  return {
    aperto: fracao(e.aperto, ESCOLHAS_PADRAO.aperto),
    torto: fracao(e.torto, ESCOLHAS_PADRAO.torto),
    tamanho: fracao(e.tamanho, ESCOLHAS_PADRAO.tamanho),
    becos: e.becos !== false,
    patio: e.patio !== false,
    ...(typeof e.campo === 'boolean' ? { campo: e.campo } : {}),
  }
}

function lerBairro(v: unknown): BairroDoMapa | null {
  if (!isRecord(v) || !inteiro(v.id)) return null
  const contorno = lista(v.contorno).slice(0, TETO_DE_PONTOS).flatMap((p) => (numeros(p, 2) ? [[p[0], p[1]] as const] : []))
  if (contorno.length < 3) return null
  const nome = typeof v.nome === 'string' ? v.nome.slice(0, TETO_DO_NOME) : ''
  return {
    id: v.id,
    ...(nome === '' ? {} : { nome }),
    contorno,
    semente: numero(v.semente) ? Math.trunc(v.semente) : 1,
    escolhas: lerEscolhas(v.escolhas),
    paleta: PALETAS.find((p) => p.id === v.paleta)?.id ?? PALETAS[0].id,
    vazios: lista(v.vazios).flatMap((l): LoteVazio[] => (numeros(l, 5) ? [[l[0], l[1], l[2], l[3], l[4]]] : [])),
    ruasDele: lista(v.ruasDele).flatMap((r): RuaDoBairro[] => {
      if (!Array.isArray(r) || r.length !== 3) return []
      const [id, chave, assinatura]: unknown[] = r
      return typeof id === 'string' && inteiro(chave) && typeof assinatura === 'string' ? [[id, chave, assinatura]] : []
    }),
  }
}

function lerAberta(v: unknown): CasaAberta | null {
  if (!isRecord(v) || typeof v.sala !== 'string' || v.sala === '') return null
  const c = lerCasa(v.c)
  const jaEstavam = lista(v.jaEstavam).filter((id): id is string => typeof id === 'string').slice(0, TETO_DO_QUE_JA_ESTAVA)
  return c === null ? null : { c, sala: v.sala, ...(jaEstavam.length === 0 ? {} : { jaEstavam }), ...(v.telhado === 'fechado' ? { telhado: 'fechado' } : {}), ...(v.mostrada === true ? { mostrada: true } : {}) }
}

function lerBloco(v: unknown): BlocoDoQuintal | null {
  if (!isRecord(v) || typeof v.id !== 'string' || typeof v.p !== 'string' || v.p.length > TETO_DO_BLOCO || lugarDoBloco(v.id) === null) return null
  return { id: v.id, p: v.p }
}

/** Sem repetir a chave; o que não se leu já saiu. */
function semRepetir<T>(valores: readonly (T | null)[], chave: (v: T) => number | string): T[] {
  const vistas = new Set<number | string>()
  return valores.flatMap((v) => {
    if (v === null || vistas.has(chave(v))) return []
    vistas.add(chave(v))
    return [v]
  })
}

export function cidadeDoArquivo(valor: unknown): Pick<MapData, 'cidade'> {
  if (!isRecord(valor) || !numero(valor.grade) || valor.grade <= 0) return {}
  const bairros = semRepetir(lista(valor.bairros).map(lerBairro), (b) => b.id)
  if (bairros.length === 0) return {}
  const donos = new Set(bairros.map((b) => b.id))
  // A aberta entra primeiro: ela já é sala no mapa, e o telhado repetido por cima dela é que sobra.
  const abertas = semRepetir(semRepetir(lista(valor.abertas).map(lerAberta), (a) => a.sala), (a) => a.c[0]).filter((a) => donos.has(a.c[7])).slice(0, TETO_DE_CASAS)
  const jaAbertas = new Set(abertas.map((a) => a.c[0]))
  const casas = semRepetir(lista(valor.casas).map(lerCasa), (c) => c[0]).filter((c) => donos.has(c[7]) && !jaAbertas.has(c[0])).slice(0, TETO_DE_CASAS - abertas.length)
  const maior = [...bairros.map((b) => b.id), ...casas.map((c) => c[0]), ...jaAbertas].reduce((a, b) => Math.max(a, b), 0)
  return {
    cidade: {
      grade: valor.grade,
      // O número gravado vale enquanto for maior: ele também conta as ruas que o bairro já criou.
      proximo: Math.max(maior + 1, inteiro(valor.proximo) ? valor.proximo : 1),
      bairros,
      casas,
      quintal: semRepetir(lista(valor.quintal).slice(0, TETO_DE_BLOCOS).map(lerBloco), (b) => b.id),
      ...(abertas.length === 0 ? {} : { abertas }),
    },
  }
}
