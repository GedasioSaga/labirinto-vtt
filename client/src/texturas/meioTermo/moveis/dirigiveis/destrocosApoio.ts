/**
 * O QUE AS NAVES CAÍDAS TÊM EM COMUM (30/12/2026, a versão "Destruído"): a terra que a queda revirou, o pano murcho em dobras, a costela à
 * mostra, a tábua lascada, o vidro, a hélice torta e o que se espalha em volta. Px do protótipo (56 por casa), na obra de `./apoio.ts`.
 *
 * Nada aqui é mancha por cima da nave inteira: cada pedaço é desenhado partido. O queimado segue a beira de cada rasgo (`queimadoNaBeira`), e a
 * dobra é a luz de um pano com altura (`dobrado`), clara do lado de cima à esquerda, como no resto do desenho.
 */
import type { Rgb } from '../../../ruido'
import { naRepeticao, sorteado, type DaFatia, type Obra, type Pincel } from '../apoioDaLoja'
import { dentro, puxar } from '../apoioDaTransmissao'
import { cadeia, caixa, dentroDe, elipse, menos, poligono, type Forma, type Ponto } from '../formas'
import { ruido } from '../motor'
import { FULIGEM, juntos, noTubo, porRodinha, porSombraEmCima } from '../vapor/apoio'
import { doLombo, ESCURO, mais, type Cor, type Lombo } from './apoio'
import { crescida, emGrade, liso, soNaGrade } from './contaEmGrade'

const TERRA: Rgb = [0x8e, 0x6e, 0x4e]
const TERRA_FUNDA: Rgb = [0x5a, 0x45, 0x35]
const TERRA_CLARA: Rgb = [0xb0, 0x92, 0x6c]
const QUEIMADO: Rgb = [0x3c, 0x30, 0x2a]
const VIDRO_QUEBRADO: Rgb = [0xb4, 0xd0, 0xd6]
const CORDA: Rgb = [0xb0, 0x98, 0x6c]
/** De onde a luz vem, de cima à esquerda, no plano do chão. */
const [LUZ_X, LUZ_Y] = [-0.79, -0.61]
export const FERRO: Rgb = [0x5a, 0x5c, 0x62]

// ---------- o lugar e o contorno ----------

/** A obra em que o desenho de `(px, py)` cai em `(x, y)`, girado: o pedaço que se partiu guarda as medidas da nave inteira. */
export function pedaco(o: Obra, [px, py]: Ponto, [x, y]: Ponto, ang: number): Obra {
  const [co, si] = [Math.cos(ang), Math.sin(ang)]
  return o.em(x - (px * co - py * si), y - (px * si + py * co), ang)
}

/** O contorno liso que passa pelos pontos, fechado. */
export function macio(pontos: readonly Ponto[], partes = 6): Ponto[] {
  const n = pontos.length
  return pontos.flatMap((b, i) => {
    const [a, c, d] = [pontos[(i + n - 1) % n], pontos[(i + 1) % n], pontos[(i + 2) % n]]
    return Array.from({ length: partes }, (_, k) => noCaminho(a, b, c, d, k / partes))
  })
}

/** O risco liso que passa pelos pontos, aberto. */
export function solto(pontos: readonly Ponto[], partes = 6): Ponto[] {
  const ultimo = pontos.length - 1
  const lisos = pontos.slice(0, -1).flatMap((b, i) => {
    const [a, c, d] = [pontos[Math.max(0, i - 1)], pontos[i + 1], pontos[Math.min(ultimo, i + 2)]]
    return Array.from({ length: partes }, (_, k) => noCaminho(a, b, c, d, k / partes))
  })
  return [...lisos, pontos[ultimo]]
}

function noCaminho(a: Ponto, b: Ponto, c: Ponto, d: Ponto, t: number): Ponto {
  const eixo = (i: 0 | 1): number => 0.5 * (2 * b[i] + (c[i] - a[i]) * t + (2 * a[i] - 5 * b[i] + 4 * c[i] - d[i]) * t * t + (3 * b[i] - a[i] - 3 * c[i] + d[i]) * t * t * t)
  return [eixo(0), eixo(1)]
}

/** A beira lascada de `a` a `b`, com as duas pontas: dentes de fundo desigual, para o lado esquerdo de quem vai. */
export function lascado([ax, ay]: Ponto, [bx, by]: Ponto, dentes: number, fundo: number, semente: number): Ponto[] {
  const [dx, dy] = [bx - ax, by - ay]
  const l = Math.hypot(dx, dy) || 1
  const pontos: Ponto[] = [[ax, ay]]
  for (let i = 1; i < dentes * 2; i += 1) {
    const t = (i + (sorteado(semente + i * 3) - 0.5) * 0.7) / (dentes * 2)
    const fora = (i % 2 === 1 ? 0.35 + 0.65 * sorteado(semente + i * 7) : -0.5 * sorteado(semente + i * 5)) * fundo
    pontos.push([ax + dx * t + (dy / l) * fora, ay + dy * t - (dx / l) * fora])
  }
  return [...pontos, [bx, by]]
}

/** A forma com a beira roída, `folga` px para fora: a terra, a fuligem, o que não tem contorno certo. */
export function roida(f: Forma, folga: number, quanto: number, semente: number, passo = 0.05): Forma {
  const r = Math.max(0, folga) + quanto
  return {
    b: [f.b[0] - r, f.b[1] - r, f.b[2] + r, f.b[3] + r],
    d: (x, y) => f.d(x, y) - folga + quanto * (0.7 * ruido(x * passo + semente, y * passo) + 0.4 * ruido(x * passo * 2.7, y * passo * 2.7 + semente)),
  }
}

// ---------- o chão que a queda revirou ----------

/** A terra revirada: a sombra dela no chão, o miolo escuro e os sulcos no rumo em que a nave escorregou. */
export function porTerra(o: Obra, pontos: readonly Ponto[], rumo: number, n: number): void {
  const forma = soNaGrade(poligono(macio(pontos)), 12)
  const [co, si] = [Math.cos(rumo), Math.sin(rumo)]
  const luz = liso(crescida(forma.b, 12), 2, (x, y) => {
    const [ao, fora] = [x * co + y * si, y * co - x * si]
    const sulco = Math.sin(fora * 0.42 + 2.4 * ruido(ao * 0.012, fora * 0.03 + n) + n)
    return 0.13 * sulco * (0.5 + 0.5 * ruido(ao * 0.03 + n, fora * 0.05)) + 0.1 * ruido(x * 0.16, y * 0.16 + n)
  })
  o.chapa(roida(forma, 5, 8, n), 0.1, TERRA_FUNDA, n, { camada: 1, alfa: 0.24, contorno: 0, bisel: 0, suave: 7 })
  o.chapa(roida(forma, 0, 8, n + 1, 0.07), 0.2, TERRA, n + 1, {
    camada: 1, alfa: 0.94, contorno: 0.16, bisel: 1.6, suave: 1.4,
    pincel: (x, y, s) => {
      s[3] += luz(x, y)
      const d = forma.d(x, y)
      puxar(s, TERRA_FUNDA, Math.min(0.72, Math.max(0, (-d - 6) / 46)))
      puxar(s, TERRA_CLARA, 0.5 * dentro(Math.abs(d + 5) - 3, 5) * Math.max(0, ruido(x * 0.06 + n, y * 0.06) + 0.3))
    },
  })
}

/** O monte que a proa empurrou, pelo contorno do pé dele: a encosta clara do lado da luz, escura do outro, e a terra seca no alto. */
export function porMonte(o: Obra, pontos: readonly Ponto[], z: number, n: number, camada = 3): void {
  const liso = emGrade(poligono(macio(pontos)))
  const pe = roida(liso, 0, 7, n, 0.08)
  const encosta = 20
  o.sombra(liso, 7, 0.24)
  o.chapa(pe, z, mais(TERRA, TERRA_FUNDA, 0.3), n, {
    camada, bisel: 1.6, contorno: 0.36, suave: 0.8,
    pincel: (x, y, s) => {
      const d = liso.d(x, y)
      const alto = Math.min(1, Math.max(0, -d / encosta))
      const [gx, gy] = [liso.d(x + 1.5, y) - liso.d(x - 1.5, y), liso.d(x, y + 1.5) - liso.d(x, y - 1.5)]
      s[3] += 0.17 * (gx * LUZ_X + gy * LUZ_Y) * (1 - alto) + 0.2 * ruido(x * 0.09 + n, y * 0.09) + 0.12 * ruido(x * 0.25, y * 0.25 + n)
      puxar(s, TERRA_CLARA, 0.5 * alto * Math.max(0, 0.5 + ruido(x * 0.05, y * 0.05 + n)))
    },
  })
  const [x0, y0, x1, y1] = liso.b
  for (let i = 0; i < 9; i += 1) {
    const [x, y, r] = [x0 + (x1 - x0) * sorteado(n + i * 7), y0 + (y1 - y0) * sorteado(n + i * 13 + 3), 3 + 4 * sorteado(n + i * 5)]
    if (liso.d(x, y) < -4) o.bloco(roida(elipse(x, y, r, r * 0.8), 0, r * 0.4, n + i, 0.2), z + 0.6, z + r * 0.5 + 1, mais(TERRA, i % 2 === 0 ? TERRA_CLARA : TERRA_FUNDA, 0.36), n + 20 + i, { camada, bisel: 1.8, contorno: 0.4 })
  }
}

/** Os torrões e as pedrinhas que voaram, cada um `[x, y, raio]`. */
export function porTorroes(o: Obra, lugares: readonly (readonly [number, number, number])[], n: number): void {
  for (const [i, [x, y, r]] of lugares.entries()) {
    const forma = roida(elipse(x, y, r, r * 0.8), 0, r * 0.4, n + i, 0.2)
    o.sombra(forma, r * 0.5, 0.2)
    o.bloco(forma, 0.4, r * 0.6 + 0.6, mais(TERRA, i % 3 === 0 ? TERRA_CLARA : TERRA_FUNDA, 0.4), n + i, { camada: 1, bisel: 1.6, contorno: 0.44 })
  }
}

/** A fuligem no chão, rala e sem beira. */
export function porFuligem(o: Obra, x: number, y: number, rx: number, ry: number, n: number, forca = 0.42, z = 0.4): void {
  o.chapa(roida(elipse(x, y, rx, ry), 0, Math.min(rx, ry) * 0.22, n, 0.03), z, QUEIMADO, n, { camada: 1, alfa: forca, contorno: 0, bisel: 0, suave: 16 })
}

// ---------- o pano murcho ----------

/** Uma dobra: por onde ela corre, a meia largura no meio dela e a força. Força negativa é o vale. */
export interface Dobra {
  readonly por: readonly Ponto[]
  readonly r: number
  readonly forca?: number
}

/** De quantos em quantos px a luz das dobras é feita: ela é larga e lisa, e lida entre os nós sai igual. */
const PASSO_DA_DOBRA = 2

/** A luz das dobras: clara do lado da luz e escura do outro, com o risco fundo no pé. Cada dobra nasce fina em `por[0]` e se abre. */
export function dobrado(dobras: readonly Dobra[], amassado = 0.09, semente = 0): Pincel {
  const prontas = dobras.map(({ por, r, forca = 0.36 }) => {
    const risco = solto(por, 4)
    // Longe da dobra a luz dela é zero: a caixa poupa a conta de quase todos os pontos do pano.
    const [xs, ys, folga] = [risco.map(([x]) => x), risco.map(([, y]) => y), r * 2.95]
    return { risco, r, forca, x0: Math.min(...xs) - folga, x1: Math.max(...xs) + folga, y0: Math.min(...ys) - folga, y1: Math.max(...ys) + folga }
  })
  const todas = [Math.min(...prontas.map((p) => p.x0)), Math.min(...prontas.map((p) => p.y0)), Math.max(...prontas.map((p) => p.x1)), Math.max(...prontas.map((p) => p.y1))] as const
  const luz = liso(todas, PASSO_DA_DOBRA, (x, y) => {
    let soma = amassado === 0 ? 0 : amassado * (ruido(x * 0.05 + semente, y * 0.05) + 0.6 * ruido(x * 0.14, y * 0.12 + semente))
    for (const p of prontas) if (x >= p.x0 && x <= p.x1 && y >= p.y0 && y <= p.y1) soma += luzDaDobra(p.risco, p.r, p.forca, x, y)
    return soma
  })
  return (x, y, s, _z, topo) => {
    if (topo) s[3] += luz(x, y)
  }
}

/** Roda em cada nó de cada pano: sem lista nova por trecho, que era o grosso do custo. */
function luzDaDobra(risco: readonly Ponto[], r: number, forca: number, x: number, y: number): number {
  let perto = Infinity
  let px = 0
  let py = 0
  let onde = 0
  const trechos = risco.length - 1
  for (let i = 0; i < trechos; i += 1) {
    const a = risco[i]
    const b = risco[i + 1]
    const dx = b[0] - a[0]
    const dy = b[1] - a[1]
    let t = ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy || 1)
    t = t < 0 ? 0 : t > 1 ? 1 : t
    const qx = x - a[0] - dx * t
    const qy = y - a[1] - dy * t
    const d = qx * qx + qy * qy
    if (d >= perto) continue
    perto = d
    px = qx
    py = qy
    onde = (i + t) / trechos
  }
  const meia = r * (0.5 + 0.8 * onde)
  if (perto > meia * meia * 5) return 0
  const some = Math.min(1, onde * 7, (1 - onde) * 3)
  return forca * some * 2.3 * Math.exp(-perto / (meia * meia)) * ((px * LUZ_X + py * LUZ_Y) / meia)
}

/** A beira de onde o queimado vem: a da forma que sobrou ou, com `buraco`, a de um furo nela. */
export interface Corte extends Forma {
  readonly buraco?: true
}
export const emVoltaDe = (furo: Forma): Corte => ({ b: furo.b, d: furo.d, buraco: true })

/** Quantos px para dentro da beira está o ponto; no buraco, a conta vai até `alcance` px dele. */
function fundoDo(corte: Corte, alcance: number): (x: number, y: number) => number {
  const { d } = soNaGrade(corte, corte.buraco === true ? alcance : 0)
  return corte.buraco === true ? d : (x, y) => -d(x, y)
}

/** O queimado na beira de um corte, até `largo` px para dentro. */
export const queimadoNaBeira = (corte: Corte, largo: number, forca = 0.85, semente = 0): Pincel => {
  const fundo = fundoDo(corte, largo * 1.3)
  return (x, y, s) => queimar(s, fundo(x, y), largo, forca, x, y, semente)
}

/** Escurece o ponto que está `fundo` px para dentro da beira. */
function queimar(s: Float32Array, fundo: number, largo: number, forca: number, x: number, y: number, semente: number): void {
  // O ruído leva a beira do queimado até um quarto de `largo` para lá ou para cá: além disso não há o que pintar.
  if (fundo > largo * 1.25) return
  const quanto = 1 - (fundo + largo * 0.5 * ruido(x * 0.08 + semente, y * 0.08)) / largo
  if (quanto <= 0) return
  puxar(s, [0x8a, 0x6a, 0x48], Math.min(1, quanto * 1.6) * forca * 0.7)
  puxar(s, QUEIMADO, Math.min(1, Math.max(0, quanto * 1.5 - 0.45)) * forca)
}

/** A madeira onde rachou: o miolo claro e fibroso junto do corte, e atrás dele a fumaça que a escureceu. */
export const madeiraRachada = (corte: Corte, largo = 9, semente = 0): Pincel => {
  const fundo = fundoDo(corte, largo * 5)
  return (x, y, s) => rachar(s, fundo(x, y), largo, x, y, semente)
}

function rachar(s: Float32Array, d: number, largo: number, x: number, y: number, semente: number): void {
  if (d > largo * 5) return
  puxar(s, QUEIMADO, 0.5 * Math.min(1, Math.max(0, 1.1 - d / (largo * 4) + 0.4 * ruido(x * 0.05 + semente, y * 0.05))))
  puxar(s, [0xdc, 0xbc, 0x8a], 0.86 * dentro(d - largo * (0.8 + 0.7 * ruido(x * 0.06, y * 0.5 + semente)), largo * 0.8))
}

interface DoPano extends Pick<DaFatia, 'camada' | 'bisel'> {
  readonly dobras: readonly Dobra[]
  /** A pintura de antes: as listras, a sujeira. */
  readonly antes?: Pincel
  /** Os riscos dos aros que o pano ainda leva, já caídos. */
  readonly costuras?: readonly (readonly Ponto[])[]
  readonly daCostura?: Cor
  /** Os buracos: por eles se vê o que há embaixo, e a beira queima. */
  readonly buracos?: readonly (readonly Ponto[])[]
  readonly alto?: number
  readonly amassado?: number
}

/** O pano caído: a sombra dele, a beira de baixo mais escura, as dobras e as costuras tortas. Devolve a forma que ficou. */
export function porPano(o: Obra, contorno: readonly Ponto[], z: number, cor: Cor, n: number, { dobras, antes, costuras = [], daCostura = cor, buracos = [], camada = 3, bisel = 1.8, alto = 5, amassado }: DoPano): Forma {
  const inteiro = poligono(contorno)
  const furos = buracos.map((b) => poligono(b))
  const forma = emGrade(furos.reduce((f, furo) => menos(f, furo), inteiro))
  porSombraEmCima(o.em(alto * 0.8, alto), forma, z - 0.6, n, camada, 0.34)
  o.chapa(forma, z, mais(cor, ESCURO, 0.4), n + 1, { camada, contorno: 0.4, bisel: 0 })
  const queimados = furos.map((furo, i) => queimadoNaBeira(emVoltaDe(furo), 11, 0.9, n + i))
  o.chapa(forma, z + 1.2, cor, n + 2, { camada, bisel, contorno: 0.5, pincel: juntos(antes, dobrado(dobras, amassado, n), ...queimados) })
  const luzDaCostura = dobrado(dobras, 0, n)
  for (const [i, costura] of costuras.entries()) {
    const fita = dentroDe(cadeia(solto(costura), 2.7), forma)
    o.chapa(fita, z + 1.6, daCostura, n + 4 + i, { camada, bisel: 1, contorno: 0.44, metal: 0.24, pincel: luzDaCostura })
  }
  return forma
}

/** O trapo solto no chão. */
export function porTrapo(o: Obra, x: number, y: number, r: number, ang: number, z: number, cor: Cor, n: number, camada = 2): void {
  const q = o.em(x, y, ang)
  const pontos = Array.from({ length: 9 }, (_, i): Ponto => {
    const a = (i * 2 * Math.PI) / 9
    const raio = r * (0.62 + 0.5 * sorteado(n + i * 11)) * (i % 2 === 0 ? 1 : 0.72)
    return [Math.cos(a) * raio * 1.3, Math.sin(a) * raio * 0.8]
  })
  const forma = poligono(pontos)
  q.sombra(forma, 2, 0.2)
  q.chapa(forma, z, cor, n, {
    camada, bisel: 1.2, contorno: 0.48,
    pincel: juntos(dobrado([{ por: [[-r, -r * 0.3], [r * 0.9, r * 0.1]], r: r * 0.24, forca: 0.4 }, { por: [[-r * 0.4, r * 0.5], [r * 0.6, r * 0.3]], r: r * 0.18, forca: 0.34 }], 0.1, n), queimadoNaBeira(forma, r * 0.4, 0.7, n)),
  })
}

// ---------- a armação ----------

interface DaCostela {
  /** Para que lado o aro tombou, em px: 0 = em pé, um risco. */
  readonly tomba?: number
  /** De -1 (o bordo de cima) a 1 (o de baixo): o pedaço que sobrou. */
  readonly de?: number
  readonly ate?: number
  readonly alto?: number
  readonly camada?: number
  readonly grosso?: number
}

/** A costela do balão: meio aro de latão que sai de um bordo, passa por cima e desce no outro. Vista do alto, tombada, ela é um arco. */
export function porCostela(o: Obra, x: number, r: number, z: number, cor: Cor, n: number, { tomba = 10, de = -1, ate = 1, alto = 18, camada = 6, grosso = 2.7 }: DaCostela = {}): void {
  const passos = Math.max(2, Math.round((ate - de) * 6))
  const no = (i: number): { p: Ponto; z: number } => {
    const a = ((de + ((ate - de) * i) / passos) * Math.PI) / 2
    return { p: [x + tomba * Math.cos(a), r * Math.sin(a)], z: z + alto * Math.cos(a) }
  }
  const pontos = Array.from({ length: passos + 1 }, (_, i) => no(i).p)
  porSombraEmCima(o.em(alto * 0.34, alto * 0.4), cadeia(pontos, grosso), z - 0.8, n, camada, 0.34)
  for (let i = 0; i < passos; i += 1) {
    const [a, b] = [no(i), no(i + 1)]
    o.bloco(cadeia([a.p, b.p], grosso), (a.z + b.z) / 2, (a.z + b.z) / 2 + 2, cor, n + 1, { camada, bisel: 1.2, contorno: 0.5, metal: 0.34, pincel: noTubo([a.p, b.p], grosso, undefined, 0.3, 26) })
  }
}

/** A vara de latão ou de madeira solta, torta por onde o risco passa. */
export function porVara(o: Obra, pontos: readonly Ponto[], r: number, z: number, cor: Cor, n: number, camada = 6): void {
  const risco = solto(pontos, 4)
  porSombraEmCima(o.em(4, 5), cadeia(risco, r), z - 0.8, n, camada, 0.3)
  o.bloco(cadeia(risco, r), z, z + 2, cor, n + 1, { camada, bisel: 1, contorno: 0.5, metal: 0.3, pincel: noTubo(risco, r, undefined, 0.34, 26) })
}

/** A corda solta, com a torcida. */
export function porCorda(o: Obra, pontos: readonly Ponto[], z: number, n: number, camada = 2, r = 1.5): void {
  const risco = cadeia(solto(pontos), r)
  porSombraEmCima(o.em(1.6, 2), risco, z - 0.4, n, camada, 0.3)
  o.chapa(risco, z, CORDA, n + 1, { camada, bisel: 0.7, contorno: 0.46, pincel: (x, y, s) => { s[3] += 0.12 * Math.sin((x + y * 0.7) * 1.5) } })
}

// ---------- o que se espalha ----------

/** A tábua partida: as duas pontas lascadas e o veio ao comprido. */
export function porTabua(o: Obra, x: number, y: number, comprimento: number, largura: number, ang: number, z: number, cor: Cor, n: number, camada = 2): void {
  const [a, b] = [comprimento / 2, largura / 2]
  const forma = poligono([...lascado([-a, b], [-a, -b], 2, largura * 0.9, n), ...lascado([a, -b], [a, b], 2, largura * 0.9, n + 40)])
  const q = o.em(x, y, ang)
  porSombraEmCima(o.em(x + 1.8, y + 2.4, ang), forma, z - 0.4, n, camada, 0.34)
  q.bloco(forma, z, z + 2, mais(cor, sorteado(n) > 0.5 ? [0xd0, 0xa8, 0x74] : ESCURO, 0.16), n, {
    camada, bisel: 1, contorno: 0.52,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      s[3] += 0.12 * ruido(px * 0.05 + n, py * 0.9)
      // A madeira de dentro, clara, onde a tábua rachou.
      puxar(s, [0xd8, 0xb8, 0x88], 0.75 * dentro(a - largura * 0.5 - Math.abs(px), largura * 0.7))
    },
  })
}

/** Um punhado de tábuas e lascas, cada uma `[x, y, comprimento, largura, giro]`. */
export function porTabuas(o: Obra, lugares: readonly (readonly [number, number, number, number, number])[], z: number, cor: Cor, n: number, camada = 2): void {
  for (const [i, [x, y, c, l, g]] of lugares.entries()) porTabua(o, x, y, c, l, g, z + (i % 3) * 0.5, cor, n + i * 2, camada)
}

/** Os cacos de vidro, cada um `[x, y, tamanho]`. */
export function porCacos(o: Obra, lugares: readonly (readonly [number, number, number])[], n: number, z = 1.4): void {
  for (const [i, [x, y, r]] of lugares.entries()) {
    const g = sorteado(n + i) * 6.3
    o.em(x, y, g).chapa(poligono([[-r, r * 0.4], [r * 0.2, -r * 0.8], [r, r * 0.3 + r * 0.5 * sorteado(n + i * 3)]]), z, VIDRO_QUEBRADO, n + i, {
      camada: 2, bisel: 0.6, contorno: 0.42, alfa: 0.9, pincel: (px, py, s) => { s[3] += 0.22 * dentro(Math.abs(px + py * 0.6) - r * 0.16, r * 0.2) },
    })
  }
}

interface PaTorta {
  readonly ang: number
  /** Quanto dela sobrou, de 0 a 1. */
  readonly resta?: number
  /** Quanto a ponta entortou, em radianos. */
  readonly dobra?: number
}

/** A hélice parada e amassada: cada pá com o tanto que sobrou dela e a ponta entortada. */
export function porHeliceTorta(o: Obra, x: number, y: number, r: number, z: number, cor: Cor, cubo: Cor, n: number, pas: readonly PaTorta[], camada = 7): void {
  const q = o.em(x, y)
  for (const [i, { ang, resta = 1, dobra = 0 }] of pas.entries()) {
    const pa = q.em(0, 0, ang)
    const joelho = r * 0.56 * Math.min(1, resta * 1.5)
    const inteira = resta >= 1
    const pe = poligono([[r * 0.1, -r * 0.07], [r * 0.4, -r * 0.18], [joelho, -r * 0.2], ...(inteira ? [] : lascado([joelho, -r * 0.2], [joelho, r * 0.11], 2, r * 0.12, n + i)), [joelho, r * 0.11], [r * 0.12, r * 0.08]])
    porSombraEmCima(q.em(3, 4, ang), pe, z - 0.6, n + i, camada, 0.3)
    const luz: Pincel = (_px, py, s, _z, topo) => { if (topo) s[3] += 0.16 * dentro(py + 0.1 * r, 3) - 0.1 * dentro(0.02 * r - py, 3) }
    pa.bloco(pe, z, z + 1.8, cor, n + 1 + i, { camada, bisel: 1.2, contorno: 0.5, metal: 0.26, pincel: luz })
    if (!inteira) continue
    // A ponta dobrada: outra peça a partir do joelho, com o vinco escuro.
    const ponta = pa.em(joelho - 1, 0, dobra)
    const c = r * 0.96 - joelho
    ponta.bloco(poligono([[0, -r * 0.2], [c * 0.6, -r * 0.18], [c, -r * 0.05], [c, r * 0.05], [c * 0.6, r * 0.12], [0, r * 0.11]]), z + 1, z + 2.6, mais(cor, dobra > 0 ? ESCURO : [0xff, 0xff, 0xff], 0.14), n + 20 + i, { camada, bisel: 1.2, contorno: 0.5, metal: 0.26, pincel: luz })
  }
  const miolo = Math.max(3, r * 0.2)
  q.bloco(elipse(0, 0, miolo, miolo), z + 2, z + 4.6, cubo, n + 40, { camada, bisel: 1.6, contorno: 0.52, metal: 0.36 })
  q.chapa(elipse(miolo * 0.2, miolo * 0.2, miolo * 0.4, miolo * 0.4), z + 4.8, FULIGEM, n + 41, { camada, contorno: 0.4 })
}

/** O caixote da carga; `aberto` = a tampa saltou, e dentro há palha. */
export function porCaixa(o: Obra, x: number, y: number, meio: number, ang: number, z: number, n: number, aberto = false, camada = 3): void {
  const cor: Rgb = sorteado(n) > 0.5 ? [0xaa, 0x86, 0x5a] : [0x92, 0x72, 0x4e]
  const q = o.em(x, y, ang)
  const forma = caixa(-meio, -meio, meio, meio, 1.4)
  o.sombra(poligono(([[-1, -1], [1, -1], [1, 1], [-1, 1]] as const).map(([a, b]): Ponto => [x + meio * (a * Math.cos(ang) - b * Math.sin(ang)), y + meio * (a * Math.sin(ang) + b * Math.cos(ang))])), meio, 0.24)
  q.bloco(forma, z, z + meio * 1.1, cor, n, {
    camada, bisel: 1.6, contorno: 0.52,
    pincel: (px, py, s, _z, topo) => {
      if (!topo) return
      const beirada = meio - Math.max(Math.abs(px), Math.abs(py))
      s[3] += beirada < 3.4 ? 0.09 : -0.08 - 0.14 * dentro(Math.abs(naRepeticao(py, 6) - 3) - 0.4, 0.8)
      if (beirada > 3.4 && !aberto) s[3] += 0.2 * dentro(Math.abs(px - py) - 1.8, 1)
    },
  })
  if (!aberto) return
  q.chapa(caixa(-meio + 3.4, -meio + 3.4, meio - 3.4, meio - 3.4, 1), z + meio * 1.1 + 0.2, [0xc8, 0xa8, 0x66], n + 1, { camada, contorno: 0.6, bisel: 0, pincel: (px, py, s) => { s[3] += 0.24 * ruido(px * 0.7 + n, py * 0.24) - 0.14 + 0.012 * (px + py) } })
  // A tampa saltou para o lado.
  porTabua(o, x + meio * 1.5, y + meio * 0.7, meio * 2, meio * 0.62, ang + 0.7, 1, cor, n + 2, 2)
  porTabua(o, x + meio * 1.2, y + meio * 1.7, meio * 1.8, meio * 0.5, ang - 0.4, 1, cor, n + 5, 2)
}

/** A engrenagem que saltou, pelo raio. */
export function porDentada(o: Obra, x: number, y: number, r: number, z: number, cor: Cor, n: number, camada = 2): void {
  porSombraEmCima(o.em(x + 2, y + 2.6), elipse(0, 0, r * 0.94, r * 0.94), z - 0.6, n, camada, 0.34)
  porRodinha(o, x, y, 16, r / 8, z, cor, n + 1, { camada, fase: n })
}

/** O escuro de dentro de um corpo aberto, com as cavernas de madeira ou de latão de través. */
export function porMiolo(o: Obra, forma: Forma, z: number, cavernas: readonly (readonly Ponto[])[], cor: Cor, n: number, camada = 4): void {
  o.chapa(forma, z, [0x40, 0x36, 0x32], n, { camada, contorno: 0.62, bisel: 0, pincel: (x, y, s) => { s[3] += 0.12 * ruido(x * 0.07 + n, y * 0.07) - 0.14 * dentro(-forma.d(x, y) - 9, 12) } })
  for (const [i, caverna] of cavernas.entries()) o.chapa(dentroDe(cadeia(solto(caverna, 4), 2.4), forma), z + 0.6, cor, n + 1 + i, { camada, bisel: 1.1, contorno: 0.5 })
}

/** Um corpo comprido partido: a forma que sobrou e o corte dela, que é de onde o queimado vem. */
export interface Partido {
  readonly forma: Forma
  readonly corte: Corte
}

/** O pedaço que sobrou de um lado da quebra: de `de` a `ate`, com a ponta partida em dentes. */
export function lomboPartido(l: Lombo, de: number, ate: number, quebra: 'de' | 'ate', dentes: number, fundo: number, semente: number, folga = 0): Partido {
  const [r, longe] = [l.raio(quebra === 'de' ? de : ate) + 14, 1e3]
  const todoOCorte = quebra === 'de'
    ? poligono([...lascado([de, r], [de, -r], dentes, fundo, semente), [longe, -longe], [longe, longe]])
    : poligono([...lascado([ate, -r], [ate, r], dentes, fundo, semente), [-longe, longe], [-longe, -longe]])
  const corpo = doLombo(l, folga)
  const inteira: Forma = {
    b: [quebra === 'de' ? de - fundo : de, corpo.b[1], quebra === 'ate' ? ate + fundo : ate, corpo.b[3]],
    d: (x, y) => Math.max(corpo.d(x, y), quebra === 'de' ? x - ate : de - x),
  }
  return { corte: { b: inteira.b, d: (x, y) => todoOCorte.d(x, y) }, forma: emGrade({ b: inteira.b, d: (x, y) => Math.max(inteira.d(x, y), todoOCorte.d(x, y)) }) }
}

/** O buraco arrombado num chão de tábuas ao comprido: cada tábua quebrou num ponto. */
export function arrombado([x0, y0, x1, y1]: readonly [number, number, number, number], passo: number, semente: number): Ponto[] {
  const linhas = Math.max(2, Math.round((y1 - y0) / passo))
  const quanto = (x1 - x0) * 0.3
  // Mais largo no meio, e com a ponta de cada tábua em bisel.
  const lado = (qual: 0 | 1): Ponto[] => Array.from({ length: linhas }, (_, i): Ponto[] => {
    const meio = 1 - Math.abs((i + 0.5) / linhas - 0.5) * 2
    const x = (k: number): number => {
      const some = quanto * (0.7 * (1 - meio) + 0.6 * sorteado(semente + i * 13 + qual * 57 + k * 5))
      return qual === 0 ? x0 + some : x1 - some
    }
    const y = y0 + ((y1 - y0) * i) / linhas
    return [[x(0), y + 0.4], [x(1), y + (y1 - y0) / linhas - 0.4]]
  }).flat()
  return [...lado(0), ...lado(1).reverse()]
}

/** O aro inteiro deitado no chão, de onde o balão se desfez: visto do alto ele é um anel torto. */
export function porAroCaido(o: Obra, x: number, y: number, [rx, ry]: Ponto, ang: number, z: number, cor: Cor, n: number, falta = 0, camada = 3): void {
  const passos = 26
  const fim = Math.round(passos * (1 - falta))
  const pontos = Array.from({ length: fim + 1 }, (_, i): Ponto => {
    const a = (i * 2 * Math.PI) / passos
    const torto = 1 + 0.05 * Math.sin(a * 3 + n)
    return [Math.cos(a) * rx * torto, Math.sin(a) * ry * torto]
  })
  porVara(o.em(x, y, ang), pontos, 2.6, z, cor, n, camada)
}

/** A chapa ou o pano que a explosão abriu em pétalas, em volta de um buraco: cada uma sai da beira, dobra para fora e pega a luz do seu lado. */
export function porPetalas(o: Obra, buraco: readonly Ponto[], quanto: number, z: number, cor: Cor, n: number, camada = 6): void {
  const total = buraco.length
  const [cx, cy] = [buraco.reduce((s, [x]) => s + x, 0) / total, buraco.reduce((s, [, y]) => s + y, 0) / total]
  for (let i = 0; i < total; i += 1) {
    const [a, b] = [buraco[i], buraco[(i + 1) % total]]
    const [mx, my] = [(a[0] + b[0]) / 2 - cx, (a[1] + b[1]) / 2 - cy]
    const l = Math.hypot(mx, my) || 1
    const [ux, uy] = [mx / l, my / l]
    const [c, d] = [quanto * (0.7 + 0.6 * sorteado(n + i * 3)), quanto * (0.55 + 0.6 * sorteado(n + i * 5 + 1))]
    const ponta = (p: Ponto, com: number, q: Ponto): Ponto => [p[0] + (q[0] - p[0]) * 0.16 + ux * com, p[1] + (q[1] - p[1]) * 0.16 + uy * com]
    const petala = poligono([a, ponta(a, c, b), ...lascado(ponta(a, c, b), ponta(b, d, a), 2, quanto * 0.2, n + i * 9).slice(1, -1), ponta(b, d, a), b])
    porSombraEmCima(o.em(4, 5), petala, z - 0.8, n + i, camada, 0.36)
    const claro = ux * LUZ_X + uy * LUZ_Y
    o.chapa(petala, z + 1 + i * 0.05, mais(cor, claro < 0 ? [0xf4, 0xee, 0xe0] : ESCURO, 0.06 + 0.22 * Math.abs(claro)), n + 20 + i, {
      camada, bisel: 1.8, contorno: 0.54, metal: 0.2,
      pincel: (x, y, s) => { const longe = (x - a[0]) * ux + (y - a[1]) * uy; s[3] -= 0.3 * dentro(longe - 2.4, 4); puxar(s, QUEIMADO, 0.5 * dentro(longe - quanto * 0.24, quanto * 0.5)) },
    })
  }
}

/** O barril que rolou: deitado, com os aros de ferro. */
export function porBarril(o: Obra, x: number, y: number, comprimento: number, ang: number, z: number, n: number, camada = 3): void {
  const [a, r] = [comprimento / 2, comprimento * 0.36]
  const q = o.em(x, y, ang)
  const forma = poligono(macio([[-a, -r * 0.72], [0, -r], [a, -r * 0.72], [a, r * 0.72], [0, r], [-a, r * 0.72]], 4))
  o.sombra(elipse(x, y, a, r), r, 0.24)
  q.bloco(forma, z, z + r, [0x8c, 0x68, 0x46], n, { camada, bisel: 1, contorno: 0.52, pincel: noTubo([[-a, 0], [a, 0]], r, (px, py, s) => { s[3] -= 0.16 * dentro(Math.abs(naRepeticao(py, 5) - 2.5) - 0.4, 0.8); if (Math.abs(Math.abs(px) - a * 0.62) < 1.5) puxar(s, FERRO, 0.86) }, 0.5, 20) })
}
