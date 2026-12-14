import type { MapData, Wall } from '../../types/map'
import { papelDaParede } from '../caminhamento/malha'
import { segmentsIntersect } from '../collision'
import { mapaDoPiso } from '../pisos'
import type { Ponto } from './tipos'

/**
 * QUEM OUVIU (R0.3 da rotina de NPC): a onda de um barulho casa por casa, atravessando paredes (o `onda` do protótipo,
 * `docs/design/imersao/rotina/contas.js`). Andar uma casa custa 1 (1,4 na diagonal); cruzar parede custa 8, porta
 * fechada 4, porta aberta nada, porta secreta conta como parede. Onde o custo passa do alcance, o som morreu.
 *
 * Puro: o mapa, a origem e o alcance entram; sai o custo até cada casa de uma caixa em volta da origem. A mesma onda
 * diz quem ouviu (`quemOuviu`) e é a que se desenha: uma lista só para o barulho.
 */

/** Os custos do protótipo (`vida.js`, `cfg.som`). */
export const CUSTO_DA_PAREDE = 8
export const CUSTO_DA_PORTA_FECHADA = 4
/** O tiro do protótipo chega a 24 casas. */
export const ALCANCE_DO_TIRO = 24
const DIAGONAL = Math.SQRT2

export interface OndaDoBarulho {
  /** A caixa, em casas: a coluna e a linha do canto de cima à esquerda e o tamanho. */
  readonly coluna: number
  readonly linha: number
  readonly largura: number
  readonly altura: number
  /** O custo até cada casa da caixa (linha a linha); `Infinity` = o som não chega. */
  readonly custo: Float32Array
  readonly alcance: number
  readonly origem: Ponto
}

/** O custo para cruzar esta parede, ou 0 se ela não segura som (passagem, porta aberta). */
function custoDaParede(w: Wall): number {
  if (w.door !== null && w.door.secret === true) return CUSTO_DA_PAREDE
  const papel = papelDaParede(w)
  if (papel === 'ignora') return 0
  if (papel === 'porta') return w.door?.open === true ? 0 : CUSTO_DA_PORTA_FECHADA
  if (papel === 'trancada') return CUSTO_DA_PORTA_FECHADA
  return CUSTO_DA_PAREDE
}

/** Um heap mínimo pequeno (índice da casa por custo). */
class Fila {
  private readonly casas: number[] = []
  private readonly custos: number[] = []
  get vazia(): boolean {
    return this.casas.length === 0
  }
  por(casa: number, custo: number): void {
    const { casas, custos } = this
    let i = casas.length
    casas.push(casa)
    custos.push(custo)
    while (i > 0) {
      const pai = (i - 1) >> 1
      if ((custos[pai] ?? 0) <= custo) break
      casas[i] = casas[pai] ?? 0
      custos[i] = custos[pai] ?? 0
      i = pai
    }
    casas[i] = casa
    custos[i] = custo
  }
  tirar(): [casa: number, custo: number] {
    const { casas, custos } = this
    const topo: [number, number] = [casas[0] ?? 0, custos[0] ?? 0]
    const ultimaCasa = casas.pop() ?? 0
    const ultimoCusto = custos.pop() ?? 0
    const n = casas.length
    if (n === 0) return topo
    let i = 0
    for (;;) {
      const a = 2 * i + 1
      const b = a + 1
      let menor = i
      let custoMenor = ultimoCusto
      if (a < n && (custos[a] ?? 0) < custoMenor) {
        menor = a
        custoMenor = custos[a] ?? 0
      }
      if (b < n && (custos[b] ?? 0) < custoMenor) menor = b
      if (menor === i) break
      casas[i] = casas[menor] ?? 0
      custos[i] = custos[menor] ?? 0
      i = menor
    }
    casas[i] = ultimaCasa
    custos[i] = ultimoCusto
    return topo
  }
}

/** Uma parede que pesa, com o custo já lido (o passo da onda roda milhares de vezes). */
interface ParedeQuePesa {
  a: Ponto
  b: Ponto
  custo: number
}

/** As paredes do piso que tocam cada casa da caixa (pela caixa da parede), para o passo olhar só as de perto. */
function paredesPorCasa(paredes: readonly Wall[], coluna: number, linha: number, largura: number, altura: number, grid: number): Map<number, ParedeQuePesa[]> {
  const porCasa = new Map<number, ParedeQuePesa[]>()
  for (const w of paredes) {
    const custo = custoDaParede(w)
    if (custo === 0) continue
    const pesa: ParedeQuePesa = { a: { x: w.x1, y: w.y1 }, b: { x: w.x2, y: w.y2 }, custo }
    const c1 = Math.max(coluna, Math.floor(Math.min(w.x1, w.x2) / grid) - 1)
    const c2 = Math.min(coluna + largura - 1, Math.floor(Math.max(w.x1, w.x2) / grid) + 1)
    const l1 = Math.max(linha, Math.floor(Math.min(w.y1, w.y2) / grid) - 1)
    const l2 = Math.min(linha + altura - 1, Math.floor(Math.max(w.y1, w.y2) / grid) + 1)
    for (let l = l1; l <= l2; l += 1) {
      for (let c = c1; c <= c2; c += 1) {
        const i = (l - linha) * largura + (c - coluna)
        const lista = porCasa.get(i)
        if (lista === undefined) porCasa.set(i, [pesa])
        else lista.push(pesa)
      }
    }
  }
  return porCasa
}

/** A onda do barulho em `origem` (px de mundo), no piso `piso`, até `alcance` casas. */
export function ondaDoBarulho(map: MapData, origem: Ponto, alcance: number, piso = 0): OndaDoBarulho {
  const grid = map.grid
  const raio = Math.ceil(alcance)
  const c0 = Math.floor(origem.x / grid)
  const l0 = Math.floor(origem.y / grid)
  // A caixa é o alcance em volta da origem, cortada no mapa: fora dele o som não anda (o tiro que todos ouvem, com
  // alcance maior que o mapa, custa o mapa e não o quadrado do alcance). Origem fora do mapa: a caixa inteira.
  const dentro = c0 >= 0 && l0 >= 0 && c0 < map.width && l0 < map.height
  const coluna = dentro ? Math.max(0, c0 - raio) : c0 - raio
  const linha = dentro ? Math.max(0, l0 - raio) : l0 - raio
  const largura = (dentro ? Math.min(map.width - 1, c0 + raio) : c0 + raio) - coluna + 1
  const altura = (dentro ? Math.min(map.height - 1, l0 + raio) : l0 + raio) - linha + 1
  const custo = new Float32Array(largura * altura).fill(Number.POSITIVE_INFINITY)
  if (grid <= 0 || !(alcance > 0)) return { coluna, linha, largura, altura, custo, alcance, origem }
  const perto = paredesPorCasa(mapaDoPiso(map, piso).walls, coluna, linha, largura, altura, grid)
  const a: Ponto = { x: 0, y: 0 }
  const b: Ponto = { x: 0, y: 0 }
  const cruzar = (lista: readonly ParedeQuePesa[], diagonal: boolean, maior: number): number => {
    let m = maior
    for (const w of lista) {
      if (!segmentsIntersect(a, b, w.a, w.b)) continue
      if (diagonal) return -1
      if (w.custo > m) m = w.custo
    }
    return m
  }
  /** O que custa cruzar de uma casa à outra (a maior parede no meio); `-1` = a diagonal passa raspando numa parede. */
  const travessia = (de: number, para: number, diagonal: boolean): number => {
    const listaDe = perto.get(de)
    const listaPara = perto.get(para)
    // Quase toda casa não tem parede perto: nada a cruzar, sem conta nenhuma.
    if (listaDe === undefined && listaPara === undefined) return 0
    a.x = (coluna + (de % largura) + 0.5) * grid
    a.y = (linha + Math.floor(de / largura) + 0.5) * grid
    b.x = (coluna + (para % largura) + 0.5) * grid
    b.y = (linha + Math.floor(para / largura) + 0.5) * grid
    const m = listaDe === undefined ? 0 : cruzar(listaDe, diagonal, 0)
    return m < 0 || listaPara === undefined ? m : cruzar(listaPara, diagonal, m)
  }
  const fila = new Fila()
  const inicio = (l0 - linha) * largura + (c0 - coluna)
  custo[inicio] = 0
  fila.por(inicio, 0)
  while (!fila.vazia) {
    const [c, k] = fila.tirar()
    if (k > (custo[c] ?? Number.POSITIVE_INFINITY) + 1e-4) continue
    const cx = c % largura
    const cy = Math.floor(c / largura)
    for (let dy = -1; dy <= 1; dy += 1) {
      for (let dx = -1; dx <= 1; dx += 1) {
        if (dx === 0 && dy === 0) continue
        const nx = cx + dx
        const ny = cy + dy
        if (nx < 0 || ny < 0 || nx >= largura || ny >= altura) continue
        const n = ny * largura + nx
        const diagonal = dx !== 0 && dy !== 0
        const extra = travessia(c, n, diagonal)
        if (extra < 0) continue
        const novo = k + (diagonal ? DIAGONAL : 1) + extra
        if (novo < (custo[n] ?? Number.POSITIVE_INFINITY) && novo < alcance) {
          custo[n] = novo
          fila.por(n, novo)
        }
      }
    }
  }
  return { coluna, linha, largura, altura, custo, alcance, origem }
}

/** O custo do som até o ponto `p` (px de mundo); `Infinity` fora da caixa ou onde não chega. */
export function custoAte(onda: OndaDoBarulho, p: Ponto, grid: number): number {
  const c = Math.floor(p.x / grid) - onda.coluna
  const l = Math.floor(p.y / grid) - onda.linha
  if (c < 0 || l < 0 || c >= onda.largura || l >= onda.altura) return Number.POSITIVE_INFINITY
  return onda.custo[l * onda.largura + c] ?? Number.POSITIVE_INFINITY
}

export interface Ouvinte<Id> {
  readonly id: Id
  readonly x: number
  readonly y: number
}

export interface QuemOuviu<Id> {
  readonly id: Id
  readonly custo: number
  /** Ouviu claro: a menos da metade do alcance (o protótipo). */
  readonly claro: boolean
}

/** Quem dos `ouvintes` o som alcançou, do mais perto ao mais longe. */
export function quemOuviu<Id>(onda: OndaDoBarulho, ouvintes: readonly Ouvinte<Id>[], grid: number): QuemOuviu<Id>[] {
  const ouviram: QuemOuviu<Id>[] = []
  for (const o of ouvintes) {
    const custo = custoAte(onda, o, grid)
    if (custo >= onda.alcance) continue
    ouviram.push({ id: o.id, custo, claro: custo <= onda.alcance / 2 })
  }
  ouviram.sort((a, b) => a.custo - b.custo)
  return ouviram
}
