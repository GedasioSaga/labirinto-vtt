/**
 * OS MONUMENTOS DE PÉ (P57): de cada parte que o mapa guarda sai o que ela segura. A coluna, a estátua e o muro seguram como uma casa
 * leve; o prédio é oco, com parede no contorno dos corpos que se encostam e um vão onde há uma porta; a arena tem parede em volta com
 * quatro passagens; a galeria e o arco só cobrem. Mestre e jogadora fazem a mesma conta, cada um com as partes que tem. Pura.
 */
import type { MapData } from '../../../types/map'
import type { CasaVista, ObraDaCapital } from '../../../types/mapa/cidade'
import { Blocos, cantosDoRetangulo, caixaDosPontos, comprimento, dentroDoContorno, type Caixa, type Ponto } from '../contas'
import { voltaDoCirculo } from '../modelos'
import { doNumeros, type CorpoEmNumeros } from './corpos'
import type { CorpoDoMonumento, TopoDoCorpo } from './tiposDasObras'

export type FeitioDaObra = 'predio' | 'arena' | 'solido' | 'aberto'

/** Um pedaço de parede, em casas, com o rumo de fora. */
export interface TrechoDaObra {
  readonly a: Ponto
  readonly b: Ponto
  readonly fora: Ponto
}

export interface ParteDePe {
  readonly corpo: CorpoEmNumeros
  readonly pilha: ObraDaCapital
  readonly feitio: Exclude<FeitioDaObra, 'aberto'>
  readonly contorno: readonly Ponto[]
  readonly trechos: readonly TrechoDaObra[]
}

const COBREM: ReadonlySet<TopoDoCorpo> = new Set(['pergola', 'lona', 'bandeira', 'escada', 'aqueduto', 'monte'])
const COM_SALA: ReadonlySet<TopoDoCorpo> = new Set(['telha', 'curva', 'terraco', 'cupula', 'abobada', 'iwan'])
/** Menor que isto não cabe gente dentro: é uma peça maciça. */
const [MENOR_LADO, MENOR_AREA] = [3.5, 20]
/** O redondo e o de oito lados perdem os cantos: precisam de mais para ter sala. */
const MENOR_AREA_REDONDA = 36
/** Até aqui é degrau ou plataforma: anda-se por cima. */
const DEGRAU = 2.6
const NO_CHAO = 1
const LADOS_DO_OVAL = 24
/** O corpo encostado a menos que isto é o mesmo prédio, e a parede entre os dois some. */
const ENCOSTA = 0.15
const MENOR_TRECHO = 0.05

const NENHUMA_OBRA: readonly ObraDaCapital[] = []
const obrasVistas = new WeakMap<readonly CasaVista[], readonly ObraDaCapital[]>()

/** As partes dos monumentos: todas, no mestre; as que ela já viu, na jogadora. */
export function obrasDoMapa({ cidade, casasVistas }: Partial<Pick<MapData, 'cidade' | 'casasVistas'>>): readonly ObraDaCapital[] {
  if (cidade !== undefined) return cidade.obras ?? NENHUMA_OBRA
  if (casasVistas === undefined) return NENHUMA_OBRA
  const antes = obrasVistas.get(casasVistas)
  if (antes !== undefined) return antes
  const obras = casasVistas.flatMap(({ o }) => (o === undefined ? [] : [o]))
  obrasVistas.set(casasVistas, obras)
  return obras
}

/** O nome do lugar da parte: só o que se vê dela. */
export const nomeDoCorpo = ([, x, y, , w, d]: CorpoEmNumeros): string => `o${[x, y, w, d].map((v) => Math.round(v * 100).toString(36)).join('_')}`

export function feitioDoCorpo({ f, w, d, z0, z1, topo, aguas }: CorpoDoMonumento): FeitioDaObra {
  if (topo === 'oval' || topo === 'pista') return 'arena'
  if (z0 > NO_CHAO || z1 < DEGRAU || COBREM.has(topo) || (topo === 'telha' && aguas === 1)) return 'aberto'
  const cabe = Math.min(w, d) >= MENOR_LADO && w * d >= (f === 0 ? MENOR_AREA : MENOR_AREA_REDONDA)
  // O quiosque do jardim: só telhado e colunas.
  if (!cabe && f === 2 && topo === 'curva') return 'aberto'
  // O tambor de oito lados é a base de uma cúpula; o bloco liso alto é pedra maciça, como o degrau do zigurate.
  return cabe && (COM_SALA.has(topo) || (topo === 'plano' && f === 2)) ? 'predio' : 'solido'
}

/** O contorno do corpo, sempre no mesmo sentido: retângulo, oval, oito lados ou pista com uma ponta redonda. */
export function contornoDoCorpo({ f, x, y, giro, w, d }: Pick<CorpoDoMonumento, 'f' | 'x' | 'y' | 'giro' | 'w' | 'd'>): readonly Ponto[] {
  if (f === 0) return cantosDoRetangulo(x, y, giro, w, d)
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const noMapa = ([u, v]: Ponto): Ponto => [x + u * co - v * si, y + u * si + v * co]
  if (f === 1) return voltaDoCirculo(0, 0, 1, LADOS_DO_OVAL).map(([u, v]) => noMapa([(u * w) / 2, (v * d) / 2]))
  if (f === 2) return Array.from({ length: 8 }, (_, k): Ponto => noMapa([(Math.cos(((k + 0.5) * Math.PI) / 4) * w) / 2 / Math.cos(Math.PI / 8), (Math.sin(((k + 0.5) * Math.PI) / 4) * d) / 2 / Math.cos(Math.PI / 8)]))
  const raio = d / 2
  const ponta = Array.from({ length: 9 }, (_, k): Ponto => [-w / 2 + raio - Math.sin((k * Math.PI) / 8) * raio, Math.cos((k * Math.PI) / 8) * raio])
  return [...ponta, [w / 2, -raio], [w / 2, raio]].map(([u, v]) => noMapa([u, v]))
}

/** A parte do trecho que fica dentro do contorno convexo, de 0 a 1; `null` = nenhuma. */
function dentroDoConvexo(a: Ponto, b: Ponto, P: readonly Ponto[], sentido: number): readonly [number, number] | null {
  let [t0, t1] = [0, 1]
  for (let i = 0; i < P.length; i += 1) {
    const [p, q] = [P[i], P[(i + 1) % P.length]]
    const lado = ([x, y]: Ponto): number => ((q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0])) * sentido
    const [da, db] = [lado(a), lado(b)]
    if (da < 0 && db < 0) return null
    if (da < 0) t0 = Math.max(t0, da / (da - db))
    else if (db < 0) t1 = Math.min(t1, da / (da - db))
  }
  return t1 - t0 > 1e-6 ? [t0, t1] : null
}

const sentidoDe = (P: readonly Ponto[]): number => Math.sign(P.reduce((s, [x, y], i) => { const [bx, by] = P[(i + 1) % P.length]; return s + x * by - bx * y }, 0)) || 1

/** Os lados do contorno, sem os pedaços que `cortes` tira. */
function ladosSem(P: readonly Ponto[], sentido: number, cortes: (a: Ponto, b: Ponto, fora: Ponto) => readonly (readonly [number, number])[]): TrechoDaObra[] {
  return P.flatMap((a, i): TrechoDaObra[] => {
    const b = P[(i + 1) % P.length]
    const longo = comprimento(b[0] - a[0], b[1] - a[1])
    if (longo < MENOR_TRECHO) return []
    const fora: Ponto = [((b[1] - a[1]) / longo) * sentido, (-(b[0] - a[0]) / longo) * sentido]
    const em = (t: number): Ponto => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
    const trechos: TrechoDaObra[] = []
    let ate = 0
    for (const [t0, t1] of [...cortes(a, b, fora), [1, 1] as const].sort((m, n) => m[0] - n[0])) { // as const: o fim do lado
      if ((t0 - ate) * longo > MENOR_TRECHO) trechos.push({ a: em(ate), b: em(t0), fora })
      ate = Math.max(ate, t1)
    }
    return trechos
  })
}

/** O vão de uma porta: as duas pontas dela, em casas. */
export type VaoDaObra = readonly [Ponto, Ponto]
const NA_PAREDE = 0.35

/** A arena se abre nos quatro rumos dela. */
const PASSAGEM_DA_ARENA = 3.2
function passagensDaArena({ x, y, giro, w, d }: CorpoDoMonumento): VaoDaObra[] {
  const [co, si] = [Math.cos(giro), Math.sin(giro)]
  const meio = PASSAGEM_DA_ARENA / 2
  return ([[w / 2, 0], [-w / 2, 0], [0, d / 2], [0, -d / 2]] as const).map(([u, v]): VaoDaObra => { // as const: os quatro rumos
    const [cx, cy] = [x + u * co - v * si, y + u * si + v * co]
    const [tx, ty] = u === 0 ? [co, si] : [-si, co]
    return [[cx - tx * meio, cy - ty * meio], [cx + tx * meio, cy + ty * meio]]
  })
}

/** Quanto do lado `a`–`b` o vão abre. Fora da linha dele, nada. */
function aberturaNoLado(a: Ponto, b: Ponto, [p, q]: VaoDaObra, folga: number): readonly [number, number][] {
  const [dx, dy] = [b[0] - a[0], b[1] - a[1]]
  const l2 = dx * dx + dy * dy
  const em = ([x, y]: Ponto): number => ((x - a[0]) * dx + (y - a[1]) * dy) / l2
  const longe = ([x, y]: Ponto): number => Math.abs((x - a[0]) * dy - (y - a[1]) * dx) / Math.sqrt(l2)
  if (longe(p) > folga || longe(q) > folga) return []
  const [t0, t1] = [Math.max(0, Math.min(em(p), em(q))), Math.min(1, Math.max(em(p), em(q)))]
  return t1 > t0 ? [[t0, t1]] : []
}

/** O que está de pé, com as paredes já abertas em cada vão. */
export function partesDePe(obras: readonly ObraDaCapital[], vaos: readonly VaoDaObra[]): readonly ParteDePe[] {
  const crus = obras.flatMap((pilha) => pilha.flatMap((corpo) => {
    const c = doNumeros(corpo)
    const feitio = feitioDoCorpo(c)
    if (feitio === 'aberto') return []
    const contorno = contornoDoCorpo(c)
    return [{ c, corpo, pilha, feitio, contorno, sentido: sentidoDe(contorno), caixa: caixaDosPontos(contorno, ENCOSTA) }]
  }))
  const predios = new Blocos<(typeof crus)[number]>(16)
  for (const p of crus) if (p.feitio === 'predio') predios.por(p.caixa, p)
  const porLugar = new Blocos<VaoDaObra>(16)
  for (const v of vaos) porLugar.por(caixaDosPontos(v, NA_PAREDE), v)
  // A cúpula pequena e a claraboia pousadas no telhado não chegam ao chão da sala.
  const noTelhado = ({ c, feitio }: (typeof crus)[number]): boolean => feitio === 'solido' && predios.perto([c.x, c.y, c.x, c.y]).some((p) => dentroDoContorno(p.contorno, c.x, c.y))
  return crus.filter((p) => !noTelhado(p)).map(({ c, corpo, pilha, feitio, contorno, sentido, caixa }): ParteDePe => {
    const vizinhos = feitio === 'predio' ? predios.perto(caixa).filter((v) => v.corpo !== corpo) : []
    const daqui = feitio === 'predio' ? porLugar.perto(caixa) : []
    const passagens = feitio === 'arena' ? passagensDaArena(c) : []
    const trechos = ladosSem(contorno, sentido, (a, b, fora) => {
      const [fa, fb]: readonly [Ponto, Ponto] = [[a[0] + fora[0] * ENCOSTA, a[1] + fora[1] * ENCOSTA], [b[0] + fora[0] * ENCOSTA, b[1] + fora[1] * ENCOSTA]]
      return [
        ...vizinhos.flatMap((v) => { const corte = dentroDoConvexo(fa, fb, v.contorno, v.sentido); return corte === null ? [] : [corte] }),
        ...daqui.flatMap((v) => aberturaNoLado(a, b, v, NA_PAREDE)),
        ...passagens.flatMap((v) => aberturaNoLado(a, b, v, 1)),
      ]
    })
    return { corpo, pilha, feitio, contorno, trechos }
  })
}

export const caixaDaParte = ({ contorno }: ParteDePe): Caixa => caixaDosPontos(contorno, ENCOSTA)

/** Os prédios que se encostam são um só: cada grupo é uma lista de partes. */
export function gruposDePredios(partes: readonly ParteDePe[]): readonly (readonly ParteDePe[])[] {
  const predios = partes.filter((p) => p.feitio === 'predio')
  const perto = new Blocos<number>(16)
  predios.forEach((p, i) => perto.por(caixaDaParte(p), i))
  const dono = predios.map((_, i) => i)
  const raiz = (i: number): number => { let r = i; while (dono[r] !== r) r = dono[r]; return r }
  const sentidos = predios.map((p) => sentidoDe(p.contorno))
  const encostam = (i: number, k: number): boolean => predios[i].contorno.some((a, n, P) => {
    const b = P[(n + 1) % P.length]
    const longo = comprimento(b[0] - a[0], b[1] - a[1]) || 1
    const [fx, fy] = [((b[1] - a[1]) / longo) * sentidos[i] * ENCOSTA, (-(b[0] - a[0]) / longo) * sentidos[i] * ENCOSTA]
    return dentroDoConvexo([a[0] + fx, a[1] + fy], [b[0] + fx, b[1] + fy], predios[k].contorno, sentidos[k]) !== null
  })
  predios.forEach((p, i) => {
    for (const k of perto.perto(caixaDaParte(p))) if (k !== i && raiz(k) !== raiz(i) && encostam(i, k)) dono[raiz(k)] = raiz(i)
  })
  const grupos = new Map<number, ParteDePe[]>()
  predios.forEach((p, i) => grupos.set(raiz(i), [...(grupos.get(raiz(i)) ?? []), p]))
  return [...grupos.values()]
}
