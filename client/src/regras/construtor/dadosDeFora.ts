/**
 * OS DADOS QUE VIERAM DE FORA: o arquivo do mapa e a cidade guardada à parte. Nada entra no Construtor sem passar por aqui: a versão, o
 * tamanho, cada registro campo por campo (`conferir.ts`) e o teto. Puro, e sem a `Cidade`: o leitor do mapa não carrega o Construtor.
 */
import { ehFicha, ehNumero, serveNaTabela } from './conferir'
import type { DadosDaCidade } from './dados'
import { TABELAS, type Registros, type Tabela } from './tipos'

export const VERSAO = 1
/** O teto: dez mil casas com a gente, as plantas e as ruas delas cabem com folga. */
const [MAIOR_MAPA, MAIS_REGISTROS, MAIS_PONTOS] = [4096, 120_000, 300_000]

/** O que se leu: os registros que servem, e a primeira tabela em que algum não serviu. */
export interface DadosLidos {
  readonly dados: DadosDaCidade
  readonly estragada: Tabela | null
}
/** Lê sem perder a cidade toda por causa de um registro torto: ele sai, e os outros ficam. Em texto, por que nem isso dá. */
export function dadosLidos(dado: unknown): DadosLidos | string {
  if (!ehFicha(dado) || !ehFicha(dado.tabelas)) return 'Este arquivo não é de uma cidade feita aqui.'
  if (dado.versao !== VERSAO) return 'Este arquivo foi feito por outra versão do construtor.'
  const { largura, altura, semente, proximo, tabelas } = dado
  if (!ehNumero(largura) || !ehNumero(altura) || !ehNumero(semente) || !ehNumero(proximo) || Math.min(largura, altura) < 1 || Math.max(largura, altura) > MAIOR_MAPA) return 'O arquivo está estragado: falta o tamanho do mapa.'
  const falta = TABELAS.find((t) => !Array.isArray(tabelas[t]))
  if (falta !== undefined) return `O arquivo está estragado: falta a parte "${falta}".`
  const listas = TABELAS.map((t) => tabelas[t]).filter(Array.isArray)
  if (listas.reduce((soma, l) => soma + l.length, 0) > MAIS_REGISTROS || pontosDe(listas) > MAIS_PONTOS) return 'A cidade deste arquivo é grande demais.'
  let estragada: Tabela | null = null
  const lidos = <T extends Tabela>(tabela: T): readonly Registros[T][] => {
    const vistos = new Set<number>()
    const cru: unknown = tabelas[tabela]
    const todos: readonly unknown[] = Array.isArray(cru) ? cru : []
    const servem = todos.flatMap((r): Registros[T][] => {
      if (!serveNaTabela(tabela, r) || r.id >= proximo || vistos.has(r.id)) return []
      vistos.add(r.id)
      return [r]
    })
    if (servem.length < todos.length) estragada ??= tabela
    return servem
  }
  const daqui: DadosDaCidade['tabelas'] = { ruas: lidos('ruas'), zonas: lidos('zonas'), casas: lidos('casas'), areas: lidos('areas'), aguas: lidos('aguas'), obras: lidos('obras'), muros: lidos('muros'), plantas: lidos('plantas'), npcs: lidos('npcs') }
  return { dados: { versao: VERSAO, largura, altura, semente, proximo, tabelas: daqui }, estragada }
}
/** Quantos pontos há em todos os contornos: é o que faz um arquivo crescer. */
const pontosDe = (listas: readonly (readonly unknown[])[]): number =>
  listas.reduce((soma, l) => soma + l.reduce((ate: number, r) => ate + (ehFicha(r) && Array.isArray(r.p) ? r.p.length : 0), 0), 0)

/** Por que estes dados não são uma cidade inteira, em palavras; `null` se são. */
export function porQueNaoAbre(dado: unknown): string | null {
  const lido = dadosLidos(dado)
  if (typeof lido === 'string') return lido
  return lido.estragada === null ? null : `O arquivo está estragado na parte "${lido.estragada}".`
}

/** Todo registro aponta para outro que existe: a casa para a rua e a zona dela, a beira para o bairro, a pessoa para a casa (0 = sem casa). */
export function semPontaSolta({ tabelas: t }: DadosDaCidade): boolean {
  const ids = (registros: readonly { readonly id: number }[]): ReadonlySet<number> => new Set(registros.map((r) => r.id))
  const [ruas, zonas, casas] = [ids(t.ruas), ids(t.zonas), ids(t.casas)]
  return t.casas.every((c) => (c.rua === 0 || ruas.has(c.rua)) && zonas.has(c.zona)) && t.npcs.every((n) => n.casa === 0 || casas.has(n.casa))
    && t.ruas.every(({ faixas }) => [...faixas.e, ...faixas.d].every(([, , zona]) => zona <= 0 || zonas.has(zona)))
}
