/**
 * QUEM MORA EM CADA CASA (P32): a zona da População que o mestre escolheu para o bairro reparte os moradores dela pelas
 * casas, e o número do censo dá sempre a mesma pessoa (`regras/populacao/censo.ts`). Nada disso é gravado por casa: o
 * bairro guarda só a zona e quantos por casa. É só do mestre, e o recorte do jogador nem recebe o bairro. Pura.
 */
import type { MapData, Token } from '../../types/map'
import type { CasaLeve, CidadeDoMapa } from '../../types/mapa/cidade'
import { TETO_DE_MORADORES_POR_CASA, type CensoDaFicha, type Cidade, type PopulacaoDaCampanha, type Zona } from '../../types/populacao'
import { pessoaDoCenso, type PessoaDoCenso } from '../populacao/censo'
import { eZonaDasCasas } from '../populacao/zonaDasCasas'
import { valoresDaZona } from '../populacao/zonas'
import type { PessoasDaCasa } from '../construtor/tipos'
import { casasAbertas } from './abertas'
import { sorte } from './contas'
import { BAIRRO, N } from './modelos'

export interface CidadeComZonas {
  readonly cidade: Cidade
  readonly zonas: readonly Zona[]
}

/** As cidades com as zonas que servem a um bairro: a lista de quem mora nas casas de um mapa não é um pedaço da cidade. */
export function zonasParaMorar(populacao: PopulacaoDaCampanha | undefined): CidadeComZonas[] {
  return (populacao?.cidades ?? []).flatMap((cidade) => {
    const zonas = cidade.zonas.filter((z) => !eZonaDasCasas(z.id))
    return zonas.length === 0 ? [] : [{ cidade, zonas }]
  })
}

/** Com quantos por casa o bairro nasce: os da zona. Daí em diante o número é dele, e mexer na zona não muda família nenhuma. */
export const porCasaDaZona = (zona: Zona): number => Math.min(TETO_DE_MORADORES_POR_CASA, Math.max(1, Math.round(valoresDaZona(zona).moradoresPorCasa)))

/** O próximo número livre a partir de `n`; `proximos.length - 1` = não há mais nenhum dali em diante. */
function procurarLivre(proximos: Int32Array, n: number): number {
  let i = n
  while (proximos[i] !== i) {
    proximos[i] = proximos[proximos[i]]
    i = proximos[i]
  }
  return i
}

/** Os números do censo que ainda não têm casa: cada um se pega uma vez. Os que o mestre tirou de uma casa (`fora`) só saem quando não há outro. */
export class NumerosLivres {
  private readonly proximos: Int32Array
  private readonly total: number
  private sobram: number
  private fora: ReadonlySet<number>

  constructor(total: number, ocupados: Iterable<number> = [], fora: ReadonlySet<number> = new Set()) {
    this.total = total
    this.sobram = total
    this.proximos = Int32Array.from({ length: total + 1 }, (_, i) => i)
    for (const n of ocupados) this.ocupar(n)
    this.fora = new Set([...fora].filter((n) => this.ocupar(n)))
  }

  /** `false` = já tinha dono, ou não é desta zona. */
  ocupar(n: number): boolean {
    if (n >= this.total || this.proximos[n] !== n) return false
    this.proximos[n] = n + 1
    this.sobram -= 1
    return true
  }

  /** O próximo livre a partir de `daqui`, dando a volta; `null` = todos têm casa. */
  pegar(daqui: number): number | null {
    if (this.sobram > 0) {
      let livre = procurarLivre(this.proximos, Math.min(this.total, daqui))
      if (livre === this.total) livre = procurarLivre(this.proximos, 0)
      this.ocupar(livre)
      return livre
    }
    const [deFora] = this.fora
    if (deFora === undefined) return null
    this.fora = new Set([...this.fora].filter((n) => n !== deFora))
    return deFora
  }
}

/** O que o Construtor guarda de cada casa e de cada bairro, e que muda a conta daqui. */
interface DoConstrutor {
  readonly pessoas: ReadonlyMap<number, PessoasDaCasa>
  readonly porCasa: ReadonlyMap<number, readonly [number, number]>
}
const SEM_CONSTRUTOR: DoConstrutor = { pessoas: new Map(), porCasa: new Map() }
function doConstrutor(cidade: CidadeDoMapa | undefined): DoConstrutor {
  const tabelas = cidade?.construtor?.dados.tabelas
  if (tabelas === undefined) return SEM_CONSTRUTOR
  return {
    pessoas: new Map(tabelas.casas.flatMap((c) => (c.pessoas === undefined ? [] : [[c.id, c.pessoas] as const]))), // as const: o par vira entrada do Map
    porCasa: new Map(tabelas.zonas.flatMap((z) => (z.gente?.porCasa === undefined ? [] : [[z.id, z.gente.porCasa] as const]))), // as const: o par vira entrada do Map
  }
}

export interface Reparticao {
  /** Os números do censo de cada casa. Lista vazia = a zona não tem gente para ela. */
  readonly familias: ReadonlyMap<number, readonly number[]>
  /** Os que sobraram da família quando o bairro passou a ter menos gente por casa. */
  readonly cortados: ReadonlyMap<number, readonly number[]>
  /** Quem o mestre tirou de uma casa. */
  readonly fora: ReadonlySet<number>
}
/** De onde a casa começa a procurar os dela. */
const vagaDaCasa = (n: number, porCasa: number, total: number): number => Math.min(total, (n % Math.max(1, Math.floor(total / porCasa))) * porCasa)
const prontas = new WeakMap<CidadeDoMapa, Map<string, Reparticao>>()

/**
 * Os moradores da zona repartidos pelas casas de todos os bairros dela. A casa parte da vaga do número dela e anda ao próximo livre, da mais
 * antiga para a mais nova: ninguém mora em duas, e a casa nova ou apagada não troca a família das outras. As que passam dos moradores da zona
 * ficam vazias. Do Construtor vêm, antes, as famílias presas a uma casa (`pessoas.familia`) e, depois, quantos por casa o bairro pede: a
 * família encolhe do fim e cresce com quem ainda não tem casa, e por isso mudar a régua não troca ninguém de lugar.
 */
export function repartirAZona(map: Pick<MapData, 'cidade'>, zona: Pick<Zona, 'id' | 'moradores'>): Reparticao {
  const { cidade } = map
  const total = Math.max(0, Math.trunc(zona.moradores))
  if (cidade === undefined) return contarAReparticao(map, zona.id, total)
  const daCidade = prontas.get(cidade) ?? new Map<string, Reparticao>()
  prontas.set(cidade, daCidade)
  const chave = `${total}:${zona.id}`
  const pronta = daCidade.get(chave) ?? contarAReparticao(map, zona.id, total)
  daCidade.set(chave, pronta)
  return pronta
}
function contarAReparticao(map: Pick<MapData, 'cidade'>, zona: string, total: number): Reparticao {
  const porBairro = new Map((map.cidade?.bairros ?? []).flatMap((b) => (b.quemMora?.zona === zona ? [[b.id, b.quemMora.porCasa] as const] : []))) // as const: o par vira entrada do Map
  const casas = [...(map.cidade?.casas ?? []), ...casasAbertas(map).map((a) => a.c)]
    .flatMap((c) => {
      const porCasa = porBairro.get(c[BAIRRO])
      return porCasa === undefined ? [] : [{ n: c[N], bairro: c[BAIRRO], porCasa }]
    })
    .sort((a, b) => a.n - b.n)
  const { pessoas, porCasa: pedido } = doConstrutor(map.cidade)
  const familias = new Map<number, readonly number[]>()
  const livres = new NumerosLivres(total)
  const fora = new Set<number>()
  const soltas = casas.filter(({ n }) => {
    const presa = pessoas.get(n)?.familia
    if (presa?.zona !== zona) return true
    familias.set(n, presa.moram.filter((p) => livres.ocupar(p)))
    for (const p of presa.fora ?? []) fora.add(p)
    return false
  })
  for (const p of fora) livres.ocupar(p)
  for (const { n, porCasa } of soltas) {
    const familia: number[] = []
    let daqui = vagaDaCasa(n, porCasa, total)
    while (familia.length < porCasa) {
      const livre = livres.pegar(daqui)
      if (livre === null) break
      familia.push(livre)
      daqui = livre + 1
    }
    familias.set(n, familia)
  }
  return { ...comOPedido({ soltas, pedido, familias, fora, total }), fora }
}
interface AntesDoPedido {
  readonly soltas: readonly { readonly n: number; readonly bairro: number; readonly porCasa: number }[]
  readonly pedido: DoConstrutor['porCasa']
  readonly familias: Map<number, readonly number[]>
  readonly fora: ReadonlySet<number>
  readonly total: number
}
function comOPedido({ soltas, pedido, familias, fora, total }: AntesDoPedido): Pick<Reparticao, 'familias' | 'cortados'> {
  const cortados = new Map<number, readonly number[]>()
  const crescem: { readonly n: number; readonly porCasa: number; readonly alvo: number }[] = []
  for (const { n, bairro, porCasa } of soltas) {
    const [menos, mais] = pedido.get(bairro) ?? [porCasa, porCasa]
    const alvo = Math.round(menos + sorte(n, 71, 1) * (mais - menos))
    const familia = familias.get(n) ?? []
    if (alvo > porCasa) crescem.push({ n, porCasa, alvo })
    if (alvo >= familia.length) continue
    familias.set(n, familia.slice(0, alvo))
    cortados.set(n, familia.slice(alvo))
  }
  if (crescem.length === 0) return { familias, cortados }
  const livres = new NumerosLivres(total, [...familias.values()].flat(), fora)
  for (const { n, porCasa, alvo } of crescem) {
    const familia = [...(familias.get(n) ?? [])]
    while (familia.length < alvo) {
      const livre = livres.pegar(vagaDaCasa(n, porCasa, total))
      if (livre === null) break
      familia.push(livre)
    }
    familias.set(n, familia)
  }
  return { familias, cortados }
}

/** Os números do censo de cada casa que mora na zona, em todos os bairros dela (`repartirAZona`). */
export const familiasDaZona = (map: Pick<MapData, 'cidade'>, zona: Pick<Zona, 'id' | 'moradores'>): ReadonlyMap<number, readonly number[]> => repartirAZona(map, zona).familias

/** O mapa com o bairro ligado a outra zona, ou a nenhuma. O MESMO mapa = nada mudou. */
export function comQuemMora(map: MapData, id: number, quemMora: { readonly zona: string; readonly porCasa: number } | null): MapData {
  const { cidade } = map
  const bairro = cidade?.bairros.find((b) => b.id === id)
  if (cidade === undefined || bairro === undefined || (bairro.quemMora?.zona === quemMora?.zona && bairro.quemMora?.porCasa === quemMora?.porCasa)) return map
  const { quemMora: _antes, ...resto } = bairro
  const novo = quemMora === null ? resto : { ...resto, quemMora: { ...quemMora } }
  const bairros = cidade.bairros.map((b) => (b === bairro ? novo : b))
  const { construtor } = cidade
  if (construtor === undefined) return { ...map, cidade: { ...cidade, bairros } }
  // O Construtor guarda quantos por casa o bairro pede: a zona nova chega com o número dela.
  const { dados } = construtor
  const zonas = dados.tabelas.zonas.map((z) => {
    if (z.id !== id) return z
    const { porCasa: _era, ...gente } = z.gente ?? {}
    return { ...z, gente: quemMora === null ? gente : { ...gente, porCasa: [quemMora.porCasa, quemMora.porCasa] as const } } // as const: o par [menos, mais]
  })
  return { ...map, cidade: { ...cidade, bairros, construtor: { ...construtor, dados: { ...dados, tabelas: { ...dados.tabelas, zonas } } } } }
}

export type QuemMoraAqui =
  | { readonly tipo: 'semPopulacao' }
  | { readonly tipo: 'semZona' }
  | { readonly tipo: 'vazia'; readonly zona: Zona }
  | { readonly tipo: 'familia'; readonly cidade: Cidade; readonly zona: Zona; readonly pessoas: readonly PessoaDoCenso[] }

/** Quem mora naquela casa. `semPopulacao` = a campanha ainda não tem zona nenhuma; `semZona` = o bairro não escolheu, ou a zona dele saiu. */
export function moradoresDaCasa(map: Pick<MapData, 'cidade'>, populacao: PopulacaoDaCampanha | undefined, casa: CasaLeve): QuemMoraAqui {
  const cidades = zonasParaMorar(populacao)
  if (cidades.length === 0) return { tipo: 'semPopulacao' }
  const quemMora = map.cidade?.bairros.find((b) => b.id === casa[BAIRRO])?.quemMora
  for (const { cidade, zonas } of cidades) {
    const zona = zonas.find((z) => z.id === quemMora?.zona)
    if (zona === undefined) continue
    const familia = familiasDaZona(map, zona).get(casa[N]) ?? []
    return familia.length === 0 ? { tipo: 'vazia', zona } : { tipo: 'familia', cidade, zona, pessoas: familia.map((n) => pessoaDoCenso(cidade, zona, n)) }
  }
  return { tipo: 'semZona' }
}

/** Quantas casas do bairro ficam sem ninguém, porque a zona dele tem menos gente que lugar. */
export function casasVazias(map: Pick<MapData, 'cidade'>, zona: Zona, bairro: number): number {
  const familias = familiasDaZona(map, zona)
  const vazia = (c: CasaLeve): boolean => c[BAIRRO] === bairro && familias.get(c[N])?.length === 0
  return (map.cidade?.casas ?? []).filter(vazia).length + casasAbertas(map).filter((a) => vazia(a.c)).length
}

export const censoDaPessoa = (cidade: Pick<Cidade, 'semente'>, pessoa: PessoaDoCenso): CensoDaFicha => ({ semente: cidade.semente, zona: pessoa.zona, n: pessoa.n })

/** A ficha que aquela pessoa já é nesta cena; `undefined` = ela está em casa. */
export const fichaDaPessoa = (tokens: readonly Token[], { semente, zona, n }: CensoDaFicha): Token | undefined => tokens.find(({ censo }) => censo?.n === n && censo.zona === zona && censo.semente === semente)
