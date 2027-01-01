/**
 * O QUE O GRUPO CONHECE: o chão, célula por célula, e a beira rasgada do papel em branco. Quem corta a folha da jogadora por
 * este chão é `folha.ts`.
 */
import type { ConhecidoDoMundo, MundoDaCena, PontoDoMundo } from '../../types/mapa/mundo'
import type { Lugar, Mundo } from './tipos'
import { GROSSA, borrar, celula, contornos, cortarCantos, criarRuido, noTraco, suave } from './base'

/** De fábrica o lugar misterioso é segredo; o mestre pode abrir esse e fechar qualquer outro. */
export const ehSegredo = (l: Pick<Lugar, 'id' | 'tipo'>, segredos: Readonly<Record<string, boolean>>): boolean => segredos[l.id] ?? l.tipo === 'misterio'

/** O chão conhecido, célula por célula. Vale a ordem: o que foi fechado depois fica fechado. */
export function chaoConhecido(mundo: Pick<Mundo, 'reinos'>, conhecido: readonly ConhecidoDoMundo[]): Uint8Array {
  const { w, h } = GROSSA, m = new Uint8Array(w * h), { de } = mundo.reinos
  for (const g of conhecido) {
    if (g.tipo === 'tudo') m.fill(1)
    else if (g.tipo === 'nada') m.fill(0)
    else if (g.tipo === 'reino') { for (let k = 0; k < m.length; k += 1) if (de[k] === g.id) m[k] = 1 } else noTraco(g.pts, g.raio, GROSSA, (k) => { m[k] = g.tipo === 'fechou' ? 0 : 1 })
  }
  return m
}

/** `campo`: quanto cada célula é conhecida. `linha`: por onde o papel rasga. */
export interface BeiraDoConhecido { campo: Float32Array; linha: Float32Array[] }
/** Quanto do lugar é conhecido, de 0 (papel em branco) a 1, com beira rasgada; e a linha dessa beira. */
export function beiraDoConhecido(chao: ArrayLike<number>, semente: number): BeiraDoConhecido {
  const { w, h, passo } = GROSSA, r = criarRuido(semente ^ 0x1f), liso = borrar(Float32Array.from(chao), w, h, 3, 2), campo = new Float32Array(w * h)
  for (let y = 0; y < h; y += 1) for (let x = 0; x < w; x += 1) { const k = y * w + x; campo[k] = liso[k] + (liso[k] > 0.02 && liso[k] < 0.98 ? r.fbm(x / 9, y / 9, 4) * 0.42 : 0) }
  return { campo, linha: contornos(campo, w, h, 0.5, passo).filter((a) => a.length > 16).map((a) => cortarCantos(a, 2, true)) }
}
export const opacidade = (v: number): number => suave(0.62, 0.4, v)

/** Em volta de onde o grupo começa, a folha já nasce aberta: papel em branco inteiro não diz nada a ninguém. */
export const RAIO_DO_COMECO = 170
/** De onde o grupo parte enquanto o mestre não o pôs em lugar nenhum: a primeira capital, ou o primeiro lugar que houver. */
export const comecoDoGrupo = (mundo: Pick<Mundo, 'lugares'>): Lugar | undefined => mundo.lugares.find((l) => l.tipo === 'capital') ?? mundo.lugares[0]
/** O chão que o grupo conhece agora: o começo e tudo o que o mestre abriu, fechou e fez andar depois. */
export function chaoDoGrupo(mundo: Pick<Mundo, 'reinos' | 'lugares'>, cena: Pick<MundoDaCena, 'conhecido'>): Uint8Array {
  const c = comecoDoGrupo(mundo), comeco: ConhecidoDoMundo[] = c ? [{ tipo: 'abriu', pts: [c.x, c.y], raio: RAIO_DO_COMECO }] : []
  return chaoConhecido(mundo, [...comeco, ...(cena.conhecido ?? [])])
}
/** Onde a jogadora vê o grupo. Sem o mestre o pôr, é o começo, e só se ela o conhece: a bandeira não aponta lugar coberto nem segredo. */
export function grupoParaEla(mundo: Pick<Mundo, 'reinos' | 'lugares'>, cena: Pick<MundoDaCena, 'conhecido' | 'grupo' | 'segredos'>): PontoDoMundo | null {
  if (cena.grupo) return cena.grupo
  const c = comecoDoGrupo(mundo)
  return c && !ehSegredo(c, cena.segredos ?? {}) && chaoDoGrupo(mundo, cena)[celula(GROSSA, c.x, c.y)] ? { x: c.x, y: c.y } : null
}
