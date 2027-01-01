/**
 * A CIDADE EM DADOS: as tabelas da mesa como listas simples, para guardar e para abrir de novo. O que vem de um arquivo é conferido
 * antes de virar cidade (`dadosDeFora.ts`); tudo o que se calcula (lote, contorno, índice) se refaz ao abrir.
 */
import { Cidade } from './cidade'
import { VERSAO } from './dadosDeFora'
import { Mesa } from './mesa'
import type { Registros, Tabela } from './tipos'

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
