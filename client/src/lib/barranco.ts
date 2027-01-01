import type { AlturaDoBarranco, BarrancoDoMapa, MapData, MaterialDoBarranco, QuadradoAlto, RampaDeBarranco, RegionPoint, RiscoDeBarranco, Wall } from '../types/map'
import { caminhoMoraEm, caminhosParaJogador, maioriaEm } from './penhasco'
import { pisoDe } from './pisos'
import { chaikin, dist, limitar, maisPerto, reamostrar, suave, type Pt } from './doBarranco/curvas'
import { barrancoEstaVazio } from './doBarranco/leitura'
import {
  alturaDoRisco,
  chaveDoQuadrado,
  ESPESSURA_DO_PROTOTIPO,
  escalaDoBarranco,
  NIVEL_MAXIMO,
  QUADRADO_DO_PROTOTIPO,
  RAMPA_EM_QUADRADOS,
  RISCO_MINIMO,
  ROLO_DA_PONTA,
  VISTA_MIN,
} from './doBarranco/medidas'

export {
  alturaDoRisco,
  escalaDoBarranco,
  NIVEL_MAXIMO,
  QUADRADO_DO_PROTOTIPO,
  RAIO_DO_PINCEL_DA_AREA,
  VIRAR_MS,
} from './doBarranco/medidas'
export type { AreaDoBarranco, ModoDoBarranco, PincelDaArea } from './doBarranco/medidas'
export { barrancoEstaVazio, barrancoOuVazio, barrancoVazio, comBarranco, lerBarranco } from './doBarranco/leitura'

// MATERIAL PELO CHÃO (17/11/2026): `material` é campo NOVO e OPCIONAL do risco e do quadrado alto
// (`types/map.ts`). Ausente = Automático (o material sai do chão pintado no lado alto,
// `lib/materialDoBarranco.ts`): o mapa de antes abre igual.

/**
 * BARRANCO (protótipo aprovado em 28/10/2026, `docs/design/barranco/`): a
 * parede de terra que dá parte alta e parte baixa ao mapa. Desde 28/10 o
 * mestre escolhe entre ele e o Penhasco (`lib/penhasco.ts`) em qualquer tipo
 * de mapa; os dois convivem.
 *
 * Dois jeitos de desenhar, que convivem:
 * - RISCO: a beira de cima, cortada livre, com o lado baixo (`lado`) para onde
 *   a parede cai. As pontas afinam até sumir: é por fora delas que a ficha passa.
 * - ÁREA ALTA: quadrados com nível de 1 a 3; a borda de cada nível vira
 *   barranco sozinha, e os meios das arestas viram curva (a beira não segue a
 *   grade, decisão 3 de 28/10).
 * A RAMPA é um vão de terra: o barranco mais perto do ponto abre 2 quadrados.
 *
 * Segura o ANDAR, não a visão: `segmentosQueSeguram` dá as duas beiradas da
 * faixa de terra (fora das rampas), afastadas o raio da ficha, que o arrasto,
 * o andar por clique e a batalha testam.
 *
 * Folha de propósito (só tipos, `pisos` e o corte de caminho do penhasco):
 * quem desenha (`pixi/drawBarranco.ts`) e quem anda importam daqui.
 */

// ---------------------------------------------------------------------------
// Geometria (porte de `prototipo/index.html`; pontos como [x, y] ou [x, y, t])

/** Um vão de rampa no barranco: centro a `s` px do começo da beira, `w` px de largura. */
export interface VaoDoBarranco {
  s: number
  w: number
  rampaId: string
}

/**
 * Um barranco pronto para desenhar e colidir: a beira de cima (`lip`), a
 * normal de cada trecho para o lado BAIXO (`sn`), a de cada ponto (`un`, e
 * `vn` em esquadro: a quina reta continua reta) e a espessura de cada ponto (`t`).
 */
export interface GeoDoBarranco {
  tipo: 'risco' | 'area'
  /** O id do risco, ou `area:<nivel>:<n>`. */
  id: string
  /** O degrau da área (1 a 3); 0 no risco. */
  nivel: number
  fechado: boolean
  lip: Pt[]
  s: Float64Array
  len: number
  nSeg: number
  sn: Pt[]
  un: Pt[]
  vn: Pt[]
  t: number[]
  vaos: VaoDoBarranco[]
}

type Base = Omit<GeoDoBarranco, 'tipo' | 'id' | 'nivel' | 't' | 'vaos'>

function completarGeo(lip: Pt[], fechado: boolean, sinal: number): Base {
  const n = lip.length
  const s = new Float64Array(n)
  let acc = 0
  for (let i = 1; i < n; i += 1) {
    acc += dist(lip[i - 1], lip[i])
    s[i] = acc
  }
  const len = fechado ? acc + dist(lip[n - 1], lip[0]) : acc
  const nSeg = fechado ? n : n - 1
  const sn: Pt[] = []
  for (let i = 0; i < nSeg; i += 1) {
    const a = lip[i]
    const b = lip[(i + 1) % n]
    const tx = b[0] - a[0]
    const ty = b[1] - a[1]
    const l = Math.hypot(tx, ty) || 1
    sn.push([(-ty / l) * sinal, (tx / l) * sinal])
  }
  const un: Pt[] = []
  const vn: Pt[] = []
  for (let i = 0; i < n; i += 1) {
    const n1 = fechado ? sn[(i - 1 + n) % n] : sn[Math.max(0, i - 1)]
    const n2 = fechado ? sn[i % nSeg] : sn[Math.min(nSeg - 1, i)]
    let mx = n1[0] + n2[0]
    let my = n1[1] + n2[1]
    const ml = Math.hypot(mx, my)
    if (ml < 1e-6) {
      mx = n2[0]
      my = n2[1]
    } else {
      mx /= ml
      my /= ml
    }
    const c = Math.max(0.5, mx * n1[0] + my * n1[1])
    un.push([mx, my])
    vn.push([mx / c, my / c])
  }
  return { fechado, lip, s, len, nSeg, sn, un, vn }
}

function fatorDaVista(un: Pt): number {
  return VISTA_MIN + (1 - VISTA_MIN) * Math.max(0, un[1])
}

/** Um ponto da beira a `s` px do começo, com a normal (para o lado baixo) e a espessura dali. */
export interface PontoDaBeira {
  x: number
  y: number
  ux: number
  uy: number
  t: number
}

export function pontoEm(geo: GeoDoBarranco, s: number): PontoDaBeira {
  const { lip, fechado, len } = geo
  const n = lip.length
  const ss = fechado ? ((s % len) + len) % len : limitar(s, 0, len)
  let i = 0
  let lo = 0
  let hi = n - 1
  while (lo <= hi) {
    const m = (lo + hi) >> 1
    if (geo.s[m] <= ss) {
      i = m
      lo = m + 1
    } else hi = m - 1
  }
  if (!fechado && i >= n - 1) i = n - 2
  const j = (i + 1) % n
  const s0 = geo.s[i]
  const s1 = j === 0 ? len : geo.s[j]
  const u = s1 > s0 ? (ss - s0) / (s1 - s0) : 0
  const a = lip[i]
  const b = lip[j]
  const ux = geo.un[i][0] + (geo.un[j][0] - geo.un[i][0]) * u
  const uy = geo.un[i][1] + (geo.un[j][1] - geo.un[i][1]) * u
  const ul = Math.hypot(ux, uy) || 1
  return { x: a[0] + (b[0] - a[0]) * u, y: a[1] + (b[1] - a[1]) * u, ux: ux / ul, uy: uy / ul, t: geo.t[i] + (geo.t[j] - geo.t[i]) * u }
}

/** O ponto da beira mais perto de `p`: distância, posição ao longo (`s`) e o trecho (`i`). */
export function pertoDoGeo(geo: GeoDoBarranco, p: RegionPoint): { d: number; s: number; x: number; y: number; i: number } {
  let melhor = { d: Infinity, s: 0, x: 0, y: 0, i: 0 }
  const n = geo.lip.length
  for (let i = 0; i < geo.nSeg; i += 1) {
    const a = geo.lip[i]
    const b = geo.lip[(i + 1) % n]
    const r = maisPerto(p.x, p.y, a[0], a[1], b[0], b[1])
    if (r.d < melhor.d) {
      const s1 = (i + 1) % n === 0 ? geo.len : geo.s[i + 1]
      melhor = { d: r.d, s: geo.s[i] + (s1 - geo.s[i]) * r.u, x: r.x, y: r.y, i }
    }
  }
  return melhor
}

/** O trecho `i` cai inteiro dentro de uma rampa? (Inteiro: a rampa cobre a emenda e não sobra fresta.) */
export function trechoNaRampa(geo: GeoDoBarranco, i: number): boolean {
  if (geo.vaos.length === 0) return false
  const s0 = geo.s[i]
  const s1 = (i + 1) % geo.lip.length === 0 ? geo.len : geo.s[i + 1]
  for (const v of geo.vaos) {
    const ini = v.s - v.w / 2
    if (geo.fechado) {
      const a = (((s0 - ini) % geo.len) + geo.len) % geo.len
      if (a + (s1 - s0) <= v.w) return true
    } else if (s0 >= ini && s1 <= ini + v.w) return true
  }
  return false
}

/** Corridas contínuas de pontos (índices) cujos trechos não são rampa. */
export interface Corrida {
  idx: number[]
  fechada: boolean
}

export function corridas(geo: GeoDoBarranco): Corrida[] {
  const { nSeg, fechado, lip } = geo
  const n = lip.length
  const pula = (i: number): boolean => trechoNaRampa(geo, i)
  const lista: Corrida[] = []
  let atual: number[] | null = null
  if (fechado) {
    let ini = -1
    for (let i = 0; i < nSeg; i += 1) {
      if (pula(i)) {
        ini = i
        break
      }
    }
    if (ini < 0) return [{ idx: Array.from({ length: n }, (_, i) => i), fechada: true }]
    for (let k = 1; k <= nSeg; k += 1) {
      const i = (ini + k) % nSeg
      if (pula(i)) {
        if (atual !== null) lista.push({ idx: atual, fechada: false })
        atual = null
      } else {
        if (atual === null) atual = [i]
        atual.push((i + 1) % n)
      }
    }
  } else {
    for (let i = 0; i < nSeg; i += 1) {
      if (pula(i)) {
        if (atual !== null) lista.push({ idx: atual, fechada: false })
        atual = null
      } else {
        if (atual === null) atual = [i]
        atual.push(i + 1)
      }
    }
  }
  if (atual !== null) lista.push({ idx: atual, fechada: false })
  return lista
}

function geoDoRisco(r: RiscoDeBarranco, escala: number, mostra: number): GeoDoBarranco | null {
  const pts = r.pontos.map((p) => [p.x, p.y])
  const lip = reamostrar(chaikin(reamostrar(pts, 10 * escala), 2, false), 5 * escala)
  if (lip.length < 2) return null
  const base = completarGeo(lip, false, mostra >= 0 ? 1 : -1)
  if (base.len < 8 * escala) return null
  const t0 = ESPESSURA_DO_PROTOTIPO[alturaDoRisco(r)] * escala * Math.abs(mostra)
  // As pontas afinam até sumir: o barranco morre no chão, e é por ali que a ficha passa.
  const rolo = Math.min(ROLO_DA_PONTA * escala, base.len * 0.3)
  const t = Array.from(base.s, (s, i) => t0 * suave(Math.min(s, base.len - s) / rolo) * fatorDaVista(base.un[i]))
  return { ...base, tipo: 'risco', id: r.id, nivel: 0, t, vaos: [] }
}

/** O lado baixo de um risco novo: a parede cai para o sul; na vertical, para o leste. */
export function ladoInicial(pontos: readonly RegionPoint[]): 1 | -1 {
  let nx = 0
  let ny = 0
  for (let i = 1; i < pontos.length; i += 1) {
    nx += -(pontos[i].y - pontos[i - 1].y)
    ny += pontos[i].x - pontos[i - 1].x
  }
  const l = Math.hypot(nx, ny) || 1
  if (Math.abs(ny / l) > 0.2) return ny > 0 ? 1 : -1
  return nx > 0 ? 1 : -1
}

/** Uma aresta de quadrado na beira de uma região de quadrados (cantos em quadrados), com a espessura `t` dali. */
export interface ArestaDeQuadrado {
  a: Pt
  b: Pt
  t: number
}

type Aresta = ArestaDeQuadrado

/**
 * As beiras da região de quadrados `dentro`, por aresta de quadrado,
 * encadeadas em laços (o de dentro do buraco também). `quadrados` são os
 * candidatos (os que não estão `dentro` não contam); `espessura` é o `t` de
 * cada aresta. A Área alta e o abismo pintado (`lib/abismoPintado.ts`) saem daqui.
 */
export function lacosDosQuadrados(
  quadrados: readonly { x: number; y: number }[],
  dentro: (x: number, y: number) => boolean,
  espessura: (x: number, y: number) => number = () => 0,
): ArestaDeQuadrado[][] {
  const arestas: Aresta[] = []
  for (const q of quadrados) {
    const { x, y } = q
    if (!dentro(x, y)) continue
    const t = espessura(x, y)
    if (!dentro(x, y - 1)) arestas.push({ a: [x + 1, y], b: [x, y], t })
    if (!dentro(x, y + 1)) arestas.push({ a: [x, y + 1], b: [x + 1, y + 1], t })
    if (!dentro(x - 1, y)) arestas.push({ a: [x, y], b: [x, y + 1], t })
    if (!dentro(x + 1, y)) arestas.push({ a: [x + 1, y + 1], b: [x + 1, y], t })
  }
  const porInicio = new Map<string, number[]>()
  arestas.forEach((e, i) => {
    const chave = `${e.a[0]},${e.a[1]}`
    const lista = porInicio.get(chave)
    if (lista === undefined) porInicio.set(chave, [i])
    else lista.push(i)
  })
  const usada = new Uint8Array(arestas.length)
  const curva = (dx: number, dy: number, e: Aresta): number => dx * (e.b[1] - e.a[1]) - dy * (e.b[0] - e.a[0])
  const lacos: Aresta[][] = []
  for (let i0 = 0; i0 < arestas.length; i0 += 1) {
    if (usada[i0]) continue
    const laco: Aresta[] = []
    let i = i0
    for (;;) {
      usada[i] = 1
      const e = arestas[i]
      laco.push(e)
      const cands = (porInicio.get(`${e.b[0]},${e.b[1]}`) ?? []).filter((j) => usada[j] === 0)
      if (cands.length === 0) break
      // No cruzamento em diagonal, vira para dentro: quadrados só de quina ficam em laços separados.
      const dx = e.b[0] - e.a[0]
      const dy = e.b[1] - e.a[1]
      cands.sort((p, q) => curva(dx, dy, arestas[p]) - curva(dx, dy, arestas[q]))
      i = cands[0]
    }
    if (laco.length >= 4) lacos.push(laco)
  }
  return lacos
}

/** As beiras da região `nivel >= k` (`lacosDosQuadrados`), com a espessura do degrau `k` em cada aresta. */
function lacosDoNivel(k: number, nivelEm: (x: number, y: number) => number, alturaEm: (x: number, y: number, k: number) => number, quadrados: readonly QuadradoAlto[]): Aresta[][] {
  return lacosDosQuadrados(quadrados, (x, y) => nivelEm(x, y) >= k, (x, y) => alturaEm(x, y, k))
}

/**
 * A beira arredondada de um laço, em px de mundo (`[x, y, t]`): os meios das
 * arestas viram curva (Chaikin), a escada da diagonal some e a quina arredonda
 * meio quadrado.
 */
export function beiraSuaveDoLaco(laco: readonly ArestaDeQuadrado[], quadrado: number, origem: RegionPoint): number[][] {
  const meios = laco.map((e): Pt => [origem.x + ((e.a[0] + e.b[0]) / 2) * quadrado, origem.y + ((e.a[1] + e.b[1]) / 2) * quadrado, e.t])
  return chaikin(meios, 3, true)
}

function geoDoLaco(laco: Aresta[], k: number, n: number, b: BarrancoDoMapa): GeoDoBarranco {
  const lip = beiraSuaveDoLaco(laco, b.quadrado, b.origem)
  const base = completarGeo(
    lip.map((p) => [p[0], p[1]]),
    true,
    1,
  )
  const t = lip.map((p, i) => p[2] * fatorDaVista(base.un[i]))
  return { ...base, tipo: 'area', id: `area:${k}:${n}`, nivel: k, t, vaos: [] }
}

/** O nível de cada quadrado do piso, por chave. */
function niveisDoPiso(b: BarrancoDoMapa, piso: number): Map<string, QuadradoAlto> {
  const mapa = new Map<string, QuadradoAlto>()
  for (const q of b.quadrados) if (pisoDe(q) === piso) mapa.set(chaveDoQuadrado(q.x, q.y, piso), q)
  return mapa
}

const cacheDeGeos = new WeakMap<BarrancoDoMapa, Map<string, GeoDoBarranco[]>>()

/**
 * Todos os barrancos do piso (áreas e riscos), com as rampas já abertas no
 * barranco mais perto de cada uma. Guardado pela referência do barranco: o
 * mapa é imutável, então só refaz quando o barranco muda.
 *
 * `mostras`: o lado de cada risco no meio da virada (de -1 a 1), só para o
 * desenho da alça Virar; com ele, nada é guardado.
 */
export function geosDoBarranco(b: BarrancoDoMapa | undefined, piso: number, grid: number, mostras?: ReadonlyMap<string, number>): GeoDoBarranco[] {
  if (b === undefined) return []
  const chave = `${piso}:${grid}`
  if (mostras === undefined) {
    const guardado = cacheDeGeos.get(b)?.get(chave)
    if (guardado !== undefined) return guardado
  }
  const escala = escalaDoBarranco(grid)
  const doPiso = niveisDoPiso(b, piso)
  const quadrados = [...doPiso.values()]
  const nivelEm = (x: number, y: number): number => doPiso.get(chaveDoQuadrado(x, y, piso))?.alturas.length ?? 0
  const alturaEm = (x: number, y: number, k: number): number => {
    const alturas = doPiso.get(chaveDoQuadrado(x, y, piso))?.alturas ?? []
    return ESPESSURA_DO_PROTOTIPO[alturas[k - 1] ?? 'medio'] * escala
  }
  const geos: GeoDoBarranco[] = []
  for (let k = 1; k <= NIVEL_MAXIMO; k += 1) {
    lacosDoNivel(k, nivelEm, alturaEm, quadrados).forEach((laco, n) => geos.push(geoDoLaco(laco, k, n, b)))
  }
  for (const r of b.riscos) {
    if (pisoDe(r) !== piso) continue
    const g = geoDoRisco(r, escala, mostras?.get(r.id) ?? r.lado)
    if (g !== null) geos.push(g)
  }
  // Cada rampa vai para o barranco mais perto dela.
  for (const rampa of b.rampas) {
    if (pisoDe(rampa) !== piso) continue
    let melhor: { g: GeoDoBarranco; s: number; d: number } | null = null
    for (const g of geos) {
      const p = pertoDoGeo(g, rampa)
      const alcance = Math.max(8 * escala, pontoEm(g, p.s).t) + 14 * escala
      if (p.d <= alcance && (melhor === null || p.d < melhor.d)) melhor = { g, s: p.s, d: p.d }
    }
    if (melhor !== null) melhor.g.vaos.push({ s: melhor.s, w: RAMPA_EM_QUADRADOS * QUADRADO_DO_PROTOTIPO * escala, rampaId: rampa.id })
  }
  if (mostras === undefined) {
    let porChave = cacheDeGeos.get(b)
    if (porChave === undefined) {
      porChave = new Map()
      cacheDeGeos.set(b, porChave)
    }
    porChave.set(chave, geos)
  }
  return geos
}

// ---------------------------------------------------------------------------
// Andar: a linha que segura a ficha

/** Um trecho de uma das beiradas da faixa de terra (ou a tampa de uma ponta), fora das rampas. */
export interface SegmentoDeBarranco {
  ax: number
  ay: number
  bx: number
  by: number
  /** O índice do barranco dele em `geosDoBarranco`. */
  geo: number
  /** Qual das linhas: a de cima, a de baixo ou a tampa de uma ponta. */
  linha: 'beira' | 'pe' | 'tampa'
}

/**
 * O ponto `i` da beira, `quanto` px para o lado baixo (negativo: para o alto). `vn` é o vetor de esquadria (comprimento
 * >= 1): afastar por ele mantém a mesma distância dos dois trechos vizinhos.
 */
export function pontoAfastado(g: GeoDoBarranco, i: number, quanto: number): Pt {
  return [g.lip[i][0] + g.vn[i][0] * quanto, g.lip[i][1] + g.vn[i][1] * quanto]
}

const cacheDeSegmentos = new WeakMap<GeoDoBarranco[], Map<number, SegmentoDeBarranco[]>>()

/** Distância de `p` à reta de `a` até `b`. */
function distanciaAoTrecho(p: Pt, a: Pt, b: Pt): number {
  return maisPerto(p[0], p[1], a[0], a[1], b[0], b[1]).d
}

/**
 * As linhas que seguram a ficha: as DUAS beiradas da faixa de terra (a beira
 * do lado alto e o pé do lado baixo) de cada trecho que não é rampa. A faixa é
 * um obstáculo grosso: o passo que entra nela, de qualquer lado, é barrado, e
 * a ficha para encostada na beira, nunca em cima da terra (pedido de 28/10,
 * depois dos prints). Onde a corrida acaba (na rampa e na ponta do risco) uma
 * tampa liga beira e pé: pela rampa a ficha atravessa, mas não entra de lado
 * na terra. As pontas afinam, e a ficha passa por fora delas. A visão não usa
 * isto (decisão 2 de 28/10).
 *
 * `folga`: quanto as duas beiradas se afastam da terra, cada uma para o seu
 * lado. As contas de andar testam o CENTRO da ficha; com a folga do raio dela
 * (`segmentosDoMapa` passa meia casa), o centro para a um raio da terra e o
 * disco fica encostado na beira, fora dela, como no protótipo. As tampas ligam
 * as pontas afastadas.
 *
 * O desenho tem um ponto a cada poucos px; aqui o ponto que fica a menos de
 * meio px da reta entre os vizinhos sai: a reta do platô vira um trecho só, e
 * o arrasto, a malha e os blocos da batalha testam bem menos linhas.
 */
export function segmentosQueSeguram(geos: GeoDoBarranco[], folga = 0): SegmentoDeBarranco[] {
  let porFolga = cacheDeSegmentos.get(geos)
  const guardado = porFolga?.get(folga)
  if (guardado !== undefined) return guardado
  const segs: SegmentoDeBarranco[] = []
  const empurrar = (a: Pt, b: Pt, geo: number, linha: SegmentoDeBarranco['linha']) => {
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) > 0.01) segs.push({ ax: a[0], ay: a[1], bx: b[0], by: b[1], geo, linha })
  }
  for (const [geo, g] of geos.entries()) {
    const beira = (i: number): Pt => pontoAfastado(g, i, -folga)
    const pe = (i: number): Pt => pontoAfastado(g, i, g.t[i] + folga)
    for (const corrida of corridas(g)) {
      const idx = corrida.fechada ? [...corrida.idx, corrida.idx[0]] : corrida.idx
      if (idx.length < 2) continue
      for (const nome of ['beira', 'pe'] as const) {
        const linha = nome === 'beira' ? beira : pe
        let ancora = linha(idx[0])
        for (let k = 1; k < idx.length; k += 1) {
          const atual = linha(idx[k])
          const ultimo = k === idx.length - 1
          if (!ultimo && distanciaAoTrecho(atual, ancora, linha(idx[k + 1])) < 0.5) continue
          empurrar(ancora, atual, geo, nome)
          ancora = atual
        }
      }
      if (!corrida.fechada) {
        const primeiro = idx[0]
        const final = idx[idx.length - 1]
        empurrar(beira(primeiro), pe(primeiro), geo, 'tampa')
        empurrar(beira(final), pe(final), geo, 'tampa')
      }
    }
  }
  if (porFolga === undefined) {
    porFolga = new Map()
    cacheDeSegmentos.set(geos, porFolga)
  }
  porFolga.set(folga, segs)
  return segs
}

const cacheDeParedes = new WeakMap<readonly Wall[], WeakMap<SegmentoDeBarranco[], Wall[]>>()

/**
 * As paredes que seguram o ANDAR neste piso: as do mapa mais a linha do
 * barranco, como parede que deixa ver (`blocksLight: false`) e não deixa
 * passar. Só para as contas de andar (arrasto, andar por clique, batalha):
 * nunca vai para `map.walls`, para o desenho nem para a visão. Guardado pelas
 * duas listas: a mesma entrada devolve o MESMO array (as malhas e os blocos
 * guardam cache pela referência das paredes). `folga`: ver `segmentosDoMapa`.
 */
export function paredesParaAndar(walls: Wall[], map: Pick<MapData, 'barranco' | 'grid'>, piso: number, folga: number = map.grid / 2): Wall[] {
  const segs = segmentosDoMapa(map, piso, folga)
  if (segs.length === 0) return walls
  let porSegs = cacheDeParedes.get(walls)
  if (porSegs === undefined) {
    porSegs = new WeakMap()
    cacheDeParedes.set(walls, porSegs)
  }
  const guardado = porSegs.get(segs)
  if (guardado !== undefined) return guardado
  const doBarranco = segs.map(
    (s, i): Wall => ({ id: `barranco:${i}`, x1: s.ax, y1: s.ay, x2: s.bx, y2: s.by, blocksLight: false, blocksMove: true, door: null, ...(piso !== 0 ? { piso } : {}) }),
  )
  const todas = [...walls, ...doBarranco]
  porSegs.set(segs, todas)
  return todas
}

/** O id é de uma linha de barranco (e não de uma parede do mapa)? */
export function ehParedeDoBarranco(id: string): boolean {
  return id.startsWith('barranco:')
}

/**
 * Os segmentos que seguram a ficha neste mapa e piso (vazio sem barranco),
 * afastados meia casa da terra: o raio da ficha de 1 casa. A ficha 2x2 usa o
 * mesmo raio (limitação conhecida, no plano). `folga`: outro corpo (o morador,
 * mais magro que a ficha) para mais perto da terra; 0 = a linha da terra mesmo.
 */
export function segmentosDoMapa(map: Pick<MapData, 'barranco' | 'grid'>, piso: number, folga: number = map.grid / 2): SegmentoDeBarranco[] {
  if (map.barranco === undefined) return []
  return segmentosQueSeguram(geosDoBarranco(map.barranco, piso, map.grid), folga)
}

// ---------------------------------------------------------------------------
// Editar (funções puras: o barranco de antes não muda)

/** O nível do chão neste ponto (0 = chão, 1 a 3 = degraus da área). */
export function nivelNoPonto(b: BarrancoDoMapa | undefined, p: RegionPoint, piso: number): number {
  if (b === undefined || b.quadrado <= 0) return 0
  const x = Math.floor((p.x - b.origem.x) / b.quadrado)
  const y = Math.floor((p.y - b.origem.y) / b.quadrado)
  const q = b.quadrados.find((c) => c.x === x && c.y === y && pisoDe(c) === piso)
  return q === undefined ? 0 : q.alturas.length
}

function comPisoDoItem(piso: number): { piso?: number } {
  return piso !== 0 ? { piso } : {}
}

/** Comprimento de um caminho, em px. */
function comprimento(pontos: readonly RegionPoint[]): number {
  let l = 0
  for (let i = 1; i < pontos.length; i += 1) l += Math.hypot(pontos[i].x - pontos[i - 1].x, pontos[i].y - pontos[i - 1].y)
  return l
}

/** O arrasto é comprido o bastante para virar risco (e não um clique de escolher)? */
export function arrastoViraRisco(pontos: readonly RegionPoint[], grid: number): boolean {
  return pontos.length > 3 && comprimento(pontos) > RISCO_MINIMO * escalaDoBarranco(grid)
}

/** O material forçado de um item novo (`null` ou ausente = Automático: o campo nem é escrito). */
function comMaterialDoItem(material: MaterialDoBarranco | null | undefined): { material?: MaterialDoBarranco } {
  return material === null || material === undefined ? {} : { material }
}

/** Um risco novo no barranco. O lado baixo começa para o sul (`ladoInicial`). `material`: o forçado no painel (ausente = Automático). */
export function riscarBarranco(
  b: BarrancoDoMapa,
  pontos: readonly RegionPoint[],
  altura: AlturaDoBarranco,
  piso: number,
  id: string,
  material?: MaterialDoBarranco | null,
): BarrancoDoMapa {
  const risco: RiscoDeBarranco = {
    id,
    pontos: pontos.map((p) => ({ x: p.x, y: p.y })),
    lado: ladoInicial(pontos),
    ...(altura === 'medio' ? {} : { altura }),
    ...comMaterialDoItem(material),
    ...comPisoDoItem(piso),
  }
  return { ...b, riscos: [...b.riscos, risco] }
}

function trocarRisco(b: BarrancoDoMapa, id: string, mudar: (r: RiscoDeBarranco) => RiscoDeBarranco): BarrancoDoMapa {
  let mudou = false
  const riscos = b.riscos.map((r) => {
    if (r.id !== id) return r
    const novo = mudar(r)
    if (novo !== r) mudou = true
    return novo
  })
  return mudou ? { ...b, riscos } : b
}

/** Vira o lado alto do risco. */
export function virarRisco(b: BarrancoDoMapa, id: string): BarrancoDoMapa {
  return trocarRisco(b, id, (r) => ({ ...r, lado: r.lado === 1 ? -1 : 1 }))
}

/** Muda a altura do risco (o Médio não escreve o campo). */
export function mudarAlturaDoRisco(b: BarrancoDoMapa, id: string, altura: AlturaDoBarranco): BarrancoDoMapa {
  return trocarRisco(b, id, (r) => {
    if (alturaDoRisco(r) === altura) return r
    const { altura: _antes, ...semAltura } = r
    return altura === 'medio' ? semAltura : { ...semAltura, altura }
  })
}

/** Muda o material do risco: um forçado, ou `null` = Automático (tira o campo). O mesmo material devolve o MESMO barranco. */
export function mudarMaterialDoRisco(b: BarrancoDoMapa, id: string, material: MaterialDoBarranco | null): BarrancoDoMapa {
  return trocarRisco(b, id, (r) => {
    if ((r.material ?? null) === material) return r
    const { material: _antes, ...semMaterial } = r
    return material === null ? semMaterial : { ...semMaterial, material }
  })
}

/** Tira o risco. */
export function apagarRiscoDoBarranco(b: BarrancoDoMapa, id: string): BarrancoDoMapa {
  const riscos = b.riscos.filter((r) => r.id !== id)
  return riscos.length === b.riscos.length ? b : { ...b, riscos }
}

/**
 * Um toque do pincel da área: só os quadrados no nível onde o traço começou
 * (`ini`) mudam, um degrau para cima (ou para baixo com `descer`). Devolve o
 * MESMO barranco quando nada mudou.
 *
 * `material`: o do painel para os quadrados que SOBEM (um forçado, ou `null` =
 * Automático, que tira o forçado de antes). Ausente: o quadrado fica com o que
 * tinha. Descer nunca muda o material.
 */
export function pincelarArea(
  b: BarrancoDoMapa,
  centro: RegionPoint,
  raioEmQuadrados: number,
  ini: number,
  descer: boolean,
  altura: AlturaDoBarranco,
  piso: number,
  material?: MaterialDoBarranco | null,
): BarrancoDoMapa {
  if (b.quadrado <= 0) return b
  const q = b.quadrado
  const raio = raioEmQuadrados * q
  const x0 = Math.floor((centro.x - raio - b.origem.x) / q)
  const x1 = Math.floor((centro.x + raio - b.origem.x) / q)
  const y0 = Math.floor((centro.y - raio - b.origem.y) / q)
  const y1 = Math.floor((centro.y + raio - b.origem.y) / q)
  const casas: [number, number][] = []
  for (let y = y0; y <= y1; y += 1) {
    for (let x = x0; x <= x1; x += 1) if (Math.hypot(b.origem.x + (x + 0.5) * q - centro.x, b.origem.y + (y + 0.5) * q - centro.y) <= raio) casas.push([x, y])
  }
  return degrauNasCasas(b, casas, { ini, descer, altura, material }, piso)
}

/** O degrau que um gesto da área põe ou tira. `ini`: só os quadrados neste nível mudam; `null` = todos (a forma passa uma vez só por cada um). */
export interface DegrauDaArea {
  readonly ini: number | null
  readonly descer: boolean
  readonly altura: AlturaDoBarranco
  readonly material?: MaterialDoBarranco | null
}

/** O degrau nestes quadrados `[x, y]` da grade do barranco, de uma vez: o pincel e as formas da área. O MESMO barranco quando nada mudou. */
export function degrauNasCasas(b: BarrancoDoMapa, casas: readonly (readonly [number, number])[], { ini, descer, altura, material }: DegrauDaArea, piso: number): BarrancoDoMapa {
  const doPiso = niveisDoPiso(b, piso)
  const mudados = new Map<string, QuadradoAlto | null>()
  for (const [x, y] of casas) {
    const chave = chaveDoQuadrado(x, y, piso)
    const antes = doPiso.get(chave)
    const alturas = antes?.alturas ?? []
    const alvo = alturas.length + (descer ? -1 : 1)
    if ((ini !== null && alturas.length !== ini) || alvo < 0 || alvo > NIVEL_MAXIMO) continue
    if (alvo === 0) mudados.set(chave, null)
    else {
      const doQuadrado = descer || material === undefined ? antes?.material : material
      mudados.set(chave, { x, y, alturas: descer ? alturas.slice(0, alvo) : [...alturas, altura], ...comMaterialDoItem(doQuadrado), ...comPisoDoItem(piso) })
    }
  }
  if (mudados.size === 0) return b
  const quadrados: QuadradoAlto[] = []
  for (const c of b.quadrados) if (!mudados.has(chaveDoQuadrado(c.x, c.y, pisoDe(c)))) quadrados.push(c)
  for (const novo of mudados.values()) if (novo !== null) quadrados.push(novo)
  return { ...b, quadrados }
}

/** O alvo da ferramenta Rampa com o ponteiro em `p`: tirar uma rampa, ou pôr numa parede. */
export type AlvoDaRampa = { tirar: true; rampaId: string; x: number; y: number } | { tirar: false; x: number; y: number; ponto: PontoDaBeira }

export function alvoDaRampa(geos: readonly GeoDoBarranco[], p: RegionPoint, folga: number): AlvoDaRampa | null {
  for (const g of geos) {
    for (const v of g.vaos) {
      const P = pontoEm(g, v.s)
      const mx = P.x + P.ux * P.t * 0.5
      const my = P.y + P.uy * P.t * 0.5
      if (Math.hypot(p.x - mx, p.y - my) < v.w / 2) return { tirar: true, rampaId: v.rampaId, x: mx, y: my }
    }
  }
  let melhor: { d: number; P: PontoDaBeira } | null = null
  for (const g of geos) {
    const q = pertoDoGeo(g, p)
    const P = pontoEm(g, q.s)
    const alcance = Math.max(8, P.t) + folga
    if (q.d <= alcance && P.t > 2 && (melhor === null || q.d < melhor.d)) melhor = { d: q.d, P }
  }
  if (melhor === null) return null
  const { P } = melhor
  return { tirar: false, x: P.x + P.ux * P.t * 0.5, y: P.y + P.uy * P.t * 0.5, ponto: P }
}

/** Põe ou tira a rampa do alvo. */
export function aplicarRampa(b: BarrancoDoMapa, alvo: AlvoDaRampa, piso: number, id: string): BarrancoDoMapa {
  if (alvo.tirar) return { ...b, rampas: b.rampas.filter((r) => r.id !== alvo.rampaId) }
  return { ...b, rampas: [...b.rampas, { id, x: alvo.x, y: alvo.y, ...comPisoDoItem(piso) }] }
}

/** O risco mais perto de `p` (conta a parede também: clicar na terra do barranco escolhe o risco). */
export function riscoPerto(geos: readonly GeoDoBarranco[], p: RegionPoint, raio: number): string | null {
  let melhor: { id: string; d: number } | null = null
  for (const g of geos) {
    if (g.tipo !== 'risco') continue
    const q = pertoDoGeo(g, p)
    const naParede = (p.x - q.x) * g.un[q.i][0] + (p.y - q.y) * g.un[q.i][1] > 0
    const alcance = raio + (naParede ? g.t[q.i] : 0)
    if (q.d <= alcance && (melhor === null || q.d < melhor.d)) melhor = { id: g.id, d: q.d }
  }
  return melhor === null ? null : melhor.id
}

/** A alça Virar de um risco: no meio da parede, com a seta (`ux`, `uy`) apontando para o lado baixo. */
export function alcaDoRisco(geo: GeoDoBarranco, grid: number): { x: number; y: number; raio: number; ux: number; uy: number } {
  const P = pontoEm(geo, geo.len / 2)
  return { x: P.x + P.ux * P.t * 0.5, y: P.y + P.uy * P.t * 0.5, raio: Math.max(10, grid * 0.28), ux: P.ux, uy: P.uy }
}

// ---------------------------------------------------------------------------
// Jogador

/** A borda do quadrado (o centro e os 8 vizinhos): o recorte leva um quadrado de folga, e o corte cai na névoa. */
const VIZINHOS: readonly (readonly [number, number])[] = [
  [0, 0], [-1, 0], [1, 0], [0, -1], [0, 1], [-1, -1], [1, -1], [-1, 1], [1, 1],
]

/**
 * O barranco que vai ao jogador: só o que encosta no que ele conhece
 * (`conhece`: visão, explorado, cômodo lembrado). Os riscos saem em pedaços,
 * como o penhasco (`caminhosParaJogador`); o quadrado alto sai se ele ou um
 * vizinho é conhecido (a folga põe a beira inventada pelo corte dentro da
 * névoa); a rampa, se o vão encosta no conhecido. Ponto em lugar escondido
 * nunca sai. O resto ficaria dizendo onde há barranco na névoa.
 *
 * `mora` (a sala secreta fechada, que para o jogador é chão aberto; fica fora de
 * `escondido`): o barranco que só PASSA por ela vai inteiro, também por dentro
 * dela; o que MORA nela não sai: o risco com a maioria dos pontos lá, o platô
 * (quadrados vizinhos pelo lado) com a maioria dos quadrados lá e a rampa lá
 * dentro aberta num deles.
 */
export function barrancoParaJogador(
  b: BarrancoDoMapa | undefined,
  piso: number,
  grid: number,
  conhece: (p: RegionPoint) => boolean,
  escondido: (p: RegionPoint) => boolean,
  mora: (p: RegionPoint) => boolean = () => false,
): BarrancoDoMapa | undefined {
  if (b === undefined) return undefined
  const escala = escalaDoBarranco(grid)
  // O alcance do corte é a parede mais grossa: o pedaço leva no máximo duas espessuras além do que ele conhece.
  const raio = ESPESSURA_DO_PROTOTIPO.alto * escala
  // Só o piso do grupo: o barranco do andar de cima não existe na tela dele.
  const doPiso = <T extends { piso?: number }>(item: T): boolean => pisoDe(item) === piso
  const riscosDoPiso = b.riscos.filter(doPiso).map((r) => ({ ...r, raio }))
  const riscos = caminhosParaJogador(riscosDoPiso, conhece, escondido, mora)
    .filter((r) => r.pontos.length >= 2)
    .map(({ raio: _raio, ...r }) => r)
  const q = b.quadrado
  const centro = (x: number, y: number): RegionPoint => ({ x: b.origem.x + (x + 0.5) * q, y: b.origem.y + (y + 0.5) * q })
  const { quadradoMora, rampaMora } = oQueMoraNoBarranco(b, piso, grid, mora)
  // Linha a linha, sempre: a ordem em que o mestre os pintou é só dele.
  const quadrados = b.quadrados
    .filter((c) => doPiso(c) && !quadradoMora(c) && !escondido(centro(c.x, c.y)) && VIZINHOS.some(([dx, dy]) => conhece(centro(c.x + dx, c.y + dy))))
    .sort((c, d) => c.y - d.y || c.x - d.x)
  const meioVao = (RAMPA_EM_QUADRADOS * QUADRADO_DO_PROTOTIPO * escala) / 2
  const rampas = b.rampas.filter(
    (r) =>
      doPiso(r) &&
      !escondido(r) &&
      (conhece(r) || conhece({ x: r.x - meioVao, y: r.y }) || conhece({ x: r.x + meioVao, y: r.y }) || conhece({ x: r.x, y: r.y - meioVao }) || conhece({ x: r.x, y: r.y + meioVao })) &&
      !rampaMora(r),
  )
  const recorte = { quadrado: b.quadrado, origem: b.origem, riscos, quadrados, rampas }
  return barrancoEstaVazio(recorte) ? undefined : recorte
}

/** O que MORA em `mora` (a zona oculta, a sala secreta) no barranco do piso: a régua do recorte e a do passo da ficha, uma só. */
function oQueMoraNoBarranco(b: BarrancoDoMapa, piso: number, grid: number, mora: (p: RegionPoint) => boolean) {
  const raio = ESPESSURA_DO_PROTOTIPO.alto * escalaDoBarranco(grid)
  const riscoMora = (r: RiscoDeBarranco): boolean => caminhoMoraEm({ id: r.id, raio, pontos: r.pontos }, mora)
  const centro = (x: number, y: number): RegionPoint => ({ x: b.origem.x + (x + 0.5) * b.quadrado, y: b.origem.y + (y + 0.5) * b.quadrado })
  const moram = quadradosQueMoram(b.quadrados.filter((c) => pisoDe(c) === piso), centro, mora)
  // A rampa vai com o barranco em que se abre (`geosDoBarranco`): a de dentro da sala, só se ele não mora lá
  // (o risco pela régua do corte dos riscos, o platô pelo contorno). Sem barranco em que se abrir, não sai.
  const geoMora = (g: GeoDoBarranco): boolean => {
    if (g.tipo === 'area') return maioriaEm(g.lip.map((p) => ({ x: p[0], y: p[1] })), mora)
    const risco = b.riscos.find((r) => pisoDe(r) === piso && r.id === g.id)
    return risco === undefined || riscoMora(risco)
  }
  const rampaMora = (r: RampaDeBarranco): boolean => {
    if (!mora(r)) return false
    const g = geosDoBarranco(b, piso, grid).find((geo) => geo.vaos.some((v) => v.rampaId === r.id))
    return g === undefined || geoMora(g)
  }
  return { riscoMora, quadradoMora: (c: QuadradoAlto): boolean => moram.has(c), rampaMora }
}

/**
 * O barranco sem o que mora em lugar escondido, para o passo da ficha (27/12/2026): o que o recorte nunca entrega não segura.
 * `moraNoPiso`: o lugar escondido de cada piso. Nada saiu: o mesmo objeto (as malhas guardam conta por ele).
 */
export function barrancoSemOQueMora(b: BarrancoDoMapa, grid: number, moraNoPiso: (piso: number) => (p: RegionPoint) => boolean): BarrancoDoMapa {
  const porPiso = new Map<number, ReturnType<typeof oQueMoraNoBarranco>>()
  const doPiso = (item: { piso?: number }): ReturnType<typeof oQueMoraNoBarranco> => {
    const piso = pisoDe(item)
    const pronto = porPiso.get(piso) ?? oQueMoraNoBarranco(b, piso, grid, moraNoPiso(piso))
    porPiso.set(piso, pronto)
    return pronto
  }
  const riscos = b.riscos.filter((r) => !doPiso(r).riscoMora(r))
  const quadrados = b.quadrados.filter((c) => !doPiso(c).quadradoMora(c))
  const rampas = b.rampas.filter((r) => !doPiso(r).rampaMora(r))
  const tudoFicou = riscos.length === b.riscos.length && quadrados.length === b.quadrados.length && rampas.length === b.rampas.length
  return tudoFicou ? b : { ...b, riscos, quadrados, rampas }
}

/** Os quatro vizinhos pelo lado: os do platô (o de quina fica em laço separado, `lacosDoNivel`). */
const LADOS: readonly (readonly [number, number])[] = [[-1, 0], [1, 0], [0, -1], [0, 1]]

/**
 * Os quadrados dos platôs que MORAM em `mora`: cada platô (quadrados vizinhos
 * pelo lado) com a maioria dos centros lá sai inteiro da conta. Sem centro
 * nenhum em `mora` (o mapa sem sala secreta), nada a juntar.
 */
function quadradosQueMoram(quadrados: readonly QuadradoAlto[], centro: (x: number, y: number) => RegionPoint, mora: (p: RegionPoint) => boolean): Set<QuadradoAlto> {
  const moram = new Set<QuadradoAlto>()
  if (!quadrados.some((c) => mora(centro(c.x, c.y)))) return moram
  const porChave = new Map(quadrados.map((c) => [`${c.x},${c.y}`, c]))
  const visto = new Set<QuadradoAlto>()
  for (const inicio of quadrados) {
    if (visto.has(inicio)) continue
    visto.add(inicio)
    const plato = [inicio]
    for (let i = 0; i < plato.length; i += 1) {
      for (const [dx, dy] of LADOS) {
        const vizinho = porChave.get(`${plato[i].x + dx},${plato[i].y + dy}`)
        if (vizinho !== undefined && !visto.has(vizinho)) {
          visto.add(vizinho)
          plato.push(vizinho)
        }
      }
    }
    if (maioriaEm(plato.map((c) => centro(c.x, c.y)), mora)) for (const c of plato) moram.add(c)
  }
  return moram
}

/** O piso do barranco do RECORTE (todos os itens são do piso do grupo, `barrancoParaJogador`); 0 sem item. */
export function pisoDoRecorte(b: BarrancoDoMapa): number {
  const item = b.riscos[0] ?? b.quadrados[0] ?? b.rampas[0]
  return item === undefined ? 0 : pisoDe(item)
}
