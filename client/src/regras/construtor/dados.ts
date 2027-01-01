/**
 * A CIDADE EM DADOS: as tabelas da mesa como listas simples, para guardar e para abrir de novo. O que vem de um arquivo é conferido
 * antes de virar cidade; tudo o que se calcula (lote, contorno, índice) se refaz ao abrir.
 */
import { ESTILOS, OBRAS, PLANTAS, SOLTAS, ZONAS } from './catalogo'
import { Cidade } from './cidade'
import { Mesa } from './mesa'
import type { Registros, Tabela } from './tipos'

const VERSAO = 1
export interface DadosDaCidade {
  readonly versao: number
  readonly largura: number
  readonly altura: number
  readonly semente: number
  readonly proximo: number
  readonly tabelas: { readonly [T in Tabela]: readonly Registros[T][] }
}
/** Na ordem em que se abrem: a água e o bairro antes da rua, a rua antes da casa. */
const AO_ABRIR: readonly Tabela[] = ['aguas', 'zonas', 'areas', 'obras', 'muros', 'ruas', 'plantas', 'casas', 'npcs']
/** Registros postos entre um respiro e outro da tela, e quantos ms cada pedaço gasta traçando lotes. */
const [POR_VEZ, TRACANDO] = [250, 12]
const [MAIOR_MAPA, MAIS_REGISTROS] = [4096, 120000]

export function emDados(c: Cidade): DadosDaCidade {
  const { largura, altura, semente, proximo, t } = c.mesa
  const lista = <T extends Tabela>(tabela: T): readonly Registros[T][] => [...t[tabela].values()]
  return {
    versao: VERSAO, largura, altura, semente, proximo,
    tabelas: { ruas: lista('ruas'), zonas: lista('zonas'), casas: lista('casas'), areas: lista('areas'), aguas: lista('aguas'), obras: lista('obras'), muros: lista('muros'), plantas: lista('plantas'), npcs: lista('npcs') },
  }
}

/** Abre aos pedaços: a tela não para enquanto a cidade volta. */
export function* dosDados({ largura, altura, semente, proximo, tabelas }: DadosDaCidade): Generator<undefined, Cidade, undefined> {
  const mesa = new Mesa(largura, altura, semente)
  const c = new Cidade(mesa)
  mesa.abre('Abrir a cidade')
  for (const tabela of AO_ABRIR) yield* porTodos(mesa, tabela, tabelas[tabela])
  mesa.fecha()
  mesa.proximo = proximo
  mesa.feitos = []
  c.campo()
  yield
  while (!c.lotesEmDia()) {
    c.atualizarLotes(performance.now() + TRACANDO)
    yield
  }
  return c
}
function* porTodos<T extends Tabela>(mesa: Mesa, tabela: T, registros: readonly Registros[T][]): Generator<undefined, void, undefined> {
  for (const [k, r] of registros.entries()) {
    mesa.poe(tabela, r)
    if (k % POR_VEZ === POR_VEZ - 1) yield
  }
}

// ---------------------------------------------------------------- conferir o que veio de fora

type Ficha = Readonly<Record<string, unknown>>
const ehFicha = (v: unknown): v is Ficha => typeof v === 'object' && v !== null && !Array.isArray(v)
const ehNumero = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v)
const numeros = (...v: readonly unknown[]): boolean => v.every(ehNumero)
const pontos = (p: unknown, menos = 2): boolean => Array.isArray(p) && p.length >= menos && p.every((v) => Array.isArray(v) && v.length === 2 && numeros(...v))
const ehCor = (v: unknown): boolean => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v)
const faixas = (f: unknown): boolean => Array.isArray(f) && f.every((v) => Array.isArray(v) && v.length === 4 && numeros(...v))
const uma = (v: unknown, catalogo: object): boolean => typeof v === 'string' && Object.hasOwn(catalogo, v)
const SERVE: Readonly<Record<Tabela, (r: Ficha) => boolean>> = {
  aguas: (r) => pontos(r.p) && (r.faz === 'agua' || r.faz === 'terra') && ehNumero(r.ordem),
  zonas: (r) => uma(r.tipo, ZONAS) && uma(r.estilo, ESTILOS) && (r.p === undefined || pontos(r.p, 3)),
  areas: (r) => pontos(r.p, 3) && (r.tipo === 'praca' || r.tipo === 'plantacao'),
  obras: (r) => pontos(r.p) && uma(r.feitio, OBRAS) && ehNumero(r.largura),
  muros: (r) => pontos(r.p) && numeros(r.largura, r.cadaTorre),
  ruas: (r) => pontos(r.p) && ehNumero(r.largura) && ehFicha(r.faixas) && faixas(r.faixas.e) && faixas(r.faixas.d),
  plantas: (r) => numeros(r.x, r.y, r.r) && (uma(r.grupo, PLANTAS) || SOLTAS.some((s) => s.id === r.qual)),
  casas: (r) => numeros(r.x, r.y, r.w, r.d, r.giro, r.semente) && uma(r.uso, ZONAS) && ehFicha(r.telhado) && ehCor(r.telhado.cor),
  npcs: (r) => typeof r.nome === 'string',
}
/** Por que estes dados não são uma cidade, em palavras; `null` se são. */
export function porQueNaoAbre(dado: unknown): string | null {
  if (!ehFicha(dado) || !ehFicha(dado.tabelas)) return 'Este arquivo não é de uma cidade feita aqui.'
  if (dado.versao !== VERSAO) return 'Este arquivo foi feito por outra versão do construtor.'
  const { largura, altura, semente, proximo } = dado
  if (!ehNumero(largura) || !ehNumero(altura) || !ehNumero(semente) || !ehNumero(proximo) || Math.min(largura, altura) < 1 || Math.max(largura, altura) > MAIOR_MAPA) return 'O arquivo está estragado: falta o tamanho do mapa.'
  let quantos = 0
  for (const tabela of AO_ABRIR) {
    const lista = dado.tabelas[tabela]
    if (!Array.isArray(lista)) return `O arquivo está estragado: falta a parte "${tabela}".`
    quantos += lista.length
    const vistos = new Set<number>()
    for (const r of lista) {
      const id: unknown = ehFicha(r) ? r.id : null
      if (!ehFicha(r) || !ehNumero(id) || !Number.isInteger(id) || id < 1 || id >= proximo || vistos.has(id) || !SERVE[tabela](r)) return `O arquivo está estragado na parte "${tabela}".`
      vistos.add(id)
    }
  }
  return quantos > MAIS_REGISTROS ? 'A cidade deste arquivo é grande demais.' : null
}
/** O que veio de um arquivo é uma cidade que se pode abrir. */
export const ehCidade = (dado: unknown): dado is DadosDaCidade => porQueNaoAbre(dado) === null
