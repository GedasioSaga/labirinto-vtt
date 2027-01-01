/**
 * QUEM MORA, com a População junto. Cada pessoa tem um lugar só: no bairro ligado a uma zona da População ela é a do censo, e o que o mestre
 * mudou nela mora na campanha (`Cidade.mudados`); no bairro sem zona ela sai de `gente.ts`, e o que ele mudou mora na casa. Quem mora em que
 * casa é sempre do mapa (`repartirAZona`). Todas as telas perguntam daqui. Só do mestre: nada disto vai pela rede. Puro.
 */
import type { MapData } from '../../types/map'
import type { CidadeDoMapa } from '../../types/mapa/cidade'
import type { Cidade as CidadeDaPopulacao, Zona as ZonaDaPopulacao } from '../../types/populacao'
import { sorte } from '../cidade/contas'
import { repartirAZona, zonasParaMorar } from '../cidade/quemMora'
import { pessoaDoCenso, type PessoaDoCenso } from '../populacao/censo'
import { conhecidosDaZona } from '../populacao/mudadoNoCenso'
import { OFICIOS, type OndeTrabalha } from './catalogo'
import type { Cidade } from './cidade'
import { RIQUEZA } from './deHoje'
import { casasLidas, CRIANCA, fichaDaGente, gostaDaTaverna, moradores, nomeDoOficio, npcsDaCasa, numeros, type CidadeLida, type Morador } from './gente'
import type { Casa, FamiliaDoCenso, FichaDaGente, Zona } from './tipos'

/** De onde vem a gente: o mapa diz que bairro é de que zona, e as cidades da População dizem quem são. */
export interface DeOndeVem {
  readonly map: Pick<MapData, 'cidade'>
  readonly cidades: readonly CidadeDaPopulacao[]
}
export interface Ligacao {
  readonly cidade: CidadeDaPopulacao
  readonly zona: ZonaDaPopulacao
}

const ligadas = new WeakMap<CidadeDoMapa, { readonly cidades: readonly CidadeDaPopulacao[]; readonly porBairro: ReadonlyMap<number, Ligacao> }>()
function ligacoes({ map: { cidade }, cidades }: DeOndeVem): ReadonlyMap<number, Ligacao> {
  if (cidade === undefined) return new Map()
  const prontas = ligadas.get(cidade)
  if (prontas !== undefined && prontas.cidades === cidades) return prontas.porBairro
  const porZona = new Map(zonasParaMorar({ sessao: 1, cidades: [...cidades] }).flatMap((c) => c.zonas.map((zona) => [zona.id, { cidade: c.cidade, zona }] as const))) // as const: o par vira entrada do Map
  const porBairro = new Map(cidade.bairros.flatMap((b) => {
    const ligacao = porZona.get(b.quemMora?.zona ?? '')
    return ligacao === undefined ? [] : [[b.id, ligacao] as const] // as const: o par vira entrada do Map
  }))
  ligadas.set(cidade, { cidades, porBairro })
  return porBairro
}
/** A zona da População de que este bairro é; `null` = a gente dele é só deste mapa. */
export const ligacaoDoBairro = (de: DeOndeVem, bairro: number): Ligacao | null => ligacoes(de).get(bairro) ?? null

/** Os números do censo que moram na casa, presos a ela ou pela repartição. */
export function familiaDaCasa({ map }: DeOndeVem, casa: Casa, { zona }: Ligacao): FamiliaDoCenso {
  const presa = casa.pessoas?.familia
  if (presa?.zona === zona.id) return presa
  const { familias, cortados } = repartirAZona(map, zona)
  const fora = cortados.get(casa.id)
  return { zona: zona.id, moram: familias.get(casa.id) ?? [], ...(fora === undefined ? {} : { fora }) }
}

const doCenso = new WeakMap<ZonaDaPopulacao, { readonly cidade: CidadeDaPopulacao; readonly porNumero: Map<number, PessoaDoCenso> }>()
/** A mesma pessoa de `pessoaDoCenso`, feita uma vez só: a conta do placar pede dez mil a cada gesto. */
function pessoa({ cidade, zona }: Ligacao, n: number): PessoaDoCenso {
  let daZona = doCenso.get(zona)
  if (daZona === undefined || daZona.cidade !== cidade) {
    daZona = { cidade, porNumero: new Map() }
    doCenso.set(zona, daZona)
  }
  const pronta = daZona.porNumero.get(n) ?? pessoaDoCenso(cidade, zona, n)
  daZona.porNumero.set(n, pronta)
  return pronta
}

/** O ofício do censo é uma palavra; o do catálogo daqui, uma chave que sabe onde se trabalha. */
const CHAVE_DO_OFICIO: ReadonlyMap<string, string> = new Map([[nomeDoOficio({ oficio: CRIANCA, ela: false }), CRIANCA] as const, ...Object.entries(OFICIOS).flatMap(([chave, o]) => (o?.nome ?? []).map((nome) => [nome, chave] as const))]) // as const: o par vira entrada do Map
/** De quem tem um ofício que o catálogo não conhece. */
const [SAI, VOLTA] = [8, 17]
export const chaveDoCenso = (n: number): string => `z${n}`
/** O número do censo por trás da chave de um morador; `null` = ele não é do censo. */
export function numeroNoCenso(chave: string): number | null {
  const n = chave.startsWith('z') ? Number(chave.slice(1)) : Number.NaN
  return Number.isInteger(n) ? n : null
}
function moradorDoCenso(p: PessoaDoCenso, casa: Casa, k: number, ficha: Pick<FichaDaGente, 'sai' | 'volta'>): Morador {
  const oficio = CHAVE_DO_OFICIO.get(p.oficio) ?? p.oficio
  const o = OFICIOS[oficio]
  const treme = Math.round((sorte(p.n, 5) - 0.5) * 2)
  const nota = p.mudado?.nota
  return {
    k, chave: chaveDoCenso(p.n), casa: casa.id, nome: p.nome, ela: p.dela, oficio, jeito: p.traco, idade: p.idade,
    sai: p.mudado?.sai ?? (o?.sai ?? SAI) + treme + ficha.sai, volta: p.mudado?.volta ?? (o?.volta ?? VOLTA) + treme + ficha.volta,
    taverna: gostaDaTaverna(p.idade, p.n), mudou: p.mudado !== undefined, ...(nota === undefined ? {} : { nota }),
  }
}

/** Quem mora nesta casa. Os personagens do mestre ficam à parte (`npcsDaCasa`). */
export function quemMora(c: CidadeLida, de: DeOndeVem, casa: Casa): readonly Morador[] {
  const ligacao = ligacaoDoBairro(de, casa.zona)
  if (ligacao === null) return moradores(c, casa)
  const zona = c.pega('zonas', casa.zona)
  const ficha = zona === null ? { sai: 0, volta: 0 } : fichaDaGente(zona)
  const { moram } = familiaDaCasa(de, casa, ligacao)
  return moram.filter((n) => n < ligacao.zona.moradores).map((n, k) => moradorDoCenso(pessoa(ligacao, n), casa, k, ficha))
}

/** A ficha da gente do bairro: no ligado, a riqueza é o padrão da zona. */
export function fichaQueVale(de: DeOndeVem, zona: Pick<Zona, 'id' | 'tipo' | 'gente'>): FichaDaGente {
  const ligacao = ligacaoDoBairro(de, zona.id)
  const ficha = fichaDaGente(zona)
  return ligacao === null ? ficha : { ...ficha, riqueza: RIQUEZA[ligacao.zona.padrao] }
}

// ---------------------------------------------------------------- a conta da cidade inteira

/** O que o placar, a ficha e as vistas mostram. Sai do worker e só tem dados. */
export interface ContaDaGente {
  readonly casas: number
  readonly moradores: number
  readonly trabalham: number
  readonly faltam: readonly (readonly [oficio: string, quantos: number])[]
  readonly porZona: readonly (readonly [zona: number, casas: number, moradores: number])[]
  /** Cada casa: quantos moram, e onde trabalha o primeiro dela que trabalha. */
  readonly porCasa: readonly (readonly [casa: number, quantos: number, onde: OndeTrabalha | null])[]
}
export function contarAGente(c: CidadeLida, de: DeOndeVem): ContaDaGente {
  const { casas, moradores: todos, trabalham, faltam, porZona } = numeros(c, (casa) => quemMora(c, de, casa))
  return {
    casas, moradores: todos, trabalham, faltam, porZona: [...porZona].map(([id, z]) => [id, z.casas, z.moradores] as const), // as const: três números, e não uma lista
    porCasa: [...casasLidas(c)].map((casa) => {
      const gente = quemMora(c, de, casa)
      const trabalha = gente.find((p) => OFICIOS[p.oficio] !== undefined)
      return [casa.id, gente.length, trabalha === undefined ? null : (OFICIOS[trabalha.oficio]?.onde ?? null)] as const // as const: os três de uma casa
    }),
  }
}
export const quantosNaCasa = (c: CidadeLida, de: DeOndeVem, casa: Casa): number => quemMora(c, de, casa).length + npcsDaCasa(c, casa.id).length

// ---------------------------------------------------------------- abrir

/**
 * Quem o grupo já conhece, e quem o mestre mudou, não sai da casa em que mora: a família dela fica presa à casa, e a casa vira da mão dele,
 * para refazer o bairro não a apagar. Só dentro de um gesto. Diz se prendeu alguma.
 */
export function segurarOsConhecidos(c: Cidade, de: DeOndeVem): boolean {
  let prendeu = false
  const conhecidos = new Map<string, ReadonlySet<number>>()
  for (const casa of [...c.mesa.t.casas.values()]) {
    const ligacao = ligacaoDoBairro(de, casa.zona)
    if (ligacao === null || casa.pessoas?.familia?.zona === ligacao.zona.id) continue
    const { cidade, zona } = ligacao
    const daqui = conhecidos.get(zona.id) ?? conhecidosDaZona(cidade, zona.id)
    conhecidos.set(zona.id, daqui)
    if (daqui.size === 0) continue
    const familia = familiaDaCasa(de, casa, ligacao)
    if (!familia.moram.some((n) => daqui.has(n))) continue
    c.mesa.troca('casas', casa.id, { mao: true, pessoas: { ...casa.pessoas, familia } })
    prendeu = true
  }
  return prendeu
}
/** As zonas em que mora alguém conhecido, e quem: mudou, a cidade se relê para prender a família dele. */
export const marcaDosConhecidos = ({ map, cidades }: DeOndeVem): string => {
  const ligacoesDaqui = new Map([...ligacoes({ map, cidades }).values()].map((l) => [l.zona.id, l]))
  return [...ligacoesDaqui.values()].map(({ cidade, zona }) => `${zona.id}:${[...conhecidosDaZona(cidade, zona.id)].sort((a, b) => a - b).join(',')}`).sort().join(' ')
}
