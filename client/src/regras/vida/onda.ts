import type { MapData, Region, Wall } from '../../types/map'
import { papelDaParede } from '../../lib/caminhamento/malha'
import { segmentsIntersect } from '../../lib/collision'
import { mapaDoPiso } from '../../lib/pisos'
import { comAsCasasDeParede } from '../cidade/paredes'
import { paredesComVaoDasPortas } from '../vaoDaPorta'
import { pointInPolygonInclusive, roomsAt } from '../../lib/roomNesting'

/**
 * A ONDA DO BARULHO (R3.1 da rotina de NPC, `docs/design/imersao/rotina/DESENHO.md` §3, "Ouvidos"): cada barulho solta
 * uma onda pelo mapa, casa por casa (o `onda` do protótipo, `contas.js`). Casa livre custa 1 (1,4 na diagonal); cruzar
 * porta fechada custa mais 4, parede mais 8; porta aberta nada; porta secreta conta como parede. Onde o custo passa do
 * alcance, o som morreu. Veio de `lib/vida/ouvir.ts` (R0.3), que agora só reexporta daqui.
 *
 * A SALA SECRETA SEGURA O SOM: o barulho nascido nela para na parede dela (a mancha também) até o mestre clicar em
 * "Deixar ouvirem". Ninguém de fora ouve, NPC ou jogador; quem está dentro ouve. Vale para todo barulho, a luta também.
 *
 * BARULHO SÓ CHAMA: nunca leva a suspeita a 100 (`suspeitaPeloBarulho`). No TERCEIRO barulho no mesmo lugar, o guarda
 * não vai mais e fica arisco (`reacaoAoBarulho`).
 *
 * Puro (muro `regras-puras`): o mapa, a origem e o alcance entram; sai o custo até cada casa de uma caixa em volta da
 * origem. A mesma onda diz quem ouviu e é a que se desenha: uma lista só para o barulho.
 */

/** O que custa ao som cruzar, em casas: a porta fechada e a parede (o `cfg.som` do protótipo). */
export interface CustosDoSom {
  porta: number
  parede: number
}

export const CUSTOS_DO_SOM: Readonly<CustosDoSom> = { porta: 4, parede: 8 }
export const CUSTO_DA_PAREDE = CUSTOS_DO_SOM.parede
export const CUSTO_DA_PORTA_FECHADA = CUSTOS_DO_SOM.porta
const DIAGONAL = Math.SQRT2

export interface OndaDoBarulho {
  /** A caixa, em casas: a coluna e a linha do canto de cima à esquerda e o tamanho. */
  readonly coluna: number
  readonly linha: number
  readonly largura: number
  readonly altura: number
  /** O custo até cada casa da caixa (linha a linha); `Infinity` = o som não chega. */
  readonly custo: Float32Array
  /**
   * Quantas paredes ou portas fechadas o caminho mais barato cruzou até cada casa (o som pela porta lê para abafar:
   * `regras/somPelaPorta.ts`). Ausente na onda montada à mão (os testes); quem lê trata como 0.
   */
  readonly barreiras?: Uint8Array
  readonly alcance: number
  readonly origem: { readonly x: number; readonly y: number }
}

interface Ponto {
  x: number
  y: number
}

/** O custo para cruzar esta parede, ou 0 se ela não segura som (passagem, porta aberta). */
function custoDaParede(w: Wall, custos: CustosDoSom): number {
  if (w.door !== null && w.door.secret === true) return custos.parede
  const papel = papelDaParede(w)
  if (papel === 'ignora') return 0
  if (papel === 'porta') return w.door?.open === true ? 0 : custos.porta
  if (papel === 'trancada') return custos.porta
  return custos.parede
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
function paredesPorCasa(paredes: readonly Wall[], custos: CustosDoSom, caixa: { coluna: number; linha: number; largura: number; altura: number }, grid: number): Map<number, ParedeQuePesa[]> {
  const { coluna, linha, largura, altura } = caixa
  const porCasa = new Map<number, ParedeQuePesa[]>()
  for (const w of paredes) {
    const custo = custoDaParede(w, custos)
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
export function ondaDoBarulho(map: MapData, origem: Ponto, alcance: number, piso = 0, custos: CustosDoSom = CUSTOS_DO_SOM): OndaDoBarulho {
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
  const barreiras = new Uint8Array(largura * altura)
  if (grid <= 0 || !(alcance > 0)) return { coluna, linha, largura, altura, custo, barreiras, alcance, origem }
  const perto = paredesPorCasa(comAsCasasDeParede(paredesComVaoDasPortas(mapaDoPiso(map, piso).walls), map, piso, null), custos, { coluna, linha, largura, altura }, grid)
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
          barreiras[n] = Math.min(255, (barreiras[c] ?? 0) + (extra > 0 ? 1 : 0))
          fila.por(n, novo)
        }
      }
    }
  }
  return { coluna, linha, largura, altura, custo, barreiras, alcance, origem }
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

// ------------------------------------------------------------------ a sala secreta segura o som

/** A sala secreta onde o barulho nasce (a mais de dentro que é secreta); `null` = fora de sala secreta. */
export function salaSecretaDoBarulho(map: MapData, origem: Ponto, piso = 0): Region | null {
  return roomsAt(mapaDoPiso(map, piso).regions, origem).find((r) => r.secret === true) ?? null
}

/** A onda presa na sala: toda casa com o meio fora dela vira `Infinity` (a mancha para na parede). */
export function ondaPresaNaSala(onda: OndaDoBarulho, sala: Region, grid: number): OndaDoBarulho {
  const custo = new Float32Array(onda.custo)
  for (let i = 0; i < custo.length; i += 1) {
    if (!Number.isFinite(custo[i] ?? Number.POSITIVE_INFINITY)) continue
    const meio = { x: (onda.coluna + (i % onda.largura) + 0.5) * grid, y: (onda.linha + Math.floor(i / onda.largura) + 0.5) * grid }
    if (!pointInPolygonInclusive(meio, sala.points)) custo[i] = Number.POSITIVE_INFINITY
  }
  return { ...onda, custo }
}

export interface EntradaDoBarulhoNaCena {
  map: MapData
  origem: Ponto
  /** Até onde se ouve, em casas. */
  alcance: number
  piso?: number
  custos?: CustosDoSom
  /** A sala secreta segura o som (`VidaDaCena.secretaSegura`). Ausente = segura. */
  secretaSegura?: boolean
  /** O mestre clicou em "Deixar ouvirem": o som sai da sala secreta como de qualquer outra. */
  deixado?: boolean
}

export interface OndaNaCena {
  onda: OndaDoBarulho
  /** A sala secreta que segurou o som; `null` = o som andou solto. */
  presa: Region | null
}

/**
 * A onda de um barulho na cena, já presa na sala secreta quando é o caso: a MESMA para quem decide quem ouve (NPC e
 * jogador) e para a mancha que o mestre vê. Quem chama não refaz a conta por conta própria.
 */
export function ondaDoBarulhoNaCena(e: EntradaDoBarulhoNaCena): OndaNaCena {
  const piso = e.piso ?? 0
  const onda = ondaDoBarulho(e.map, e.origem, e.alcance, piso, e.custos ?? CUSTOS_DO_SOM)
  if (e.secretaSegura === false || e.deixado === true) return { onda, presa: null }
  const sala = salaSecretaDoBarulho(e.map, e.origem, piso)
  return sala === null ? { onda, presa: null } : { onda: ondaPresaNaSala(onda, sala, e.map.grid), presa: sala }
}

// ------------------------------------------------------------------ barulho só chama; o terceiro deixa arisco

/** O barulho de um jogador sobe a suspeita até isto (o `40`/`60` do protótipo), nunca a 100: só chama. */
export const SUSPEITA_DO_BARULHO = { claro: 60, longe: 40, teto: 99 } as const

/** A suspeita depois de um barulho que o jogador fez e o guarda ouviu: chama, nunca flagra. */
export function suspeitaPeloBarulho(atual: number, claro: boolean): number {
  if (atual >= SUSPEITA_DO_BARULHO.teto) return atual
  return Math.min(SUSPEITA_DO_BARULHO.teto, Math.max(atual, claro ? SUSPEITA_DO_BARULHO.claro : SUSPEITA_DO_BARULHO.longe))
}

/** O que o guarda lembra de um barulho que ouviu (posição em px de mundo, instante em ms). */
export interface OuvidoDoGuarda {
  readonly x: number
  readonly y: number
  readonly t: number
  readonly claro: boolean
  /** Ele foi ver este. */
  readonly foi: boolean
}

/** Os números do terceiro barulho (o protótipo: `guarda.arisco` 120 s, "iguais" a 3 casas, "recente" em 10 s). */
export const OUVIDO = {
  /** O guarda esquece um barulho depois disto (ms). */
  memoriaMs: 120_000,
  /** Dois barulhos a menos disto (casas) são no "mesmo lugar". */
  mesmoLugarCasas: 3,
  /** Já foi ver isto de vezes no mesmo lugar: o próximo não o tira do lugar. */
  vezesAteArisco: 2,
  /** Um barulho de longe seguido de outro em até isto (ms) conta como claro. */
  recenteMs: 10_000,
  /** Arisco dura isto (ms). */
  ariscoMs: 120_000,
} as const

export type Reacao = 'vai' | 'olha' | 'arisco'

export interface ReacaoAoBarulho {
  reacao: Reacao
  /** A memória dele depois deste barulho (os velhos esquecidos, este anotado). */
  ouvidos: OuvidoDoGuarda[]
  /** Contou como claro (claro de verdade, ou um de longe logo depois de outro). */
  claro: boolean
}

/**
 * Como o guarda reage a um barulho que ouviu: vai ver (claro, e ninguém foi antes dele), só olha, ou, no TERCEIRO no
 * mesmo lugar (já foi ver dois), não vai e fica arisco. `podeIr` é falso quando outro guarda já vai ver este barulho.
 * `passo`: o barulho é um passo de jogador. Fica na memória (o 2º de longe em 10 s conta como claro), mas fica fora da
 * regra do terceiro barulho: passo nunca deixa arisco (o `b.tipo !== 'passo'` do protótipo, `vida.js`).
 */
export function reacaoAoBarulho(ouvidos: readonly OuvidoDoGuarda[], barulho: Ponto, agora: number, claroDeVerdade: boolean, podeIr: boolean, grid: number, passo = false): ReacaoAoBarulho {
  const lembra = ouvidos.filter((o) => agora - o.t < OUVIDO.memoriaMs)
  const perto = OUVIDO.mesmoLugarCasas * grid
  const jaFoi = lembra.filter((o) => o.foi && Math.hypot(o.x - barulho.x, o.y - barulho.y) < perto).length
  const recente = lembra.some((o) => agora - o.t < OUVIDO.recenteMs && !o.claro)
  const claro = claroDeVerdade || recente
  if (!passo && jaFoi >= OUVIDO.vezesAteArisco) return { reacao: 'arisco', ouvidos: [...lembra, { x: barulho.x, y: barulho.y, t: agora, claro: claroDeVerdade, foi: false }], claro }
  const vai = claro && podeIr
  return { reacao: vai ? 'vai' : 'olha', ouvidos: [...lembra, { x: barulho.x, y: barulho.y, t: agora, claro: claroDeVerdade, foi: vai }], claro }
}
