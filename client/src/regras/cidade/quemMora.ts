/**
 * QUEM MORA EM CADA CASA (P32): a zona da População que o mestre escolheu para o bairro reparte os moradores dela pelas
 * casas, e o número do censo dá sempre a mesma pessoa (`regras/populacao/censo.ts`). Nada disso é gravado por casa: o
 * bairro guarda só a zona e quantos por casa. É só do mestre, e o recorte do jogador nem recebe o bairro. Pura.
 */
import type { MapData, Token } from '../../types/map'
import type { CasaLeve } from '../../types/mapa/cidade'
import { TETO_DE_MORADORES_POR_CASA, type CensoDaFicha, type Cidade, type PopulacaoDaCampanha, type Zona } from '../../types/populacao'
import { pessoaDoCenso, type PessoaDoCenso } from '../populacao/censo'
import { eZonaDasCasas } from '../populacao/zonaDasCasas'
import { valoresDaZona } from '../populacao/zonas'
import { casasAbertas } from './abertas'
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

/**
 * Os números do censo de cada casa que mora na zona, em todos os bairros dela. A casa parte da vaga do número dela e anda
 * ao próximo livre, da mais antiga para a mais nova: ninguém mora em duas, e a casa nova ou apagada não troca a família
 * das outras. As que passam dos moradores da zona ficam vazias.
 */
export function familiasDaZona(map: Pick<MapData, 'cidade'>, zona: Pick<Zona, 'id' | 'moradores'>): ReadonlyMap<number, readonly number[]> {
  const porBairro = new Map((map.cidade?.bairros ?? []).flatMap((b) => (b.quemMora?.zona === zona.id ? [[b.id, b.quemMora.porCasa] as const] : []))) // as const: o par vira entrada do Map
  const casas = [...(map.cidade?.casas ?? []), ...casasAbertas(map).map((a) => a.c)]
    .flatMap((c) => {
      const porCasa = porBairro.get(c[BAIRRO])
      return porCasa === undefined ? [] : [{ n: c[N], porCasa }]
    })
    .sort((a, b) => a.n - b.n)
  const total = Math.max(0, Math.trunc(zona.moradores))
  const proximos = Int32Array.from({ length: total + 1 }, (_, i) => i)
  let sobram = total
  const familias = new Map<number, readonly number[]>()
  for (const { n, porCasa } of casas) {
    const vagas = Math.max(1, Math.floor(total / porCasa))
    const familia: number[] = []
    let daqui = Math.min(total, (n % vagas) * porCasa)
    while (familia.length < porCasa && sobram > 0) {
      let livre = procurarLivre(proximos, daqui)
      if (livre === total) livre = procurarLivre(proximos, 0)
      familia.push(livre)
      proximos[livre] = livre + 1
      daqui = livre + 1
      sobram -= 1
    }
    familias.set(n, familia)
  }
  return familias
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
