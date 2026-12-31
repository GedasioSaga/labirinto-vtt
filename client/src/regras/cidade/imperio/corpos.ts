/**
 * O CORPO DE UM MONUMENTO EM NÚMEROS (P57): uma base com o que está empilhado nela (o tambor e a cúpula, o telhado de cima do pagode).
 * É assim que ele vai para o pintor e para a jogadora: ela recebe só os que viu, e nenhum diz de que monumento é. Puro.
 */
import type { ObraDaCapital } from '../../../types/mapa/cidade'
import { cantosDoRetangulo, curto, dentroDoContorno, type Ponto } from '../contas'
import type { Cor, CorpoDoMonumento, FeitioDoCorpo, TopoDoCorpo } from './tiposDasObras'

/** `[f, x, y, giro, w, d, z0, z1, topo, tom, ...(campo, valor)]`. A cor é um número só. */
export type CorpoEmNumeros = readonly number[]

const TOPOS: readonly TopoDoCorpo[] = ['telha', 'curva', 'terraco', 'plano', 'cupula', 'abobada', 'iwan', 'coluna', 'escada', 'oval', 'pista', 'lona', 'pergola', 'monte', 'bandeira', 'aqueduto']
/** Na ordem dos números: campo novo entra no FIM. */
const MEDIDAS = ['aguas', 'sombra', 'gomos', 'sobe', 'muro', 'cai'] as const // as const: a lista é também o tipo dos nomes
const CORES = ['cumeeira', 'anel', 'areia', 'listra', 'telhado', 'detalhe'] as const // as const: idem
const CHAVES = ['ameias', 'coberta'] as const // as const: idem
const [DAS_CORES, DAS_CHAVES] = [20, 40]
const FIXOS = 10

const corEmNumero = ([r, g, b]: Cor): number => (Math.round(r) << 16) | (Math.round(g) << 8) | Math.round(b)
const corDoNumero = (n: number): Cor => [(n >> 16) & 255, (n >> 8) & 255, n & 255]

export function emNumeros(c: CorpoDoMonumento): CorpoEmNumeros {
  const mais = [
    ...MEDIDAS.flatMap((nome, i) => { const v = c[nome]; return v === undefined ? [] : [i, curto(v)] }),
    ...CORES.flatMap((nome, i) => { const v = c[nome]; return v === undefined ? [] : [DAS_CORES + i, corEmNumero(v)] }),
    ...CHAVES.flatMap((nome, i) => (c[nome] === true ? [DAS_CHAVES + i, 1] : [])),
  ]
  return [c.f, curto(c.x), curto(c.y), Math.round(c.giro * 1000) / 1000, curto(c.w), curto(c.d), curto(c.z0), curto(c.z1), TOPOS.indexOf(c.topo), corEmNumero(c.tom), ...mais]
}

const lidos = new WeakMap<CorpoEmNumeros, CorpoDoMonumento>()
export function doNumeros(n: CorpoEmNumeros): CorpoDoMonumento {
  const antes = lidos.get(n)
  if (antes !== undefined) return antes
  const [f, x, y, giro, w, d, z0, z1, topo, tom] = n
  let mais: FeitioDoCorpo = {}
  for (let i = FIXOS; i + 1 < n.length; i += 2) {
    const [campo, valor] = [n[i], n[i + 1]]
    if (campo >= DAS_CHAVES) mais = { ...mais, ...(CHAVES[campo - DAS_CHAVES] === undefined ? {} : { [CHAVES[campo - DAS_CHAVES]]: true }) }
    else if (campo >= DAS_CORES) mais = { ...mais, ...(CORES[campo - DAS_CORES] === undefined ? {} : { [CORES[campo - DAS_CORES]]: corDoNumero(valor) }) }
    else if (MEDIDAS[campo] !== undefined) mais = { ...mais, [MEDIDAS[campo]]: valor }
  }
  const corpo: CorpoDoMonumento = { f, x, y, giro, w, d, z0, z1, topo: TOPOS[topo] ?? 'plano', tom: corDoNumero(tom), ...mais }
  lidos.set(n, corpo)
  return corpo
}

const [TETO_DE_PILHAS, TETO_DA_PILHA, TETO_DO_CORPO, MAIOR_LADO] = [12_000, 200, 60, 1000]
const ehCorpo = (v: unknown): v is number[] => Array.isArray(v) && v.length >= FIXOS && v.length <= TETO_DO_CORPO && v.every((n) => typeof n === 'number' && Number.isFinite(n)) && v[4] > 0 && v[4] <= MAIOR_LADO && v[5] > 0 && v[5] <= MAIOR_LADO
/** As pilhas do arquivo: a que tem um corpo torto sai inteira. */
export function lerObras(valor: unknown): ObraDaCapital[] {
  return Array.isArray(valor) ? valor.slice(0, TETO_DE_PILHAS).flatMap((p: unknown): ObraDaCapital[] => (Array.isArray(p) && p.length > 0 && p.length <= TETO_DA_PILHA && p.every(ehCorpo) ? [p] : [])) : []
}

/** Uma base e o que está em cima dela; o primeiro é a base. Tudo o que ela mostra vai junto, ou não vai. */
export type PilhaDeCorpos = ObraDaCapital

const QUASE_NO_CHAO = 0.01
/** Os corpos em pilhas: o que está no alto fica na menor base que o contém, e o que não tem base embaixo (o lance do aqueduto) é a dele. */
export function empilhar(corpos: readonly CorpoDoMonumento[]): PilhaDeCorpos[] {
  const bases = corpos.filter((c) => c.z0 <= QUASE_NO_CHAO).map((c) => ({ c, cantos: cantosDoRetangulo(c.x, c.y, c.giro, c.w, c.d), pilha: [emNumeros(c)] }))
  const soltos: PilhaDeCorpos[] = []
  for (const c of corpos) {
    if (c.z0 <= QUASE_NO_CHAO) continue
    const dona = bases.filter((b) => dentroDoContorno(b.cantos, c.x, c.y)).reduce<(typeof bases)[number] | null>((menor, b) => (menor === null || b.c.w * b.c.d < menor.c.w * menor.c.d ? b : menor), null)
    if (dona === null) soltos.push([emNumeros(c)])
    else dona.pilha.push(emNumeros(c))
  }
  return [...bases.map((b) => b.pilha), ...soltos]
}

export const cantosDoCorpo = ([, x, y, giro, w, d]: CorpoEmNumeros, folga = 0): readonly Ponto[] => cantosDoRetangulo(x, y, giro, w, d, folga)
